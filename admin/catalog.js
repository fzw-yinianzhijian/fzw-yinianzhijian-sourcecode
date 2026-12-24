import { folderOf } from './folders.js'
import {
  articleTitle,
  parseArticle,
  settings,
  sourcePath,
  tagList,
} from './frontmatter.js'

export const publicDir = 'docs/.vuepress/public'
export function isImage(path) {
  return (
    path.startsWith(publicDir + '/additionfile/') &&
    /\.(png|jpe?g|webp|gif|avif)$/i.test(path)
  )
}

export function references(article, images) {
  const text = article.cover + '\n' + article.body
  return images
    .filter(
      (img) => text.includes(img.url) || text.includes(encodeURI(img.url)),
    )
    .map((img) => img.url)
}

export function summarize(file, source, images) {
  const article = parseArticle(source)
  const { cover, createTime, permalink, pinned } = settings(article.meta)
  return {
    ...file,
    board: /^teahouseBoard: true$/m.test(article.meta),
    title: article.title,
    tags: tagList(article.tags),
    folder: folderOf(file.path),
    cover,
    createTime,
    permalink,
    pinned,
    images: references({ ...article, cover }, images),
  }
}

// Only an existing source path identifies an edit. A new draft can happen to
// have the same generated filename as a published article.
export function recordState(item) {
  if (!item.id) return '已发表'
  return item.path ? '修改中' : '草稿'
}

export function locationLabel(item) {
  if (!item.backupSha) return '仅本机'
  return item.pending ? '本机有新修改' : '已存远端'
}

export function articleRows(saved, library) {
  const published = new Map(library.posts.map((post) => [post.path, post]))
  const rows = []
  const edited = new Set()
  // Saved records are newest first. Keep older copies accessible in local history.
  for (const d of saved) {
    if (d.path && edited.has(d.path)) continue
    const original = published.get(d.path)
    if (d.path) edited.add(d.path)
    const localImages = references(d, library.images)
    rows.push({
      ...d,
      title: articleTitle(d),
      tags: tagList(d.tags),
      original,
      localImages,
      images: [...new Set([...localImages, ...(original?.images || [])])],
    })
  }
  return [...rows, ...library.posts.filter((post) => !edited.has(post.path))]
}

export function matchesPublished(item, post) {
  if (
    !post ||
    !item.path ||
    item.path !== post.path ||
    sourcePath(item) !== item.path ||
    item.sha !== post.sha ||
    item.images.length
  )
    return false
  const article = parseArticle(post.raw)
  const fields = { ...article, ...settings(article.meta) }
  return Object.entries(fields).every(([key, value]) => item[key] === value)
}
