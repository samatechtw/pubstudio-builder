use crate::type_util::{REGEX_DATE, REGEX_SITE_NAME};
use serde::{Deserialize, Serialize};
use serde_json::{self, Value};
use validator::Validate;

#[derive(Serialize, Deserialize, Validate, Clone, Debug)]
#[serde(deny_unknown_fields)]
pub struct UpdateSiteDto {
    #[validate(regex(path = "*REGEX_SITE_NAME"))]
    pub name: Option<String>,
    pub version: Option<String>,
    pub context: Option<Value>,
    pub defaults: Option<Value>,
    pub editor: Option<Value>,
    pub history: Option<Value>,
    pub pages: Option<Value>,
    #[serde(rename = "pageOrder")]
    pub page_order: Option<Value>,
    pub disabled: Option<bool>,
    #[validate(regex(path = "*REGEX_DATE"))]
    pub update_key: Option<String>,
    pub base_revision: Option<i64>,
    pub enable_preview: Option<bool>,
}

pub struct UpdateSiteDtoWithContentUpdatedAt {
    pub dto: UpdateSiteDto,
    pub content_updated_at: Option<i64>,
}
