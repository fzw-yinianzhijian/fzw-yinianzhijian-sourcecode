<script setup>
import { computed, ref, watch } from 'vue'
import {
  FolderPlus,
  FolderTree as TreeIcon,
  ChevronDown,
  Search,
  RefreshCw,
  Plus,
  ImagePlus,
  Copy,
  Trash2,
  Undo2,
  Pin,
  Images,
  FilePenLine,
  ArrowLeft,
  ExternalLink,
  UploadCloud,
} from 'lucide-vue-next'
import { sourcePath } from './frontmatter'
import { articleRows, recordState, locationLabel } from './catalog'
import FolderTree from './FolderTree.vue'
import { inFolder } from './folders.js'
import { homePath, profilePath } from './site'
const props = defineProps({
  library: Object,
  saved: Array,
  doc: Object,
  busy: Boolean,
  folders: Array,
  tags: Array,
  view: String,
  imageUrl: Function,
})
const emit = defineEmits([
  'edit',
  'preview',
  'create',
  'newFolder',
  'remove',
  'refresh',
  'upload',
  'use',
  'removeImage',
])
const folder = defineModel('folder', { required: true })
const treeOpen = ref(!matchMedia('(max-width: 820px)').matches)
const query = ref(''),
  filter = ref(''),
  tag = ref(''),
  related = ref(null),
  file = ref(),
  selected = ref(''),
  copyStatus = ref('')
const isMedia = computed(() => props.view === '图片管理')
function reset() {
  query.value =
    filter.value =
    tag.value =
    selected.value =
    copyStatus.value =
      ''
  related.value = null
}
watch(() => props.view, reset)
const all = computed(() => articleRows(props.saved, props.library))
const localCounts = computed(() => {
  const drafts = all.value.filter((p) => recordState(p) === '草稿').length
  const edits = all.value.filter((p) => recordState(p) === '修改中').length
  return [edits && '修改中 ' + edits, drafts && '草稿 ' + drafts].filter(
    Boolean,
  )
})
function matches(text) {
  return text.toLowerCase().includes(query.value.trim().toLowerCase())
}
const rows = computed(() =>
  all.value.filter(
    (p) =>
      (!filter.value ||
        (filter.value === '置顶'
          ? p.pinned
          : recordState(p) === filter.value)) &&
      inFolder(p.folder, folder.value) &&
      (!tag.value || p.tags.includes(tag.value)) &&
      matches(
        [p.title, p.original?.title, p.path, sourcePath(p), ...p.tags].join(
          ' ',
        ),
      ),
  ),
)
function siteUses(img) {
  const names = []
  if (props.library.siteFiles[profilePath]?.raw.includes(img.url))
    names.push('个人卡片')
  if (props.library.siteFiles[homePath]?.raw.includes(img.url))
    names.push('欢迎页')
  return names
}
function links(url) {
  return all.value.filter((p) => p.images.includes(url))
}
const media = computed(() =>
  props.library.images.filter((i) => {
    if (related.value && !related.value.images.includes(i.url)) return false
    const refs = links(i.url)
    const used = refs.length || siteUses(i).length
    return (
      matches([i.url, ...siteUses(i), ...refs.map((p) => p.title)].join(' ')) &&
      (!filter.value ||
        (filter.value === '有引用'
          ? used
          : filter.value === '后台上传'
            ? i.url.startsWith('/additionfile/writer/')
            : !used))
    )
  }),
)
const image = computed(() =>
  props.library.images.find((i) => i.url === selected.value),
)
const fileName = (img) => img.url.split('/').pop()
const size = (img) =>
  img.size > 1048576
    ? (img.size / 1048576).toFixed(1) + ' MB'
    : Math.ceil(img.size / 1024) + ' KB'
async function copy(img) {
  try {
    await navigator.clipboard.writeText(encodeURI(img.url))
    copyStatus.value = '路径已复制'
  } catch {
    copyStatus.value = '请选中上方路径复制'
  }
}
function relatedImages(post) {
  reset()
  related.value = post
}
function pick(e) {
  emit('upload', [...e.target.files])
  e.target.value = ''
}
function selectImage(img) {
  selected.value = img.url
  copyStatus.value = ''
}
function removeImage() {
  emit('removeImage', image.value)
  selected.value = ''
}
</script>
<template>
  <div class="manager">
    <div class="row manage-title">
      <button v-if="related" @click="reset"><ArrowLeft />返回</button>
      <h1>{{ related ? related.title + ' · 关联图片' : view }}</h1>
      <small>main · {{ library.head.slice(0, 7) }}</small>
      <div class="spacer"></div>
      <button
        class="outline"
        :disabled="busy"
        title="同步已发表文章和远端草稿"
        @click="emit('refresh')"
      >
        <RefreshCw :class="{ spin: busy }" />同步
      </button>
      <button v-if="isMedia" class="primary" @click="file.click()">
        <ImagePlus />上传图片
      </button>
      <button v-else class="primary" @click="emit('create')">
        <Plus />新建文章
      </button>
      <input
        hidden
        type="file"
        ref="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif"
        @change="pick"
        aria-label="上传到图片库"
      />
    </div>
    <div :class="{ 'article-layout': !isMedia && !related }">
      <aside class="card folder-panel" v-if="!isMedia && !related">
        <div class="row tree-title">
          <button :aria-expanded="treeOpen" @click="treeOpen = !treeOpen">
            <TreeIcon />文章目录<ChevronDown />
          </button>
          <button class="accent" :disabled="busy" @click="emit('newFolder')">
            <FolderPlus />新建目录
          </button>
        </div>
        <FolderTree
          v-show="treeOpen"
          :files="all"
          :folders="folders"
          :selected="folder"
          @select="folder = $event"
          @edit="emit('edit', $event)"
        />
      </aside>
      <div class="card library">
        <div class="row filters">
          <label
            ><Search /><input
              type="search"
              v-model="query"
              :placeholder="
                isMedia || related
                  ? '搜索图片路径或文章标题'
                  : '搜索标题、文件名或标签'
              "
          /></label>
          <select v-model="filter" aria-label="状态">
            <option value="">全部状态</option>
            <option
              v-for="s in isMedia || related
                ? ['有引用', '无引用', '后台上传']
                : ['已发表', '修改中', '草稿', '置顶']"
              :key="s"
            >
              {{ s }}
            </option>
          </select>
          <template v-if="!isMedia && !related">
            <select v-model="folder" aria-label="按目录筛选">
              <option value="">全部目录</option>
              <option v-for="f in folders" :key="f" :value="f">{{ f }}</option>
            </select>
            <select v-model="tag" aria-label="按标签筛选">
              <option value="">全部标签</option>
              <option v-for="t in tags" :key="t">{{ t }}</option>
            </select>
          </template>
          <small>{{
            isMedia || related
              ? media.length + ' 张图片'
              : [rows.length + ' 篇', ...localCounts].join(' · ')
          }}</small>
        </div>
        <template v-if="!isMedia && !related">
          <div class="postrow" v-for="p in rows" :key="p.id || p.path">
            <div class="postinfo">
              <button @click="emit('edit', p)">
                <Pin v-if="p.pinned" />{{ p.title || '无标题' }}
              </button>
              <small
                >{{ p.folder }} /
                {{
                  p.id
                    ? new Date(p.time).toLocaleDateString()
                    : p.createTime.slice(0, 10)
                }}
                <span v-if="p.id" class="record-location">{{
                  locationLabel(p)
                }}</span>
                <a
                  v-if="p.original?.permalink.startsWith('/blog/')"
                  :href="p.original.permalink"
                  target="_blank"
                  rel="noopener"
                  >线上原文 ↗</a
                >
                <span
                  v-if="p.id && p.path && p.original?.sha !== p.sha"
                  class="revision-warning"
                  >{{ p.original ? '远端已更新' : '远端已删除' }}</span
                >
                <span
                  class="tag"
                  v-for="(t, i) in p.tags"
                  :class="'c' + (i % 5)"
                  :key="t"
                  >{{ t }}</span
                ></small
              >
            </div>
            <span
              :class="
                !p.id
                  ? 'online-label'
                  : p.path
                    ? 'editing-label'
                    : 'draft-label'
              "
              :title="
                p.id
                  ? locationLabel(p) + ' · ' + new Date(p.time).toLocaleString()
                  : ''
              "
            >
              {{ recordState(p) }}
            </span>
            <button
              :disabled="!p.images.length"
              @click="relatedImages(p)"
              :title="p.id ? '已在图片库中的引用' : '关联图片'"
            >
              <Images />{{ p.images.length }}
            </button>
            <div class="row controls">
              <a
                v-if="!p.id"
                :href="
                  p.permalink.startsWith('/blog/') ? p.permalink : '/blog/'
                "
                target="_blank"
                rel="noopener"
                ><ExternalLink />查看</a
              >
              <button @click="emit('preview', p)" title="分屏编辑与预览">
                预览
              </button>
              <button class="accent" @click="emit('edit', p)">
                <FilePenLine />{{ p.id && p.path ? '继续编辑' : '编辑' }}
              </button>
              <button
                v-if="p.id && p.path"
                @click="emit('remove', p)"
                :title="p.backupSha ? '放弃修改并移除远端备份' : '放弃本机修改'"
                :aria-label="'放弃修改 ' + p.title"
              >
                <Undo2 />
              </button>
              <button
                v-else
                @click="emit('remove', p)"
                :aria-label="'删除 ' + p.title"
              >
                <Trash2 />
              </button>
            </div>
          </div>
          <p
            v-if="!rows.length && folder && !query && !filter && !tag"
            class="empty"
          >
            此目录还没有文章
            <button class="accent" @click="emit('create')">
              <Plus />在这里写文章
            </button>
          </p>
          <p v-else-if="!rows.length" class="empty">没有符合条件的文章</p>
        </template>
        <template v-else>
          <div
            class="gallery"
            @dragover.prevent
            @drop.prevent="emit('upload', [...$event.dataTransfer.files])"
          >
            <button class="upload-tile" v-if="isMedia" @click="file.click()">
              <UploadCloud />选择或拖入图片<small>确认后提交到公开仓库</small>
            </button>
            <button
              class="tile"
              v-for="img in media"
              :key="img.url"
              @click="selectImage(img)"
            >
              <img
                :src="imageUrl(img.url)"
                loading="lazy"
                :alt="fileName(img)"
              /><strong>{{ fileName(img) }}</strong>
              <small
                >{{ size(img) }} ·
                {{
                  siteUses(img).join('、') || links(img.url).length + ' 篇引用'
                }}</small
              >
            </button>
          </div>
          <p v-if="!media.length" class="empty">没有符合条件的图片</p>
          <div v-if="image" class="media-overlay" @click.self="selected = ''">
            <div class="card detail" role="dialog" aria-label="图片详情">
              <div class="row">
                <h2>图片详情</h2>
                <div class="spacer"></div>
                <button @click="selected = ''">关闭</button>
              </div>
              <img :src="imageUrl(image.url)" :alt="fileName(image)" />
              <div class="row">
                <code>{{ image.url }}</code><button @click="copy(image)">
                  <Copy />复制路径
                </button>
              </div>
              <small>{{ copyStatus }}</small>
              <div class="row">
                <span v-for="name in siteUses(image)" class="tag" :key="name">{{
                  name
                }}</span><strong
                  >引用文章 · {{ links(image.url).length }}</strong
                >
              </div>
              <button
                class="reference"
                v-for="p in links(image.url)"
                :key="p.id || p.path"
                @click="emit('edit', p)"
              >
                {{ p.title || '无标题' }}
                <small
                  >{{ p.id ? recordState(p) : '' }}
                  {{
                    p.localImages && !p.localImages.includes(image.url)
                      ? '仅线上原文引用'
                      : p.cover === image.url
                        ? '封面'
                        : '正文'
                  }}</small
                >
              </button>
              <small>写入当前文章《{{ articleTitle(doc) }}》</small>
              <div class="row">
                <button class="primary" @click="emit('use', image, false)">
                  插入正文
                </button>
                <button class="outline" @click="emit('use', image, true)">
                  设为封面
                </button>
                <button
                  v-if="image.url.startsWith('/additionfile/writer/')"
                  :disabled="
                    !!links(image.url).length || !!siteUses(image).length
                  "
                  @click="removeImage()"
                >
                  <Trash2 />删除
                </button>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
