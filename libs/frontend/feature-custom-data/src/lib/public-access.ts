import {
  contactFormBehaviorId,
  mailingListBehaviorId,
} from '@pubstudio/frontend/util-ids'
import { IPublicTableAccess } from '@pubstudio/shared/type-api-site-custom-data'
import { IComponent } from '@pubstudio/shared/type-site'

export const usesField = ({ add, get, update }: IPublicTableAccess, field: string) =>
  add?.includes(field) ||
  get?.by === field ||
  get?.fields.includes(field) ||
  update?.code_column === field ||
  !!update?.fields.includes(field)

export const linkedFormFields = (
  components: Record<string, Pick<IComponent, 'events'>>,
  table: string,
) => {
  const forms = { contact: new Set<string>(), mailing: new Set<string>() }
  for (const component of Object.values(components)) {
    for (const { behaviorId, args } of component.events?.submit?.behaviors ?? []) {
      if (args?.tableName !== table) {
        continue
      }
      const contact = behaviorId === contactFormBehaviorId
      if (!contact && behaviorId !== mailingListBehaviorId) {
        continue
      }
      const fields = contact ? forms.contact : forms.mailing
      const { apiEmailField, apiMessageField, apiNameField } = args
      for (const field of [apiEmailField, contact && apiMessageField, apiNameField]) {
        if (typeof field === 'string' && field) {
          fields.add(field)
        }
      }
    }
  }
  return Object.entries(forms)
    .filter(([, fields]) => fields.size)
    .map(([form, fields]) => ({ form, fields: [...fields] }))
}
