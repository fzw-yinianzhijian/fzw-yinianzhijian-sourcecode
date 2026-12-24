<script setup>
import { computed, ref, shallowRef, watch, watchEffect, nextTick } from 'vue'
import DOMPurify from 'dompurify'
import themeCss from 'virtual:plume-preview-css'
import { articleTitle, tagList, header } from './frontmatter.js'
import { renderPreview, enableMath } from './preview.js'

const props = defineProps({
  doc: Object,
  posts: Array,
  dark: Boolean,
  split: Boolean,
  imageUrl: Function,
})
const emit = defineEmits(['ready'])
const target = shallowRef()
const warning = ref('')
const html = ref('')
const tags = computed(() => tagList(props.doc.tags).slice(0, 4))
// Same word groups and default rate as @vuepress/plugin-reading-time.
const metadata = computed(() => header(props.doc))
const words = computed(
  () =>
    (metadata.value + props.doc.body).match(
      /[\w\u00C0-\u024F\u0400-\u04FF.@/]+|[\u4E00-\u9FD5]/gu,
    )?.length || 0,
)

function preventLink(event) {
  if (event.target.closest('a')) event.preventDefault()
}
function init(event) {
  const frame = event.target.contentDocument
  const style = frame.createElement('style')
  style.textContent =
    themeCss +
    `
    body { min-width:0; overflow-wrap:anywhere }
    #app { max-width: 784px; margin:auto; padding:26px 24px 48px }
    .vp-doc-meta .tag { --vp-tag-color:var(--vp-c-brand-1); --vp-tag-bg:var(--vp-c-brand-soft) }
    @media (max-width:540px) { #app { padding-top:16px } }
    @media (max-height:320px) {
      #app.split { padding: 10px 16px 24px }
      .split .page-title { font-size:20px; margin-bottom:0 }
      .split .vp-doc-meta { gap:6px; font-size:12px; padding: 6px 0; margin-bottom:12px }
      .split .reading-time span:last-child { display:none }
    }
  `
  frame.head.append(style)
  target.value = frame.body
}
watchEffect(() => {
  if (target.value)
    target.value.ownerDocument.documentElement.dataset.theme = props.dark
      ? 'dark'
      : 'light'
})
function scrollToRatio(ratio) {
  const el = target.value?.ownerDocument.scrollingElement
  if (el) el.scrollTop = ratio * (el.scrollHeight - el.clientHeight)
}
defineExpose({ scrollToRatio })

let mathStyles
watch(
  [
    target,
    () => props.doc.body,
    () => props.doc.images.map((image) => image.url),
    () => props.posts,
  ],
  (_, previous, cleanup) => {
    let cancelled = false
    const timer = setTimeout(
      async () => {
        const body = props.doc.body
        let highlighter
        warning.value = ''
        try {
          if (body.includes('$') && !mathStyles) {
            const [css] = await Promise.all([
              import('katex/dist/katex.min.css?inline'),
              enableMath(),
            ])
            if (cancelled) return
            mathStyles = target.value.ownerDocument.createElement('style')
            mathStyles.textContent = css.default
            target.value.ownerDocument.head.append(mathStyles)
          }
          if (/^\s*(?:```|~~~)/m.test(body))
            highlighter = await (await import('./highlight.js')).default
        } catch {
          if (cancelled) return
          warning.value = '部分排版资源加载失败，刷新后重试。'
        }
        if (cancelled) return
        try {
          const result = renderPreview(body, {
            posts: props.posts,
            imageUrl: props.imageUrl,
            highlighter,
          })
          html.value = DOMPurify.sanitize(result, {
            USE_PROFILES: { html: true, mathMl: true, svg: true },
            ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|blob:|#|\/|\.)/i,
          })
        } catch {
          html.value = ''
          warning.value = '暂时无法预览，请检查正文格式。'
        }
        nextTick(() => emit('ready'))
      },
      previous[0] ? 90 : 0,
    )
    cleanup(() => {
      cancelled = true
      clearTimeout(timer)
    })
  },
)
</script>
<template>
  <iframe
    class="preview-frame"
    title="文章排版预览"
    sandbox="allow-same-origin"
    srcdoc="<!doctype html><html lang='zh-CN'><head><meta name='referrer' content='no-referrer'></head><body></body></html>"
    @load="init"
  />
  <Teleport v-if="target" :to="target">
    <div
      id="app"
      :class="{ split }"
      @click="preventLink"
      @auxclick="preventLink"
      @load.capture="emit('ready')"
    >
      <div class="vp-doc-title">
        <h1 class="page-title">{{ articleTitle(doc) }}</h1>
      </div>
      <div class="vp-doc-meta">
        <p class="reading-time">
          <span class="vpi-books icon"></span><span>约 {{ words }} 字</span>
          <span>{{
            words < 300
              ? '小于 1 分钟'
              : '大约 ' + Math.round(words / 300) + ' 分钟'
          }}</span>
        </p>
        <p v-if="tags.length">
          <span class="vpi-tag icon"></span
          ><span class="tag" v-for="tag in tags" :key="tag">{{ tag }}</span>
        </p>
        <p class="create-time">
          <span class="vpi-clock icon"></span
          ><span>{{ doc.createTime.slice(0, 10) }}</span>
        </p>
      </div>
      <p v-if="warning" role="alert">{{ warning }}</p>
      <div class="vp-doc plume-content" vp-content>
        <div v-if="doc.body" v-html="html"></div>
        <p v-else>输入正文后，这里会实时显示排版。</p>
      </div>
    </div>
  </Teleport>
</template>
