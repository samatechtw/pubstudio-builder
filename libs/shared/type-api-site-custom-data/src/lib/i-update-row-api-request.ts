export interface IUpdateRowApiRequest {
  table_name: string
  edit_code?: string
  row_id: number
  new_row: Record<string, string>
}
