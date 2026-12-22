<script setup>
import { drafts } from './storage'
import { draftBranch } from './backup.js'
import { forgetLogin } from './session'
import {
  api,
  disconnect,
  catalog,
  commit,
  createFolder,
  repo,
  uploadImages,
  publishSite,
  deleteImage,
} from './github'
import Manager from './Manager.vue'
import NewFolder from './NewFolder.vue'
import { expandFolders, folderOf, linkFolder } from './folders.js'
import SiteSettings from './SiteSettings.vue'
import { boardPath, profilePath, homePath } from './site.js'
import { locationLabel, matchesPublished, references } from './catalog.js'
import { ref, computed, watch, toRaw, nextTick, onMounted } from 'vue'
import MarkdownIt from 'markdown-it'
import {
  parseArticle,
  draftName,
  articleTitle,
  sourcePath,
  permalink,
  settings,
  tagList,
  header,
  validate,
} from './frontmatter.js'
import ArticleSettings from './ArticleSettings.vue'
import {
  Library,
  CloudUpload,
  Github,
  Plus,
  Sun,
  Moon,
  Save,
  Send,
  FilePenLine,
  Columns2,
  Eye,
  Heading2,
  Bold,
  Italic,
  Quote,
  List,
  CodeXml,
  Link2,
  ImagePlus,
  UploadCloud,
  SlidersHorizontal,
  X,
  CalendarDays,
  Folder,
  Check,
  FileUp,
  Images,
  PanelRightClose,
} from 'lucide-vue-next'

const appearance = localStorage.getItem('vuepress-theme-appearance')
const dark = ref(
  appearance === 'dark' ||
    (appearance !== 'light' &&
      matchMedia('(prefers-color-scheme: dark)').matches),
)
watch(
  dark,
  (value) => {
    document.documentElement.classList.toggle('dark', value)
  },
  { immediate: true },
)
function toggleTheme() {
  dark.value = !dark.value
  localStorage.setItem(
    'vuepress-theme-appearance',
    dark.value ? 'dark' : 'light',
  )
}
const showSettings = ref(innerWidth > 820),
  importing = ref(),
  dragging = ref(false)
const modes = [
  ['编辑', FilePenLine],
  ['分栏', Columns2],
  ['预览', Eye],
]
const icons = [Heading2, Bold, Italic, Quote, List, CodeXml, Link2]

const props = defineProps({ initial: Object, cacheWarning: String })
const library = ref(props.initial)
const saved = ref([])
const backups = draftBranch(api)
const newDrafts = computed(() => saved.value.filter((d) => !d.path))
const revisions = computed(() => saved.value.filter((d) => d.path))
const localTab = ref('新文章草稿')
const visibleRecords = computed(() =>
  localTab.value === '修改中' ? revisions.value : newDrafts.value,
)
const fresh = (folder = 'Articles') => {
  const options = settings()
  return {
    fallback: draftName(options.createTime, library.value.posts, saved.value),
    id: crypto.randomUUID(),
    ...options,
    title: '',
    tags: '',
    folder,
    slug: '',
    body: '',
    images: [],
    sha: '',
    meta: '',
  }
}
const view = ref('文章管理')
const siteDirty = ref(false)
function canLeaveSite() {
  return !siteDirty.value || confirm('站点设置还没有发布，放弃这次修改？')
}
watch(view, () => {
  siteDirty.value = false
})
const selectedFolder = ref('')
const folders = computed(() =>
  expandFolders([
    ...library.value.folders,
    ...saved.value.map((d) => d.folder),
    doc.value.folder,
  ]),
)
const presets = computed(() =>
  [...new Set(library.value.posts.flatMap((p) => p.tags))].sort(),
)
const doc = ref(fresh())
watch(folders, (names) => {
  if (!names.includes(selectedFolder.value)) selectedFolder.value = ''
})
const reader = ref(),
  editor = ref(),
  picker = ref(),
  dialog = ref(),
  panel = ref('')
const busy = ref(false),
  dirty = ref(false),
  status = ref('草稿仅存本机'),
  error = ref(props.cacheWarning || ''),
  success = ref('')
const mode = ref('编辑')
const mobile = matchMedia('(max-width: 820px)')
mobile.addEventListener('change', (e) => {
  if (e.matches) {
    showSettings.value = false
    if (mode.value === '分栏') mode.value = '编辑'
  }
})
const publishError = computed(() => validate(doc.value, library.value.posts))
const md = new MarkdownIt({ html: false, breaks: true })
const urls = new Map()
function clearUrls() {
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
}
function imageUrl(src) {
  const image = doc.value.images.find((f) => f.url === src)
  if (!image) return uploads.value.get(src) || src
  if (!urls.has(src)) urls.set(src, URL.createObjectURL(image.file))
  return urls.get(src)
}
md.renderer.rules.image = (tokens, i, options, env, self) => {
  const t = tokens[i],
    src = t.attrGet('src')
  if (!src.startsWith('/') || src.startsWith('//')) {
    return md.utils.escapeHtml('[外部图片 · ' + t.content + ']')
  }
  t.attrSet('src', imageUrl(src))
  t.attrSet('alt', t.content)
  return self.renderToken(tokens, i, options)
}
const preview = computed(() => md.render(doc.value.body))
const used = computed(() =>
  doc.value.images.filter(
    (f) => doc.value.body.includes(f.url) || doc.value.cover === f.url,
  ),
)
let timer,
  version = 0
onMounted(async () => {
  try {
    saved.value = (await drafts('getAll')).sort((a, b) => b.time - a.time)
    for (const d of saved.value) {
      if (d.path) d.folder = folderOf(d.path)
      if (!d.fallback)
        d.fallback = draftName(
          d.createTime || settings().createTime,
          library.value.posts,
          saved.value,
        )
    }
  } catch {
    error.value = '无法访问浏览器存储，请勿关闭尚未备份的内容。'
    return
  }
  await run(() => syncBackups(false))
  if (!error.value && props.cacheWarning) error.value = props.cacheWarning
  if (saved.value.length && !dirty.value && view.value === '文章管理')
    load(saved.value[0])
})
function load(item = fresh()) {
  clearUrls()
  version++
  doc.value = { ...settings(item.meta), ...structuredClone(toRaw(item)) }
  if (item.path) {
    doc.value.folder = folderOf(item.path)
    doc.value.slug = item.path.split('/').pop().slice(0, -3)
  }
  clearTimeout(timer)
  dirty.value = false
  status.value = item.backupSha
    ? locationLabel(item) + ' · 未发布'
    : item.path
      ? item.time
        ? '已恢复本机修改 · 未提交'
        : '已发表'
      : item.time
        ? '已恢复本机草稿'
        : '草稿仅存本机'
  mode.value = '编辑'
}
watch(
  doc,
  () => {
    version++
    dirty.value = true
    status.value = '待保存'
    clearTimeout(timer)
    timer = setTimeout(() => save(), 900)
  },
  { deep: true, flush: 'sync' },
)
async function save(manual = false) {
  clearTimeout(timer)
  if (!dirty.value && (!manual || doc.value.backupSha)) return true
  const v = version,
    item = structuredClone(toRaw(doc.value))
  item.time = Date.now()
  if (item.backupSha) item.pending = true
  try {
    const unchanged =
      !item.backupSha &&
      item.path &&
      matchesPublished(
        item,
        library.value.posts.find((p) => p.path === item.path),
      )
    if (unchanged) {
      // Undoing all edits should also clear the previously autosaved revision.
      await drafts('delete', item.id)
      saved.value = saved.value.filter((d) => d.id !== item.id)
    } else {
      await storeRecord(item)
    }
    if (v !== version) return false
    dirty.value = false
    status.value = unchanged
      ? '与已发表版本一致'
      : (item.path ? '修改中 · 已存本机 · ' : '已存本机 · ') +
        new Date().toLocaleTimeString('zh-CN')
    return true
  } catch {
    error.value = '本机保存失败，请检查浏览器剩余空间并备份正文。'
    return false
  }
}
window.addEventListener('beforeunload', (e) => {
  if (dirty.value || busy.value || siteDirty.value) {
    e.preventDefault()
    e.returnValue = true
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save()
})
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobile.matches && !dialog.value.open)
    showSettings.value = false
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    if (!busy.value && view.value === '写作') save(true)
  }
})
async function choose(item, folder) {
  if (canLeaveSite() && (await save())) {
    if (item?.id !== doc.value.id) load(item ?? fresh(folder || 'Articles'))
    view.value = '写作'
    mode.value = '编辑'
    dialog.value.close()
    error.value = ''
    success.value = ''
  }
}
async function previewDraft(item) {
  await choose(item)
  if (doc.value.id === item.id) mode.value = '预览'
}
async function storeRecord(item) {
  await drafts('put', item)
  saved.value = [item, ...saved.value.filter((d) => d.id !== item.id)]
}

async function backup() {
  if (!(await save())) return
  const record = saved.value.find((d) => d.id === doc.value.id)
  if (!record)
    throw Error(
      doc.value.path ? '文章还没有修改。' : '请先填写文章或保存草稿。',
    )
  if (record.backupSha && !record.pending) {
    await backups.check(record)
    dialog.value.close()
    success.value = '当前版本已存到远端。'
    return
  }
  const item = structuredClone(toRaw(record))
  item.backupSha = await backups.write(item)
  item.pending = false
  await storeRecord(item)
  const oldMode = mode.value
  load(item)
  mode.value = oldMode
  dialog.value.close()
  success.value = '草稿已存到 GitHub，博客内容未改变。'
}

async function syncBackups(interactive) {
  const state = await backups.snapshot()
  if (!state.head && saved.value.some((item) => item.backupSha))
    throw Error('未找到远端草稿分支，已保留本机记录，请检查仓库后再同步。')
  const byId = new Map(state.entries.map((entry) => [entry.path, entry]))
  const updates = []
  let conflicts = 0
  for (const entry of state.entries) {
    const local = saved.value.find((d) => d.id === entry.path)
    if (local?.backupSha === entry.sha) continue
    if (local && (local.pending || !local.backupSha)) {
      if (
        !interactive ||
        !confirm(
          '《' +
            articleTitle(local) +
            '》在本机和远端都有修改。用远端版本替换本机内容？取消会保留本机版本。',
        )
      ) {
        conflicts++
        continue
      }
    }
    updates.push(await backups.restore(state, entry))
  }
  for (const item of updates) {
    await storeRecord(item)
    if (doc.value.id === item.id && !dirty.value) load(item)
  }
  for (const item of [...saved.value]) {
    if (!item.backupSha || byId.has(item.id)) continue
    if (item.pending) {
      // A different device removed this backup. Preserve unsynced local edits.
      const copy = structuredClone(toRaw(item))
      delete copy.backupSha
      delete copy.pending
      await storeRecord(copy)
      if (doc.value.id === item.id) load(copy)
    } else await discard(item.id)
  }
  saved.value.sort((a, b) => b.time - a.time)
  if (conflicts)
    error.value =
      '有 ' +
      conflicts +
      ' 份草稿两端都有修改。已保留本机版本，请先备份正文再点「同步」选择。'
  else if (interactive)
    success.value = '已同步文章和 ' + state.entries.length + ' 份远端草稿。'
}

async function syncAll() {
  if (!(await save())) return
  await refresh()
  await syncBackups(true)
}

async function remove(item) {
  const message = item.backupSha
    ? '移除《' +
      articleTitle(item) +
      '》的本机记录和远端备份？已发表的文章不变。Git 历史仍会保留公开内容。'
    : item.path
      ? '放弃《' +
        articleTitle(item) +
        '》的本机修改和未提交附图？线上文章不受影响。'
      : '删除这份本机草稿和附图？'
  if (!confirm(message)) return
  if (item.id === doc.value.id && !(await save())) return
  if (item.backupSha) await backups.write(item, true)
  await discard(item.id)
}
async function discard(id) {
  await drafts('delete', id)
  saved.value = saved.value.filter((d) => d.id !== id)
  if (doc.value.id === id) load()
}
function show(name) {
  if (name === '草稿箱')
    localTab.value =
      !newDrafts.value.length && revisions.value.length
        ? '修改中'
        : '新文章草稿'
  panel.value = name
  error.value = ''
  if (!dialog.value.open) dialog.value.showModal()
}
async function run(fn) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  success.value = ''
  try {
    await fn()
  } catch (e) {
    if (e.invalidLogin) {
      forgetLogin()
      busy.value = false
      await logout()
      return
    }
    error.value = e.message || '操作失败，请检查网络和仓库状态'
  } finally {
    busy.value = false
  }
}
async function navigate(name) {
  if (name !== view.value && !busy.value && canLeaveSite() && (await save()))
    view.value = name
}
async function logout() {
  if (!canLeaveSite()) return
  siteDirty.value = false
  forgetLogin()
  disconnect()
  if (!(await save())) return
  location.reload()
}
async function refresh() {
  library.value = await catalog(library.value)
}
async function addFolder(folder, sync) {
  if (sync) {
    await createFolder(folder)
    library.value.folders = expandFolders([...library.value.folders, folder])
  }
  if (view.value === '写作') {
    doc.value.folder = folder
    await save(true)
  }
  selectedFolder.value = folder
  dialog.value.close()
  success.value = sync ? '已创建目录 ' + folder + '，等待部署。' : ''
  if (sync) await refresh()
}
async function edit(item) {
  if (item.id) return choose(saved.value.find((d) => d.id === item.id))
  return openPost(item)
}
async function pickImage(image, cover) {
  view.value = '写作'
  mode.value = '编辑'
  await nextTick()
  if (cover) {
    doc.value.cover = image.url
    showSettings.value = true
  } else await insert('\n![图片](' + encodeURI(image.url) + ')\n')
}
function newImage(file) {
  if (
    !/^image\/(png|jpeg|webp|gif)$/.test(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error('请选择 10 MB 以内的 PNG、JPEG、GIF 或 WebP 图片。')
  return {
    file,
    url:
      '/additionfile/writer/' +
      crypto.randomUUID() +
      '.' +
      file.type.split('/')[1],
  }
}
const uploads = ref(new Map())
async function publishSettings(values, images) {
  const board = library.value.siteFiles[boardPath]
  if (
    board &&
    (board.title !== values.boardTitle || board.cover !== values.cover) &&
    saved.value.some((d) => d.path === boardPath)
  ) {
    throw Error(
      '公告板有未提交的本机修改。请先处理修改，或只修改个人卡片和欢迎页。',
    )
  }
  await publishSite(library.value.siteFiles, values, images)
  siteDirty.value = false
  for (const image of images)
    uploads.value.set(image.url, URL.createObjectURL(image.file))
  success.value =
    '站点设置已提交，请等待 GitHub Actions 编译并部署，再刷新网站查看。'
  await refresh()
}
async function upload(files) {
  const images = files.map(newImage)
  if (
    !images.length ||
    !confirm('立即公开上传 ' + images.length + ' 张图片到源码仓库并触发部署？')
  )
    return
  await uploadImages(images)
  for (const image of images)
    uploads.value.set(image.url, URL.createObjectURL(image.file))
  success.value = '图片已提交，等待部署'
  await refresh()
}
async function eraseImage(image) {
  if (!(await save())) return
  const local = await drafts('getAll')
  if ([...local, doc.value].some((d) => references(d, [image]).length))
    throw Error('本机草稿或未提交的修改仍在引用此图片。')
  if (
    !confirm(
      '从公开仓库删除 ' +
        image.url +
        '？其他设备上的草稿和外部链接可能仍在使用它。',
    )
  )
    return
  await deleteImage(image, library.value)
  if (uploads.value.has(image.url)) {
    URL.revokeObjectURL(uploads.value.get(image.url))
    uploads.value.delete(image.url)
  }
  success.value = '图片已删除，等待部署'
  await refresh()
}
async function openPost(post) {
  if (
    doc.value.path === post.path &&
    (dirty.value || doc.value.sha === post.sha)
  ) {
    view.value = '写作'
    mode.value = '编辑'
    dialog.value.close()
    return
  }
  const existing = saved.value.find((d) => d.path === post.path)
  if (existing) return choose(existing)
  if (!(await save())) return
  const raw = post.raw
  const article = parseArticle(raw)
  view.value = '写作'
  load({
    ...fresh(),
    path: post.path,
    sha: post.sha,
    ...article,
    ...settings(article.meta),
  })
  dialog.value.close()
}
async function importFile(e) {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file || !(await save())) return
  const raw = await file.text()
  const article = /^---\r?\n/.test(raw)
    ? parseArticle(raw)
    : { title: file.name.slice(0, -3), body: raw }
  load({
    ...fresh(),
    ...article,
    ...settings(article.meta),
  })
  const folder = linkFolder(doc.value.permalink, folders.value)
  if (folder) doc.value.folder = folder
  await save(true)
}
async function publish() {
  if (!(await save(true))) return
  if (publishError.value) throw Error(publishError.value)
  const d = doc.value
  if (d.backupSha) await backups.check(d)
  const sha = await commit(
    { path: sourcePath(d), sha: d.sha },
    header(d) + d.body,
    used.value,
  )
  dialog.value.close()
  success.value =
    '已提交 ' +
    sha.slice(0, 7) +
    '，请等待 GitHub Actions 编译并部署完成，稍后刷新博客即可查看。'
  for (const f of used.value)
    uploads.value.set(f.url, URL.createObjectURL(f.file))
  let cleaned = true
  if (d.backupSha) {
    try {
      await backups.write(d, true)
    } catch {
      cleaned = false
    }
  }
  if (cleaned) await discard(d.id)
  else success.value += ' 远端备份未能清理，已保留本机记录，请同步确认。'
  view.value = '文章管理'
  await refresh()
}
async function deletePost(post) {
  if (!(await save())) return
  if (
    !confirm(
      '从公开仓库删除 ' + post.path + ' 并重新部署？图片和 Git 历史将保留。',
    )
  )
    return
  await commit(post, null)
  if (doc.value.path === post.path && !dirty.value) load()
  await refresh()
  dialog.value.close()
  success.value = '已提交删除，等待部署'
}
const tools = [
  ['H2', '## ', '', '小标题'],
  ['B', '**', '**', '粗体'],
  ['I', '*', '*', '斜体'],
  ['引用', '> ', '', '引用'],
  ['列表', '- ', '', '列表项'],
  ['代码', '\n~~~\n', '\n~~~\n', '代码'],
  ['链接', '[', '](https://)', '链接文字'],
]
async function insert(before, after = '', placeholder = '') {
  if (mode.value === '预览') mode.value = '编辑'
  await nextTick()
  const el = editor.value,
    a = el.selectionStart,
    b = el.selectionEnd
  const selected = placeholder ? el.value.slice(a, b) || placeholder : ''
  const text = before + selected + after
  el.focus()
  if (!document.execCommand('insertText', false, text)) {
    el.setRangeText(text, a, b, 'end')
    doc.value.body = el.value
  }
  if (placeholder)
    el.setSelectionRange(a + before.length, a + before.length + selected.length)
}
function syncScroll() {
  if (mode.value !== '分栏' || !reader.value) return
  const el = editor.value,
    view = reader.value
  view.scrollTop =
    (el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)) *
    (view.scrollHeight - view.clientHeight)
}
function continueList(event) {
  const el = editor.value
  if (
    event.isComposing ||
    event.shiftKey ||
    event.key !== 'Enter' ||
    el.selectionStart !== el.selectionEnd
  )
    return
  const line = el.value.slice(0, el.selectionStart).split('\n').pop()
  const match = line.match(/^(\s*)([-*+>]|(\d+)\.)(\s+)(.*)$/)
  if (!match) return
  event.preventDefault()
  if (!match[5] && !el.value.slice(el.selectionEnd).split('\n')[0]) {
    el.setSelectionRange(el.selectionStart - line.length, el.selectionEnd)
    if (!document.execCommand('delete')) {
      el.setRangeText('')
      doc.value.body = el.value
    }
    return
  }
  insert(
    '\n' +
      match[1] +
      (match[3] ? String(Number(match[3]) + 1) + '.' : match[2]) +
      ' ',
  )
}
function pickBody(e) {
  attach(e.target.files)
  e.target.value = ''
}
function attach(files, cover = false) {
  dragging.value = false
  error.value = ''
  if (busy.value) return
  const links = []
  for (const file of files) {
    let url
    try {
      url = newImage(file).url
    } catch (e) {
      error.value = e.message
      continue
    }
    doc.value.images.push({ url, file })
    if (cover) {
      doc.value.cover = url
      return
    }
    links.push(
      '![' + file.name.replace(/[^\p{L}\d._ -]/gu, '') + '](' + url + ')',
    )
  }
  if (links.length) insert('\n' + links.join('\n') + '\n')
}
function transfer(e) {
  if (
    e.clipboardData &&
    !doc.value.body &&
    !doc.value.title &&
    !doc.value.sha
  ) {
    const raw = e.clipboardData.getData('text/plain')
    if (/^---\r?\n[\s\S]*?\ntitle:.*\r?\n[\s\S]*?---(?:\r?\n|$)/.test(raw)) {
      try {
        const article = parseArticle(raw)
        view.value = '写作'
        const options = settings(article.meta)
        const folder = linkFolder(options.permalink, folders.value)
        e.preventDefault()
        Object.assign(doc.value, article, options)
        if (folder) {
          doc.value.folder = folder
        }
        return
      } catch {
        error.value = '无法解析头部配置，已按普通文本粘贴。'
      }
    }
  }
  dragging.value = false
  const files = (e.clipboardData || e.dataTransfer).files
  if (files.length) {
    e.preventDefault()
    attach(files)
  }
}
</script>
<template>
  <header>
    <a class="brand" href="/" aria-label="茶馆首页"
      ><img :src="'/additionfile/avatar.jpg'" alt="" />YNZJ's teahouse</a
    >
    <nav class="backnav">
      <button
        v-for="name in ['文章管理', '图片管理', '写作', '站点设置']"
        :key="name"
        @click="navigate(name)"
        :aria-current="view === name ? 'page' : undefined"
      >
        {{ name }}
      </button>
    </nav>
    <div class="spacer"></div>
    <button @click="show('草稿箱')">
      <Library />草稿箱 <b v-if="newDrafts.length">{{ newDrafts.length }}</b>
    </button>
    <button
      @click="logout"
      :disabled="busy"
      title="退出并清除此标签页保存的登录信息"
    >
      <Github />退出
    </button>
    <button class="theme" @click="toggleTheme" aria-label="切换深浅色">
      <Moon v-if="dark" /><Sun v-else />
    </button>
  </header>
  <main :inert="busy && !panel">
    <div v-if="busy && !panel" class="notice" role="status">
      正在同步仓库，请稍候…
    </div>
    <div v-if="(error && !panel) || success" class="notice" role="status">
      {{ error || success }}
      <a
        v-if="success.includes('等待')"
        :href="'https://github.com/' + repo + '/actions'"
        target="_blank"
        rel="noopener"
        >查看构建</a
      >
      <button @click="error = success = ''" aria-label="关闭提示"><X /></button>
    </div>
    <template v-if="view === '站点设置'">
      <SiteSettings
        v-if="library.siteFiles[homePath] && library.siteFiles[profilePath]"
        :key="library.head"
        :library="library"
        :busy="busy"
        :image-url="imageUrl"
        :new-image="newImage"
        @dirty="siteDirty = $event"
        @publish="
          (values, images) => run(() => publishSettings(values, images))
        "
      />
      <p v-else role="alert">未找到首页或个人卡片配置，请同步源码仓库。</p>
    </template>
    <Manager
      v-else-if="view !== '写作'"
      :view="view"
      :library="library"
      :saved="saved"
      :doc="doc"
      :busy="busy"
      :folders="folders"
      :tags="presets"
      :imageUrl="imageUrl"
      @edit="(item) => run(() => edit(item))"
      v-model:folder="selectedFolder"
      @new-folder="show('新建目录')"
      @create="choose(undefined, selectedFolder)"
      @refresh="run(syncAll)"
      @preview="previewDraft(saved.find((d) => d.id === $event.id))"
      @remove="(item) => run(() => (item.id ? remove(item) : deletePost(item)))"
      @upload="(files) => run(() => upload(files))"
      @use="pickImage"
      @remove-image="(img) => run(() => eraseImage(img))"
    />
    <div v-show="view === '写作'">
      <div class="row actions">
        <button @click="choose(undefined, doc.folder)"><Plus />新建文章</button>
        <button
          @click="importing.click()"
          title="导入带有头部配置的 Markdown 文件"
        >
          <FileUp />导入 .md
        </button>
        <input
          type="file"
          ref="importing"
          aria-label="导入 Markdown"
          hidden
          accept=".md"
          @change="run(() => importFile($event))"
        />
        <div class="spacer"></div>
        <small><Check v-if="!dirty" />{{ status }}</small>
        <button class="outline" @click="save(true)" title="⌘ / Ctrl + S">
          <Save />{{ doc.path ? '保存修改' : '保存草稿' }}
        </button>
        <button
          class="outline remote-save"
          :disabled="busy"
          @click="show('存到远端')"
        >
          <CloudUpload />存到远端
        </button>
        <button class="primary" @click="show('发布文章')"><Send />发布</button>
      </div>
      <div class="workspace" :class="{ wide: !showSettings }">
        <section
          class="card sheet"
          :class="{ dragging }"
          @dragover.prevent="dragging = true"
          @dragleave="!$event.currentTarget.contains($event.relatedTarget) &amp;&amp; (dragging=false)"
          @drop.prevent="transfer"
        >
          <div class="row toolbar">
            <div class="modes">
              <button
                v-for="[name, icon] in modes"
                :key="name"
                :aria-pressed="mode === name"
                @click="mode = name"
              >
                <component :is="icon" />{{ name }}
              </button>
            </div>
            <div class="spacer"></div>
            <button
              class="settings-toggle"
              @click="showSettings = !showSettings"
              :aria-pressed="showSettings"
              title="显示或隐藏文章设置"
            >
              <template v-if="showSettings"
                ><PanelRightClose />收起设置</template
              ><template v-else><SlidersHorizontal />文章设置</template>
            </button>
          </div>
          <div v-if="mode !== '预览'" class="row formatting">
            <button
              v-for="(t, i) in tools"
              :key="t[0]"
              @mousedown.prevent
              @click="insert(...t.slice(1))"
              :aria-label="t[3]"
              :title="t[3]"
            >
              <component :is="icons[i]" />
            </button>
            <button class="accent" @mousedown.prevent @click="picker.click()">
              <ImagePlus />上传图片
            </button>
            <button
              class="accent"
              @mousedown.prevent
              @click="navigate('图片管理')"
            >
              <Images />图片库
            </button>
          </div>
          <input
            hidden
            ref="picker"
            type="file"
            aria-label="上传正文图片"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            @change="pickBody"
          />
          <div class="panes">
            <div class="writing" v-show="mode !== '预览'">
              <input
                class="title"
                v-model="doc.title"
                placeholder="输入文章标题"
                aria-label="文章标题"
              />
              <textarea
                :key="doc.id"
                ref="editor"
                v-model="doc.body"
                @paste="transfer"
                @keydown="continueList"
                @scroll="syncScroll"
                placeholder="在这里写下你的故事…"
                aria-label="Markdown 正文"
                spellcheck="false"
              ></textarea>
            </div>
            <article
              :key="doc.id"
              ref="reader"
              v-if="mode !== '编辑'"
              @click.prevent
            >
              <h1>{{ articleTitle(doc) }}</h1>
              <div class="byline">
                <Folder />{{ doc.folder }} <CalendarDays />{{
                  doc.createTime.slice(0, 10)
                }}
                <span v-for="tag in tagList(doc.tags)" :key="tag" class="tag">{{
                  tag
                }}</span>
              </div>
              <div class="prose" v-html="preview"></div>
              <small v-if="!doc.body">输入正文后，这里会实时显示排版。</small>
            </article>
          </div>
          <div v-if="mode !== '预览'" class="attachments">
            <div class="thumbs" v-if="doc.images.length">
              <button
                v-for="item in doc.images"
                :key="item.url"
                title="插入正文"
                @mousedown.prevent
                @click="insert('\n![图片](' + item.url + ')\n')"
              >
                <img :src="imageUrl(item.url)" :alt="item.file.name" />
              </button>
              <small>点图片插入正文，也可在文章设置里选作封面。</small>
            </div>
            <button class="drop" @mousedown.prevent @click="picker.click()">
              <UploadCloud /><span
                ><strong>选择图片</strong>，拖到正文或直接粘贴截图</span
              ><small>每张 ≤ 10 MB · 发布时上传</small>
            </button>
          </div>
          <footer class="row">
            <small>Markdown · {{ doc.body.replace(/\s/g, '').length }} 字</small
            ><small><Images />{{ used.length }} 张新图</small>
            <div class="spacer"></div>
            <small>{{
              mode === '预览'
                ? '基础 Markdown 预览'
                : '自动保存到本机，点「发布」才会上线'
            }}</small>
          </footer>
        </section>
        <button
          v-if="showSettings"
          class="scrim"
          aria-label="返回编辑器"
          @click="showSettings = false"
        ></button>
        <ArticleSettings
          :folders="folders"
          :presets="presets"
          :posts="[...saved.filter((d) => d.id !== doc.id), ...library.posts]"
          @new-folder="show('新建目录')"
          @close="showSettings = false"
          v-show="showSettings"
          :key="doc.id"
          v-model="doc"
          :imageUrl="imageUrl"
          @cover="attach($event, true)"
        />
      </div>
    </div>
  </main>
  <dialog
    ref="dialog"
    @cancel="busy && $event.preventDefault()"
    @close="panel = ''"
  >
    <div class="row">
      <h2>{{ panel }}</h2>
      <div class="spacer"></div>
      <button :disabled="busy" @click="dialog.close()">关闭</button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <fieldset :disabled="busy">
      <template v-if="panel === '草稿箱'">
        <div class="row local-tabs">
          <button
            v-for="tab in ['新文章草稿', '修改中']"
            :key="tab"
            :aria-pressed="localTab === tab"
            @click="localTab = tab"
          >
            {{ tab }} ·
            {{ tab === '修改中' ? revisions.length : newDrafts.length }}
          </button>
        </div>
        <p class="storage-hint">
          本机副本未加密，没有固定期限，正常关闭后仍可恢复。清除网站数据会删除本机记录。登录或点「同步」时自动读取远端备份。
        </p>
        <p v-if="!visibleRecords.length">
          {{ localTab === '修改中' ? '没有未提交的修改' : '还没有新文章草稿' }}
        </p>
        <div class="row item" v-for="d in visibleRecords" :key="d.id">
          <button class="name" @click="choose(d)">
            {{ articleTitle(d) }}<br /><small>{{
              locationLabel(d) + ' · ' + new Date(d.time).toLocaleString()
            }}</small></button
          ><button @click="previewDraft(d)">预览</button
          ><button @click="run(() => remove(d))">
            {{ d.path ? '放弃修改' : '删除' }}
          </button>
        </div>
      </template>
      <form v-if="panel === '存到远端'" @submit.prevent="run(backup)">
        <p>
          保存正文、文章设置和
          {{ doc.images.length }} 张新附图。换设备登录后，可以继续编辑或预览。
        </p>
        <p class="deploy-hint">
          草稿会写入公开源码仓库的 blog-drafts 分支，在 GitHub
          上可见。不会发布到博客，已发表的原文保持不变。
        </p>
        <button class="primary"><CloudUpload />确认保存到远端</button>
      </form>
      <NewFolder
        v-if="panel === '新建目录'"
        :folders="folders"
        :parent="view === '写作' ? '' : selectedFolder"
        :writing="view === '写作'"
        @create="(folder, sync) => run(() => addFolder(folder, sync))"
      />
      <form v-if="panel === '发布文章'" @submit.prevent="run(publish)">
        <p>
          正文和 {{ used.length }} 张新图将公开提交到源码仓库
          main，请勿发布私密内容。
        </p>
        <p v-if="doc.backupSha">
          发布成功后会移除当前远端备份，Git 历史仍会保留公开内容。
        </p>
        <small>文件：{{ sourcePath(doc) }}</small>
        <small>网址：{{ permalink(doc) }}</small>
        <p class="deploy-hint">
          提交后，GitHub Actions
          需要一些时间编译并部署网站。部署完成后，博客才会显示最新内容。
        </p>
        <p v-if="publishError" role="alert">{{ publishError }}</p>
        <button class="primary" :disabled="!!publishError">确认公开发布</button>
      </form>
    </fieldset>
    <p v-if="busy">正在处理，请稍候…</p>
  </dialog>
</template>
