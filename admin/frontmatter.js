import { parseDocument } from 'yaml'
import { folderProblem } from './folders.js'

export function localTime() {
  return new Date()
    .toLocaleString('sv-SE', { timeZone: 'Asia/Shanghai' })
    .replace(' ', 'T')
}

export function parseArticle(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)
  if (!match) throw Error('没有找到 Markdown 文件开头的 --- 配置。')
  const meta = parseDocument(match[1])
  if (meta.errors.length) throw Error('文章头部格式异常，请检查 YAML。')
  const tags = meta.get('tags')?.toJSON?.() ?? meta.get('tags') ?? []
  return {
    meta: match[1],
    title: String(meta.get('title') || ''),
    tags: [tags].flat().join(', '),
    body: raw.slice(match[0].length),
  }
}

export function settings(meta) {
  const fields = parseDocument(meta || '{}').toJS() || {}
  const style = fields.coverStyle || {}
  const sticky = fields.sticky
  return {
    createTime: String(fields.createTime || localTime())
      .replaceAll('/', '-')
      .replace(' ', 'T'),
    permalink: fields.permalink || '',
    cover: fields.cover || '',
    layout: style.layout || (fields.cover ? 'right' : 'top'),
    ratio: style.ratio ?? (fields.cover ? '4:3' : '16:9'),
    width: style.width ?? '',
    pinned: sticky === true || (typeof sticky === 'number' && sticky >= 0),
    priority: typeof sticky === 'number' && sticky >= 0 ? sticky : 100,
  }
}

export function tagList(value) {
  return [
    ...new Set(
      value
        .split(/[,，]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ]
}

// Allocate the fallback once per draft so reopening it does not change its URL.
export function draftName(date, posts, drafts) {
  const prefix = 'random_draft_' + date.slice(0, 10).replaceAll('-', '') + '_'
  let index = 0
  for (const item of [...posts, ...drafts]) {
    const name = item.path?.split('/').pop().slice(0, -3) || fileStem(item)
    if (!name?.startsWith(prefix)) continue
    const n = Number(name.slice(prefix.length))
    if (Number.isSafeInteger(n)) index = Math.max(index, n)
  }
  return prefix + (index + 1)
}

export function fileStem(d) {
  if (d.slug) return d.slug
  const clean = d.title
    .normalize('NFC')
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
  if (/^(readme|index)$/i.test(clean)) return clean + '_post'
  return Array.from(clean).slice(0, 60).join('') || d.fallback
}

export function articleTitle(d) {
  return d.title.trim() || fileStem(d)
}

export function sourcePath(d) {
  // path and sha always identify the version we opened. Only the editable
  // fields determine where the next revision will be written.
  if (d.path && d.slug === undefined) return d.path
  return 'docs/blog/' + d.folder + '/' + fileStem(d) + '.md'
}

export function autoLink(d) {
  return '/blog/' + d.folder + '/' + fileStem(d) + '/'
}

export function permalink(d) {
  return d.permalink || autoLink(d)
}

export function header(d) {
  const meta = parseDocument(d.meta || '{}')
  meta.contents.flow = false
  const before = settings(d.meta)
  meta.set('title', articleTitle(d))
  if (d.tags || meta.has('tags')) meta.set('tags', tagList(d.tags))
  let time = d.createTime || localTime()
  if (time.length === 16) time += ':00'
  meta.set('createTime', time.replaceAll('-', '/').replace('T', ' '))
  meta.set('permalink', permalink(d))
  if (d.cover) {
    meta.set('cover', d.cover)
    if (
      !meta.has('coverStyle') ||
      before.layout !== d.layout ||
      before.ratio !== d.ratio ||
      before.width !== d.width
    ) {
      meta.setIn(['coverStyle', 'layout'], d.layout)
      meta.setIn(['coverStyle', 'ratio'], Number(d.ratio) || d.ratio)
      if (d.width) meta.setIn(['coverStyle', 'width'], Number(d.width))
      else meta.deleteIn(['coverStyle', 'width'])
    }
  } else if (before.cover) {
    meta.delete('cover')
    meta.delete('coverStyle')
  }
  if (d.pinned && (!before.pinned || before.priority !== d.priority))
    meta.set('sticky', Number(d.priority))
  if (!d.pinned && before.pinned) meta.delete('sticky')
  return '---\n' + meta.toString() + '---\n'
}

export function samePath(a, b) {
  return a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase()
}

export function validate(d, posts = []) {
  if (!d.body.trim()) return '请先填写正文。'
  if (!d.path || sourcePath(d) !== d.path) {
    const problem = folderProblem(d.folder)
    if (problem) return problem
  }
  const others = posts.filter((post) => post.path !== d.path)
  if (others.some((post) => samePath(post.path, sourcePath(d))))
    return '同目录下已有同名文件，请修改文件名或目录。'
  if (others.some((post) => post.permalink === permalink(d)))
    return '该固定链接已被其他文章使用，请修改链接。'
  if (
    d.slug &&
    sourcePath(d) !== d.path &&
    (!/^[\p{L}\p{M}\p{N}_-]+$/u.test(d.slug) ||
      new TextEncoder().encode(d.slug).length > 252 ||
      /^(readme|index)$/i.test(d.slug))
  )
    return '文件名请使用中文、字母、数字、下划线或短横线，不能使用 index 和 README，长度限 252 字节。'
  if (
    d.permalink &&
    (!/^\/(?:[^/\\?#\s]+\/)+$/.test(d.permalink) ||
      /\/\.{1,2}\//.test(d.permalink))
  )
    return '固定链接请使用 /blog/Articles/Exam_Nation/ 这样的站内路径。'
  if (
    d.cover &&
    !(
      /^[1-9]\d*[:/][1-9]\d*$/.test(d.ratio) ||
      (Number.isFinite(+d.ratio) && +d.ratio > 0)
    )
  )
    return '请选择封面比例，或填写大于零的高宽比。'
  if (d.cover && d.width !== '' && !(d.width > 0)) return '封面宽度应大于零。'
  if (d.pinned && (d.priority === '' || d.priority < 0))
    return '请填写不小于零的置顶权重。'
  return ''
}
