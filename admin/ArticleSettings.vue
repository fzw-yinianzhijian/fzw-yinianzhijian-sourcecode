<script setup>
import { computed, ref } from 'vue'
import {
  SlidersHorizontal,
  Folder,
  FolderPlus,
  FolderTree as TreeIcon,
  Tags,
  Pin,
  CalendarDays,
  Link2,
  ImagePlus,
  Upload,
  X,
  Check,
  ChevronDown,
  FileCode2,
  Plus,
} from 'lucide-vue-next'
import {
  header,
  tagList,
  fileStem,
  permalink,
  sourcePath,
} from './frontmatter.js'

import FolderTree from './FolderTree.vue'

const doc = defineModel({ required: true })
const props = defineProps({
  imageUrl: Function,
  presets: Array,
  folders: Array,
  posts: Array,
})
const emit = defineEmits(['cover', 'close', 'newFolder'])
const tags = computed(() => tagList(doc.value.tags))

const customTag = ref(''),
  customOpen = ref(false)
const tagOptions = computed(() => [
  ...new Set([...props.presets, ...tags.value]),
])
const covers = ['intro-board', 'Drink_card', 'January', 'December'].map(
  (name) => '/additionfile/' + name + '.png',
)
const coverOptions = computed(() => [
  ...new Set(
    [...doc.value.images.map((f) => f.url), ...covers, doc.value.cover].filter(
      Boolean,
    ),
  ),
])
const ratios = ['16:9', '4:3', '1:1', '3:2']
const file = ref()
const aspect = computed(() => {
  const value = doc.value.ratio
  if (Number(value) > 0) return 1 / Number(value)
  return String(value).replace(':', '/')
})
function toggleTag(tag) {
  doc.value.tags = (
    tags.value.includes(tag)
      ? tags.value.filter((t) => t !== tag)
      : [...tags.value, tag]
  ).join(', ')
}
function addTag() {
  doc.value.tags = tagList(doc.value.tags + ',' + customTag.value).join(', ')
  customTag.value = ''
  customOpen.value = false
}
function pickCover(e) {
  emit('cover', e.target.files)
  e.target.value = ''
}
function chooseCover(url) {
  doc.value.cover = url
  if (!doc.value.meta || !doc.value.meta.match(/^cover:/m)) {
    if (url === covers[0]) doc.value.ratio = 0.48364
    if (url === covers[1]) doc.value.ratio = 0.48241
  }
}
</script>
<template>
  <aside class="settings card">
    <h2>
      <SlidersHorizontal />文章设置<button
        class="done accent"
        @click="emit('close')"
      >
        完成
      </button>
    </h2>
    <div class="group">
      <div class="line">
        <Folder /><label for="article-folder">文章目录</label>
        <button class="accent" @click="emit('newFolder')">
          <FolderPlus />新建目录
        </button>
      </div>
      <select id="article-folder" v-model="doc.folder">
        <option v-for="f in folders" :key="f" :value="f">{{ f }}</option>
      </select>
      <details class="folder-preview">
        <summary><TreeIcon />目录预览<ChevronDown /></summary>
        <FolderTree
          :folders="folders"
          :files="posts"
          :current="doc"
          :selected="doc.folder"
          @select="doc.folder = $event"
        />
      </details>
      <div class="address">
        <div class="line">
          <FileCode2 /><label for="slug">文件名</label>
          <button v-if="doc.slug" class="accent" @click="doc.slug = ''">
            恢复自动
          </button>
          <small v-else>随标题生成</small>
        </div>
        <div class="filename">
          <input
            id="slug"
            :value="fileStem(doc)"
            @input="doc.slug = $event.target.value.trim()"
            @focus="$event.target.select()"
            aria-describedby="slug-info"
          />
          <span>.md</span>
        </div>
        <small id="slug-info">源码位置 · {{ sourcePath(doc) }}</small>
        <small
          v-if="doc.path && sourcePath(doc) !== doc.path"
          class="move-note"
        >
          发布时将从 {{ doc.path }} 移到这里。{{
            doc.permalink
              ? '固定链接保持当前填写的值。'
              : '自动生成的链接也会变化。'
          }}
        </small>
      </div>
      <div class="address">
        <div class="line">
          <Link2 /><label for="permalink">固定链接</label>
          <button
            v-if="doc.permalink"
            class="accent"
            @click="doc.permalink = ''"
          >
            恢复自动
          </button>
          <small v-else>随目录和文件名生成</small>
        </div>
        <input
          id="permalink"
          :value="permalink(doc)"
          @input="doc.permalink = $event.target.value.trim()"
          @focus="$event.target.select()"
          aria-describedby="link-info"
        />
        <small id="link-info"
          >读者访问和分享文章的网址路径。发布后更改会让旧链接失效。</small
        >
      </div>
    </div>
    <div class="group">
      <div class="line"><Tags />标签 <small>可多选</small></div>
      <div class="taglist">
        <button
          v-for="(tag, i) in tagOptions"
          :key="tag"
          :class="'tag c' + (i % 5)"
          :aria-pressed="tags.includes(tag)"
          @click="toggleTag(tag)"
        >
          <Check v-if="tags.includes(tag)" />{{ tag }}
        </button>
        <button v-if="!customOpen" class="newtag" @click="customOpen = true">
          <Plus />自定义
        </button>
      </div>
      <form v-if="customOpen" @submit.prevent="addTag" class="row custom">
        <input
          v-model="customTag"
          placeholder="输入新标签"
          aria-label="自定义标签"
        /><button class="accent">添加</button>
      </form>
    </div>
    <div
      class="group"
      @dragover.prevent
      @drop.prevent.stop="emit('cover', $event.dataTransfer.files)"
    >
      <div class="line">
        <ImagePlus />文章封面
        <button v-if="doc.cover" class="accent" @click="doc.cover = ''">
          <X />移除</button
        ><small v-else>可选</small>
      </div>
      <div
        v-if="doc.cover"
        class="chosen"
        :class="doc.layout"
        title="列表封面示意"
      >
        <img
          :src="props.imageUrl(doc.cover)"
          alt="当前封面"
          :style="{
            aspectRatio: aspect,
            width:
              doc.layout === 'top'
                ? '100%'
                : Math.min(65, (doc.width || 240) / 7) + '%',
          }"
        />
        <strong>{{ doc.title || '文章标题' }}</strong>
      </div>
      <div class="covers">
        <button class="cover-upload" @click="file.click()" title="上传封面">
          <Upload />上传
        </button>
        <button
          v-for="url in coverOptions"
          :key="url"
          :title="url.split('/').pop()"
          :aria-pressed="url === doc.cover"
          @click="chooseCover(url)"
        >
          <img :src="props.imageUrl(url)" :alt="url.split('/').pop()" />
        </button>
      </div>
      <input
        ref="file"
        type="file"
        hidden
        accept="image/png,image/jpeg,image/webp,image/gif"
        aria-label="上传文章封面"
        @change="pickCover"
      />
      <template v-if="doc.cover">
        <label class="line"
          >封面位置<select v-model="doc.layout">
            <option value="top">顶部</option>
            <option value="left">左侧</option>
            <option value="right">右侧</option>
            <option value="odd-left">交替 · 左侧优先</option>
            <option value="odd-right">交替 · 右侧优先</option>
          </select></label
        >
        <label class="line"
          >图片比例<select
            :value="ratios.includes(doc.ratio) ? doc.ratio : 'custom'"
            @change="
              doc.ratio =
                $event.target.value === 'custom' ? 0.48364 : $event.target.value
            "
          >
            <option v-for="ratio in ratios" :key="ratio">{{ ratio }}</option>
            <option value="custom">自定义高宽比</option>
          </select></label
        >
        <label class="line" v-if="!ratios.includes(doc.ratio)"
          >高度 ÷ 宽度<input
            type="number"
            min="0.00001"
            step="any"
            v-model.number="doc.ratio"
        /></label>
        <label class="line" v-if="doc.layout !== 'top'"
          >宽度（px）<input
            type="number"
            min="1"
            v-model.number="doc.width"
            placeholder="240"
        /></label>
      </template>
    </div>
    <div class="group">
      <label class="line"
        ><Pin />文章置顶<input
          type="checkbox"
          role="switch"
          v-model="doc.pinned"
      /></label>
      <label v-if="doc.pinned" class="line"
        >置顶权重<input type="number" min="0" v-model.number="doc.priority"
      /></label>
      <label class="line"
        ><CalendarDays />创建时间 <small>北京时间</small></label
      >
      <input
        type="datetime-local"
        aria-label="创建时间"
        step="1"
        v-model="doc.createTime"
      />
      <details>
        <summary><FileCode2 />查看 Markdown 头部<ChevronDown /></summary>
        <pre>{{ header(doc) }}</pre>
      </details>
    </div>
  </aside>
</template>
