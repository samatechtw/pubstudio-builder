import {
  contactFormBehaviorId,
  mailingListBehaviorId,
} from '@pubstudio/frontend/util-ids'
import { linkedFormFields, usesField } from './public-access'

it('shows the mapped fields for each linked form, including optional names', () => {
  const form = (behaviorId: string, tableName: string, apiNameField = '') => ({
    events: {
      submit: {
        name: 'submit',
        behaviors: [
          {
            behaviorId,
            args: {
              tableName,
              apiEmailField: 'address',
              apiMessageField: 'body',
              apiNameField,
            },
          },
        ],
      },
    },
  })
  expect(
    linkedFormFields(
      {
        contact: form(contactFormBehaviorId, 'inbox', 'sender'),
        signup: form(mailingListBehaviorId, 'inbox'),
        other: form(mailingListBehaviorId, 'other', 'name'),
      },
      'inbox',
    ),
  ).toEqual([
    { form: 'contact', fields: ['address', 'body', 'sender'] },
    { form: 'mailing', fields: ['address'] },
  ])
})

it('counts the filter and private code as referenced fields', () => {
  const policy = {
    get: { by: 'slug', fields: ['title'] },
    update: { code_column: 'invite', fields: ['status'] },
  }
  for (const field of ['slug', 'title', 'invite', 'status']) {
    expect(usesField(policy, field)).toBe(true)
  }
  expect(usesField(policy, 'notes')).toBe(false)
})
