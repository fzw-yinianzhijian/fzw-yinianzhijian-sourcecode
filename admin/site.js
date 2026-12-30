import { parseDocument } from 'yaml'
import { parseArticle } from './frontmatter.js'

export const profilePath = 'docs/.vuepress/profile.json'
export const homePath = 'docs/README.md'
export const boardPath = 'docs/blog/Articles/Intro.md'

function markdown(raw) {
  const article = parseArticle(raw)
  return { meta: parseDocument(article.meta), body: article.body }
}

function bannerIndex(meta) {
  const index = meta
    .get('config')
    ?.items?.findIndex((item) => item.get('type') === 'banner')
  if (!(index >= 0)) throw Error('首页缺少 banner 配置。')
  return ['config', index]
}

export function siteValues(files) {
  const profile = JSON.parse(files[profilePath].raw)
  const { meta } = markdown(files[homePath].raw)
  const banner = meta.getIn(bannerIndex(meta)).toJSON()
  const board = files[boardPath] && markdown(files[boardPath].raw).meta
  return {
    avatar: profile.avatar,
    name: profile.name,
    description: profile.description,
    circle: profile.circle,
    cover: board?.get('cover') || '',
    boardTitle: board?.get('title') || '',
    banner: banner.banner,
    heading: banner.hero.name,
    tagline: banner.hero.tagline,
    text: banner.hero.text,
    button: banner.hero.actions[0].text,
    secondaryButton: banner.hero.actions[1]?.text,
  }
}

export function siteChanges(files, values) {
  const before = siteValues(files)
  const changes = []
  const changed = (key) => before[key] !== values[key]
  function add(path, content) {
    changes.push({
      path: files[path].path || path,
      sha: files[path].sha,
      content,
    })
  }
  const profileKeys = ['avatar', 'name', 'description', 'circle']
  if (profileKeys.some(changed)) {
    const profile = JSON.parse(files[profilePath].raw)
    for (const key of profileKeys) profile[key] = values[key]
    add(profilePath, JSON.stringify(profile, null, 2) + '\n')
  }
  const homeFields = {
    banner: ['banner'],
    heading: ['hero', 'name'],
    tagline: ['hero', 'tagline'],
    text: ['hero', 'text'],
    button: ['hero', 'actions', 0, 'text'],
  }
  if (before.secondaryButton != null)
    homeFields.secondaryButton = ['hero', 'actions', 1, 'text']
  if (Object.keys(homeFields).some(changed)) {
    const { meta, body } = markdown(files[homePath].raw)
    const path = bannerIndex(meta)
    for (const [key, parts] of Object.entries(homeFields)) {
      if (changed(key)) meta.setIn([...path, ...parts], values[key])
    }
    add(homePath, '---\n' + meta.toString() + '---\n' + body)
  }
  if (changed('cover') || changed('boardTitle')) {
    const { meta, body } = markdown(files[boardPath].raw)
    let updatedBody = body
    if (changed('boardTitle')) meta.set('title', values.boardTitle)
    if (changed('cover')) {
      if (!(values.ratio > 0 && Number.isFinite(values.ratio)))
        throw Error('公告板图片尚未加载，请稍后重试。')
      meta.set('cover', values.cover)
      meta.setIn(['coverStyle', 'layout'], 'top')
      meta.setIn(['coverStyle', 'ratio'], values.ratio)
      if (before.cover) {
        updatedBody = body.replace(
          '![Intro](' + encodeURI(before.cover) + ')',
          '![Intro](' + encodeURI(values.cover) + ')',
        )
      }
    }
    add(boardPath, '---\n' + meta.toString() + '---\n' + updatedBody)
  }
  return changes
}
