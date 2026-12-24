import { parseDocument } from 'yaml'
import { samePath, parseArticle } from './frontmatter.js'
import { blogRoot, folderProblem, repositoryFolders } from './folders.js'
import { isImage, publicDir, summarize } from './catalog.js'
import { profilePath, homePath, boardPath, siteChanges } from './site.js'
export const repo = 'fzw-yinianzhijian/fzw-yinianzhijian-sourcecode'
let token = ''
class InvalidLogin extends Error {
  invalidLogin = true
}
export function disconnect() {
  token = ''
}

export async function api(path, body, method = body ? 'POST' : 'GET') {
  if (!token) throw Error('请先连接 GitHub')
  const response = await fetch(
    'https://api.github.com' +
      (path === '/user' ? path : '/repos/' + repo + path),
    {
      method,
      cache: 'no-store',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    },
  )
  if (!response.ok) {
    if (response.status === 401) {
      disconnect()
      throw new InvalidLogin('Token 无效或已过期，请重新登录。')
    }
    const tips = {
      403: '请检查 Contents 读写权限和 API 限额',
      404: '请检查仓库授权和 main 分支',
      409: '仓库已变化，请刷新文章列表',
      422: '提交冲突或参数无效，请刷新后核对远端版本',
    }
    const error = Error(
      'GitHub ' +
        response.status +
        ' · ' +
        (tips[response.status] || '请求失败，请稍后重试'),
    )
    error.status = response.status
    throw error
  }
  return response.json()
}

export async function connect(value) {
  token = value.trim()
  try {
    const account = await api('/user')
    const info = await api('')
    if (info.full_name !== repo || !account.id || account.id !== info.owner?.id)
      throw new InvalidLogin('请使用茶馆仓库所有者的 Token。')
    if (!info.permissions?.push)
      throw new InvalidLogin('当前账号没有仓库写权限')
    const data = await catalog()
    return data
  } catch (error) {
    disconnect()
    throw error
  }
}

export async function snapshot() {
  const head = await api('/commits/main')
  const base = head.commit.tree.sha
  const { tree, truncated } = await api('/git/trees/' + base + '?recursive=1')
  if (truncated) throw Error('文件列表不完整，已停止操作')
  return {
    head: head.sha,
    folders: repositoryFolders(tree),
    blogPaths: tree
      .filter((f) => f.path.startsWith(blogRoot))
      .map((f) => f.path),
    base,
    sources: tree.filter(
      (f) =>
        f.type === 'blob' &&
        /^docs\//.test(f.path) &&
        /\.(md|vue|[tj]s|css|json|html|ya?ml)$/i.test(f.path),
    ),
    images: tree
      .filter((f) => f.type === 'blob' && isImage(f.path))
      .map((f) => ({ ...f, url: f.path.slice(publicDir.length) })),
    posts: tree.filter(
      (f) => f.type === 'blob' && /^docs\/blog\/.+\.md$/.test(f.path),
    ),
  }
}

export async function catalog(previous = { posts: [] }) {
  const { head, posts, images, sources, folders } = await snapshot()
  const result = []
  for (let i = 0; i < posts.length; i += 4) {
    const batch = await Promise.all(
      posts.slice(i, i + 4).map(async (post) => {
        const cached = previous.posts.find(
          (p) => p.sha === post.sha && p.path === post.path,
        )
        const raw = cached?.raw ?? (await readPost(post.sha))
        return { ...summarize(post, raw, images), raw }
      }),
    )
    result.push(...batch)
  }
  const siteFiles = {}
  for (const path of [profilePath, homePath]) {
    const file = sources.find((f) => f.path === path)
    if (!file) continue
    const cached = previous.siteFiles?.[path]
    const raw = cached?.sha === file.sha ? cached.raw : await readPost(file.sha)
    siteFiles[path] = { ...file, raw }
  }
  // A moved Intro keeps its role even if the owner changes its permalink too.
  siteFiles[boardPath] =
    result.find((post) => post.board) ??
    result.find((post) => post.path === boardPath) ??
    result.find((post) => post.permalink === '/blog/Intro/')
  return {
    head,
    siteFiles,
    folders,
    posts: result.sort((a, b) => b.createTime.localeCompare(a.createTime)),
    images,
  }
}

export async function readPost(sha) {
  const blob = await api('/git/blobs/' + sha)
  return new TextDecoder().decode(
    Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0)),
  )
}

function base64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export async function createFolder(folder) {
  const state = await snapshot()
  const problem = folderProblem(folder, state.folders)
  if (problem) throw Error(problem)
  return writeTree(
    state,
    [{ ...entry, path: blogRoot + folder + '/.gitkeep', content: '' }],
    [],
    '新建文章目录 ' + folder,
  )
}

export async function commit(post, content, images = []) {
  if (
    !/^docs\/blog\/.+\.md$/.test(post.path) ||
    post.path
      .split('/')
      .some(
        (part) => !part || part === '..' || part === '.' || part.includes('\\'),
      )
  )
    throw Error('文章路径无效。')
  const { head, base, posts, blogPaths } = await snapshot()
  const original = post.originalPath || post.path
  const current = posts.find((f) => f.path === original)
  if ((current?.sha || '') !== post.sha || (!current && content === null))
    throw Error(
      '远端文章已变化，请先备份草稿并重新打开远端文章，避免覆盖他人修改。',
    )
  const moving = original !== post.path
  if (
    content !== null &&
    blogPaths.some(
      (path) => path !== current?.path && samePath(path, post.path),
    )
  )
    throw Error('目标位置已有同名文件，请同步并更改目录或文件名。')
  if (moving && (!current || content === null))
    throw Error('无法移动，请先重新打开原文。')
  if (moving && post.board) {
    const article = parseArticle(content)
    const meta = parseDocument(article.meta)
    meta.set('teahouseBoard', true)
    content = '---\n' + meta.toString() + '---\n' + article.body
  }
  const tree = [
    ...(moving ? [{ ...entry, path: original, sha: null }] : []),
    {
      ...entry,
      path: post.path,
      ...(content === null ? { sha: null } : { content }),
    },
  ]
  return writeTree(
    { head, base },
    tree,
    images,
    (moving
      ? '移动 ' + original + ' → '
      : content === null
        ? '删除 '
        : '发布 ') + post.path,
  )
}
export async function publishSite(files, values, images) {
  const changes = siteChanges(files, values)
  if (!changes.length) throw Error('没有需要发布的修改。')
  const state = await snapshot()
  const tree = changes.map(({ path, sha, content }) => {
    if (!state.sources.some((f) => f.path === path && f.sha === sha))
      throw Error(
        '站点配置或公告板已被修改。请先备份输入的文字，重新同步后再编辑。',
      )
    return { ...entry, path, content }
  })
  for (const url of [values.avatar, values.banner, values.cover]) {
    if (
      url &&
      !images.some((f) => f.url === url) &&
      !state.images.some((f) => f.url === url)
    )
      throw Error('所选图片已不存在，请重新选择。')
  }
  return writeTree(state, tree, images, '更新茶馆站点设置')
}
export async function uploadImages(images) {
  if (!images.length) throw Error('没有可上传的图片')
  return writeTree(
    await snapshot(),
    [],
    images,
    '上传 ' + images.length + ' 张图片',
  )
}
export async function deleteImage(image, library) {
  const state = await snapshot()
  if (
    state.head !== library.head ||
    !state.images.some((i) => i.path === image.path && i.sha === image.sha)
  )
    throw Error('仓库有更新，请刷新后再删除。')
  if (
    !/^\/additionfile\/writer\/[a-f0-9-]+\.(png|jpeg|webp|gif)$/i.test(
      image.url,
    ) ||
    image.path !== publicDir + image.url
  )
    throw Error('仅允许删除后台上传的图片。')
  const name = image.url.split('/').pop()
  for (const source of state.sources) {
    const raw =
      library.posts.find((post) => post.sha === source.sha)?.raw ??
      (await readPost(source.sha))
    if (raw.includes(name)) throw Error('仍有文件引用此图片：' + source.path)
  }
  return writeTree(
    state,
    [{ ...entry, path: image.path, sha: null }],
    [],
    '删除 ' + image.url,
  )
}

const entry = { mode: '100644', type: 'blob' }
async function writeTree({ head, base }, tree, images, message) {
  for (const image of images) {
    const { sha } = await api('/git/blobs', {
      content: await base64(image.file),
      encoding: 'base64',
    })
    tree.push({ ...entry, path: publicDir + image.url, sha })
  }
  const root = await api('/git/trees', { base_tree: base, tree })
  const result = await api('/git/commits', {
    message,
    tree: root.sha,
    parents: [head],
  })
  await api('/git/refs/heads/main', { sha: result.sha, force: false }, 'PATCH')
  return result.sha
}
