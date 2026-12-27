import { ISerializedComponent } from '@pubstudio/shared/type-site'
import { button } from './builtin-button'
import { contactForm } from './builtin-contact-form'
import { containerHorizontal } from './builtin-container-horizontal'
import { containerVertical } from './builtin-container-vertical'
import { dividerHorizontal, dividerVertical } from './builtin-divider'
import { footer } from './builtin-footer'
import { grid } from './builtin-grid'
import { h1, h2, h3, h4, h5, h6 } from './builtin-h'
import { header, headerLogo, headerLogoLink, headerNavMenu } from './builtin-header'
import { backgroundImage, captionedImage, image } from './builtin-image'
import { imageCarousel } from './builtin-image-carousel'
import { imageGallery } from './builtin-image-gallery'
import { input } from './builtin-input'
import { label } from './builtin-label'
import { lightboxGallery } from './builtin-lightbox-gallery'
import { link } from './builtin-link'
import { ol, ul } from './builtin-list'
import { mailingList } from './builtin-mailing-list'
import { navMenu, navMenuItem } from './builtin-nav-menu'
import { popup } from './builtin-popup'
import { svg } from './builtin-svg'
import { text } from './builtin-text'
import { textarea } from './builtin-textarea'
import { video } from './builtin-video'
import { youtube } from './builtin-youtube'
import { viewCounter } from './builtin-view-counter'
import { vueComponent } from './builtin-vue-component'

export const builtinComponents: Record<string, ISerializedComponent> = {
  [containerHorizontal.id]: containerHorizontal,
  [containerVertical.id]: containerVertical,
  [grid.id]: grid,
  [text.id]: text,
  [h1.id]: h1,
  [h2.id]: h2,
  [h3.id]: h3,
  [h4.id]: h4,
  [h5.id]: h5,
  [h6.id]: h6,
  [image.id]: image,
  [imageCarousel.id]: imageCarousel,
  [imageGallery.id]: imageGallery,
  [lightboxGallery.id]: lightboxGallery,
  [popup.id]: popup,
  [video.id]: video,
  [youtube.id]: youtube,
  [captionedImage.id]: captionedImage,
  [backgroundImage.id]: backgroundImage,
  [svg.id]: svg,
  [link.id]: link,
  [button.id]: button,
  [navMenu.id]: navMenu,
  [header.id]: header,
  [headerLogoLink.id]: headerLogoLink,
  [headerLogo.id]: headerLogo,
  [headerNavMenu.id]: headerNavMenu,
  [navMenu.id]: navMenu,
  [navMenuItem.id]: navMenuItem,
  [footer.id]: footer,
  [input.id]: input,
  [textarea.id]: textarea,
  [label.id]: label,
  [ul.id]: ul,
  [ol.id]: ol,
  [dividerVertical.id]: dividerVertical,
  [dividerHorizontal.id]: dividerHorizontal,
  [contactForm.id]: contactForm,
  [mailingList.id]: mailingList,
  [viewCounter.id]: viewCounter,
  [vueComponent.id]: vueComponent,
}
