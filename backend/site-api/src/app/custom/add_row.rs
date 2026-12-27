use lib_shared_site_api::error::{api_error::ApiError, helpers::check_bad_form};
use lib_shared_types::dto::custom_data::add_row_dto::{AddRow, AddRowResponse};
use serde_json::Value;
use validator::Validate;

use crate::api_context::ApiContext;

use super::{
    custom_data::parse_request_data,
    helpers::{
        map_custom_table_err, parse_event_info, validate_column_names,
        validate_custom_data_allowance, validate_table_name,
    },
    trigger_table_events::trigger_row_events,
    validate_row_data::validate_row_data,
};

/*
{
  "action": "AddRow",
  "data": {
    "table_name": "contact_form",
    "row": {
      "name": "John",
      "message": "Hello there!",
      "email": "john_test@abc.com"
    }
  }
}
*/
pub async fn add_row(
    context: &ApiContext,
    site_id: &str,
    data: Value,
    public: bool,
) -> Result<AddRowResponse, ApiError> {
    let dto: AddRow = parse_request_data(data)?;
    check_bad_form(dto.validate())?;
    validate_table_name(&dto.table_name)?;
    validate_column_names(dto.row.keys())?;

    let table = super::access::row_table(context, site_id, &dto.table_name, public).await?;
    if public {
        super::access::check_fields(&table.public_access.add, &dto.row)?;
    }

    // Check if site's custom_data_allowance is already exceeded
    validate_custom_data_allowance(context, site_id).await?;

    // Validate data by checking columns in custom_data_info
    validate_row_data(context, site_id, &table, None, &dto.row).await?;

    // Save row to database
    let mut row = context
        .custom_data_repo
        .add_row(site_id, dto)
        .await
        .map_err(map_custom_table_err)?;
    let id = row
        .get("id")
        .map(|id| id.to_string())
        .unwrap_or("error".to_string());

    // Trigger AddRow table events
    let events = parse_event_info(&table.events)?;
    if let Some(edit) = table.public_access.update {
        row.remove(&edit.code_column);
    }
    let triggered = trigger_row_events(context, &table.name, events, None, &row).await;

    Ok(AddRowResponse {
        id,
        events: triggered,
    })
}
