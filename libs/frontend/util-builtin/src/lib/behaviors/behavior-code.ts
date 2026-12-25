import type { IResolvedBehavior } from '@pubstudio/shared/type-site'

/** Store a self-contained function in the same editable format as user behaviors. */
export const behaviorCode = (run: IResolvedBehavior): string =>
  `return (${run})(helpers, behaviorContext, args)`
