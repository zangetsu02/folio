<script setup lang="ts">
import type { Point } from '~/utils/lightning'
import { bolt, branches, toPath } from '~/utils/lightning'

const STRIKE_MS = 450
const SWITCH_DELAY_MS = 120

const colorMode = useColorMode()
const motion = usePreferredReducedMotion()
const { t } = useI18n()

const nextTheme = computed(() => (colorMode.value === 'dark' ? 'light' : 'dark'))
const lightning = useState<number>('lightning', () => 0)
const strike = ref<{ id: number, main: string, branches: string[], impact: Point } | null>(null)

function switchTheme() {
  colorMode.preference = nextTheme.value
}

function buildStrike() {
  const w = window.innerWidth
  const h = window.innerHeight
  const x = w * (0.2 + Math.random() * 0.6)
  const endX = Math.min(w * 0.9, Math.max(w * 0.1, x + (Math.random() - 0.5) * w * 0.4))
  const main = bolt([x, -10], [endX, h + 10])
  strike.value = {
    id: performance.now(),
    main: toPath(main),
    branches: branches(main, 3, h * 0.3).map(toPath),
    impact: [endX, h],
  }
  lightning.value = performance.now()
  setTimeout(() => (strike.value = null), STRIKE_MS)
  return main
}

function spread(bolt: Point[], d: number) {
  const left = bolt.map(([x, y]) => `${(x - d).toFixed(1)}px ${y.toFixed(1)}px`)
  const right = bolt.toReversed().map(([x, y]) => `${(x + d).toFixed(1)}px ${y.toFixed(1)}px`)
  return `polygon(${[...left, ...right].join(', ')})`
}

function revealTheme(bolt: Point[]) {
  if (!document.startViewTransition) {
    switchTheme()
    return
  }

  const transition = document.startViewTransition(switchTheme)

  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [spread(bolt, 0), spread(bolt, window.innerWidth * 1.1)] },
      {
        duration: 700,
        easing: 'cubic-bezier(.6,0,.3,1)',
        pseudoElement: '::view-transition-new(root)',
      },
    )
  })
}

function onClick() {
  if (motion.value === 'reduce') {
    switchTheme()
    return
  }
  const bolt = buildStrike()
  setTimeout(revealTheme, SWITCH_DELAY_MS, bolt)
}
</script>

<template>
  <ClientOnly>
    <UButton
      class="p-0 font-mono text-xs text-muted hover:text-primary transition-colors"
      variant="link"
      :aria-label="t('theme.switch', { mode: nextTheme })"
      @click="onClick"
    >
      {{ nextTheme }}
    </UButton>
    <Teleport to="body">
      <div v-if="strike" :key="strike.id" class="strike" aria-hidden="true">
        <div class="strike-flash" />
        <svg class="strike-bolt" width="100%" height="100%">
          <defs>
            <radialGradient id="strike-impact">
              <stop offset="0" stop-color="var(--ui-text)" stop-opacity="0.9" />
              <stop offset="0.3" stop-color="var(--ui-primary)" stop-opacity="0.5" />
              <stop offset="1" stop-color="var(--ui-primary)" stop-opacity="0" />
            </radialGradient>
          </defs>
          <ellipse class="strike-impact" :cx="strike.impact[0]" :cy="strike.impact[1]" rx="120" ry="40" fill="url(#strike-impact)" />
          <g fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path :d="strike.main" pathLength="1" class="strike-glow strike-leader" stroke-width="6" />
            <path v-for="(b, i) in strike.branches" :key="i" :d="b" pathLength="1" class="strike-glow strike-leader strike-branch" stroke-width="3" />
            <path :d="strike.main" pathLength="1" class="strike-core strike-leader" stroke-width="1.5" />
            <path v-for="(b, i) in strike.branches" :key="`c${i}`" :d="b" pathLength="1" class="strike-core strike-leader strike-branch" stroke-width="0.8" />
          </g>
        </svg>
      </div>
    </Teleport>
    <template #fallback>
      <span class="font-mono text-xs text-muted">theme</span>
    </template>
  </ClientOnly>
</template>

<style>
::view-transition-old(root),
::view-transition-new(root) {
  animation: none;
  mix-blend-mode: normal;
}

::view-transition-new(root) {
  z-index: 9999;
}
::view-transition-old(root) {
  z-index: 1;
}

.strike {
  position: fixed;
  inset: 0;
  z-index: 10000;
  pointer-events: none;
  view-transition-name: strike;
}

.strike-flash {
  position: absolute;
  inset: 0;
  background: var(--ui-text);
  animation: strike-flash 450ms ease-out forwards;
}

.strike-bolt {
  position: absolute;
  inset: 0;
  animation: strike-bolt 450ms ease-out forwards;
}

.strike-glow {
  stroke: var(--ui-primary);
  opacity: 0.35;
  filter: blur(3px);
}

.strike-core {
  stroke: var(--ui-text);
}

.strike-leader {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: strike-leader 90ms cubic-bezier(.2,.8,.4,1) forwards;
}

.strike-branch {
  animation-delay: 50ms;
  animation-duration: 120ms;
}

.strike-impact {
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  animation: strike-impact 400ms 60ms ease-out forwards;
}

@keyframes strike-leader {
  to { stroke-dashoffset: 0; }
}

@keyframes strike-impact {
  0% { opacity: 0; transform: scale(0.3); }
  15% { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.4); }
}

@keyframes strike-flash {
  0% { opacity: 0; }
  15% { opacity: 0.22; }
  30% { opacity: 0.04; }
  42% { opacity: 0.12; }
  100% { opacity: 0; }
}

@keyframes strike-bolt {
  0% { opacity: 1; }
  14% { opacity: 1; }
  19% { opacity: 0.25; }
  26% { opacity: 1; }
  60% { opacity: 0.8; }
  100% { opacity: 0; }
}

::view-transition-group(strike) {
  z-index: 10000;
}

::view-transition-old(strike) {
  display: none;
}

::view-transition-new(strike) {
  animation: none;
}
</style>
