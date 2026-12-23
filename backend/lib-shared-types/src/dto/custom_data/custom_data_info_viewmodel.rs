use serde::{Deserialize, Serialize};

use crate::entity::site_api::site_custom_data_info_entity::CustomDataInfoEntity;

#[derive(Deserialize, Serialize)]
pub struct CustomDataInfoViewModel {
    pub public_access: super::public_access::PublicAccess,
    pub id: String,
    pub name: String,
    pub columns: serde_json::Value,
    pub events: serde_json::Value,
}

pub fn to_api_response(entity: CustomDataInfoEntity) -> CustomDataInfoViewModel {
    return CustomDataInfoViewModel {
        public_access: entity.public_access,
        id: entity.id.to_string(),
        name: entity.name,
        columns: entity.columns,
        events: entity.events,
    };
}
