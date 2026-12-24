import test from 'node:test'
import assert from 'node:assert/strict'
import {
  articleRows,
  recordState,
  matchesPublished,
  summarize,
} from './catalog.js'
import { parseArticle, settings } from './frontmatter.js'

const raw =
  '---\ntitle: 原文\ncreateTime: 2026/12/22 09:30:00\npermalink: /blog/old/\ntags: [风景]\n---\n![](/old.png)'
const images = [{ url: '/old.png' }, { url: '/new.png' }]
const file = { path: 'docs/blog/旅行/原文.md', sha: 'base' }
const post = { ...summarize(file, raw, images), raw }
const parsed = parseArticle(raw)
const local = {
  ...file,
  ...parsed,
  ...settings(parsed.meta),
  folder: '旅行',
  images: [],
  id: 'edit',
}
const library = { posts: [post], images }

test('editing a published post keeps one row, the original URL and all image references', () => {
  const edit = {
    ...local,
    body: '![](/new.png)',
    title: '新标题',
    permalink: '/blog/changed/',
  }
  const rows = articleRows([edit, { ...local, id: 'older' }], library)
  assert.equal(rows.length, 1)
  assert.equal(recordState(rows[0]), '修改中')
  assert.equal(rows[0].title, '新标题')
  assert.equal(rows[0].original.permalink, '/blog/old/')
  assert.deepEqual(rows[0].images, ['/new.png', '/old.png'])
  assert.equal(recordState(articleRows([], library)[0]), '已发表')
})
test('a new draft with an identical filename stays independent', () => {
  const draft = { ...local, sha: '', path: undefined, id: 'new' }
  const rows = articleRows([draft], library)
  assert.deepEqual(rows.map(recordState), ['草稿', '已发表'])
})
test('unchanged documents have no local edit, and remote changes never erase pending work', () => {
  assert.equal(matchesPublished(local, post), true)
  for (const changes of [
    { body: '新内容' },
    { tags: '新标签' },
    { images: [{}] },
    { pinned: true },
    { title: '新标题' },
  ]) {
    assert.equal(matchesPublished({ ...local, ...changes }, post), false)
  }
  const updated = { ...post, sha: 'updated' }
  assert.equal(matchesPublished(local, updated), false)
  assert.equal(matchesPublished(local, undefined), false)
  const [row] = articleRows([local], { posts: [updated], images })
  assert.equal(row.sha, 'base')
  assert.equal(row.original.sha, 'updated')
  assert.equal(
    recordState(articleRows([local], { posts: [], images })[0]),
    '修改中',
  )
})

test('path-only revisions keep their identity and survive autosave', () => {
  const original = { ...local, slug: '原文' }
  assert.equal(matchesPublished(original, post), true)
  for (const change of [{ folder: 'Study' }, { slug: '新名字' }]) {
    const edited = { ...original, ...change }
    assert.equal(matchesPublished(edited, post), false)
    const rows = articleRows([edited], library)
    assert.equal(rows.length, 1)
    assert.equal(rows[0].original.path, local.path)
  }
})
