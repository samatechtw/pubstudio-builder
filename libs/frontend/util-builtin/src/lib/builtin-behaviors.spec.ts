import { describe, expect, it } from 'vitest'
import { ComponentArgPrimitive } from '@pubstudio/shared/type-site'
import { builtinBehaviors } from './builtin-behaviors'

describe('builtin behavior arguments', () => {
  it('uses component pickers for component IDs', () => {
    for (const behavior of Object.values(builtinBehaviors)) {
      for (const arg of Object.values(behavior.args ?? {})) {
        if (arg.name === 'id' || arg.name.endsWith('Id')) {
          expect(arg.type, `${behavior.name}.${arg.name}`).toBe(
            ComponentArgPrimitive.Component,
          )
        }
      }
    }
  })
})
