import { makeSetComponentCustomStyle } from '@pubstudio/frontend/util-command-data'
import { ICommand } from '@pubstudio/shared/type-command'
import { makeEventCommand } from './command-helpers'
import {
  downloadImageBehaviorId,
  hideLightboxBehaviorId,
  lightboxImageLoadBehaviorId,
  showLightboxBehaviorId,
  updateNavIndexId,
} from '@pubstudio/frontend/util-ids'
import {
  ComponentEventType,
  Css,
  IComponentEvent,
  ISite,
  IComponent,
  Keys,
} from '@pubstudio/shared/type-site'

// Event arguments reference ids allocated by AddComponent. Apply each command before
// requesting the next so shared behaviors are only installed once.
export function* lightboxCommands(
  site: ISite,
  galleryWrap: IComponent,
): Generator<ICommand> {
  const lightbox = galleryWrap?.children?.[0]
  const lightboxTop = lightbox?.children?.[0]?.children?.[0]
  const lightboxId = lightbox?.id
  const lightboxImageWrap = lightbox?.children?.[0]?.children?.[1]
  const loaderId = lightboxImageWrap?.children?.[3]?.id
  // Show lightbox on image click
  const imageGrid = galleryWrap?.children?.[1]
  const imageWraps = imageGrid?.children ?? []
  for (let i = 0; i < imageWraps.length; i += 1) {
    const image = imageWraps[i]
    const imageClick: IComponentEvent = {
      name: ComponentEventType.Click,
      behaviors: [
        {
          behaviorId: showLightboxBehaviorId,
          args: { lightboxId, imageIndex: i, loaderId },
        },
      ],
    }
    yield makeEventCommand(site, image, imageClick)
  }
  const breakpointId = Object.values(site.context.breakpoints)
    .filter((bp) => bp.maxWidth !== undefined && bp.maxWidth < 600)
    .sort((a, b) => Number(b.maxWidth) - Number(a.maxWidth))[0]?.id
  if (breakpointId && imageGrid) {
    const gridResponsiveStyle = makeSetComponentCustomStyle(
      imageGrid,
      breakpointId,
      Css.GridTemplateColumns,
      'repeat(2, 1fr)',
    )
    yield gridResponsiveStyle
  }
  const download = lightboxTop?.children?.[0]
  const lightboxImage = lightboxImageWrap?.children?.[1]
  const lightboxPrev = lightboxImageWrap?.children?.[0]
  const lightboxNext = lightboxImageWrap?.children?.[2]
  const lightboxLoader = lightboxImageWrap?.children?.[3]
  if (lightboxImage) {
    const loadEvent: IComponentEvent = {
      name: ComponentEventType.Load,
      behaviors: [
        {
          behaviorId: lightboxImageLoadBehaviorId,
          args: { loaderId: lightboxLoader?.id },
        },
      ],
    }
    yield makeEventCommand(site, lightboxImage, loadEvent)
  }
  if (lightboxPrev) {
    const prevEvent: IComponentEvent = {
      name: ComponentEventType.Click,
      behaviors: [
        {
          behaviorId: updateNavIndexId,
          args: { navDataId: lightboxId, increment: -1 },
        },
      ],
    }
    yield makeEventCommand(site, lightboxPrev, prevEvent)
  }
  if (lightboxNext) {
    const nextEvent: IComponentEvent = {
      name: ComponentEventType.Click,
      behaviors: [
        { behaviorId: updateNavIndexId, args: { navDataId: lightboxId, increment: 1 } },
      ],
    }
    yield makeEventCommand(site, lightboxNext, nextEvent)
  }

  if (download) {
    const downloadImage: IComponentEvent = {
      name: ComponentEventType.Click,
      behaviors: [
        { behaviorId: downloadImageBehaviorId, args: { imageId: lightboxImage?.id } },
      ],
    }
    yield makeEventCommand(site, download, downloadImage)
  }
  const hideLightbox: IComponentEvent = {
    name: ComponentEventType.Click,
    behaviors: [{ behaviorId: hideLightboxBehaviorId, args: { lightboxId } }],
  }
  if (lightbox) {
    const keyEvent: IComponentEvent = {
      name: ComponentEventType.Keydown,
      behaviors: [
        {
          behaviorId: updateNavIndexId,
          args: { navDataId: lightboxId, increment: -1, onKey: Keys.ArrowLeft },
        },
        {
          behaviorId: updateNavIndexId,
          args: { navDataId: lightboxId, increment: 1, onKey: Keys.ArrowRight },
        },
        {
          behaviorId: hideLightboxBehaviorId,
          args: { lightboxId, onKey: Keys.Escape },
        },
      ],
    }
    yield makeEventCommand(site, lightbox, hideLightbox)
    yield makeEventCommand(site, lightbox, keyEvent)
  }
  const escape = lightboxTop?.children?.[1]
  if (escape) {
    yield makeEventCommand(site, escape, hideLightbox)
  }
}
