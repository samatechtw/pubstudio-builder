use serde::{Deserialize, Serialize};

use crate::{
    constants::operation_floor, entity::site_api::site_entity::SiteEntity, shared::js_date::JsDate,
};

#[derive(Serialize, Deserialize)]
pub struct SiteViewModel {
    pub id: i64,
    pub name: String,
    pub version: String,
    pub context: String,
    pub defaults: String,
    pub editor: String,
    pub history: String,
    pub pages: String,
    #[serde(rename = "pageOrder")]
    pub page_order: String,
    pub created_at: JsDate,
    pub content_updated_at: i64,
    pub revision: i64,
    pub operation_floor: i64,
    pub updated_at: JsDate,
    pub published: bool,
    pub preview_id: Option<String>,
}

pub fn to_api_response(site_entity: SiteEntity) -> SiteViewModel {
    SiteViewModel {
        id: site_entity.id,
        name: site_entity.name,
        version: site_entity.version,
        context: site_entity.context,
        defaults: site_entity.defaults,
        history: site_entity.history,
        editor: site_entity.editor,
        pages: site_entity.pages,
        page_order: site_entity.page_order,
        created_at: JsDate {
            timestamp: site_entity.created_at,
        },
        content_updated_at: site_entity.content_updated_at,
        revision: site_entity.revision,
        operation_floor: operation_floor(site_entity.revision),
        updated_at: JsDate {
            timestamp: site_entity.updated_at,
        },
        published: site_entity.published,
        preview_id: site_entity.preview_id,
    }
}
