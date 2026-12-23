import {
  IUseRender,
  IUseRenderOptions,
  useRender,
} from '@pubstudio/frontend/feature-render'
import {
  IUseRenderBuilderHelper,
  useRenderBuilderHelper,
} from '@pubstudio/frontend/feature-render-helpers'

export const useRenderPreview = (
  options: IUseRenderOptions,
): IUseRender & IUseRenderBuilderHelper => {
  return {
    ...useRender(options),
    ...useRenderBuilderHelper(options),
  }
}
