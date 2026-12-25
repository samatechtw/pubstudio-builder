import {
  carouselBehaviorId,
  carouselControlStyleId,
  imageCarouselId,
  tempChildId,
} from '@pubstudio/frontend/util-ids'
import {
  ComponentArgPrimitive,
  IBehavior,
  IComponent,
  IStyle,
  Tag,
} from '@pubstudio/shared/type-site'
import { makeImage } from './builtin-image'
import { defaultStyle, makeInput } from './helpers'

export const carouselControlStyle: IStyle = {
  id: carouselControlStyleId,
  name: 'CarouselControl',
  breakpoints: defaultStyle({
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: '40px',
    height: '40px',
    padding: '0',
    border: 'none',
    'border-radius': '50%',
    'background-color': 'rgba(15, 23, 42, 0.75)',
    color: '#fff',
    'font-size': '28px',
    'line-height': '36px',
    cursor: 'pointer',
    'z-index': '1',
  }),
}

const control = (previous: boolean): IComponent => ({
  id: tempChildId,
  name: previous ? 'PreviousSlide' : 'NextSlide',
  tag: Tag.Button,
  content: previous ? '‹' : '›',
  inputs: {
    type: makeInput('type', 'button'),
    'aria-label': makeInput('aria-label', previous ? 'Previous slide' : 'Next slide'),
    'data-carousel-step': makeInput('data-carousel-step', previous ? '-1' : '1'),
  },
  style: {
    custom: defaultStyle(previous ? { left: '12px' } : { right: '12px' }),
    mixins: [carouselControlStyleId],
  },
})

const slide = (file: string): IComponent => {
  const image = makeImage('https://web.pubstudioassets.com/' + file, {
    'min-width': '0',
    'object-fit': 'contain',
  })
  return { ...image, inputs: { ...image.inputs, alt: makeInput('alt', '') } }
}

export const imageCarousel: IComponent = {
  id: imageCarouselId,
  name: 'ImageCarousel',
  tag: Tag.Div,
  style: { custom: defaultStyle({ position: 'relative', width: '100%' }) },
  inputs: {
    autoplayMs: { name: 'autoplayMs', type: ComponentArgPrimitive.Number, is: 5000 },
    transition: makeInput('transition', 'slide', false),
  },
  events: {
    appear: { name: 'appear', behaviors: [{ behaviorId: carouselBehaviorId }] },
    click: { name: 'click', behaviors: [{ behaviorId: carouselBehaviorId }] },
    periodic: {
      name: 'periodic',
      eventParams: {
        interval: { type: ComponentArgPrimitive.Number, value: '$autoplayMs' },
      },
      behaviors: [{ behaviorId: carouselBehaviorId, args: { autoplay: true } }],
    },
  },
  children: [
    {
      id: tempChildId,
      name: 'CarouselTrack',
      tag: Tag.Div,
      inputs: { 'data-carousel-track': makeInput('data-carousel-track', 'true') },
      style: {
        custom: defaultStyle({
          display: 'grid',
          'grid-auto-flow': 'column',
          'grid-template-rows': '100%',
          'grid-template-columns': '100%',
          width: '100%',
          height: '320px',
          overflow: 'hidden',
          'background-color': '#fff',
        }),
      },
      children: [slide('rocket.jpg'), slide('gears.jpg'), slide('file.png')],
    },
    control(true),
    control(false),
  ],
}

export const carouselBehavior: IBehavior = {
  id: carouselBehaviorId,
  name: 'Carousel',
  args: {
    autoplay: {
      name: 'autoplay',
      type: ComponentArgPrimitive.Boolean,
      default: false,
      help: 'Advance automatically unless paused',
    },
  },
  code: `const root = document.getElementById(component.id)
const track = root?.querySelector(':scope > [data-carousel-track]')
if (!track?.childElementCount) return
const button = event?.target.closest('[data-carousel-step]')
if (event && button?.parentElement !== root) return
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
if (args.autoplay && (reduced || root.matches(':hover') || track.matches(':focus-within'))) return

const slides = Array.from(track.children)
const current = slides.findIndex(slide => slide.dataset.carouselActive === 'true')
const step = button?.dataset.carouselStep === '-1' ? -1 : 1
const next = current < 0 ? 0 : (current + step + slides.length) % slides.length
if (current === next) return
const transition = helpers.getInput(component, 'transition') ??
  helpers.getInput(getComponent(site, component.customSourceId), 'transition')

slides.forEach((slide, i) => {
  const active = i === next
  slide.style.gridArea = '1 / 1'
  slide.dataset.carouselActive = String(active)
  slide.inert = !active
  slide.style.visibility = active ? 'visible' : 'hidden'
  slide.getAnimations?.().find(a => a.id === 'carousel')?.cancel()
  if (current < 0 || reduced || (!active && i !== current)) return
  const frames = transition === 'fade'
    ? { opacity: [0, 1] }
    : { translate: [(active ? step : -step) * 100 + '%', '0%'] }
  slide.animate({ ...frames, visibility: ['visible', 'visible'] }, {
    id: 'carousel', duration: 350, easing: 'ease-in-out', direction: active ? 'normal' : 'reverse',
  })
})`,
}
