export interface IRoute {
  name: string
  label: string
  labelClass?: string
  // oxlint-disable-next-line typescript/no-explicit-any
  props?: Record<string, any>
  replace?: boolean
}
