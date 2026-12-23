use crate::dto::custom_data::public_access::PublicAccess;
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Deserialize, Serialize, Debug)]
pub struct CustomDataInfoEntity {
    pub public_access: PublicAccess,
    pub id: u32,
    pub name: String,
    pub columns: Value,
    pub events: Value,
}

#[derive(Debug)]
pub struct CustomDataInfoEntityList {
    pub total: i64,
    pub results: Vec<CustomDataInfoEntity>,
}
