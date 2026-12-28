import { IEditTableColumn } from './i-edit-column'

export const verifyColumn = (info: IEditTableColumn): string | undefined => {
  if (info.name.length < 1 || info.name.length > 50) {
    return 'errors.column_name'
  } else if ((info.default?.length ?? 0) > 50) {
    return 'errors.column_default'
  }
  const { MinLength, MaxLength } = info.validators
  for (const limit of [MinLength, MaxLength]) {
    if (
      limit &&
      (!/^\d+$/.test(limit.parameter ?? '') || Number(limit.parameter) > 2147483647)
    ) {
      return 'errors.column_param'
    }
  }
  if (Number(MinLength?.parameter) > Number(MaxLength?.parameter)) {
    return 'errors.min_max'
  }
  return undefined
}
