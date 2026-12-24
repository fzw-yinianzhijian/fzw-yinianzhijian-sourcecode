import test from 'node:test'
import assert from 'node:assert/strict'
import { draftBranch } from './backup.js'
import { settings } from './frontmatter.js'

const id = 'ca135634-89b0-4265-a06a-bf4f0262d2a5'
const draft = {
  ...settings(),
  id,
  folder: 'Articles',
  title: '夏日',
  slug: '',
  meta: '',
  tags: '随笔',
  body: '未发表\n![图片](/additionfile/writer/abc.png)',
  sha: '',
  time: 1234,
  images: [
    {
      url: '/additionfile/writer/abc.png',
      file: new File([new Uint8Array([0, 255, 17])], '原图.png', {
        type: 'image/png',
      }),
    },
  ],
}
const missing = () => {
  throw Object.assign(Error('missing ref'), { status: 404 })
}
test('first save creates a separate root commit with Markdown, settings and images', async () => {
  const writes = []
  const cloud = draftBranch(async (path, body) => {
    if (path === '/git/ref/heads/blog-drafts') missing()
    writes.push([path, body])
    return { sha: 'object' + writes.length }
  })
  assert.equal(await cloud.write(draft), 'object2')
  const [image, files, root, commit, ref] = writes
  assert.equal(image[1].content, 'AP8R')
  const tree = files[1].tree
  assert.ok(
    tree.find((f) => f.path === 'article.md').content.endsWith(draft.body),
  )
  assert.equal(
    JSON.parse(tree.find((f) => f.path === 'settings.json').content).id,
    id,
  )
  assert.equal(tree.find((f) => f.path === 'abc.png').sha, 'object1')
  assert.equal(root[1].base_tree, undefined)
  assert.deepEqual(commit[1].parents, [])
  assert.deepEqual(ref, [
    '/git/refs',
    { ref: 'refs/heads/blog-drafts', sha: 'object4' },
  ])
  assert.equal(writes.length, 5)
})
test('restore an edit including its original source revision, reject stale writes, remove only this draft', async () => {
  const writes = []
  const { images, body, ...fields } = draft
  const meta = {
    ...fields,
    path: 'docs/blog/Articles/Old.md',
    sha: 'published',
    folder: 'Study',
    slug: 'Moved',
    images: [{ url: images[0].url, name: '图.png', type: 'image/png' }],
  }
  const blobs = {
    meta: JSON.stringify(meta),
    text: '---\ntitle: 夏日\n---\n' + body,
    image: Buffer.from([0, 255, 17]),
  }
  const cloud = draftBranch(async (path, data, method) => {
    if (data) {
      writes.push([path, data, method])
      return { sha: 'result' }
    }
    if (path.startsWith('/git/blobs/'))
      return {
        content: Buffer.from(blobs[path.split('/').pop()]).toString('base64'),
      }
    return {
      '/git/ref/heads/blog-drafts': { object: { sha: 'head' } },
      '/git/commits/head': { tree: { sha: 'root' } },
      '/git/trees/root?recursive=1': {
        tree: [
          { path: 'README.md', type: 'blob' },
          { type: 'tree', path: id, sha: 'version' },
          { path: id + '/settings.json', sha: 'meta' },
          { path: id + '/article.md', sha: 'text' },
          { path: id + '/abc.png', sha: 'image' },
        ],
      },
    }[path]
  })
  const state = await cloud.snapshot()
  const restored = await cloud.restore(state, state.entries[0])
  assert.equal(restored.body, body)
  assert.equal(restored.sha, 'published')
  assert.equal(restored.path, meta.path)
  assert.equal(restored.folder, 'Study')
  assert.equal(restored.slug, 'Moved')
  assert.equal(restored.backupSha, 'version')
  assert.deepEqual(
    [...new Uint8Array(await restored.images[0].file.arrayBuffer())],
    [0, 255, 17],
  )
  await assert.rejects(
    cloud.write({ ...restored, backupSha: 'stale' }),
    /已变化/,
  )
  await assert.rejects(
    cloud.write({ ...restored, backupSha: 'stale' }, true),
    /已变化/,
  )
  assert.equal(writes.length, 0)
  await cloud.write(restored, true)
  assert.equal(writes[0][1].base_tree, 'root')
  assert.deepEqual(writes[0][1].tree, [
    { path: id, mode: '040000', type: 'tree', sha: null },
  ])
  assert.deepEqual(writes[1][1].parents, ['head'])
  assert.deepEqual(writes[2], [
    '/git/refs/heads/blog-drafts',
    { sha: 'result', force: false },
    'PATCH',
  ])
})
test('branch access errors do not trigger a branch creation', async () => {
  const cloud = draftBranch(async () => {
    throw Object.assign(Error('denied'), { status: 403 })
  })
  await assert.rejects(cloud.write(draft), /denied/)
})
