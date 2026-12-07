// Text size (Settings → Text size). Every font size on the site is in rem, so
// changing the root font size scales all text at once. The default (100%)
// also follows the browser's or phone's own text-size setting.
//
// Saved in this browser only (a per-device preference that works logged out
// too). Applied as soon as this file is imported in main.jsx, before the first
// render, so the page never flashes at the wrong size.
import { createStore } from '../utils/store'

const KEY = 'monobyte.textSize'

export const TEXT_SIZES = [
  { id: 'small', label: 'Small', scale: '90%' },
  { id: 'default', label: 'Default', scale: '100%' },
  { id: 'large', label: 'Large', scale: '115%' },
  { id: 'xlarge', label: 'Extra large', scale: '130%' },
]

function read() {
  try {
    const saved = localStorage.getItem(KEY)
    return TEXT_SIZES.some((s) => s.id === saved) ? saved : 'default'
  } catch {
    return 'default' // storage blocked (private window etc.)
  }
}

function apply(id) {
  const size = TEXT_SIZES.find((s) => s.id === id) ?? TEXT_SIZES[1]
  // '' for the default, so the browser's own setting stays in charge
  document.documentElement.style.fontSize = size.id === 'default' ? '' : size.scale
}

export const textSizeStore = createStore(read())
apply(textSizeStore.get())

export function setTextSize(id) {
  textSizeStore.set(id)
  apply(id)
  try {
    if (id === 'default') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, id)
  } catch {
    // storage blocked: the size still applies until the page is closed
  }
}
