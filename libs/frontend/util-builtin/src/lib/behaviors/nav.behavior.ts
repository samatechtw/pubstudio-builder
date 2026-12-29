import type { IResolvedBehavior } from '@pubstudio/shared/type-site'
import { behaviorCode } from './behavior-code'

const nav: IResolvedBehavior = (_, { component, event }) => {
  const root = document.getElementById(component.id)
  if (!root) {
    return
  }
  const selector = '[data-ps-part="nav-trigger"], [data-ps-part="nav-toggle"]'
  const buttons = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (button) => button.closest('nav') === root,
  )
  const close = (scope: HTMLElement) => {
    for (const button of buttons) {
      if (scope.contains(button)) {
        button.setAttribute('aria-expanded', 'false')
      }
    }
  }
  // The renderer dispatches outside clicks separately from initial appearance.
  if (event) {
    if (!root.contains(event.target as Node)) {
      close(root)
    }
    return
  }
  const mobile = buttons.find((b) => b.dataset.psPart === 'nav-toggle')
  for (const button of buttons) {
    const group = button.parentElement
    const panel = button.nextElementSibling
    if (!group || !(panel instanceof HTMLElement)) {
      continue
    }
    button.setAttribute('aria-controls', panel.id)
    let hovered = false
    const open = () => {
      for (const other of buttons) {
        if (!other.parentElement?.contains(button)) {
          other.setAttribute('aria-expanded', 'false')
        }
      }
      button.setAttribute('aria-expanded', 'true')
      panel.style.left = ''
      const rect = panel.getBoundingClientRect()
      if (
        rect.right > window.innerWidth &&
        getComputedStyle(panel).position === 'absolute'
      ) {
        panel.style.left =
          Math.max(8 - rect.left, window.innerWidth - rect.right - 8) + 'px'
      }
    }
    button.onclick = () => {
      if (!hovered && button.getAttribute('aria-expanded') === 'true') {
        close(group)
      } else {
        open()
      }
      hovered = false
    }
    group.onkeydown = (e) => {
      if (e.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
        e.stopPropagation()
        close(group)
        button.focus()
      }
    }
    group.addEventListener('focusout', (e) => {
      if (!group.contains(e.relatedTarget as Node)) {
        close(group)
      }
    })
    if (button !== mobile && root.dataset.psOpen === 'hover') {
      const hover = (e: PointerEvent) => e.pointerType === 'mouse' && !mobile?.offsetWidth
      group.onpointerenter = (e) => {
        if (hover(e) && button.getAttribute('aria-expanded') !== 'true') {
          hovered = true
          open()
        }
      }
      group.onpointerleave = (e) => {
        hovered = false
        if (hover(e) && !panel.contains(document.activeElement)) {
          close(group)
        }
      }
    }
  }
  root.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('a')) {
      close(root)
    }
  })
}

export default behaviorCode(nav)
