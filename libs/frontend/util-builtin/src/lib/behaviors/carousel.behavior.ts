import type { IResolvedBehavior } from '@pubstudio/shared/type-site'
import { behaviorCode } from './behavior-code'

const carousel: IResolvedBehavior = (helpers, { site, component, event }, args) => {
  const root = document.getElementById(component.id)
  const track = root?.querySelector(':scope > [data-ps-part="carousel-track"]')
  if (!root || !track?.childElementCount) {
    return
  }
  const button =
    event?.target instanceof Element
      ? event.target.closest(
          '[data-ps-part="carousel-prev"], [data-ps-part="carousel-next"]',
        )
      : undefined
  if (event && button?.parentElement !== root) {
    return
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (
    args.autoplay &&
    (reduced || root.matches(':hover') || track.matches(':focus-within'))
  ) {
    return
  }

  const slides = Array.from(track.children) as HTMLElement[]
  const current = slides.findIndex((slide) => slide.dataset.carouselActive === 'true')
  const step = button?.getAttribute('data-ps-part') === 'carousel-prev' ? -1 : 1
  const next = current < 0 ? 0 : (current + step + slides.length) % slides.length
  if (current === next) {
    return
  }
  const source =
    component.customSourceId && helpers.getComponent(site, component.customSourceId)
  const transition =
    helpers.getInput(component, 'transition') ??
    (source && helpers.getInput(source, 'transition'))

  slides.forEach((slide, i) => {
    const active = i === next
    slide.style.gridArea = '1 / 1'
    slide.dataset.carouselActive = String(active)
    slide.inert = !active
    slide.style.visibility = active ? 'visible' : 'hidden'
    slide
      .getAnimations?.()
      .find((a) => a.id === 'carousel')
      ?.cancel()
    if (current < 0 || reduced || (!active && i !== current)) {
      return
    }
    const frames: PropertyIndexedKeyframes =
      transition === 'fade'
        ? { opacity: [0, 1] }
        : { translate: [(active ? step : -step) * 100 + '%', '0%'] }
    slide.animate(
      { ...frames, visibility: ['visible', 'visible'] },
      {
        id: 'carousel',
        duration: 350,
        easing: 'ease-in-out',
        direction: active ? 'normal' : 'reverse',
      },
    )
  })
}

export default behaviorCode(carousel)
