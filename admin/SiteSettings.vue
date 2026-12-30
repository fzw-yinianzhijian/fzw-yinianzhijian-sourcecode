<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  ImagePlus,
  Images,
  Upload,
  RotateCcw,
  Send,
  ExternalLink,
  Pin,
  X,
} from 'lucide-vue-next'
import { siteValues, boardPath } from './site.js'

const props = defineProps({
  library: Object,
  busy: Boolean,
  imageUrl: Function,
  newImage: Function,
})
const emit = defineEmits(['publish', 'dirty'])
const fields = {
  cover: '公告板头图',
  avatar: '右侧头像',
  banner: '欢迎页背景图',
}
const original = siteValues(props.library.siteFiles)
const form = ref({ ...original })
const pending = ref({})
const section = ref('博客首页')
const isBlog = computed(() => section.value === '博客首页')
const keys = computed(() =>
  isBlog.value
    ? props.library.siteFiles[boardPath]
      ? ['cover', 'avatar']
      : ['avatar']
    : ['banner'],
)
const dialog = ref(),
  field = ref(''),
  error = ref(''),
  file = ref()
const dirty = computed(() =>
  Object.keys(original).some((key) => form.value[key] !== original[key]),
)
watch(dirty, (value) => emit('dirty', value), {
  immediate: true,
  flush: 'sync',
})

function preview(key) {
  return pending.value[key]?.preview || props.imageUrl(form.value[key])
}
function clear(key) {
  if (pending.value[key]) URL.revokeObjectURL(pending.value[key].preview)
  delete pending.value[key]
}
function cleanup() {
  for (const key of Object.keys(pending.value)) clear(key)
}
onBeforeUnmount(cleanup)
function reset() {
  cleanup()
  form.value = { ...original }
  error.value = ''
}
function select(key, upload) {
  error.value = ''
  field.value = key
  if (upload) file.value.click()
  else dialog.value.showModal()
}
function choose(url) {
  clear(field.value)
  form.value[field.value] = url
  dialog.value.close()
}
async function upload(e) {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  const key = field.value
  let url
  try {
    const image = props.newImage(file)
    url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    await img.decode()
    clear(key)
    pending.value[key] = { ...image, preview: url }
    form.value[key] = image.url
  } catch (err) {
    if (url) URL.revokeObjectURL(url)
    error.value = url ? '图片无法读取，请选择其他文件。' : err.message
  }
}
async function publish() {
  error.value = ''
  if (
    !form.value.name.trim() ||
    !form.value.button.trim() ||
    (original.secondaryButton != null && !form.value.secondaryButton.trim()) ||
    (original.boardTitle && !form.value.boardTitle.trim())
  ) {
    error.value = '请填写个人卡片名称、公告板标题和欢迎页按钮文字。'
    return
  }
  const values = { ...form.value }
  if (values.cover !== original.cover) {
    const img = new Image()
    img.src = preview('cover')
    try {
      await img.decode()
    } catch {
      error.value = '无法读取头图尺寸，请重新选择图片。'
      return
    }
    values.ratio = Number((img.naturalHeight / img.naturalWidth).toFixed(6))
  }
  if (
    !confirm(
      '将两个页面中已修改的设置和新图片一起公开提交到源码仓库？编译和部署完成后网站将自动更新。',
    )
  )
    return
  emit('publish', values, Object.values(pending.value))
}
</script>
<template>
  <div class="manager site">
    <div class="row manage-title">
      <h1>站点设置</h1>
      <small v-if="dirty">有未发布的修改</small>
      <div class="spacer"></div>
      <button class="outline" :disabled="busy || !dirty" @click="reset">
        <RotateCcw />还原
      </button>
      <button class="primary" :disabled="busy || !dirty" @click="publish">
        <Send />{{ busy ? '正在提交…' : '发布更改' }}
      </button>
    </div>
    <div class="row sections">
      <button
        v-for="name in ['博客首页', '欢迎页']"
        :key="name"
        :aria-pressed="section === name"
        @click="section = name"
      >
        {{ name }}
      </button>
      <div class="spacer"></div>
      <a :href="isBlog ? '/blog/' : '/'" target="_blank" rel="noopener"
        >查看线上页面 <ExternalLink
      /></a>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="site-grid">
      <div>
        <div class="row caption">
          <span>实时预览</span><small>实际布局以网站为准</small>
        </div>
        <div v-if="isBlog" class="blog-preview">
          <div class="card board" v-if="library.siteFiles[boardPath]">
            <img
              v-if="form.cover"
              :src="preview('cover')"
              alt="公告板头图预览"
            />
            <strong><Pin />{{ form.boardTitle }}</strong>
          </div>
          <div class="card bio">
            <img
              :src="preview('avatar')"
              :class="{ circle: form.circle }"
              alt="个人头像预览"
            />
            <strong>{{ form.name }}</strong>
            <p>{{ form.description }}</p>
          </div>
        </div>
        <div class="welcome card" v-else>
          <img :src="preview('banner')" alt="欢迎页背景预览" />
          <div>
            <strong>{{ form.heading }}</strong>
            <h3>{{ form.tagline }}</h3>
            <p>{{ form.text }}</p>
            <span>{{ form.button }}</span>
            <u v-if="form.secondaryButton">{{ form.secondaryButton }}</u>
          </div>
        </div>
      </div>
      <fieldset class="card controls-site" :disabled="busy">
        <h2>{{ isBlog ? '公告板与个人卡片' : '欢迎页图文' }}</h2>
        <div v-for="key in keys" :key="key" class="picture row">
          <img v-if="form[key]" :src="preview(key)" alt="" /><ImagePlus
            v-else
          />
          <div>
            <strong>{{ fields[key] }}</strong>
            <div class="row">
              <button
                class="accent"
                :aria-label="'上传' + fields[key]"
                @click="select(key, true)"
              >
                <Upload />上传
              </button>
              <button
                :aria-label="'选择' + fields[key]"
                @click="select(key, false)"
              >
                <Images />图片库
              </button>
            </div>
          </div>
        </div>
        <small
          >支持 PNG、JPEG、WebP、GIF，每张不超过 10 MB。发布时一起上传。</small
        >
        <input
          type="file"
          ref="file"
          hidden
          accept="image/png,image/jpeg,image/webp,image/gif"
          @change="upload"
        />
        <template v-if="isBlog">
          <label v-if="library.siteFiles[boardPath]"
            >公告板标题<input v-model="form.boardTitle"
          /></label>
          <small v-else>未找到置顶公告板文章，无法修改公告板。</small>
          <label>右侧卡片名称<input v-model="form.name" /></label>
          <label
            >个人简介<textarea
              rows="4"
              v-model="form.description"
              placeholder="写几句介绍，支持换行"
            ></textarea>
          </label>
          <label class="row"
            >圆形头像<input role="switch" type="checkbox" v-model="form.circle"
          /></label>
        </template>
        <template v-else>
          <label>主标题<input v-model="form.heading" /></label>
          <label>副标题<input v-model="form.tagline" /></label>
          <label
            >欢迎语<textarea v-model="form.text" rows="2"></textarea>
          </label>
          <label>进入博客的按钮文字<input v-model="form.button" /></label>
          <label v-if="original.secondaryButton != null">
            第二个按钮文字<input v-model="form.secondaryButton" />
          </label>
        </template>
      </fieldset>
    </div>
    <dialog ref="dialog">
      <div class="row caption">
        <h2>选择{{ fields[field] }}</h2>
        <div class="spacer"></div>
        <button @click="dialog.close()" aria-label="关闭"><X /></button>
      </div>
      <div class="gallery">
        <button
          class="tile"
          v-for="img in library.images"
          :key="img.url"
          @click="choose(img.url)"
        >
          <img :src="imageUrl(img.url)" alt="" loading="lazy" /><strong>{{
            img.url.split('/').pop()
          }}</strong>
        </button>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.site {
  padding-bottom: 30px;
}
.sections {
  border-bottom: 1px solid var(--line);
  margin-bottom: 22px;
}
.sections button {
  border-radius: 0;
  padding: 12px 15px;
}
.sections [aria-pressed='true'] {
  color: var(--brand);
  border-bottom: 2px solid var(--brand);
  font-weight: 600;
}
.sections a {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
}
.site-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 345px;
  gap: 26px;
}
.caption {
  margin-bottom: 14px;
  font-weight: 600;
}
.caption small {
  font-weight: 400;
}
.controls-site {
  padding: 20px;
  margin: 0;
}
.controls-site h2 {
  font-size: 16px;
}
.controls-site label {
  display: block;
  margin-top: 15px;
  font-weight: 500;
}
.controls-site label.row {
  display: flex;
  justify-content: space-between;
}
.controls-site label input:not([type='checkbox']),
textarea {
  display: block;
  width: 100%;
  margin: 6px 0 0;
  font-weight: 400;
}
textarea {
  font: inherit;
  font-weight: 400;
  line-height: 1.6;
  resize: vertical;
  border: 1px solid var(--line);
  background: var(--faint);
  padding: 8px;
  border-radius: 6px;
}
textarea:focus {
  outline: 2px solid var(--brand);
}
.picture {
  padding: 15px 0;
  border-top: 1px solid var(--line);
  margin-top: 12px;
  gap: 15px;
}
.picture + .picture {
  margin: 0;
}
.picture img {
  width: 82px;
  height: 55px;
  object-fit: cover;
  border-radius: 6px;
}
.picture button {
  padding: 4px 6px 0 0;
  font-size: 13px;
}
.picture strong {
  font-weight: 500;
}
.blog-preview {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 30%;
  gap: 16px;
  align-items: start;
  overflow-wrap: anywhere;
}
.board {
  overflow: hidden;
}
.board img {
  display: block;
  width: 100%;
  max-height: 470px;
  object-fit: contain;
}
.board strong {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 16px;
  font-size: 16px;
}
.board svg {
  color: var(--brand);
}
.bio {
  text-align: center;
  padding: 20px 12px;
}
.bio img {
  width: 62%;
  display: block;
  margin: 0 auto 18px;
}
.bio .circle {
  border-radius: 50%;
  aspect-ratio: 1;
  object-fit: cover;
}
.bio strong {
  font-size: 16px;
}
.bio p {
  white-space: pre-line;
}
@font-face {
  font-family: 'Ma Shan Zheng';
  src: url('../docs/.vuepress/public/additionfile/teahouse/ma-shan-zheng.woff2')
    format('woff2');
  font-display: swap;
}
.welcome {
  position: relative;
  isolation: isolate;
  container-type: inline-size;
  display: flex;
  align-items: center;
  aspect-ratio: 2;
  min-height: 245px;
  border-radius: 10px;
  overflow: hidden;
  padding: 24px 8%;
  color: #214d40;
  background: #fff8eb;
  overflow-wrap: anywhere;
}
.welcome img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: -1;
}
.welcome div {
  width: 54%;
  text-shadow: 0 1px 3px #fff9e9;
}
.welcome strong,
.welcome h3 {
  font:
    400 clamp(28px, 7cqw, 62px)/1.3 'Ma Shan Zheng',
    'Kaiti SC',
    serif;
  vertical-align: middle;
}
.welcome h3 {
  display: inline-block;
  margin-left: 0.5em;
  padding: 0.25em 0.1em;
  writing-mode: vertical-rl;
  color: #fff9ea;
  background: #ae4f36;
  border-radius: 3px;
  transform: rotate(3deg);
  text-shadow: none;
  font-size: clamp(12px, 1.8cqw, 22px);
}
.welcome p {
  font:
    500 clamp(12px, 2cqw, 16px)/1.9 'Songti SC',
    serif;
  white-space: pre-line;
  margin: 1em 0;
}
.welcome span {
  display: inline-block;
  border-radius: 22px;
  color: #fffdf2;
  background: #296149;
  text-shadow: none;
  padding: 7px 16px;
  font-size: clamp(12px, 1.6cqw, 16px);
}
.welcome span::after {
  content: ' →';
}
.welcome u {
  margin-left: 1em;
  font-size: clamp(12px, 1.6cqw, 16px);
  text-underline-offset: 4px;
}
dialog {
  width: min(780px, 94vw);
}
@media (max-width: 950px) {
  .site-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 550px) {
  .blog-preview {
    gap: 9px;
    grid-template-columns: minmax(0, 1fr) 38%;
  }
  .bio {
    font-size: 11px;
    padding: 10px;
  }
  .bio strong {
    font-size: 12px;
  }
  .board strong {
    padding: 10px;
    font-size: 13px;
  }
  .welcome {
    display: block;
    aspect-ratio: auto;
    padding: 26px 8px 56vw;
    text-align: center;
  }
  .welcome div {
    width: 100%;
  }
  .welcome img {
    top: auto;
    height: 60vw;
    object-position: right;
    mask-image: linear-gradient(transparent, black 23%);
  }
  .welcome strong {
    font-size: 10cqw;
  }
}
</style>
