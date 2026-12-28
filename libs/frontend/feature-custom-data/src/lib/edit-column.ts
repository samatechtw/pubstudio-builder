import { makeColumnInfo } from '@pubstudio/frontend/util-custom-data'
import { ICustomTableColumn } from '@pubstudio/shared/type-api-site-custom-data'
import { IEditColumn, IEditTableColumn } from './i-edit-column'

export const columnDraft = (column?: ICustomTableColumn): IEditTableColumn => {
  const validators: IEditTableColumn['validators'] = {}
  for (const { rule_type, parameter } of column?.validation_rules ?? []) {
    validators[rule_type] = { rule_type, parameter: parameter?.toString() }
  }
  return {
    name: column?.name ?? '',
    default: column?.default ?? '',
    data_type: column?.data_type ?? 'TEXT',
    validators,
  }
}

export const columnFromDraft = ({ validators, ...column }: IEditTableColumn) =>
  makeColumnInfo({
    ...column,
    validation_rules: Object.values(validators).map(({ rule_type, parameter }) => ({
      rule_type,
      parameter: parameter === undefined ? undefined : Number(parameter),
    })),
  })

export const columnChange = (
  original: ICustomTableColumn,
  edited: ICustomTableColumn,
): IEditColumn | undefined => {
  const change: IEditColumn = { oldName: original.name }
  if (edited.name !== original.name) {
    change.newName = edited.name
  }
  const { data_type, validation_rules } = edited
  const unchanged =
    validation_rules.length === original.validation_rules.length &&
    validation_rules.every(({ rule_type, parameter }) =>
      original.validation_rules.some(
        (rule) =>
          rule.rule_type === rule_type && (rule.parameter ?? undefined) === parameter,
      ),
    )
  if (!unchanged) {
    change.newInfo = { data_type, validation_rules }
  }
  return change.newName || change.newInfo ? change : undefined
}
