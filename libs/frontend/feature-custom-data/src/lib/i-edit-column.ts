import {
  ICustomTableColumn,
  ICustomTableColumnRule,
  ICustomTableColumnRuleType,
  IModifyColumnApiRequest,
} from '@pubstudio/shared/type-api-site-custom-data'

export interface IEditColumn {
  oldName: string
  newName?: string
  newInfo?: IModifyColumnApiRequest['new_column_info']
}

export type IColumnChange = IEditColumn | { remove: string }

export interface IEditTableColumnRule extends Omit<ICustomTableColumnRule, 'parameter'> {
  parameter?: string
}

export interface IEditTableColumn extends Omit<ICustomTableColumn, 'validation_rules'> {
  validators: { [key in ICustomTableColumnRuleType]?: IEditTableColumnRule }
}
