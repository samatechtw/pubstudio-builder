import { ICustomTableEvent, IPublicTableAccess } from './i-custom-table.view-model'

export interface IUpdateTableApiRequest {
  public_access?: IPublicTableAccess
  old_name: string
  new_name?: string
  events?: ICustomTableEvent[]
}
