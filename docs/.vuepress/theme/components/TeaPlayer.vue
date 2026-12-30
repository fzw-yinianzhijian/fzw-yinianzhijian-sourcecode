<script setup lang="ts">
import {
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vuepress/client'

const track = 'https://soundcloud.com/andrewprahlow/travelers-encore'
const origin = 'https://w.soundcloud.com'
// Track ID from the artist's SoundCloud oEmbed. Do not contact the player
// until the visitor asks to listen. Playback is requested only after volume.
const embed =
  origin +
  '/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F1197539029&auto_play=false&visual=false&color=%23326951&show_artwork=false&show_comments=false&sharing=false&show_playcount=false&download=false&buying=false'
const frame = ref<HTMLIFrameElement>()
const route = useRoute()
const panel = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const transport = ref<HTMLButtonElement>()
const open = ref(false)
const expanded = ref(false)
const volume = ref(12)
let lastVolume = 12
const state = ref<'idle' | 'loading' | 'paused' | 'playing' | 'error'>('idle')
const playing = computed(() => state.value === 'playing')
const loading = computed(() => state.value === 'loading')
const failure = computed(() => state.value === 'error')
const action = computed(() =>
  loading.value ? '取消加载' : playing.value ? '暂停' : '播放',
)
let timeout: ReturnType<typeof setTimeout>

// Only communicate with our frame, using SoundCloud's Widget API messages.
// No third-party script runs in the origin that holds the admin session.
function send(method: string, value?: string | number) {
  frame.value?.contentWindow?.postMessage(
    JSON.stringify({ method, value }),
    origin,
  )
}
function fail() {
  clearTimeout(timeout)
  state.value = 'error'
  open.value = true
  expanded.value = true
}
function play() {
  send('setVolume', volume.value)
  send('play')
  // On browsers requiring a second gesture, offer the native control.
  clearTimeout(timeout)
  timeout = setTimeout(() => {
    if (state.value === 'paused') expanded.value = true
  }, 2500)
}
function toggle() {
  if (loading.value) {
    clearTimeout(timeout)
    state.value = 'idle'
    expanded.value = false
  } else if (playing.value) {
    send('pause')
  } else if (state.value === 'paused') {
    play()
  } else {
    state.value = 'loading'
    timeout = setTimeout(fail, 14000)
  }
}
function receive(event: MessageEvent) {
  if (
    !frame.value ||
    event.source !== frame.value.contentWindow ||
    event.origin !== origin
  )
    return
  let method: string
  try {
    method = JSON.parse(event.data).method
  } catch {
    return
  }
  if (method === 'ready' && loading.value) {
    clearTimeout(timeout)
    for (const name of ['play', 'pause', 'finish', 'error'])
      send('addEventListener', name)
    state.value = 'paused'
    play()
  } else if (method === 'play') {
    clearTimeout(timeout)
    state.value = 'playing'
  } else if (method === 'pause' || method === 'finish') {
    state.value = 'paused'
  } else if (method === 'error') fail()
}
function mute() {
  if (volume.value) {
    lastVolume = volume.value
    volume.value = 0
  } else volume.value = lastVolume
}
watch(volume, (v) => send('setVolume', v))
function fold() {
  open.value = false
  expanded.value = false
  if (!loading.value) clearTimeout(timeout)
}
function dismiss() {
  fold()
  const button = trigger.value?.offsetWidth ? trigger.value : transport.value
  button?.focus()
}
function outside(event: Event) {
  if (
    !panel.value?.contains(event.target as Node) &&
    (open.value || expanded.value)
  )
    fold()
}
watch(() => route.path, fold)
onMounted(() => {
  window.addEventListener('message', receive)
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
})
onBeforeUnmount(() => {
  clearTimeout(timeout)
  window.removeEventListener('message', receive)
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('focusin', outside)
})
</script>

<template>
  <aside
    ref="panel"
    class="tea-player"
    aria-label="茶馆音乐"
    @keydown.esc="dismiss"
  >
    <button
      ref="trigger"
      class="open-music"
      :aria-expanded="open"
      :aria-label="playing ? '音乐播放器，正在播放' : '音乐播放器'"
      @click="open ? fold() : (open = true)"
    >
      <Music2 :size="19" /><i v-if="playing"></i>
    </button>
    <div class="music-panel" :class="{ open }">
      <div class="music-bar">
        <button
          ref="transport"
          class="transport"
          :aria-label="action + ' Travelers’ Encore'"
          :title="action"
          @click="toggle"
        >
          <LoaderCircle v-if="loading" :size="16" class="spin" />
          <Pause v-else-if="playing" :size="15" fill="currentColor" />
          <Play v-else :size="15" fill="currentColor" />
        </button>
        <a
          class="track"
          :href="track"
          target="_blank"
          rel="noopener noreferrer"
          title="在 SoundCloud 打开"
        >
          <strong>Travelers’ Encore</strong>
          <small>Andrew Prahlow</small>
        </a>
        <button :aria-label="volume ? '静音' : '取消静音'" @click="mute">
          <VolumeX v-if="!volume" :size="17" /><Volume1
            v-else-if="volume < 50"
            :size="17"
          /><Volume2 v-else :size="17" />
        </button>
        <input
          v-model.number="volume"
          type="range"
          min="0"
          max="100"
          aria-label="音量"
          :aria-valuetext="volume + '%'"
          :title="'音量 ' + volume + '%'"
        />
        <button
          v-if="state !== 'idle'"
          aria-label="SoundCloud 播放器"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          <ChevronUp v-if="expanded" :size="15" /><ChevronDown
            v-else
            :size="15"
          />
        </button>
        <button class="close" aria-label="收起音乐播放器" @click="dismiss">
          <X :size="14" />
        </button>
      </div>
      <div v-show="expanded" class="widget">
        <p v-if="failure" role="status">
          暂时连不上播放器。<a
            :href="track"
            rel="noopener noreferrer"
            target="_blank"
            >去 SoundCloud 听 ↗</a
          >
        </p>
        <span v-if="loading" role="status">正在连接 SoundCloud…</span>
        <iframe
          v-if="state !== 'idle' && !failure"
          ref="frame"
          :class="{ loading }"
          :src="embed"
          title="Travelers’ Encore · Andrew Prahlow · SoundCloud"
          allow="autoplay; encrypted-media"
          referrerpolicy="strict-origin-when-cross-origin"
          @error="fail"
        />
      </div>
    </div>
  </aside>
</template>

<style scoped>
.tea-player {
  position: relative;
  flex: none;
  color: var(--tea-ink);
  margin-left: 30px;
  margin-right: auto;
}
.music-bar {
  display: flex;
  align-items: center;
  border-radius: 28px;
  height: 44px;
  padding: 0 9px 0 7px;
  background: var(--vp-c-bg-soft);
  gap: 2px;
}
button {
  display: grid;
  place-items: center;
  flex: none;
  cursor: pointer;
  width: 26px;
  height: 34px;
  color: inherit;
}
button:hover,
.track:hover {
  color: var(--tea-rust);
}
.open-music {
  position: relative;
  width: 32px;
  height: 38px;
  border-radius: 50%;
}
.open-music i {
  position: absolute;
  top: 5px;
  right: 1px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #dc9333;
}
.open-music,
.close {
  display: none;
}
.transport {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: var(--vp-c-bg);
  background: var(--tea-ink);
}
.transport:hover {
  color: var(--vp-c-bg);
  background: var(--vp-c-brand-1);
}
.track {
  margin: 0 4px 0 7px;
  line-height: 1.1;
  color: inherit;
  min-width: 0;
  white-space: nowrap;
}
.track strong {
  display: block;
  font: 600 13px/1.25 var(--tea-serif);
  text-overflow: ellipsis;
  overflow: hidden;
}
.track small {
  font-size: 10px;
  letter-spacing: 0.03em;
  color: var(--vp-c-text-2);
}
.tea-player input[type='range'] {
  padding: 0;
  width: 50px;
  height: 24px;
  margin: 0 3px;
  cursor: pointer;
  accent-color: var(--vp-c-brand-1);
}
.widget,
.music-panel.open {
  background: var(--vp-c-bg-elv);
  box-shadow: 0 6px 24px #302f211f;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
}
.widget {
  position: absolute;
  z-index: 5;
  top: calc(100% + 10px);
  left: 0;
  width: 295px;
  padding: 8px;
  font-size: 13px;
  white-space: normal;
}
.widget iframe {
  display: block;
  border: 0;
  width: 100%;
  height: 110px;
  border-radius: 8px;
}
.widget .loading {
  visibility: hidden;
}
.widget span {
  position: absolute;
  top: 42%;
  left: 12px;
}
.widget p {
  margin: 6px;
}
.widget a {
  text-decoration: underline;
}
@media (min-width: 1201px) {
  .music-panel.open {
    box-shadow: none;
    border: 0;
  }
}
@media (max-width: 1200px) {
  .tea-player {
    margin: 0 4px 0 auto;
  }
  .open-music,
  .close {
    display: grid;
  }
  .music-panel {
    display: none;
  }
  .music-panel.open {
    display: block;
    position: absolute;
    top: calc(100% + 10px);
    left: 50%;
    transform: translateX(-50%);
    width: min(318px, calc(100vw - 16px));
    padding: 3px;
  }
  .music-bar {
    height: 44px;
    padding: 0 3px;
    justify-content: space-between;
    background: transparent;
  }
  .widget {
    position: relative;
    inset: auto;
    width: 100%;
    background: none;
    box-shadow: none;
    border: 0;
  }
  .track {
    margin: 0 3px 0 5px;
  }
  .track strong {
    font-size: 12px;
  }
  .tea-player input[type='range'] {
    width: clamp(44px, 13vw, 54px);
    height: 36px;
  }
}
@media (max-width: 767px) {
  .tea-player {
    margin: 0;
  }
  .music-panel.open {
    right: -88px;
    left: auto;
    transform: none;
  }
}
@media (max-width: 370px) {
  .music-panel.open {
    right: -84px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .spin {
    animation: spin 1s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
}
</style>
