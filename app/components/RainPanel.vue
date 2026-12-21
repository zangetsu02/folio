<script setup lang="ts">
const shelters = [
  { left: '47%', right: '43%', top: '0.5%', bottom: '85%' },
  { left: '37%', right: '32%', top: '4.5%', bottom: '85%' },
  { left: '24%', right: '20%', top: '8.5%', bottom: '85%' },
]
</script>

<template>
  <div class="scene relative left-1/2 w-screen -translate-x-1/2" aria-hidden="true">
    <div class="floor absolute inset-x-0 bottom-0">
      <span data-shelter class="absolute inset-x-0 top-1/2 bottom-0" />
    </div>
    <div class="figure absolute bottom-0 -left-[12%] h-full md:left-auto md:right-[12vw]">
      <div class="art art--urahara absolute inset-0" />
      <span
        v-for="(part, i) in shelters"
        :key="i"
        data-shelter
        class="absolute"
        :style="part"
      />
      <div class="ichigo absolute">
        <div class="art art--ichigo absolute inset-0" />
        <span data-shelter class="absolute left-[25%] right-[5%] top-[6%] bottom-[35%]" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.scene {
  height: clamp(360px, 52vw, 720px);
  overflow: clip;
}

.floor {
  height: 26%;
  background: linear-gradient(to top, color-mix(in oklab, var(--ui-text) 42%, transparent) 35%, transparent);
  mask:
    url('/rain-floor-ink.webp') 0 100% / auto 40px repeat,
    url('/rain-floor-ink.webp') 97px 23px / auto 31px repeat;
}

.figure {
  aspect-ratio: 900 / 952;
}

.art {
  background: var(--ui-bg);
}

.art::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--ui-text);
  mask: var(--ink) center / 100% 100% no-repeat;
}

.art--urahara {
  mask: url('/rain-urahara-fill.webp') center / 100% 100% no-repeat;
  --ink: url('/rain-urahara-ink.webp');
}

.art--ichigo {
  mask:
    url('/rain-ichigo-fill.webp') center / 100% 100% no-repeat,
    linear-gradient(to top, transparent 4%, #000 26%);
  mask-composite: intersect;
  --ink: url('/rain-ichigo-ink.webp');
}

.ichigo {
  left: 40%;
  top: 83%;
  width: 80%;
  aspect-ratio: 834 / 276;
  transform: rotate(-9deg);
  transform-origin: 0 45%;
}

.ichigo::before {
  content: '';
  position: absolute;
  left: 0;
  right: 2%;
  top: 45%;
  bottom: -8%;
  background: radial-gradient(closest-side, rgb(0 0 0 / 0.35), transparent);
  filter: blur(5px);
}

.dark .ichigo::before {
  background: radial-gradient(closest-side, rgb(0 0 0 / 0.75), transparent);
}
</style>
