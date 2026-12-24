import test from 'node:test'
import assert from 'node:assert/strict'
import {
  repo,
  connect,
  disconnect,
  commit,
  deleteImage,
  snapshot,
} from './github.js'

test('token gate, catalog and write checks', async (t) => {
  const prefix = 'https://api.github.com/repos/' + repo
  const image = {
    type: 'blob',
    sha: 'image',
    path: 'docs/.vuepress/public/additionfile/writer/abc.png',
  }
  const post = {
    type: 'blob',
    sha: 'original',
    path: 'docs/blog/Study/Test.md',
  }
  const raw =
    '---\ntitle: 测试\npermalink: /blog/test/\n---\n![](/additionfile/writer/abc.png)'
  let owner = 1,
    push = true,
    requests = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.headers.Authorization, 'Bearer example')
    requests.push([init.method, url])
    if (url === 'https://api.github.com/user') return Response.json({ id: 1 })
    assert.ok(url.startsWith(prefix))
    const data = {
      '': { full_name: repo, owner: { id: owner }, permissions: { push } },
      '/commits/main': { sha: 'head', commit: { tree: { sha: 'tree' } } },
      '/git/trees/tree?recursive=1': { tree: [image, post] },
      '/git/blobs/original': { content: Buffer.from(raw).toString('base64') },
    }
    const response = data[url.slice(prefix.length)]
    assert.ok(response, 'unexpected request ' + url)
    return Response.json(response)
  })
  owner = 2
  await assert.rejects(connect('example'), /所有者/)
  await assert.rejects(snapshot(), /请先连接/)
  owner = 1
  push = false
  await assert.rejects(connect('example'), /写权限/)
  push = true
  const library = await connect('example')
  assert.equal(library.posts[0].title, '测试')
  assert.deepEqual(library.posts[0].images, [library.images[0].url])
  await assert.rejects(commit({ ...post, sha: 'old' }, raw), /远端文章/)
  await assert.rejects(deleteImage(library.images[0], library), /仍有文件引用/)
  assert.ok(requests.every(([method]) => method === 'GET'))
  disconnect()
  await assert.rejects(snapshot(), /请先连接/)
})

test('move checks both paths then deletes and creates in one non-forced update', async (t) => {
  const prefix = 'https://api.github.com/repos/' + repo
  const originalPath = 'docs/blog/Articles/Intro.md'
  const path = 'docs/blog/Archive/Welcome.md'
  const post = { originalPath, path, sha: 'old', board: true }
  const raw = '---\ntitle: Intro\npermalink: /blog/Intro/\n---\nContent'
  const tree = [{ path: originalPath, type: 'blob', sha: 'old' }]
  const writes = []
  t.after(disconnect)
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === 'https://api.github.com/user') return Response.json({ id: 1 })
    const route = url.slice(prefix.length)
    if (init.method !== 'GET') {
      writes.push([route, JSON.parse(init.body)])
      return Response.json({ sha: 'result' })
    }
    return Response.json(
      {
        '': { full_name: repo, owner: { id: 1 }, permissions: { push: true } },
        '/commits/main': { sha: 'head', commit: { tree: { sha: 'root' } } },
        '/git/trees/root?recursive=1': { tree },
        '/git/blobs/old': { content: Buffer.from(raw).toString('base64') },
      }[route],
    )
  })
  await connect('mock')
  await assert.rejects(commit({ ...post, sha: 'stale' }, raw), /远端文章/)
  await assert.rejects(
    commit({ ...post, path: 'docs/blog/../oops.md' }, raw),
    /路径/,
  )
  tree.push({ path: 'docs/blog/Archive/welcome.md', type: 'blob', sha: 'new' })
  await assert.rejects(commit(post, raw), /同名/)
  assert.equal(writes.length, 0)
  tree.pop()
  await commit(post, raw)
  assert.equal(writes.length, 3)
  const [[route, update], [, revision], [ref, body]] = writes
  assert.equal(route, '/git/trees')
  assert.equal(update.base_tree, 'root')
  assert.equal(update.tree.length, 2)
  const [remove, create] = update.tree
  assert.equal(remove.path, originalPath)
  assert.equal(remove.sha, null)
  assert.equal(create.path, path)
  assert.match(create.content, /teahouseBoard: true/)
  assert.ok(create.content.includes('permalink: /blog/Intro/'))
  assert.deepEqual(revision.parents, ['head'])
  assert.equal(ref, '/git/refs/heads/main')
  assert.deepEqual(body, { sha: 'result', force: false })
})
