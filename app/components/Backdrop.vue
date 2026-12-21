<script setup lang="ts">
import type { Point } from '~/utils/lightning'
import { FALLBACK_INK, readInk } from '~/utils/halftone'
import { bolt, branches } from '~/utils/lightning'

const RAIN_SPACING = 7
const RAIN_ALPHA = 0.4
const SPLASH_LIFE = 0.45
const GRAVITY = 900
const AMBIENT_MIN_S = 15
const AMBIENT_MAX_S = 40
const SHELTER_SELECTOR = 'main :is(h1, h2, h3, h4, p, li, img, canvas, pre, blockquote, button, figure, hr), [data-shelter]'
const MIN_FRAME_MS = 15
const DRIP_CHANCE = 0.05
const SHELTER_SPLASH_CHANCE = 0.3

interface Drop { x: number, y: number, floor: number, len: number, speed: number, alpha: number, depth: number }
interface Shelter { left: number, right: number, top: number, bottom: number }
interface Splash { x: number, y: number, age: number, size: number, alpha: number, bits: { vx: number, vy: number }[] }

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const colorMode = useColorMode()
const visibility = useDocumentVisibility()
const motion = usePreferredReducedMotion()
const lightning = useState<number>('lightning', () => 0)
const route = useRoute()
const mainEl = shallowRef<Element | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let ink = FALLBACK_INK
let frame = 0
let last = 0
let clock = 0
let flash = 0
let nextAmbient = 0
let ambientPulses: number[] = []
let distant: Point[][] = []
let drops: Drop[] = []
let splashes: Splash[] = []
let drips: Drop[] = []
let shelters: Shelter[] = []
let shelterEls: Element[] = []
let dirty = true

const rand = (a: number, b: number) => a + Math.random() * (b - a)

function wind() {
  return 0.12 + Math.sin(clock * 0.21) * 0.06 + Math.sin(clock * 0.67) * 0.03
}

function spawn(w: number, h: number, anywhere: boolean): Drop {
  const depth = Math.random() ** 1.6
  const floor = h * (0.78 + depth * 0.27 + rand(-0.03, 0.03))
  return {
    x: rand(-w * 0.15, w),
    y: anywhere ? Math.random() * floor : rand(-h * 0.3, -20),
    floor,
    len: 6 + depth * 26,
    speed: 300 + depth * 700,
    alpha: RAIN_ALPHA * (0.25 + depth * 0.75),
    depth,
  }
}

function splash(d: Drop, x: number, y: number): Splash {
  return {
    x,
    y,
    age: 0,
    size: 2 + d.depth * 7,
    alpha: d.alpha * 1.4,
    bits: Array.from({ length: 2 + Math.floor(d.depth * 4) }, () => ({
      vx: (Math.random() - 0.5) * (50 + d.depth * 110),
      vy: -rand(70, 120 + d.depth * 140),
    })),
  }
}

function collectShelters() {
  shelterEls = [...document.querySelectorAll(SHELTER_SELECTOR)]
  dirty = true
}

function measureShelters() {
  const h = window.innerHeight
  shelters = shelterEls
    .map(el => el.getBoundingClientRect())
    .filter(r => r.width > 24 && r.bottom > 0 && r.top < h)
    .map(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }))
  dirty = false
}

function shelterHit(x: number, prevY: number, y: number) {
  let hit: Shelter | null = null
  for (const s of shelters) {
    if (x >= s.left && x <= s.right && y >= s.top && y <= s.bottom && (!hit || s.top < hit.top))
      hit = s
  }
  return hit && { shelter: hit, splash: prevY < hit.top }
}

function drip(s: Shelter, x: number, slant: number, h: number): Drop {
  const edge = x - s.left < s.right - x ? s.left : s.right
  const y = s.bottom
  return {
    x: edge - y * slant,
    y,
    floor: h * rand(0.95, 1.05),
    len: 4,
    speed: rand(200, 320),
    alpha: RAIN_ALPHA * 0.8,
    depth: 0.9,
  }
}

function resize() {
  const el = canvas.value
  if (!el || !ctx)
    return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = window.innerWidth
  const h = window.innerHeight
  el.width = Math.floor(w * dpr)
  el.height = Math.floor(h * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  drops = Array.from({ length: Math.ceil(w / RAIN_SPACING) }, () => spawn(w, h, true))
  splashes = []
  drips = []
  measureShelters()
}

function scheduleAmbient() {
  nextAmbient = clock + rand(AMBIENT_MIN_S, AMBIENT_MAX_S)
}

function updateFlash(dt: number) {
  if (clock >= nextAmbient) {
    ambientPulses = [clock, clock + rand(0.08, 0.16), clock + rand(0.25, 0.4)]
    const w = window.innerWidth
    const h = window.innerHeight
    const x = rand(w * 0.05, w * 0.95)
    const main = bolt([x, -10], [x + rand(-120, 120), h * rand(0.2, 0.42)], 0.25, 5)
    distant = [main, ...branches(main, 2, h * 0.12)]
    scheduleAmbient()
  }
  for (const p of ambientPulses) {
    if (clock >= p && clock - dt < p)
      flash = Math.max(flash, rand(0.35, 0.6))
  }
  flash = Math.max(0, flash - dt * 2.4)
}

function render(now: number) {
  const c = ctx
  if (!c)
    return
  if (now - last < MIN_FRAME_MS) {
    frame = requestAnimationFrame(render)
    return
  }
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  clock += dt
  updateFlash(dt)

  const w = window.innerWidth
  const h = window.innerHeight
  const [r, g, b] = ink
  const rgba = (a: number) => `rgba(${r},${g},${b},${Math.min(1, a)})`
  const boost = 1 + flash * 2.2
  const slant = wind()

  c.clearRect(0, 0, w, h)
  if (flash > 0.01) {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, rgba(flash * 0.12))
    sky.addColorStop(1, rgba(0))
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.strokeStyle = rgba(flash * 0.35)
    c.lineJoin = 'round'
    distant.forEach((line, i) => {
      c.lineWidth = i ? 0.6 : 1.1
      c.beginPath()
      line.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py)))
      c.stroke()
    })
  }

  if (dirty)
    measureShelters()

  const step = (d: Drop) => {
    const prevY = d.y
    d.y += d.speed * dt
    const x = d.x + d.y * slant
    const hit = shelterHit(x, prevY, d.y)
    if (hit) {
      if (hit.splash && Math.random() < SHELTER_SPLASH_CHANCE) {
        const s = splash(d, x, hit.shelter.top)
        s.alpha *= 0.6
        s.size *= 0.7
        splashes.push(s)
        if (Math.random() < DRIP_CHANCE)
          drips.push(drip(hit.shelter, x, slant, h))
      }
      return true
    }
    if (d.y >= d.floor) {
      splashes.push(splash(d, x, d.floor))
      return true
    }
    const mx = x - d.len * slant * 0.5
    const my = d.y - d.len * 0.5
    c.lineWidth = 0.6 + d.depth * 0.9
    c.strokeStyle = rgba(d.alpha * boost * 0.3)
    c.beginPath()
    c.moveTo(x - d.len * slant, d.y - d.len)
    c.lineTo(mx, my)
    c.stroke()
    c.strokeStyle = rgba(d.alpha * boost)
    c.beginPath()
    c.moveTo(mx, my)
    c.lineTo(x, d.y)
    c.stroke()
    return false
  }

  c.lineCap = 'round'
  for (let k = 0; k < drops.length; k++) {
    if (step(drops[k]!))
      drops[k] = spawn(w, h, false)
  }
  drips = drips.filter(d => !step(d))

  c.lineWidth = 1
  splashes = splashes.filter(s => (s.age += dt) < SPLASH_LIFE)
  for (const s of splashes) {
    const p = s.age / SPLASH_LIFE
    const fade = s.alpha * (1 - p) * boost
    c.strokeStyle = rgba(fade)
    c.beginPath()
    c.ellipse(s.x, s.y, s.size * (0.3 + p), s.size * 0.28 * (0.3 + p), 0, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = rgba(fade)
    for (const bit of s.bits) {
      const bx = s.x + bit.vx * s.age
      const by = s.y + bit.vy * s.age + 0.5 * GRAVITY * s.age * s.age
      c.fillRect(bx, by, 1.2, 1.2)
    }
  }

  frame = requestAnimationFrame(render)
}

const paused = () => motion.value === 'reduce' || visibility.value === 'hidden'

function start() {
  cancelAnimationFrame(frame)
  if (paused()) {
    ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight)
    return
  }
  last = performance.now()
  frame = requestAnimationFrame(render)
}

onMounted(() => {
  ctx = canvas.value?.getContext('2d') ?? null
  if (!ctx || !canvas.value)
    return
  ink = readInk(canvas.value)
  scheduleAmbient()
  resize()
  mainEl.value = document.querySelector('main')
  collectShelters()
  start()
})

onBeforeUnmount(() => cancelAnimationFrame(frame))

watch(colorMode, () => {
  if (canvas.value)
    ink = readInk(canvas.value)
})
watch(lightning, () => {
  distant = []
  flash = 0.6
  ambientPulses = [clock + 0.15]
})
watch([visibility, motion], start)

useEventListener('resize', useDebounceFn(() => {
  resize()
  collectShelters()
}, 100))
useEventListener('scroll', () => (dirty = true), { passive: true })
useResizeObserver(mainEl, collectShelters)
watch(() => route.fullPath, () => nextTick(collectShelters))
</script>

<template>
  <div aria-hidden="true" class="backdrop backdrop--sky" />
  <canvas
    ref="canvas"
    aria-hidden="true"
    class="backdrop"
  />
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  color: var(--ui-text);
}

.backdrop--sky {
  background:
    radial-gradient(130% 80% at 50% -15%, color-mix(in oklab, var(--ui-text) 11%, transparent), transparent 70%),
    linear-gradient(to top, color-mix(in oklab, var(--ui-text) 9%, transparent), transparent 40%),
    radial-gradient(150% 120% at 50% 50%, transparent 55%, color-mix(in oklab, var(--ui-bg) 60%, black 40%) 100%);
}

@media print {
  .backdrop {
    display: none;
  }
}
</style>
