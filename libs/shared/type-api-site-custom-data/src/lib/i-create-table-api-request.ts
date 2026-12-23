import {
  ICustomTableColumn,
  ICustomTableEvent,
  IPublicTableAccess,
} from './i-custom-table.view-model'

export interface ICreateTableApiRequest {
  public_access?: IPublicTableAccess
  table_name: string
  columns: Record<string, ICustomTableColumn>
  events: ICustomTableEvent[]
}
