import {
  contactFormBehavior,
  mailingListBehavior,
} from '@pubstudio/frontend/util-builtin'
import {
  behaviorHelpers,
  resolveBehaviorFunction,
} from '@pubstudio/frontend/util-resolve'
import { deserializeSite } from '@pubstudio/frontend/util-site-deserialize'
import { mockSerializedSite } from '@pubstudio/frontend/util-test-mock'
import { ISite, Tag } from '@pubstudio/shared/type-site'
import { computeAttrsInputsMixins } from './compute-attrs-inputs-mixins'

describe.each([contactFormBehavior, mailingListBehavior])('$name', (behavior) => {
  it('disables submit while pending and accepts a retry after rejection', async () => {
    const site = deserializeSite(JSON.stringify(mockSerializedSite)) as ISite
    const component = site.pages[site.defaults.homePage].root
    const button = { ...component, tag: Tag.Button, children: [] }
    component.children = [button]
    const addRow = vi
      .fn()
      .mockRejectedValueOnce(new Error('Try again'))
      .mockResolvedValue(undefined)
    const helpers = {
      ...behaviorHelpers,
      addRow,
      setError: vi.fn(),
      getValue: () => 'test',
    }
    const submit = () =>
      resolveBehaviorFunction(behavior)?.(
        helpers,
        { site, component },
        {
          tableName: 'inbox',
          emailId: 'email',
          messageId: 'message',
          errorId: 'error',
          apiEmailField: 'email',
          apiMessageField: 'message',
        },
      )
    const disabled = () =>
      computeAttrsInputsMixins(site.context, button, { renderMode: 'release' }).attrs
        .disabled
    submit()
    submit()
    expect(disabled()).toBe(true)
    expect(addRow).toHaveBeenCalledTimes(1)
    await Promise.resolve()
    expect(helpers.setError).toHaveBeenCalledOnce()
    expect(disabled()).toBeFalsy()
    submit()
    await Promise.resolve()
    expect(addRow).toHaveBeenCalledTimes(2)
    expect(disabled()).toBeFalsy()
    expect(!!button.state?.hide).toBe(behavior === contactFormBehavior)
  })
})
