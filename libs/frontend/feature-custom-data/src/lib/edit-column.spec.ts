import { ICustomTableColumn } from '@pubstudio/shared/type-api-site-custom-data'
import { columnChange, columnDraft, columnFromDraft } from './edit-column'
import { verifyColumn } from './verify-column'

const column: ICustomTableColumn = {
  name: 'contact',
  default: 'unknown',
  data_type: 'TEXT',
  validation_rules: [{ rule_type: 'Required' }, { rule_type: 'MinLength', parameter: 2 }],
}

it('changes just a length limit without mutating the original', () => {
  const draft = columnDraft(column)
  draft.validators.MinLength!.parameter = '5'
  expect(column.validation_rules[1].parameter).toBe(2)
  expect(columnChange(column, columnFromDraft(draft))).toEqual({
    oldName: 'contact',
    newInfo: {
      data_type: 'TEXT',
      validation_rules: [
        { rule_type: 'Required' },
        { rule_type: 'MinLength', parameter: 5 },
      ],
    },
  })
})

it('ignores rule order and sends only the name for a rename', () => {
  const draft = columnDraft(column)
  delete draft.validators.Required
  draft.validators.Required = { rule_type: 'Required' }
  expect(columnChange(column, columnFromDraft(draft))).toBeUndefined()
  draft.name = 'address'
  expect(columnChange(column, columnFromDraft(draft))).toEqual({
    oldName: 'contact',
    newName: 'address',
  })
})

it.each([undefined, '', '-1', '1.5', '2abc', '2147483648'])(
  'rejects an invalid length limit %s',
  (parameter) => {
    const draft = columnDraft(column)
    draft.validators.MaxLength = { rule_type: 'MaxLength', parameter }
    expect(verifyColumn(draft)).toBe('errors.column_param')
  },
)

it('compares both limits including zero and allows an exact length', () => {
  const draft = columnDraft(column)
  draft.validators.MaxLength = { rule_type: 'MaxLength', parameter: '0' }
  expect(verifyColumn(draft)).toBe('errors.min_max')
  draft.validators.MinLength!.parameter = '0'
  expect(verifyColumn(draft)).toBeUndefined()
  expect(columnFromDraft(draft).validation_rules).toContainEqual({
    rule_type: 'MaxLength',
    parameter: 0,
  })
})
