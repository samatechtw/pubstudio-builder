use std::collections::HashMap;

use lib_shared_site_api::error::api_error::ApiError;
use lib_shared_types::dto::custom_data::{
    create_table_dto::ColumnInfo, public_access::PublicAccess,
};

use crate::api_context::ApiContext;
use lib_shared_types::entity::site_api::site_custom_data_info_entity::CustomDataInfoEntity;

pub fn validate_policy(
    policy: &PublicAccess,
    columns: &HashMap<String, ColumnInfo>,
) -> Result<(), ApiError> {
    let valid = |field: &String| columns.contains_key(field) && !field.eq_ignore_ascii_case("id");
    let invalid = || ApiError::bad_request().message("Invalid public access fields");
    if !policy.add.iter().all(valid) {
        return Err(invalid());
    }
    if let Some(get) = &policy.get {
        if !valid(&get.by) || get.fields.is_empty() || !get.fields.iter().all(valid) {
            return Err(invalid());
        }
    }
    if let Some(edit) = &policy.update {
        let code = &edit.code_column;
        if !policy.add.is_empty()
            || !valid(code)
            || columns[code].default.is_some()
            || edit.fields.is_empty()
            || !edit.fields.iter().all(valid)
            || edit.fields.contains(code)
            || policy
                .get
                .as_ref()
                .is_some_and(|get| &get.by == code || get.fields.contains(code))
        {
            return Err(invalid());
        }
    }
    Ok(())
}

pub async fn row_table(
    context: &ApiContext,
    site_id: &str,
    name: &str,
    public: bool,
) -> Result<CustomDataInfoEntity, ApiError> {
    context
        .custom_data_info_repo
        .get_table(site_id, name)
        .await
        .map_err(|e| {
            if public {
                ApiError::forbidden()
            } else {
                super::helpers::map_custom_table_err(e)
            }
        })
}

pub fn check_fields(fields: &[String], row: &HashMap<String, String>) -> Result<(), ApiError> {
    if row.is_empty() || !row.keys().all(|field| fields.contains(field)) {
        return Err(ApiError::forbidden());
    }
    Ok(())
}
