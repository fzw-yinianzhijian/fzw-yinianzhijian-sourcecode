import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { parse } from 'yaml'
import {
  parseArticle,
  header,
  settings,
  validate,
  draftName,
  sourcePath,
  permalink,
} from './frontmatter.js'

test('existing articles keep metadata and body when opened and saved', () => {
  const root = 'docs/blog/'
  for (const file of readdirSync(root, { recursive: true }).filter((path) =>
    path.endsWith('.md'),
  )) {
    const source = parseArticle(readFileSync(root + file, 'utf8'))
    const result = parseArticle(
      header({ ...source, ...settings(source.meta) }) + source.body,
    )
    assert.deepEqual(parse(result.meta), parse(source.meta), file)
    assert.equal(result.body, source.body, file)
  }
})

test('commented settings stay off until selected; unrelated metadata survives', () => {
  const source = parseArticle(
    '---\ntitle: 茶馆\npermalink: /blog/Tea/\ncustom: keep\n# sticky: 100\n# cover: /demo.png\n---\nHello',
  )
  const d = { ...source, ...settings(source.meta) }
  assert.equal(d.pinned, false)
  assert.equal(d.cover, '')
  Object.assign(d, {
    cover: '/demo.png',
    layout: 'left',
    width: 200,
    ratio: 0.48364,
    pinned: true,
    priority: 100,
    tags: 'Study，Monthly, Study',
  })
  const updated = parseArticle(header(d) + d.body)
  const meta = parse(updated.meta)
  assert.deepEqual(meta.coverStyle, {
    layout: 'left',
    width: 200,
    ratio: 0.48364,
  })
  assert.equal(meta.sticky, 100)
  assert.equal(meta.custom, 'keep')
  assert.deepEqual(meta.tags, ['Study', 'Monthly'])
  const disabled = parse(
    parseArticle(header({ ...d, ...updated, cover: '', pinned: false })).meta,
  )
  for (const key of ['cover', 'coverStyle', 'sticky'])
    assert.equal(key in disabled, false)
})

test('automatic permalink and numeric settings', () => {
  const d = {
    ...settings(),
    title: '新文章',
    tags: '',
    folder: 'Articles',
    slug: 'Exam_Nation',
    body: 'hello',
  }
  assert.equal(validate(d), '')
  assert.equal(
    parse(parseArticle(header(d)).meta).permalink,
    '/blog/Articles/Exam_Nation/',
  )
  assert.ok(validate({ ...d, cover: '/x.jpg', ratio: 0 }))
  assert.ok(validate({ ...d, permalink: '../test' }))
})

test('title, directory and manual overrides control new post addresses', () => {
  const d = {
    ...settings(),
    title: '茶馆 / 随笔 2026',
    folder: 'Articles',
    body: '脚步声',
    tags: '',
  }
  assert.equal(sourcePath(d), 'docs/blog/Articles/茶馆_随笔_2026.md')
  d.folder = 'Study'
  assert.equal(permalink(d), '/blog/Study/茶馆_随笔_2026/')
  d.slug = 'Winter'
  assert.equal(permalink(d), '/blog/Study/Winter/')
  d.permalink = '/blog/old/'
  d.title = '冬至'
  assert.equal(permalink(d), '/blog/old/')
  assert.match(validate(d, [{ path: 'docs/blog/Study/Winter.md' }]), /同名/)
  assert.match(
    validate(d, [{ path: 'docs/blog/Study/Else.md', permalink: d.permalink }]),
    /已被其他文章/,
  )
})

test('untitled drafts share a daily sequence with existing source files', () => {
  const date = '2026-12-22T09:30:00'
  const posts = [{ path: 'docs/blog/Study/random_draft_20261222_2.md' }]
  const d = {
    title: '',
    folder: 'Articles',
    body: 'hello',
    tags: '',
    createTime: date,
    fallback: draftName(date, posts, []),
  }
  assert.equal(d.fallback, 'random_draft_20261222_3')
  assert.equal(draftName(date, posts, [d]), 'random_draft_20261222_4')
  assert.equal(draftName('2026-12-23', posts, [d]), 'random_draft_20261223_1')
  assert.equal(validate(d), '')
  const parsed = parseArticle(header(d) + d.body)
  assert.equal(parsed.title, d.fallback)
  assert.equal(
    parse(parsed.meta).permalink,
    '/blog/Articles/random_draft_20261222_3/',
  )
})

test('an existing article can change directory and filename independently of its public URL', () => {
  const d = {
    ...settings(),
    path: 'docs/blog/Articles/Old.md',
    folder: 'Archive/旅行',
    slug: 'New',
    title: '茶馆',
    tags: '',
    body: '正文',
    permalink: '/blog/Old/',
  }
  assert.equal(validate(d), '')
  assert.equal(sourcePath(d), 'docs/blog/Archive/旅行/New.md')
  assert.equal(parse(parseArticle(header(d)).meta).permalink, '/blog/Old/')
  assert.match(validate(d, [{ path: 'docs/blog/Archive/旅行/new.md' }]), /同名/)
  assert.ok(validate({ ...d, slug: '../escape' }))
  assert.ok(validate({ ...d, folder: '../escape' }))
})
