use serde::{Deserialize, Serialize};
use strum::{Display, EnumString};
use validator::{Validate, ValidationError, ValidationErrors};

use crate::dto::validate::validate_vec_item_lengths;

#[derive(Deserialize, Serialize, Debug, Clone)]
#[serde(deny_unknown_fields)]
#[serde(tag = "event_type")]
pub enum EventInfo {
    EmailRow {
        trigger: EventTrigger,
        options: EmailRowOptions,
    },
}

impl Validate for EventInfo {
    #[allow(unused_mut)]
    fn validate(&self) -> Result<(), ValidationErrors> {
        let mut errors = ValidationErrors::new();
        let mut result = if errors.is_empty() {
            Ok(())
        } else {
            Err(errors)
        };
        match self {
            #[allow(unused_variables)]
            EventInfo::EmailRow { trigger, options } => {
                ValidationErrors::merge(result, "EmailRow", options.validate())
            }
        }
    }
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Copy, EnumString, Display)]
pub enum EventType {
    EmailRow,
    // Add more events here
}

#[derive(Debug, Serialize, Deserialize, PartialEq, Clone, Copy, EnumString, Display)]
pub enum EventTrigger {
    AddRow,
    UpdateRow,
    // Add more event triggers here
}

pub const MAX_EMAIL_SUBJECT: u64 = 200;
pub const MAX_EMAIL_BODY: u64 = 10000;

fn validate_email_row_options(data: &EmailRowOptions) -> Result<(), ValidationError> {
    validate_vec_item_lengths(&data.recipients, 0, 100)
}

#[derive(Deserialize, Serialize, Validate, Debug, Clone)]
#[serde(deny_unknown_fields)]
#[validate(schema(function = "validate_email_row_options", skip_on_field_errors = false))]
pub struct EmailRowOptions {
    #[validate(length(min = 1, max = 10))]
    pub recipients: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[validate(length(max = "MAX_EMAIL_SUBJECT"))]
    pub subject: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[validate(length(max = "MAX_EMAIL_BODY"))]
    pub body: Option<String>,
}
