import { DEFAULT_BREAKPOINT_ID } from '@pubstudio/frontend/util-defaults'
import {
  buttonStyleId,
  popupBackdropStyleId,
  popupCloseStyleId,
  popupContentStyleId,
  popupId,
  showDialogBehaviorId,
  stopClickBehaviorId,
  tempChildId,
} from '@pubstudio/frontend/util-ids'
import { AriaRole, IComponent, IStyle, Tag } from '@pubstudio/shared/type-site'
import { h2 } from './builtin-h'
import { makeText } from './builtin-text'
import { defaultStyle, makeInput } from './helpers'

export const popupBackdropStyle: IStyle = {
  id: popupBackdropStyleId,
  name: 'PopupBackdrop',
  breakpoints: defaultStyle({
    position: 'fixed',
    top: '0',
    left: '0',
    width: '100%',
    height: '100%',
    'max-width': '100%',
    'max-height': '100%',
    margin: '0',
    padding: '0',
    border: 'none',
    'z-index': '100',
    'background-color': 'rgba(15, 23, 42, 0.52)',
    'backdrop-filter': 'blur(4px)',
  }),
}

export const popupContentStyle: IStyle = {
  id: popupContentStyleId,
  name: 'PopupContent',
  breakpoints: defaultStyle({
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    width: 'calc(100% - 32px)',
    'max-width': '440px',
    'max-height': 'calc(100% - 32px)',
    overflow: 'auto',
    padding: '32px',
    'text-align': 'left',
    'background-color': '#ffffff',
    'border-radius': '20px',
    'box-shadow': '0 24px 64px rgba(15, 23, 42, 0.24)',
  }),
}

export const popupCloseStyle: IStyle = {
  id: popupCloseStyleId,
  name: 'PopupClose',
  breakpoints: {
    [DEFAULT_BREAKPOINT_ID]: {
      default: {
        position: 'absolute',
        top: '16px',
        right: '16px',
        width: '36px',
        height: '36px',
        padding: '0',
        border: 'none',
        'border-radius': '50%',
        color: '#334155',
        'background-color': '#f1f5f9',
        'font-size': '24px',
        'line-height': '36px',
        cursor: 'pointer',
      },
      ':hover': { 'background-color': '#e2e8f0' },
    },
  },
}

const buttonType = makeInput('type', 'button')

export const popup: IComponent = {
  id: popupId,
  name: 'Popup',
  tag: Tag.Div,
  style: { custom: {} },
  children: [
    {
      id: tempChildId,
      name: 'OpenPopup',
      tag: Tag.Button,
      content: 'Open popup',
      inputs: { type: buttonType, 'aria-haspopup': makeInput('aria-haspopup', 'dialog') },
      style: { custom: {}, mixins: [buttonStyleId] },
    },
    {
      id: tempChildId,
      name: 'PopupBackdrop',
      tag: Tag.Dialog,
      role: AriaRole.Dialog,
      state: { hide: true },
      style: { custom: {}, mixins: [popupBackdropStyleId] },
      events: {
        appear: { name: 'appear', behaviors: [{ behaviorId: showDialogBehaviorId }] },
      },
      children: [
        {
          id: tempChildId,
          name: 'PopupContent',
          tag: Tag.Div,
          style: { custom: {}, mixins: [popupContentStyleId] },
          events: {
            click: {
              name: 'click',
              behaviors: [
                { behaviorId: stopClickBehaviorId, args: { allowDefault: true } },
              ],
            },
          },
          children: [
            {
              id: tempChildId,
              name: 'ClosePopup',
              tag: Tag.Button,
              content: '×',
              inputs: {
                type: buttonType,
                'aria-label': makeInput('aria-label', 'Close'),
                'data-popup-close': makeInput('data-popup-close', 'true'),
              },
              style: { custom: {}, mixins: [popupCloseStyleId] },
            },
            {
              ...h2,
              name: 'PopupTitle',
              content: 'Welcome!',
              style: {
                mixins: h2.style.mixins,
                custom: defaultStyle({
                  color: '#0f172a',
                  'font-size': '26px',
                  margin: '0 32px 12px 0',
                }),
              },
            },
            makeText(
              'PopupMessage',
              'Share an announcement, highlight an offer, or add a form here.',
              defaultStyle({
                color: '#475569',
                'font-family': '${font-title}',
                'line-height': '1.6',
              }),
            ),
          ],
        },
      ],
    },
  ],
}
