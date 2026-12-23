use lib_shared_site_api::error::{api_error::ApiError, helpers::check_bad_form};
use lib_shared_types::dto::custom_data::{get_row_query::GetRowQuery, CustomDataRow};
use serde_json::Value;
use validator::Validate;

use crate::api_context::ApiContext;

use super::{
    custom_data::parse_request_data,
    helpers::{validate_column_name, validate_table_name},
};

/*
{
  "action": "GetRow",
  "data": {
    "table_name": "contact_form",
    "filters": {
      "field_eq": { "field": "name", "value": "May" }
    }
  }
}
*/
pub async fn get_row(
    context: &ApiContext,
    site_id: &String,
    data: Value,
    public: bool,
) -> Result<Option<CustomDataRow>, ApiError> {
    let query: GetRowQuery = parse_request_data(data)?;
    check_bad_form(query.validate())?;
    validate_table_name(&query.table_name)?;
    if let Some(filters) = query.filters.clone() {
        if let Some(field_eq) = filters.field_eq {
            validate_column_name(&field_eq.field)?;
        }
    }

    let lookup = if public {
        let policy = super::access::row_table(context, site_id, &query.table_name, public)
            .await?
            .public_access;
        let lookup = policy.get.ok_or_else(ApiError::forbidden)?;
        let filter = query.filters.as_ref().and_then(|f| f.field_eq.as_ref());
        if filter.is_none_or(|f| f.field != lookup.by) {
            return Err(ApiError::forbidden());
        }
        Some(lookup)
    } else {
        None
    };

    let mut rows = context
        .custom_data_repo
        .get_row(site_id, query)
        .await
        .map_err(|e| ApiError::internal_error().message(e))?;

    if let (Some(row), Some(lookup)) = (&mut rows, lookup) {
        row.retain(|field, _| lookup.fields.contains(field));
    }
    Ok(rows)
}
