import { isZone } from './clock.js'

// Edit DEFAULTS to change what the plain link shows.
// Anything typed in the Customise panel overrides it and travels in the share link.
export const DEFAULTS = {
  cover: 'Merry Christmas',
  greeting: 'Dear friends!',
  message:
    'Put this card in your pocket and the Christmas mood will always be with you. Be happy and keep smiling!',
  from: '',
  button: 'Merry Christmas!',
  theme: 'moonlit',
  zone: '', // '' follows whoever opens the card, or name one such as 'Asia/Singapore'
  sky: 'auto', // 'auto' follows the clock, or 'day' / 'night'
}

export const LIMITS = { cover: 28, greeting: 40, message: 320, from: 40, button: 26 }

// sky: base, edge, first glow, second glow. card: back half, front half. paper: shaded side of the trees.
export const THEMES = {
  moonlit: { name: 'Moonlit', sky: ['#0f6a94', '#0a3f74', '#19b5bd', '#2560c4'], card: ['#8290b0', '#6390bd'], paper: '#a9adc6' },
  aurora: { name: 'Aurora', sky: ['#0d5f5c', '#07343f', '#35c98f', '#1b6fa0'], card: ['#6f9b9c', '#4f958f'], paper: '#9dbcba' },
  berry: { name: 'Berry', sky: ['#7a2148', '#3d1033', '#d8506a', '#6a2f9a'], card: ['#a8788f', '#9f5878'], paper: '#c9a4b6' },
  dusk: { name: 'Dusk', sky: ['#4a4a9c', '#22235c', '#d987a8', '#3f6fd0'], card: ['#8f86b8', '#7474b8'], paper: '#b3a9cc' },
}

// By day every theme's sky is pulled towards these.
export const DAY = { sky: ['#4fa8d8', '#2a7fc0', '#fff0d8', '#8fd0ee'], amount: 0.78 }

const FIELDS = Object.keys(LIMITS)

function clean(raw) {
  const out = { ...DEFAULTS }
  if (!raw || typeof raw !== 'object') return out
  for (const key of FIELDS) {
    if (typeof raw[key] === 'string') out[key] = raw[key].slice(0, LIMITS[key])
  }
  if (Object.hasOwn(THEMES, raw.theme)) out.theme = raw.theme
  if (['auto', 'day', 'night'].includes(raw.sky)) out.sky = raw.sky
  if (isZone(raw.zone)) out.zone = raw.zone
  return out
}

export function encode(card) {
  const changed = Object.fromEntries(Object.entries(card).filter(([k, v]) => v !== DEFAULTS[k]))
  const bytes = new TextEncoder().encode(JSON.stringify(changed))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

// The card lives after the #, which browsers never send to the server.
export function readLink(hash = location.hash) {
  const match = hash.match(/^#card=([\w-]+)$/)
  if (!match) return { card: { ...DEFAULTS }, shared: false }
  try {
    const bin = atob(match[1].replaceAll('-', '+').replaceAll('_', '/'))
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
    return { card: clean(JSON.parse(json)), shared: true }
  } catch {
    return { card: { ...DEFAULTS }, shared: false }
  }
}
