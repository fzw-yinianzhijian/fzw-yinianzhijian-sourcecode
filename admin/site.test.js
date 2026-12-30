import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import {
  boardPath,
  homePath,
  profilePath,
  siteValues,
  siteChanges,
} from './site.js'
import { parseArticle } from './frontmatter.js'
const files = Object.fromEntries(
  [boardPath, homePath, profilePath].map((path) => [
    path,
    { path, sha: path, raw: readFileSync(path, 'utf8') },
  ]),
)
const original = siteValues(files)

test('changing a profile leaves both Markdown files untouched', () => {
  assert.deepEqual(siteChanges(files, original), [])
  const description = '测试：引号 " & < >\n下一行'
  const changes = siteChanges(files, { ...original, description })
  assert.equal(changes.length, 1)
  assert.equal(changes[0].path, profilePath)
  assert.deepEqual(JSON.parse(changes[0].content), {
    ...JSON.parse(files[profilePath].raw),
    description,
  })
})
test('updating the welcome page preserves the banner mask, destination and other options', () => {
  const updated = {
    ...original,
    button: '进来',
    secondaryButton: '认识茶馆',
    heading: '一杯茶',
    text: '这里: 有茶\n请坐一坐。',
    banner: '/additionfile/January.png',
  }
  const [change] = siteChanges(files, updated)
  assert.equal(change.path, homePath)
  const before = parse(parseArticle(files[homePath].raw).meta)
  const after = parse(parseArticle(change.content).meta)
  const section = before.config.find((item) => item.type === 'banner')
  section.banner = updated.banner
  section.hero.actions[0].text = updated.button
  section.hero.actions[1].text = updated.secondaryButton
  section.hero.name = updated.heading
  section.hero.text = updated.text
  assert.deepEqual(after, before)
})
test('board retains date, links, pinned status and content except its paired illustration', () => {
  const board = {
    ...files[boardPath],
    raw: '---\ntitle: Intro\ncover: /old.png\npermalink: /blog/Intro/\ncreateTime: 2025/12/06 00:18:00\nsticky: 100\n---\n![Intro](/old.png)\n![Other](/old.png)\n<RecentPosts />',
  }
  const source = { ...files, [boardPath]: board }
  const [change] = siteChanges(source, {
    ...siteValues(source),
    cover: '/new image.png',
    ratio: 0.5,
  })
  assert.equal(change.path, boardPath)
  const { meta, body } = parseArticle(change.content)
  assert.deepEqual(parse(meta), {
    ...parse(parseArticle(board.raw).meta),
    cover: '/new image.png',
    coverStyle: { layout: 'top', ratio: 0.5 },
  })
  assert.equal(
    body,
    '![Intro](/new%20image.png)\n![Other](/old.png)\n<RecentPosts />',
  )
})

test('homepage settings update a moved board in its new location', () => {
  const path = 'docs/blog/Archive/Welcome.md'
  const moved = { ...files, [boardPath]: { ...files[boardPath], path } }
  const [change] = siteChanges(moved, { ...original, boardTitle: '新公告' })
  assert.equal(change.path, path)
  assert.equal(change.sha, files[boardPath].sha)
})
