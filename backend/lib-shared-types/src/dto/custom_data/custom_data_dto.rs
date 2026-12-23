use serde::{Deserialize, Serialize};
use serde_json::Value;
use strum::{Display, EnumString};
use validator::Validate;

#[derive(Deserialize, Validate)]
#[serde(deny_unknown_fields)]
pub struct CustomDataDto {
    pub action: Action,
    pub data: Value,
}

#[derive(
    Debug, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, EnumString, Display, sqlx::Type,
)]
pub enum Action {
    CreateTable,
    UpdateTable,
    ListTables,
    AddColumn,
    RemoveColumn,
    ModifyColumn,
    AddRow,
    RemoveRow,
    UpdateRow,
    ListRows,
    GetRow,
    DeleteTable,
}
