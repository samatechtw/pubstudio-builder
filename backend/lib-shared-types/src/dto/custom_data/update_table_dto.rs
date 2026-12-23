use serde::Deserialize;
use validator::Validate;

use super::{custom_event_dto::EventInfo, public_access::PublicAccess};

#[derive(Deserialize, Validate)]
#[serde(deny_unknown_fields)]
pub struct UpdateTable {
    pub public_access: Option<PublicAccess>,
    pub old_name: String,
    pub new_name: Option<String>,
    #[validate(nested)]
    pub events: Option<Vec<EventInfo>>,
}
