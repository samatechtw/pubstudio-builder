use async_trait::async_trait;
use chrono::Utc;
use const_format::formatcp;
use lib_shared_site_api::db::{
    db_error::{map_sqlx_err, DbError},
    util::{append_comma, append_nullable_comma},
};
use lib_shared_types::{
    dto::{
        query_dto::ListQuery,
        site_api::{
            create_site_dto::CreateSiteDto, update_site_dto::UpdateSiteDtoWithContentUpdatedAt,
        },
    },
    entity::site_api::{
        site_entity::SiteEntity, site_info_entity::SiteInfoEntity,
        site_metadata_entity::SiteMetadataEntity, static_page_entity::StaticPageEntity,
    },
};
use sqlx::{
    migrate::MigrateDatabase, sqlite::SqliteRow, Connection, Error, QueryBuilder, Row, Sqlite,
    SqliteConnection, SqlitePool,
};
use std::{
    fs::{self, File},
    io::Write,
    path::Path,
    sync::Arc,
};

use uuid::Uuid;

use super::site_db_pool_manager::{DbPoolManager, SqlitePoolConnection};

pub type DynSiteRepo = Arc<dyn SiteRepoTrait + Send + Sync>;

// SQLite data_version is comparable only on the same connection. Keep it outside
// the pool so we can drain all writers before checking it again.
pub struct RestoreGuard {
    connection: SqliteConnection,
    version: i64,
}

impl RestoreGuard {
    pub async fn new(conn: SqlitePoolConnection) -> Result<Self, DbError> {
        let mut connection = conn.detach();
        let version = sqlx::query_scalar("PRAGMA data_version")
            .fetch_one(&mut connection)
            .await?;
        Ok(Self {
            connection,
            version,
        })
    }

    async fn check(mut self) -> Result<(), DbError> {
        let current: i64 = sqlx::query_scalar("PRAGMA data_version")
            .fetch_one(&mut self.connection)
            .await?;
        self.connection.close().await?;
        if current != self.version {
            return Err(DbError::FileError("Site changed during restore".into()));
        }
        Ok(())
    }
}

const SITE_COLUMNS: &str = r#"id, name, version, context, defaults, editor, history, pages, page_order, created_at, updated_at, content_updated_at, revision, published, preview_id"#;
const SITE_INFO_COLUMNS: &str = r#"id, name, updated_at, published"#;

#[async_trait]
pub trait SiteRepoTrait {
    fn site_db_url(&self, id: &str) -> String;
    async fn create_db(&self, id: &str) -> Result<SqlitePool, DbError>;
    async fn get_db_conn(&self, id: &str) -> Result<SqlitePoolConnection, DbError>;
    async fn delete_site(&self, id: &str) -> Result<(), DbError>;
    async fn create_site(&self, req: CreateSiteDto) -> Result<SiteEntity, DbError>;
    async fn migrate_db(&self, pool: &SqlitePool) -> Result<(), DbError>;
    async fn migrate_all(&self, sites: &[SiteMetadataEntity]) -> Result<(), DbError>;
    async fn get_site_latest_version(
        &self,
        id: &str,
        published: bool,
    ) -> Result<SiteEntity, DbError>;
    async fn get_site_by_version(&self, id: &str, version_id: &str) -> Result<SiteEntity, DbError>;
    async fn get_site_by_preview_id(
        &self,
        id: &str,
        preview_id: &str,
    ) -> Result<SiteEntity, DbError>;
    async fn list_site_versions(
        &self,
        id: &str,
        query: ListQuery,
    ) -> Result<Vec<SiteInfoEntity>, DbError>;
    async fn update_site(
        &self,
        id: &str,
        req: UpdateSiteDtoWithContentUpdatedAt,
    ) -> Result<SiteEntity, DbError>;
    async fn create_draft(&self, id: &str, from_id: i64) -> Result<(), DbError>;
    async fn delete_draft(&self, id: &str) -> Result<(), DbError>;
    async fn publish_site(&self, id: &str) -> Result<SiteEntity, DbError>;
    async fn publish_all_versions(&self, id: &str, published: bool) -> Result<(), DbError>;
    async fn export_backup(&self, id: &str) -> Result<Vec<u8>, DbError>;
    async fn create_from_backup(&self, id: &str, backup_data: Vec<u8>) -> Result<(), DbError>;
    async fn replace_from_backup(
        &self,
        id: &str,
        backup_data: Vec<u8>,
        guard: RestoreGuard,
    ) -> Result<(), DbError>;
    async fn replace_static_pages(
        &self,
        id: &str,
        pages: Vec<StaticPageEntity>,
    ) -> Result<(), DbError>;
    async fn get_static_page(
        &self,
        id: &str,
        route: &str,
        lang: &str,
    ) -> Result<StaticPageEntity, DbError>;
    async fn needs_static_pages(&self, id: &str) -> Result<bool, DbError>;
    async fn clear_static_pages(&self, id: &str) -> Result<(), DbError>;
}

pub struct SiteRepo {
    pub db_pool_manager: DbPoolManager,
    pub manifest_dir: String,
}

#[async_trait]
impl SiteRepoTrait for SiteRepo {
    fn site_db_url(&self, id: &str) -> String {
        format!("sqlite:{}/db/sites/site_{}.db", self.manifest_dir, id)
    }

    async fn get_db_conn(&self, id: &str) -> Result<SqlitePoolConnection, DbError> {
        self.db_pool_manager
            .get_db_conn(id, &self.manifest_dir)
            .await
    }

    async fn create_site(&self, req: CreateSiteDto) -> Result<SiteEntity, DbError> {
        let pool = self.create_db(&req.id).await?;
        let mut conn = pool.acquire().await?;

        // Insert site info into sites table
        let site_response = sqlx::query(formatcp!(
            r#"
            INSERT INTO site_versions(name, version, context, defaults, editor, history, pages, page_order, published, content_updated_at)
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)
            RETURNING {}
        "#,
            SITE_COLUMNS
        ))
        .bind(req.name)
        .bind(req.version)
        .bind(req.context)
        .bind(req.defaults)
        .bind(req.editor)
        .bind(req.history)
        .bind(req.pages)
        .bind(req.page_order)
        .bind(req.published)
        .bind(Utc::now().timestamp_millis())
        .try_map(map_to_site_entity)
        .fetch_one(&mut *conn)
        .await
        .map_err(|e| DbError::Query(e.to_string()))?;

        Ok(site_response)
    }

    async fn get_site_latest_version(
        &self,
        id: &str,
        published: bool,
    ) -> Result<SiteEntity, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        let query = if published {
            formatcp!(
                r#" SELECT {} FROM site_versions ORDER BY published DESC, id DESC"#,
                SITE_COLUMNS
            )
        } else {
            formatcp!(
                r#" SELECT {} FROM site_versions ORDER BY id DESC"#,
                SITE_COLUMNS
            )
        };

        let site = sqlx::query(query)
            .try_map(map_to_site_entity)
            .fetch_one(&mut *conn)
            .await
            .map_err(|e| DbError::Query(e.to_string()))?;

        Ok(site)
    }

    async fn get_site_by_version(&self, id: &str, version_id: &str) -> Result<SiteEntity, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        let version_id_result = version_id.parse::<i64>();

        match version_id_result {
            Ok(version_id) => Ok(sqlx::query(formatcp!(
                r#"SELECT {} FROM site_versions WHERE id = ?"#,
                SITE_COLUMNS
            ))
            .bind(version_id)
            .try_map(map_to_site_entity)
            .fetch_one(&mut *conn)
            .await
            .map_err(|e| DbError::Query(e.to_string()))?),
            Err(e) => Err(DbError::Query(e.to_string())),
        }
    }

    async fn get_site_by_preview_id(
        &self,
        id: &str,
        preview_id: &str,
    ) -> Result<SiteEntity, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        Ok(sqlx::query(formatcp!(
            r#"SELECT {} FROM site_versions WHERE preview_id = ?"#,
            SITE_COLUMNS
        ))
        .bind(preview_id)
        .try_map(map_to_site_entity)
        .fetch_one(&mut *conn)
        .await
        .map_err(|e| DbError::Query(e.to_string()))?)
    }

    async fn update_site(
        &self,
        id: &str,
        req: UpdateSiteDtoWithContentUpdatedAt,
    ) -> Result<SiteEntity, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        let query = QueryBuilder::new("UPDATE site_versions SET");
        let update_count = 0;
        // Snapshot writes bypass the operation log; bumping the revision makes
        // collaborative clients reload instead of replaying onto replaced content
        let document_changed = req.dto.name.is_some()
            || req.dto.version.is_some()
            || req.dto.context.is_some()
            || req.dto.defaults.is_some()
            || req.dto.pages.is_some()
            || req.dto.page_order.is_some();

        let (query, update_count) = append_comma(query, "name", req.dto.name, update_count);
        let (query, update_count) = append_comma(query, "version", req.dto.version, update_count);
        let (query, update_count) = append_comma(query, "context", req.dto.context, update_count);
        let (query, update_count) = append_comma(query, "defaults", req.dto.defaults, update_count);
        let (query, update_count) = append_comma(query, "editor", req.dto.editor, update_count);
        let (query, update_count) = append_comma(query, "history", req.dto.history, update_count);
        let (query, update_count) = append_comma(query, "pages", req.dto.pages, update_count);
        let (query, update_count) =
            append_comma(query, "page_order", req.dto.page_order, update_count);
        let (query, update_count) = append_comma(
            query,
            "content_updated_at",
            req.content_updated_at,
            update_count,
        );
        let (mut query, update_count) = if let Some(enable_preview) = req.dto.enable_preview {
            let preview_id = if enable_preview {
                Some(Uuid::new_v4().to_string())
            } else {
                None
            };
            append_nullable_comma(query, "preview_id", preview_id, update_count)
        } else {
            (query, update_count)
        };

        if update_count == 0 {
            return Err(DbError::NoUpdate);
        }
        if document_changed {
            query.push(", revision = revision + 1");
        }

        query.push(" WHERE id = (SELECT MAX(id) FROM site_versions)");
        // Update the latest version of the site
        if let Some(update_key) = req.dto.update_key {
            // Append the condition to check content_updated_at
            query.push(" AND updated_at = DATETIME(");
            query.push_bind(update_key);
            query.push(")");
        }

        if let Some(revision) = req.dto.base_revision {
            query.push(" AND revision = ");
            query.push_bind(revision);
        }

        query.push(formatcp!(" RETURNING {}", SITE_COLUMNS));

        Ok(query
            .build()
            .try_map(map_to_site_entity)
            .fetch_one(&mut *conn)
            .await
            .map_err(map_sqlx_err)?)
    }

    async fn create_db(&self, id: &str) -> Result<SqlitePool, DbError> {
        let site_db_url = self.site_db_url(id);

        // Create new database
        if !Sqlite::database_exists(&site_db_url).await? {
            Sqlite::create_database(&site_db_url).await?;
        }

        // Connect to the database
        let pool = self.db_pool_manager.connect(&site_db_url).await?;

        // Insert the connection pool into the map.
        self.db_pool_manager
            .insert_db_pool(id, pool.clone())
            .await?;

        self.migrate_db(&pool).await?;

        Ok(pool)
    }

    async fn migrate_db(&self, pool: &SqlitePool) -> Result<(), DbError> {
        // Migrate the database
        sqlx::migrate!("db/sites/migrations")
            .run(pool)
            .await
            .map_err(|e| DbError::Migrate(e.to_string()))?;
        Ok(())
    }

    async fn migrate_all(&self, sites: &[SiteMetadataEntity]) -> Result<(), DbError> {
        for site in sites {
            let pool = self
                .db_pool_manager
                .get_db_pool(&site.id, &self.manifest_dir)
                .await?;
            if let Err(e) = self.migrate_db(&pool).await {
                println!("Failed to migrate site: {}", e);
            }
        }
        Ok(())
    }

    async fn delete_site(&self, id: &str) -> Result<(), DbError> {
        let site_db_url = self.site_db_url(id);

        if Sqlite::database_exists(&site_db_url).await? {
            // Remove the connection pool from the map
            self.db_pool_manager.remove_db_pool(id).await?;

            // Delete the database
            Sqlite::drop_database(&site_db_url).await?;

            Ok(())
        } else {
            Err(DbError::NoDb("Database not found".into()))
        }
    }

    async fn create_draft(&self, id: &str, from_id: i64) -> Result<(), DbError> {
        let mut conn = self.get_db_conn(id).await?;

        sqlx::query(
            r#"INSERT INTO site_versions (name, version, context, defaults, editor, history, pages, page_order, content_updated_at, revision)
            SELECT name, version, context, defaults, editor, history, pages, page_order, content_updated_at, revision FROM site_versions WHERE id = ?
            "#,
        )
        .bind(from_id)
        .execute(&mut *conn)
        .await?;

        Ok(())
    }

    async fn delete_draft(&self, id: &str) -> Result<(), DbError> {
        let mut conn = self.get_db_conn(id).await?;

        sqlx::query(
            r#"
               DELETE FROM site_operations
               WHERE site_version_id = (SELECT MAX(id) FROM site_versions)
            "#,
        )
        .execute(&mut *conn)
        .await?;
        sqlx::query(
            r#"
               DELETE FROM site_versions
               WHERE id = (SELECT MAX(id) FROM site_versions)
            "#,
        )
        .execute(&mut *conn)
        .await?;

        Ok(())
    }

    async fn publish_all_versions(&self, id: &str, published: bool) -> Result<(), DbError> {
        let mut conn = self.get_db_conn(id).await?;

        sqlx::query(
            r#"
               UPDATE site_versions
               SET published = ?
            "#,
        )
        .bind(published)
        .execute(&mut *conn)
        .await?;
        Ok(())
    }

    async fn publish_site(&self, id: &str) -> Result<SiteEntity, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        let mut sites = sqlx::query(formatcp!(
            r#"
            SELECT {}
            FROM site_versions
            ORDER BY id DESC
            LIMIT 2
        "#,
            SITE_COLUMNS
        ))
        .try_map(map_to_site_entity)
        .fetch_all(&mut *conn)
        .await
        .map_err(|e| DbError::Query(e.to_string()))?
        .into_iter();
        if sites.len() < 2 {
            return Err(DbError::EntityNotFound());
        }
        let draft = sites.next().ok_or(DbError::EntityNotFound())?;
        let published_site = sites.next().ok_or(DbError::EntityNotFound())?;

        let query = QueryBuilder::new("UPDATE site_versions SET");
        let update_count = 0;

        let (query, update_count) =
            append_comma(query, "version", Some(draft.version), update_count);
        let (query, update_count) =
            append_comma(query, "context", Some(draft.context), update_count);
        let (query, update_count) =
            append_comma(query, "defaults", Some(draft.defaults), update_count);
        let (query, update_count) = append_comma(query, "editor", Some(draft.editor), update_count);
        let (query, update_count) =
            append_comma(query, "history", Some(draft.history), update_count);
        let (query, update_count) = append_comma(query, "pages", Some(draft.pages), update_count);
        let (query, update_count) =
            append_comma(query, "page_order", Some(draft.page_order), update_count);
        let (query, update_count) = append_comma(query, "published", Some(true), update_count);
        let (query, update_count) = append_comma(
            query,
            "content_updated_at",
            Some(draft.content_updated_at),
            update_count,
        );
        let (mut query, update_count) = append_comma(
            query,
            "revision",
            Some(published_site.revision.max(draft.revision) + 1),
            update_count,
        );

        if update_count == 0 {
            return Err(DbError::NoUpdate);
        }

        sqlx::query("DELETE FROM site_operations WHERE site_version_id = ?")
            .bind(published_site.id)
            .execute(&mut *conn)
            .await?;

        query.push(" WHERE id = ");
        query.push_bind(published_site.id);
        query.push(formatcp!(" RETURNING {}", SITE_COLUMNS));

        Ok(query
            .build()
            .try_map(map_to_site_entity)
            .fetch_one(&mut *conn)
            .await
            .map_err(map_sqlx_err)?)
    }

    async fn list_site_versions(
        &self,
        id: &str,
        query: ListQuery,
    ) -> Result<Vec<SiteInfoEntity>, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        let result = sqlx::query(formatcp!(
            r#"
                SELECT {}
                FROM site_versions
                ORDER BY id DESC
                LIMIT ? OFFSET ?
            "#,
            SITE_INFO_COLUMNS
        ))
        .bind(query.to - query.from + 1)
        .bind(query.from - 1)
        .try_map(map_site_info_entity)
        .fetch_all(&mut *conn)
        .await?;

        Ok(result)
    }

    async fn export_backup(&self, id: &str) -> Result<Vec<u8>, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        let backup_file = format!("db/sites/backups/backup_{}.db", id);

        if Path::new(&backup_file).exists() {
            fs::remove_file(&backup_file).map_err(|e| DbError::FileError(e.to_string()))?;
        }

        let _ = sqlx::query("VACUUM INTO ?1")
            .bind(&backup_file)
            .fetch_all(&mut *conn)
            .await?;

        let file_content = fs::read(backup_file).map_err(|e| DbError::FileError(e.to_string()))?;

        Ok(file_content)
    }

    async fn create_from_backup(&self, id: &str, backup_data: Vec<u8>) -> Result<(), DbError> {
        // Replace the database file
        let backup_file = format!("db/sites/site_{}.db", id);
        let mut file = File::create(&backup_file).map_err(|e| DbError::FileError(e.to_string()))?;
        file.write_all(&backup_data)
            .map_err(|e| DbError::FileError(e.to_string()))?;
        file.sync_all()
            .map_err(|e| DbError::FileError(e.to_string()))?;

        // Create new DB pool
        let site_db_url = self.site_db_url(id);
        let pool = self.db_pool_manager.connect(&site_db_url).await?;
        self.db_pool_manager
            .insert_db_pool(id, pool.clone())
            .await?;

        // Run migrations in case a new one was added since the snapshot was saved
        Ok(self.migrate_db(&pool).await?)
    }

    async fn replace_from_backup(
        &self,
        id: &str,
        backup_data: Vec<u8>,
        guard: RestoreGuard,
    ) -> Result<(), DbError> {
        // Validate and migrate a separate file before touching the live database.
        let live = format!("{}/db/sites/site_{}.db", self.manifest_dir, id);
        let staged = format!("{live}.{}", Uuid::new_v4());
        let file_error = |e: std::io::Error| DbError::FileError(e.to_string());
        let result = async {
            let mut file = File::create_new(&staged).map_err(file_error)?;
            file.write_all(&backup_data).map_err(file_error)?;
            file.sync_all().map_err(file_error)?;
            drop(file);

            let pool = SqlitePool::connect(&format!("sqlite:{staged}")).await?;
            let validation = async {
                sqlx::query("SELECT id FROM site_versions LIMIT 1")
                    .fetch_one(&pool)
                    .await?;
                let status: String = sqlx::query_scalar("PRAGMA quick_check")
                    .fetch_one(&pool)
                    .await?;
                if status != "ok" {
                    return Err(DbError::FileError(status));
                }
                self.migrate_db(&pool).await
            }
            .await;
            pool.close().await;
            validation?;

            // Keep requests from reopening the old file during the swap.
            let mut pools = self.db_pool_manager.site_db_pools.write().await;
            if let Some(pool) = pools.remove(id) {
                pool.close().await;
            }
            guard.check().await?;
            fs::rename(&staged, live).map_err(file_error)
        }
        .await;
        if result.is_err() {
            let _ = fs::remove_file(staged);
        }
        result
    }

    async fn replace_static_pages(
        &self,
        id: &str,
        pages: Vec<StaticPageEntity>,
    ) -> Result<(), DbError> {
        let pool = self
            .db_pool_manager
            .get_db_pool(id, &self.manifest_dir)
            .await?;
        let mut tx = pool.begin().await?;

        // A slow render can finish after a later publish or an unpublish.
        let Some(first) = pages.first() else {
            return Ok(());
        };
        let current: Option<i64> = sqlx::query_scalar(
            "SELECT content_updated_at FROM site_versions WHERE published = 1 ORDER BY id DESC LIMIT 1",
        ).fetch_optional(&mut *tx).await?;
        if current != Some(first.content_updated_at) {
            return Ok(());
        }
        sqlx::query("DELETE FROM static_pages")
            .execute(&mut *tx)
            .await?;
        for page in pages {
            sqlx::query(
                r#"
                INSERT INTO static_pages(route, body, content_type, content_updated_at)
                VALUES (?1, ?2, ?3, ?4)
                "#,
            )
            .bind(page.route)
            .bind(page.body)
            .bind(page.content_type)
            .bind(page.content_updated_at)
            .execute(&mut *tx)
            .await?;
        }
        tx.commit().await?;
        Ok(())
    }

    async fn get_static_page(
        &self,
        id: &str,
        route: &str,
        lang: &str,
    ) -> Result<StaticPageEntity, DbError> {
        let mut conn = self.get_db_conn(id).await?;

        Ok(sqlx::query(
            r#"SELECT ?1 AS route, body, content_type, content_updated_at FROM static_pages
               WHERE route IN (?1, ?2, ?3)
               ORDER BY CASE static_pages.route WHEN ?2 THEN 0 WHEN ?3 THEN 1 ELSE 2 END LIMIT 1"#,
        )
        .bind(route)
        .bind(format!("{lang}:{route}"))
        .bind(format!(
            "{}:{route}",
            lang.split('-').next().unwrap_or_default()
        ))
        .try_map(map_to_static_page_entity)
        .fetch_one(&mut *conn)
        .await?)
    }

    async fn needs_static_pages(&self, id: &str) -> Result<bool, DbError> {
        let mut conn = self.get_db_conn(id).await?;
        Ok(sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM site_versions v WHERE published = 1
             AND NOT EXISTS(SELECT 1 FROM static_pages p
             WHERE p.route = '/' AND p.content_updated_at = v.content_updated_at))",
        )
        .fetch_one(&mut *conn)
        .await?)
    }

    async fn clear_static_pages(&self, id: &str) -> Result<(), DbError> {
        let mut conn = self.get_db_conn(id).await?;

        sqlx::query("DELETE FROM static_pages")
            .execute(&mut *conn)
            .await?;
        Ok(())
    }
}

fn map_to_site_entity(row: SqliteRow) -> Result<SiteEntity, Error> {
    Ok(SiteEntity {
        id: row.try_get("id")?,
        name: row.try_get("name")?,
        version: row.try_get("version")?,
        context: row.try_get("context")?,
        defaults: row.try_get("defaults")?,
        editor: row.try_get("editor")?,
        history: row.try_get("history")?,
        pages: row.try_get("pages")?,
        page_order: row.try_get("page_order")?,
        created_at: row.try_get("created_at")?,
        updated_at: row.try_get("updated_at")?,
        content_updated_at: row.try_get("content_updated_at")?,
        revision: row.try_get("revision")?,
        published: row.try_get("published")?,
        preview_id: row.try_get_unchecked("preview_id")?,
    })
}

fn map_to_static_page_entity(row: SqliteRow) -> Result<StaticPageEntity, Error> {
    Ok(StaticPageEntity {
        route: row.try_get("route")?,
        body: row.try_get("body")?,
        content_type: row.try_get("content_type")?,
        content_updated_at: row.try_get("content_updated_at")?,
    })
}

fn map_site_info_entity(row: SqliteRow) -> Result<SiteInfoEntity, Error> {
    Ok(SiteInfoEntity {
        id: row.try_get("id")?,
        name: row.try_get("name")?,
        updated_at: row.try_get("updated_at")?,
        published: row.try_get("published")?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::sqlite::{SqliteJournalMode, SqlitePoolOptions};

    #[tokio::test]
    async fn invalid_restore_and_concurrent_edits_keep_live_database() {
        let dir = std::env::temp_dir().join(Uuid::new_v4().to_string());
        fs::create_dir_all(dir.join("db/sites")).unwrap();
        let repo = SiteRepo {
            db_pool_manager: DbPoolManager::new(Default::default(), SqliteJournalMode::Wal),
            manifest_dir: dir.to_string_lossy().into_owned(),
        };
        let live = dir.join("db/sites/site_test.db");
        let pool = repo.create_db("test").await.unwrap();
        let guard = RestoreGuard::new(pool.acquire().await.unwrap())
            .await
            .unwrap();
        assert!(repo
            .replace_from_backup("test", vec![0; 100], guard)
            .await
            .is_err());
        assert!(live.exists());

        let guard = RestoreGuard::new(pool.acquire().await.unwrap())
            .await
            .unwrap();
        sqlx::query("CREATE TABLE concurrent_edit(id INTEGER)")
            .execute(&pool)
            .await
            .unwrap();
        let backup = include_bytes!("../../../../tools/test/backup_test_dev_ci.db");
        let err = repo
            .replace_from_backup("test", backup.to_vec(), guard)
            .await
            .unwrap_err();
        assert!(err.to_string().contains("Site changed during restore"));
        let mut conn = repo.get_db_conn("test").await.unwrap();
        sqlx::query("SELECT * FROM concurrent_edit")
            .fetch_all(&mut *conn)
            .await
            .unwrap();
        drop(conn);
        repo.db_pool_manager.remove_db_pool("test").await.unwrap();
        fs::remove_dir_all(dir).unwrap();
    }

    #[tokio::test]
    async fn static_pages_follow_the_published_version_and_language() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        sqlx::raw_sql("CREATE TABLE site_versions(id INTEGER PRIMARY KEY, published INTEGER, content_updated_at INTEGER);
            INSERT INTO site_versions VALUES(1,0,10);").execute(&pool).await.unwrap();
        sqlx::raw_sql(include_str!(
            "../../db/sites/migrations/20260707090000_static_pages.sql"
        ))
        .execute(&pool)
        .await
        .unwrap();
        let manager = DbPoolManager::new(Default::default(), SqliteJournalMode::Memory);
        manager
            .site_db_pools
            .write()
            .await
            .insert("test".into(), pool.clone());
        let repo = SiteRepo {
            db_pool_manager: manager,
            manifest_dir: String::new(),
        };
        assert!(!repo.needs_static_pages("test").await.unwrap());
        sqlx::query("UPDATE site_versions SET published=1")
            .execute(&pool)
            .await
            .unwrap();
        assert!(repo.needs_static_pages("test").await.unwrap());
        let page = |route: &str, stamp| StaticPageEntity {
            route: route.into(),
            body: route.into(),
            content_type: "text/html".into(),
            content_updated_at: stamp,
        };
        repo.replace_static_pages(
            "test",
            vec![page("/", 10), page("fr:/", 10), page("fr-ca:/", 10)],
        )
        .await
        .unwrap();
        repo.replace_static_pages("test", vec![page("/", 9)])
            .await
            .unwrap();
        assert!(!repo.needs_static_pages("test").await.unwrap());
        for (lang, expected) in [("fr-ca", "fr-ca:/"), ("fr-fr", "fr:/"), ("en", "/")] {
            let result = repo.get_static_page("test", "/", lang).await.unwrap();
            assert_eq!(result.route, "/");
            assert_eq!(result.body, expected);
        }
    }
}
