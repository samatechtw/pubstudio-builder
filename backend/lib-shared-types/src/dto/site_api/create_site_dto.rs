use crate::{
    shared::site::SiteType,
    type_util::{REGEX_SITE_NAME, REGEX_UUID},
};
use serde::{Deserialize, Serialize};
use serde_json::{self, Value};
use validator::Validate;

use super::site_metadata_viewmodel::CustomDomainViewModel;

#[derive(Debug, Clone, Deserialize, Serialize, Validate)]
#[serde(deny_unknown_fields)]
pub struct CreateSiteDto {
    #[validate(regex(path = "*REGEX_UUID"))]
    pub id: String,
    #[validate(regex(path = "*REGEX_UUID"))]
    pub owner_id: String,
    #[validate(email)]
    pub owner_email: String,
    #[validate(regex(path = "*REGEX_SITE_NAME"))]
    pub name: String,
    pub version: String,
    pub context: Value,
    pub defaults: Value,
    pub editor: Value,
    pub history: Value,
    pub pages: Value,
    #[serde(rename = "pageOrder")]
    pub page_order: Value,
    pub published: bool,
    pub domains: Vec<CustomDomainViewModel>,
    pub site_type: SiteType,
}

#[derive(Serialize)]
pub struct CreateSiteResponse {
    pub id: String,
}
