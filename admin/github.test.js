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
