import test from 'node:test'
import assert from 'node:assert/strict'
import {
  repositoryFolders,
  folderOf,
  folderProblem,
  linkFolder,
  inFolder,
} from './folders.js'
import { sourcePath, permalink, validate } from './frontmatter.js'
import { connect, createFolder, disconnect, repo } from './github.js'

test('empty directories, parents, nested paths and filters', () => {
  const paths = repositoryFolders([
    { type: 'tree', path: 'docs/blog/Articles' },
    { type: 'blob', path: 'docs/blog/旅行/杭州/.gitkeep' },
    { type: 'blob', path: 'docs/blog/旅行/杭州/西湖/一天.md' },
    { type: 'blob', path: 'docs/blog/Intro.md' },
    { type: 'blob', path: 'docs/blogs/other/test.md' },
  ])
  assert.deepEqual(
    new Set(paths),
    new Set(['Articles', '旅行', '旅行/杭州', '旅行/杭州/西湖']),
  )
  assert.equal(folderOf('docs/blog/旅行/杭州/西湖/一天.md'), '旅行/杭州/西湖')
  assert.equal(inFolder('旅行/杭州/西湖', '旅行/杭州'), true)
  assert.equal(inFolder('旅行/杭州湾', '旅行/杭州'), false)
  assert.equal(linkFolder('/blog/旅行/杭州/游记/', paths), '旅行/杭州')
  assert.equal(linkFolder('/other/旅行/杭州/游记/', paths), '')
})

test('a new post uses the selected folder without changing a manual link', () => {
  const post = { folder: '生活/随笔', title: '过冬', body: '下雪' }
  assert.equal(sourcePath(post), 'docs/blog/生活/随笔/过冬.md')
  assert.equal(permalink(post), '/blog/生活/随笔/过冬/')
  assert.equal(permalink({ ...post, permalink: '/kept/' }), '/kept/')
  assert.equal(validate(post), '')
  for (const folder of [
    '../bad',
    'a//b',
    '/outside',
    'a/../b',
    'a/',
    '.git',
    'a\\b',
    'a b',
    'a?b',
    '',
  ]) {
    assert.ok(folderProblem(folder))
    assert.ok(validate({ ...post, folder }))
  }
  assert.ok(folderProblem('study', ['Study']))
  assert.ok(folderProblem('study/笔记', ['Study']))
  assert.equal(folderProblem('Study/笔记', ['Study']), '')
})

test('sync creates only a placeholder, checks for concurrent creation and never forces main', async (t) => {
  const prefix = 'https://api.github.com/repos/' + repo
  const writes = []
  const tree = [{ type: 'blob', path: 'docs/blog/空目录/.gitkeep' }]
  t.after(disconnect)
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === 'https://api.github.com/user') return Response.json({ id: 1 })
    const path = url.slice(prefix.length)
    if (init.method !== 'GET') {
      writes.push([path, JSON.parse(init.body)])
      return Response.json({ sha: 'result' })
    }
    return Response.json(
      {
        '': { full_name: repo, owner: { id: 1 }, permissions: { push: true } },
        '/commits/main': { sha: 'head', commit: { tree: { sha: 'tree' } } },
        '/git/trees/tree?recursive=1': { tree },
      }[path],
    )
  })
  const library = await connect('mock')
  assert.deepEqual(library.folders, ['空目录'])
  tree.push({ type: 'tree', path: 'docs/blog/另一台设备' })
  await assert.rejects(createFolder('另一台设备'), /已有目录/)
  await assert.rejects(createFolder('../bad'))
  assert.equal(writes.length, 0)
  await createFolder('旅行/杭州')
  assert.deepEqual(writes[0], [
    '/git/trees',
    {
      base_tree: 'tree',
      tree: [
        {
          mode: '100644',
          type: 'blob',
          path: 'docs/blog/旅行/杭州/.gitkeep',
          content: '',
        },
      ],
    },
  ])
  assert.deepEqual(writes[1][1].parents, ['head'])
  assert.deepEqual(writes[2], [
    '/git/refs/heads/main',
    { sha: 'result', force: false },
  ])
})
