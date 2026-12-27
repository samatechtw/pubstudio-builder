use async_trait::async_trait;
use lib_shared_site_api::db::{db_error::DbError, util::append_comma};
use lib_shared_types::{
    dto::site_api::create_metadata_dto::CreateSiteMetadataDto,
    entity::site_api::{
        custom_domain_entity::CustomDomainRelationEntity,
        site_metadata_entity::{SiteMetadataEntity, UpdateSiteMetadataEntity},
    },
    shared::site::SiteType,
};
use sqlx::{
    sqlite::SqliteRow, AssertSqlSafe, Error, Executor, QueryBuilder, Row, Sqlite, SqlitePool,
    Transaction,
};
use std::sync::Arc;

use lib_shared_site_api::maintenance::MaintenanceStatus;

use super::site_db_pool_manager::SqlitePoolConnection;

pub type DynSitesMetadataRepo = Arc<dyn SitesMetadataRepoTrait + Send + Sync>;

#[derive(Debug)]
pub struct SiteMetadataResult {
    pub owner_id: String,
    pub owner_email: String,
    pub site_type: SiteType,
    pub disabled: bool,
    pub custom_data_usage: i64,
}

#[async_trait]
pub trait SitesMetadataRepoTrait {
    async fn get_db_conn(&self) -> Result<SqlitePoolConnection, Error>;
    async fn start_transaction(&self) -> Result<Transaction<'_, Sqlite>, Error>;
    async fn get_site_metadata(&self, site_id: &str) -> Result<SiteMetadataEntity, Error>;
    async fn create_site(&self, dto: CreateSiteMetadataDto) -> Result<String, Error>;
    async fn update_site_metadata(
        &self,
        id: &str,
        dto: &UpdateSiteMetadataEntity,
    ) -> Result<SiteMetadataResult, DbError>;
    async fn update_site_metadata_with_tx(
        &self,
        tx: &mut Transaction<'_, Sqlite>,
        id: &str,
        dto: &UpdateSiteMetadataEntity,
    ) -> Result<SiteMetadataResult, DbError>;
    async fn list_sites(&self) -> Result<Vec<SiteMetadataEntity>, Error>;
    async fn delete_site(&self, id: &str) -> Result<(), Error>;
    async fn set_site_domains(
        &self,
        tx: &mut Transaction<'_, Sqlite>,
        id: &str,
        domains: &[CustomDomainRelationEntity],
    ) -> Result<(), Error>;
    async fn get_site_id_by_hostname(&self, hostname: &str) -> Result<String, Error>;
    async fn maintenance_status(&self) -> Result<MaintenanceStatus, Error>;
    async fn set_maintenance_status(&self, status: MaintenanceStatus) -> Result<(), Error>;
    async fn reset(&self) -> Result<(), Error>;
}

pub struct SitesMetadataRepo {
    pub metadata_db_pool: SqlitePool,
}

fn row_to_site_metadata(row: SqliteRow) -> Result<SiteMetadataEntity, Error> {
    let domains: Option<String> = row.try_get("domains")?;
    Ok(SiteMetadataEntity {
        id: row.try_get("id")?,
        location: row.try_get("location")?,
        owner_id: row.try_get("owner_id")?,
        owner_email: row.try_get("owner_email")?,
        domains: domains
            .unwrap_or_default()
            .split(",")
            .filter(|r| !r.is_empty())
            .map(|r| {
                let d: Vec<&str> = r.split("|").collect();
                let verified = d.get(1).unwrap_or(&"0") == &"1";
                CustomDomainRelationEntity {
                    domain: d[0].into(),
                    verified,
                }
            })
            .collect(),
        site_type: row.try_get("site_type")?,
        disabled: row.try_get("disabled")?,
        custom_data_usage: row.try_get("custom_data_usage")?,
    })
}

fn to_metadata_cache(row: SqliteRow) -> Result<SiteMetadataResult, Error> {
    Ok(SiteMetadataResult {
        owner_id: row.try_get("owner_id")?,
        owner_email: row.try_get("owner_email")?,
        site_type: row.try_get("site_type")?,
        disabled: row.try_get("disabled")?,
        custom_data_usage: row.try_get("custom_data_usage")?,
    })
}

async fn update_metadata_helper<'a, E>(
    executor: E,
    mut query: QueryBuilder<Sqlite>,
) -> Result<SiteMetadataResult, DbError>
where
    E: Executor<'a, Database = Sqlite>,
{
    query
        .build()
        .try_map(to_metadata_cache)
        .fetch_one(executor)
        .await
        .map_err(|e| DbError::Query(e.to_string()))
}

#[async_trait]
impl SitesMetadataRepoTrait for SitesMetadataRepo {
    async fn get_db_conn(&self) -> Result<SqlitePoolConnection, Error> {
        return self.metadata_db_pool.acquire().await;
    }

    async fn start_transaction(&self) -> Result<Transaction<'_, Sqlite>, Error> {
        let transaction = self.metadata_db_pool.begin().await?;
        Ok(transaction)
    }

    async fn get_site_metadata(&self, site_id: &str) -> Result<SiteMetadataEntity, Error> {
        let site: SiteMetadataEntity = sqlx::query(
            r#"
        SELECT s.id, s.location, s.owner_id, s.owner_email, s.site_type, s.disabled, s.custom_data_usage,
            GROUP_CONCAT(d.domain || '|' || d.verified) as domains
        FROM sites s
        LEFT OUTER JOIN domains d ON d.site_id = s.id
        WHERE s.id = ?1
    "#,
        )
        .bind(site_id)
        .try_map(row_to_site_metadata)
        .fetch_one(&mut *self.get_db_conn().await?)
        .await?;
        Ok(site)
    }

    async fn list_sites(&self) -> Result<Vec<SiteMetadataEntity>, Error> {
        let sites: Vec<SiteMetadataEntity> = sqlx::query(
            r#"
        SELECT s.id, s.location, s.owner_id, s.owner_email, s.site_type, s.disabled, s.custom_data_usage,
            GROUP_CONCAT(d.domain || '|' || d.verified) as domains
        FROM sites s
        LEFT OUTER JOIN domains d ON d.site_id = s.id
        GROUP BY s.id
    "#,
        )
        .try_map(row_to_site_metadata)
        .fetch_all(&mut *self.get_db_conn().await?)
        .await?;
        Ok(sites)
    }

    async fn create_site(&self, dto: CreateSiteMetadataDto) -> Result<String, Error> {
        let id = dto.site_id;
        let base_path = "site-api/db/sites";
        let db_location = format!("{}/site_{}.db", base_path, id);

        let site_id = sqlx::query_scalar(
            r#"
          INSERT INTO sites(id, location, owner_id, owner_email, site_type)
          VALUES (?1, ?2, ?3, ?4, ?5)
          RETURNING id
        "#,
        )
        .bind(&id)
        .bind(db_location)
        .bind(dto.owner_id)
        .bind(dto.owner_email)
        .bind(dto.site_type.to_string())
        .fetch_one(&mut *self.get_db_conn().await?)
        .await?;

        // Start an sqlx transaction
        let mut tx = self.start_transaction().await?;

        // Create domain entries
        self.set_site_domains(&mut tx, &id, &dto.domains).await?;

        // Commit the transaction
        tx.commit().await?;

        Ok(site_id)
    }

    async fn update_site_metadata_with_tx(
        &self,
        tx: &mut Transaction<'_, Sqlite>,
        id: &str,
        dto: &UpdateSiteMetadataEntity,
    ) -> Result<SiteMetadataResult, DbError> {
        let query = QueryBuilder::new("UPDATE sites SET");
        let count = 0;

        let (query, count) = append_comma(query, "site_type", dto.site_type, count);
        let (query, count) = append_comma(query, "owner_email", dto.owner_email.clone(), count);
        let (query, count) = append_comma(query, "owner_id", dto.owner_id.clone(), count);
        let (query, count) = append_comma(query, "disabled", dto.disabled, count);
        let (mut query, count) =
            append_comma(query, "custom_data_usage", dto.custom_data_usage, count);

        if count == 0 {
            return Err(DbError::NoUpdate);
        }

        query.push(" WHERE id = ");
        query.push_bind(id);
        query.push(" RETURNING *");

        update_metadata_helper(tx.as_mut(), query).await
    }

    async fn update_site_metadata(
        &self,
        id: &str,
        dto: &UpdateSiteMetadataEntity,
    ) -> Result<SiteMetadataResult, DbError> {
        let mut tx = self.start_transaction().await?;
        let result = self.update_site_metadata_with_tx(&mut tx, id, dto).await;
        tx.commit().await?;
        result
    }

    async fn delete_site(&self, id: &str) -> Result<(), Error> {
        sqlx::query(
            r#"
            DELETE FROM sites WHERE id = ?
        "#,
        )
        .bind(id)
        .execute(&mut *self.get_db_conn().await?)
        .await?;

        Ok(())
    }

    async fn set_site_domains(
        &self,
        tx: &mut Transaction<'_, Sqlite>,
        id: &str,
        domains: &[CustomDomainRelationEntity],
    ) -> Result<(), Error> {
        sqlx::query(
            r#"
            DELETE FROM domains WHERE site_id = ?
        "#,
        )
        .bind(id)
        .execute(tx.as_mut())
        .await?;

        let mut query: QueryBuilder<Sqlite> =
            QueryBuilder::new("INSERT INTO domains ( domain, verified, site_id )  VALUES ");
        let mut domain_it = domains.iter().peekable();
        while let Some(domain) = domain_it.next() {
            query.push("(");
            query.push_bind(domain.domain.clone());
            query.push(", ");
            query.push_bind(domain.verified);
            query.push(", ");
            query.push_bind(id);
            if domain_it.peek().is_none() {
                query.push(")");
            } else {
                query.push("),");
            }
        }
        query.build().execute(tx.as_mut()).await?;

        Ok(())
    }

    async fn get_site_id_by_hostname(&self, hostname: &str) -> Result<String, Error> {
        let result: (String,) = sqlx::query_as(
            r#"
            SELECT site_id FROM domains WHERE domain = ?
        "#,
        )
        .bind(hostname)
        .fetch_one(&mut *self.get_db_conn().await?)
        .await?;

        let (id,) = result;
        Ok(id)
    }

    async fn maintenance_status(&self) -> Result<MaintenanceStatus, Error> {
        sqlx::query_scalar("SELECT status FROM maintenance WHERE id = 1")
            .fetch_one(&self.metadata_db_pool)
            .await
    }

    async fn set_maintenance_status(&self, status: MaintenanceStatus) -> Result<(), Error> {
        sqlx::query("UPDATE maintenance SET status = ? WHERE id = 1")
            .bind(status)
            .execute(&self.metadata_db_pool)
            .await?;
        Ok(())
    }

    async fn reset(&self) -> Result<(), Error> {
        let tables = [
            "_sqlx_migrations",
            "backups",
            "domains",
            "sites",
            "site_usage",
        ];

        for table in tables.iter() {
            sqlx::query(AssertSqlSafe(format!(r#"DROP TABLE {}"#, table)))
                .execute(&mut *self.get_db_conn().await?)
                .await?;
        }

        sqlx::migrate!("./db/metadata/migrations")
            .run(&self.metadata_db_pool)
            .await?;

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn maintenance_survives_reopening_the_database() {
        let path = std::env::temp_dir().join(format!("{}.db", uuid::Uuid::new_v4()));
        let options = sqlx::sqlite::SqliteConnectOptions::new()
            .filename(&path)
            .create_if_missing(true);
        for expected in [MaintenanceStatus::None, MaintenanceStatus::Shutdown] {
            let pool = SqlitePool::connect_with(options.clone()).await.unwrap();
            sqlx::migrate!("./db/metadata/migrations")
                .run(&pool)
                .await
                .unwrap();
            let repo = SitesMetadataRepo {
                metadata_db_pool: pool,
            };
            assert_eq!(repo.maintenance_status().await.unwrap(), expected);
            repo.set_maintenance_status(MaintenanceStatus::Shutdown)
                .await
                .unwrap();
            repo.metadata_db_pool.close().await;
        }
        std::fs::remove_file(path).unwrap();
    }
}
