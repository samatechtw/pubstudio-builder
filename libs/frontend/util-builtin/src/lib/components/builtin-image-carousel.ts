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
import carouselCode from '../behaviors/carousel.behavior'
import type { IBuiltinPart } from '../builtin-parts'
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
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    cursor: 'pointer',
    'z-index': '1',
  }),
}

const control = (previous: boolean): IComponent => ({
  id: tempChildId,
  name: previous ? 'PreviousSlide' : 'NextSlide',
  tag: Tag.Button,
  content: `<svg style="display:block" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
    <path d="${previous ? 'M15 6L9 12L15 18' : 'M9 6L15 12L9 18'}" fill="none"
      stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  inputs: {
    type: makeInput('type', 'button'),
    'aria-label': makeInput('aria-label', previous ? 'Previous slide' : 'Next slide'),
    'data-ps-part': makeInput(
      'data-ps-part',
      previous ? 'carousel-prev' : 'carousel-next',
    ),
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

export const carouselTrack: IBuiltinPart = {
  role: 'carousel-track',
  editorStyle: { 'grid-template-columns': 'none' },
  actions: [{ label: 'build.add_slide', create: () => slide('placeholder.png') }],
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
      inputs: { 'data-ps-part': makeInput('data-ps-part', carouselTrack.role) },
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
  code: carouselCode,
}
