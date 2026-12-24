import '@fontsource/neucha/latin.css'
import '@fontsource/neucha/cyrillic.css'
import '@fontsource-variable/figtree'
import './style.css'
import { DEFAULTS, LIMITS, THEMES, encode, readLink } from './content.js'
import { cityName, localZone, readClock, zonesByRegion } from './clock.js'
import { createScene } from './scene.js'

const $ = (id) => document.getElementById(id)
const canvas = $('stage')
const editor = $('editor')
const form = $('form')
const status = $('status')
const hint = status.textContent
const small = matchMedia('(max-width: 720px)')

let { card, shared } = readLink()
let scene = null
let isOpen = false
let isDay = false

function showWords() {
  const lines = isOpen || !scene ? [card.greeting, card.message, card.from, card.button] : [card.cover]
  $('words').replaceChildren(
    ...lines.filter(Boolean).map((text) => Object.assign(document.createElement('p'), { textContent: text })),
  )
}

// The clock steps aside while the message fills the screen
const syncReading = () => document.body.classList.toggle('reading', Boolean(scene?.isReading()))

function setOpen(open) {
  isOpen = open
  scene?.setOpen(open)
  syncReading()
  $('toggle').textContent = open ? 'Close card' : 'Open card'
  showWords()
}

function tick() {
  const now = readClock(card.zone)
  $('time').textContent = now.time
  $('place').textContent = now.city
  $('note').textContent = now.note
  const was = isDay
  isDay = card.sky === 'auto' ? now.isDay : card.sky === 'day'
  $('daynight').setAttribute('aria-checked', isDay)
  return was !== isDay
}

function apply() {
  tick()
  scene?.setCard(card, isDay)
  document.title = card.from ? `A Christmas card from ${card.from}` : 'A Christmas card for you'
  showWords()
}

function fillForm() {
  for (const key of Object.keys(LIMITS)) form.elements[key].value = card[key]
  for (const key of ['theme', 'zone', 'sky']) form.elements[key].value = card[key]
}

function layout() {
  if (!scene) return
  const editing = !editor.inert
  if (!editing) scene.setFree({ x: 0, y: 0, w: 1, h: 1 - 72 / innerHeight })
  else if (small.matches) scene.setFree({ x: 0, y: 0, w: 1, h: 1 - editor.offsetHeight / innerHeight })
  else scene.setFree({ x: 0, y: 0, w: 1 - (editor.offsetWidth + 16) / innerWidth, h: 1 })
}

function setEditing(on) {
  editor.inert = !on
  document.body.classList.toggle('editing', on)
  $('customise').setAttribute('aria-expanded', on)
  status.textContent = hint
  layout()
  if (on) {
    scene?.unfocus()
    syncReading()
    if (!isOpen) setOpen(true)
    if (!small.matches) form.elements.greeting.focus()
  } else $('customise').focus({ preventScroll: true })
}

async function share() {
  const url = `${location.origin}${location.pathname}#card=${encode(card)}`
  history.replaceState(null, '', url)
  if (small.matches && navigator.share) {
    try {
      await navigator.share({ title: document.title, url })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    status.textContent = 'Link copied. Paste it anywhere to send this card.'
  } catch {
    status.textContent = 'Copying is blocked here. Copy the link from the address bar instead.'
  }
}

for (const [key, limit] of Object.entries(LIMITS)) form.elements[key].maxLength = limit
for (const [key, theme] of Object.entries(THEMES)) {
  const label = document.createElement('label')
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'theme', value: key })
  const swatch = document.createElement('span')
  swatch.style.background = `linear-gradient(135deg, ${theme.sky[2]}, ${theme.sky[0]} 55%, ${theme.sky[1]})`
  label.append(input, swatch, theme.name)
  $('themes').append(label)
}

form.elements.zone.append(new Option(`Wherever it is opened (${cityName(localZone)} for you)`, ''))
for (const [region, zones] of zonesByRegion()) {
  const group = Object.assign(document.createElement('optgroup'), { label: region })
  group.append(...zones.map((zone) => new Option(cityName(zone), zone)))
  form.elements.zone.append(group)
}

form.addEventListener('submit', (e) => e.preventDefault())
form.addEventListener('input', () => {
  card = Object.fromEntries(new FormData(form))
  status.textContent = hint
  apply()
})
form.addEventListener('focusin', (e) => {
  const wantsCover = e.target.name === 'cover'
  if (wantsCover === isOpen) setOpen(!wantsCover)
})
$('toggle').addEventListener('click', () => setOpen(!isOpen))
$('daynight').addEventListener('click', () => {
  card.sky = isDay ? 'night' : 'day'
  fillForm()
  apply()
})
$('customise').addEventListener('click', () => setEditing(editor.inert))
$('done').addEventListener('click', () => setEditing(false))
$('share').addEventListener('click', share)
$('reset').addEventListener('click', () => {
  card = { ...DEFAULTS }
  history.replaceState(null, '', location.pathname)
  fillForm()
  apply()
})
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  if (!editor.inert) setEditing(false)
  else {
    scene?.unfocus()
    syncReading()
  }
})
addEventListener('hashchange', () => {
  ;({ card, shared } = readLink())
  fillForm()
  apply()
})
addEventListener('resize', layout)
setInterval(() => tick() && apply(), 5000)

if (shared) $('customise').textContent = 'Make your own'
fillForm()

// Canvas text needs the font before the first drawing.
await Promise.race([
  document.fonts.load('40px Neucha', card.cover + card.greeting + card.message + card.from + card.button + 'Click me!'),
  new Promise((done) => setTimeout(done, 2500)),
]).catch(() => {})

try {
  scene = createScene(canvas, { reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches })
} catch (error) {
  console.warn('WebGL is unavailable, showing the plain card.', error)
  document.body.classList.add('plain')
}
apply()

if (scene) {
  scene.snapColours()
  layout()
  let down = null
  canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
  canvas.addEventListener('pointermove', (e) => {
    scene.look(e.clientX, e.clientY)
    if (e.pointerType === 'mouse') canvas.style.cursor = scene.hot(e.clientX, e.clientY) ? 'pointer' : ''
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return
    if (scene.tap(e.clientX, e.clientY)) setOpen(true)
    syncReading()
  })
  scene.start()
  if (import.meta.env.DEV) window.card = scene
}
document.body.classList.add('ready')
