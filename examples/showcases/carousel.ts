import { createSite } from '@pubstudio/frontend/data-access-command/create-site'
import {
  carouselBehavior,
  carouselControlStyle,
  imageCarousel,
  imageStyle,
} from '@pubstudio/frontend/util-builtin'
import { DEFAULT_BREAKPOINT_ID } from '@pubstudio/frontend/util-defaults'
import {
  nextBehaviorId,
  nextComponentId,
  tempChildId,
} from '@pubstudio/frontend/util-ids'
import { iterateComponent } from '@pubstudio/frontend/util-render'
import { serializeSite } from '@pubstudio/frontend/util-site-store'
import { IComponent, IRawStyle, Tag } from '@pubstudio/shared/type-site'
import { landscapes } from './landscapes'

interface Example {
  title: string
  height: number
  autoplayMs: number
  slides?: (keyof typeof landscapes | { text: string })[]
  transition?: 'slide' | 'fade'
  controls?: 'hidden' | 'below' | 'compact'
  dots?: boolean
  wide?: boolean
}

const rows: Example[][] = [
  [
    {
      title: 'Panorama',
      height: 340,
      autoplayMs: 5000,
      dots: true,
      slides: ['Saltwater', 'Canyon', 'Dusk', 'Glacier', 'Evergreen'],
    },
  ],
  [
    {
      title: 'Dots only',
      height: 236,
      autoplayMs: 3000,
      transition: 'fade',
      controls: 'hidden',
      dots: true,
      slides: ['Canyon', 'Glacier', 'Evergreen'],
    },
    { title: 'Manual arrows', height: 236, autoplayMs: 0, slides: ['Dusk', 'Saltwater'] },
  ],
  [
    {
      title: 'Compact portrait',
      height: 368,
      autoplayMs: 0,
      transition: 'fade',
      controls: 'compact',
      dots: true,
      slides: ['Evergreen', 'Glacier', 'Canyon'],
    },
    {
      title: 'Controls below',
      height: 368,
      autoplayMs: 0,
      controls: 'below',
      dots: true,
      wide: true,
      slides: ['Glacier', 'Saltwater', 'Dusk', 'Evergreen'],
    },
  ],
  [
    {
      title: 'Hands-free banner',
      height: 160,
      autoplayMs: 4000,
      transition: 'fade',
      controls: 'hidden',
      slides: ['Dusk', 'Evergreen', 'Saltwater', 'Canyon'],
    },
  ],
  [
    {
      title: 'Images and type',
      height: 250,
      autoplayMs: 3500,
      wide: true,
      dots: true,
      slides: [
        { text: 'Above the tree line' },
        'Evergreen',
        { text: 'After sundown' },
        'Dusk',
      ],
    },
    {
      title: 'Manual dots',
      height: 250,
      autoplayMs: 0,
      transition: 'fade',
      controls: 'hidden',
      dots: true,
      slides: ['Saltwater', 'Canyon', 'Dusk', 'Glacier'],
    },
  ],
  [
    { title: 'Original images · contain', height: 280, autoplayMs: 5000 },
    {
      title: 'Text only',
      height: 280,
      autoplayMs: 6000,
      transition: 'fade',
      dots: true,
      slides: [{ text: 'First light' }, { text: 'High noon' }, { text: 'Blue hour' }],
    },
  ],
]

const div = (name: string, style: IRawStyle, content?: string): IComponent => ({
  id: tempChildId,
  name,
  tag: Tag.Div,
  style: { custom: { [DEFAULT_BREAKPOINT_ID]: { default: style } } },
  content,
})

const styles = (node: IComponent) => node.style.custom[DEFAULT_BREAKPOINT_ID].default!

// Pagination belongs to this example. Delegate navigation to the builtin controls.
const chooseSlide = `
const dot = behaviorContext.event.target.closest('[data-slide]')
if (!dot) return
const root = document.getElementById(behaviorContext.component.id)
const track = root.querySelector('[data-ps-part="carousel-track"]')
const current = Array.from(track.children).findIndex(el => el.dataset.carouselActive === 'true')
const delta = Number(dot.dataset.slide) - current
const direction = delta < 0 ? 'carousel-prev' : 'carousel-next'
const button = root.querySelector('[data-ps-part="' + direction + '"]')
for (let i = 0; i < Math.abs(delta); i++) button.click()
`

const pagination = (count: number) =>
  div(
    'Pagination',
    {
      position: 'absolute',
      top: '100%',
      width: '100%',
      display: 'flex',
      'justify-content': 'center',
      padding: '12px 0',
    },
    Array.from(
      { length: count },
      (_, i) =>
        `<button class="study-dot" type="button" data-slide="${i}" aria-label="Show slide ${i + 1}"></button>`,
    ).join(''),
  )

const dotStyles =
  `
.study-dot { border:none; background:none; padding:7px; cursor:pointer }
.study-dot:after { content:""; display:block; width:9px; height:9px; border-radius:50%; background:#a6b7b4 }
.study-dot:hover:after { background:#39746c }
` +
  Array.from(
    { length: Math.max(...rows.flat().map((row) => row.slides?.length ?? 0)) },
    (_, i) =>
      `[data-ps-part="carousel-track"]:has(>:nth-child(${i + 1})[data-carousel-active="true"]) ~ div .study-dot:nth-child(${i + 1}):after { background:#143e3f; transform:scale(1.35) }`,
  ).join('\n')

function exampleCard(example: Example, index: number, behaviorId: string) {
  const {
    title,
    height,
    autoplayMs,
    transition = 'slide',
    controls,
    dots,
    slides,
  } = example
  const carousel = structuredClone(imageCarousel)
  carousel.inputs!.autoplayMs.is = autoplayMs
  carousel.inputs!.transition.is = transition
  const [track, previous, next] = carousel.children!
  Object.assign(styles(track), { height: height + 'px', 'border-radius': '14px' })
  if (slides) {
    const template = track.children![0]
    track.children = slides.map((slide) => {
      if (typeof slide !== 'string') {
        return div(
          'TextSlide',
          {
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            background: '#173e42',
            color: '#fff8df',
            'font-family': 'Georgia, serif',
            'font-size': '26px',
            'text-align': 'center',
            padding: '0 56px',
            'min-width': '0',
          },
          slide.text,
        )
      }
      const image = structuredClone(template)
      image.name = slide
      image.inputs!.src.is = landscapes[slide]
      image.inputs!.alt.is = slide + ' mountain landscape'
      styles(image)['object-fit'] = 'cover'
      return image
    })
  }
  if (controls === 'compact') {
    Object.assign(styles(carousel), { 'max-width': '320px', margin: 'auto' })
  }
  for (const button of [previous, next]) {
    const style = styles(button)
    if (controls === 'hidden') {
      style.display = 'none'
    }
    if (controls === 'compact') {
      Object.assign(style, { width: '32px', height: '32px' })
    }
    if (controls === 'below') {
      Object.assign(style, {
        top: 'auto',
        bottom: '-54px',
        [button === previous ? 'left' : 'right']: '0px',
        'background-color': '#154746',
      })
    }
  }
  const count = track.children!.length
  if (dots) {
    carousel.events!.click.behaviors.push({ behaviorId })
    carousel.children!.push(pagination(count))
  }
  const card = div(title, {
    'min-width': '0',
    flex: example.wide ? '2 1 580px' : '1 1 290px',
    margin: '40px 0 0',
    'border-top': '1px solid #c3ccc4',
    padding: controls === 'below' ? '16px 0 58px' : dots ? '16px 0 42px' : '16px 0 0',
  })
  const settings = [
    autoplayMs ? autoplayMs / 1000 + 's autoplay' : 'Manual',
    transition,
    count + ' slides',
    height + 'px tall',
  ]
  card.children = [
    div(
      'Heading',
      { 'font-size': '23px', 'font-family': 'Georgia, serif' },
      String(index).padStart(2, '0') + '　' + title,
    ),
    div(
      'Settings',
      {
        'font-size': '14px',
        color: '#456260',
        margin: '6px 0 16px',
        'line-height': '1.4',
      },
      settings.join(' · '),
    ),
    carousel,
  ]
  return card
}

export function carouselShowcase() {
  const site = createSite('showcase')
  site.name = 'Carousel studies'
  const { context } = site
  for (const style of [carouselControlStyle, imageStyle]) {
    context.styles[style.id] = structuredClone(style)
    context.styleOrder.push(style.id)
  }
  context.behaviors[carouselBehavior.id] = structuredClone(carouselBehavior)
  const id = nextBehaviorId(context)
  context.behaviors[id] = { id, name: 'ChooseSlide', code: chooseSlide }
  context.globalStyles.Dots = { style: dotStyles }
  const root = site.pages[site.defaults.homePage].root
  root.style.mixins = []
  root.style.custom[DEFAULT_BREAKPOINT_ID].default = {
    'min-height': '100vh',
    'background-color': '#f8f7f2',
    color: '#132f31',
    'font-family': 'Arial, sans-serif',
    padding: '44px 5% 90px',
  }
  const gallery = div('Gallery', {
    width: '100%',
    'max-width': '1140px',
    margin: '0 auto',
  })
  root.children = [gallery]
  let index = 0
  gallery.children = [
    div(
      'Edition',
      {
        'font-size': '12px',
        'font-weight': '700',
        'letter-spacing': '2px',
        color: '#a14325',
      },
      'FIELD STUDIES     /     01 — 10',
    ),
    div(
      'Title',
      {
        'font-family': 'Georgia, serif',
        'font-size': 'clamp(38px,5vw,68px)',
        margin: '10px 0',
      },
      site.name,
    ),
    div(
      'Guide',
      { 'font-size': '16px', 'line-height': '1.5', color: '#456260' },
      'Try the arrows and dots. Hover to pause autoplay. In the editor, each track shows all its slides.',
    ),
    ...rows.map((examples) => {
      const row = div('Row', {
        display: 'flex',
        'flex-wrap': 'wrap',
        'column-gap': '28px',
        'align-items': 'start',
      })
      row.children = examples.map((example) => exampleCard(example, ++index, id))
      return row
    }),
  ]
  iterateComponent(root, (parent) => {
    for (const child of parent.children ?? []) {
      child.id = nextComponentId(context)
      child.parent = parent
      context.components[child.id] = child
    }
  })
  return serializeSite(site)
}
