import { header, parseArticle } from './frontmatter.js'
import { folderProblem, folderOf } from './folders.js'

const ref = 'heads/blog-drafts'
const marker = 'README.md'
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const attachment =
  /^\/additionfile\/writer\/([a-f0-9-]+\.(?:png|jpeg|webp|gif))$/
const file = { mode: '100644', type: 'blob' }
const changed = '远端草稿已变化，请先同步。你的本机内容仍然保留。'

function encode(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768)
    text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}

// Only the drafts ref is updated here. Its first commit is an independent
// root with no site source or workflows, and each directory is one versioned draft.
export function draftBranch(api) {
  async function snapshot() {
    let head
    try {
      const result = await api('/git/ref/' + ref)
      head = result.object.sha
    } catch (e) {
      if (e.status === 404) return { entries: [], head: null }
      throw e
    }
    const { tree } = await api('/git/commits/' + head)
    const result = await api('/git/trees/' + tree.sha + '?recursive=1')
    if (result.truncated || !result.tree.some((f) => f.path === marker))
      throw Error('blog-drafts 分支不完整，已停止同步。')
    const entries = result.tree.filter(
      (f) => f.type === 'tree' && uuid.test(f.path),
    )
    return {
      head,
      base: tree.sha,
      entries,
      files: new Map(result.tree.map((f) => [f.path, f.sha])),
    }
  }
  async function read(state, path) {
    const sha = state.files.get(path)
    if (!sha) throw Error('远端草稿缺少文件 ' + path)
    const blob = await api('/git/blobs/' + sha)
    return Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0))
  }
  async function restore(state, entry) {
    const dir = entry.path + '/'
    const text = async (name) =>
      new TextDecoder().decode(await read(state, dir + name))
    const doc = JSON.parse(await text('settings.json'))
    if (
      doc.id !== entry.path ||
      typeof doc.title !== 'string' ||
      typeof doc.tags !== 'string' ||
      typeof doc.folder !== 'string' ||
      folderProblem(doc.folder) ||
      !Array.isArray(doc.images) ||
      (doc.path
        ? !/^docs\/blog\/.+\.md$/.test(doc.path) ||
          folderOf(doc.path) !== doc.folder ||
          !doc.sha
        : doc.sha)
    )
      throw Error('远端草稿资料不完整，已保留本机版本。')
    doc.body = parseArticle(await text('article.md')).body
    const images = []
    for (const { url, name, type } of doc.images) {
      const match = attachment.exec(url)
      if (!match) throw Error('远端草稿附图路径异常。')
      const data = await read(state, dir + match[1])
      images.push({ url, file: new File([data], name, { type }) })
    }
    return { ...doc, images, backupSha: entry.sha, pending: false }
  }
  async function check(doc) {
    if (!uuid.test(doc.id)) throw Error('无效的草稿编号。')
    const state = await snapshot()
    const current = state.entries.find((f) => f.path === doc.id)
    if (current?.sha !== doc.backupSha) throw Error(changed)
    return state
  }
  async function saveFiles(doc) {
    const { backupSha, pending, images, body, ...fields } = doc
    const settings = {
      ...fields,
      images: images.map(({ url, file }) => ({
        url,
        name: file.name,
        type: file.type,
      })),
    }
    const tree = [
      {
        ...file,
        path: 'settings.json',
        content: JSON.stringify(settings, null, 2) + '\n',
      },
      { ...file, path: 'article.md', content: header(doc) + body },
    ]
    for (const img of images) {
      const match = attachment.exec(img.url)
      if (!match) throw Error('草稿附图路径异常。')
      const content = encode(new Uint8Array(await img.file.arrayBuffer()))
      const blob = await api('/git/blobs', { content, encoding: 'base64' })
      tree.push({ ...file, path: match[1], sha: blob.sha })
    }
    return (await api('/git/trees', { tree })).sha
  }
  async function write(doc, remove = false) {
    const state = await check(doc)
    if (remove && !doc.backupSha) throw Error(changed)
    const sha = remove ? null : await saveFiles(doc)
    const tree = [{ mode: '040000', type: 'tree', path: doc.id, sha }]
    if (!state.head)
      tree.push({
        ...file,
        path: marker,
        content:
          '# 博客草稿\n\n本分支公开可见。草稿不参与网站构建，请在写作后台预览和发布。\n',
      })
    const root = await api('/git/trees', { base_tree: state.base, tree })
    const commit = await api('/git/commits', {
      message: remove ? '移除远端草稿' : '暂存文章，未发布',
      tree: root.sha,
      parents: state.head ? [state.head] : [],
    })
    if (state.head)
      await api('/git/refs/' + ref, { sha: commit.sha, force: false }, 'PATCH')
    else await api('/git/refs', { ref: 'refs/' + ref, sha: commit.sha })
    return sha
  }
  return { snapshot, restore, check, write }
}
