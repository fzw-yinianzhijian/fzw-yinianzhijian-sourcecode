export const blogRoot = 'docs/blog/'

export function folderOf(path) {
  return path.slice(blogRoot.length).split('/').slice(0, -1).join('/')
}

export function ancestors(folder) {
  const parts = folder.split('/')
  return parts.map((_, i) => parts.slice(0, i + 1).join('/'))
}

// Git represents empty categories with a tracked placeholder (usually .gitkeep).
export function repositoryFolders(tree) {
  const folders = new Set()
  for (const { path, type } of tree) {
    if (!path.startsWith(blogRoot)) continue
    const folder =
      type === 'tree' ? path.slice(blogRoot.length) : folderOf(path)
    if (folder) folders.add(folder)
  }
  return expandFolders(folders)
}

export function expandFolders(paths) {
  const folders = new Set()
  for (const path of paths) {
    if (path) for (const parent of ancestors(path)) folders.add(parent)
  }
  return [...folders].sort((a, b) =>
    a.localeCompare(b, 'zh-CN', { numeric: true }),
  )
}

export function inFolder(path, folder) {
  return !folder || path === folder || path.startsWith(folder + '/')
}

export function folderProblem(folder, existing = []) {
  if (!folder) return '请输入目录名。'
  if (
    !folder
      .split('/')
      .every((part) => /^[\p{L}\p{N}_-][\p{L}\p{N}\p{M}_-]{0,59}$/u.test(part))
  )
    return '每层限 1 至 60 个中文、字母、数字、下划线或短横线，用 / 分隔层级。'
  if (new TextEncoder().encode(folder).length > 700)
    return '目录路径太长，请缩短名称。'
  const known = new Map(
    existing.map((name) => [name.normalize('NFC').toLowerCase(), name]),
  )
  for (const part of ancestors(folder)) {
    const found = known.get(part.normalize('NFC').toLowerCase())
    if (found && (part === folder || part !== found))
      return '已有目录「' + found + '」，请直接选择或换个名字。'
  }
  return ''
}

export function linkFolder(link, folders) {
  if (!link.startsWith('/blog/')) return ''
  const path = link
    .slice(6)
    .replace(/\/$/, '')
    .split('/')
    .slice(0, -1)
    .join('/')
  return (
    ancestors(path)
      .reverse()
      .find((name) => folders.includes(name)) || ''
  )
}
