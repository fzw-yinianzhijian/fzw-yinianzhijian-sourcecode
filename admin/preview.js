import MarkdownIt from 'markdown-it'
import { full as emoji } from 'markdown-it-emoji'
import { alert } from '@mdit/plugin-alert'
import { container } from '@mdit/plugin-container'
import { footnote } from '@mdit/plugin-footnote'
import { mark } from '@mdit/plugin-mark'
import { sub } from '@mdit/plugin-sub'
import { sup } from '@mdit/plugin-sup'
import { tasklist } from '@mdit/plugin-tasklist'

const md = new MarkdownIt({ html: true })
  .use(emoji)
  .use(footnote)
  .use(tasklist)
  .use(mark)
  .use(sub)
  .use(sup)
const escape = md.utils.escapeHtml
const hints = {
  info: '相关信息',
  note: '注',
  tip: '提示',
  important: '重要',
  warning: '注意',
  caution: '警告',
}
md.use(alert, {
  alertNames: Object.keys(hints),
  openRender: (tokens, i) => `<div class="hint-container ${tokens[i].markup}">`,
  titleRender: (tokens, i) =>
    `<p class="hint-container-title">${hints[tokens[i].markup]}</p>`,
  closeRender: () => '</div>',
  deep: true,
})
for (const name of [
  ...Object.keys(hints),
  'danger',
  'details',
  'left',
  'center',
  'right',
]) {
  const type = name === 'danger' ? 'caution' : name
  md.use(container, {
    name,
    openRender(tokens, i, options, env) {
      if (['left', 'center', 'right'].includes(type))
        return `<div style="text-align:${type}">`
      const text = tokens[i].info.trim().slice(name.length).trim()
      const title = text
        ? md.renderInline(text, { imageUrl: env.imageUrl, posts: env.posts })
        : hints[type] || '详情'
      if (type === 'details')
        return `<details class="hint-container details"><summary>${title}</summary>`
      return `<div class="hint-container ${type}"><p class="hint-container-title">${title}</p>`
    },
    closeRender: () => (type === 'details' ? '</details>' : '</div>'),
  })
}

// Only project components with a static preview are expanded. Never compile author input.
function card(title, href) {
  const url = md.validateLink(href) ? escape(href) : ''
  return `<div class="vp-link-card"><span class="body"><a class="vp-link link no-icon" href="${url}"><span class="text">${escape(title)}</span></a>`
}
const endCard = '</span><span class="vpi-arrow-right"></span></div>'
function renderTag(tokens, i, options, { posts = [] }) {
  const raw = tokens[i].content.trim()
  if (raw.startsWith('<!--')) return ''
  if (/^<RecentPosts\s*\/>$/.test(raw)) {
    const recent = posts.filter((p) => !p.tags.includes('Pinned')).slice(0, 2)
    return (
      '<div class="recent-posts">' +
      (recent
        .map(
          (p) =>
            card(p.title, p.permalink) +
            '发布于 ' +
            escape(p.createTime.slice(0, 10)) +
            endCard,
        )
        .join('') || '<p>新故事还在路上，过会儿再来坐坐。</p>') +
      '</div>'
    )
  }
  if (/^<LinkCard\b[^>]*>$/.test(raw)) {
    const attrs = Object.fromEntries(
      [...raw.matchAll(/\s(title|href|description)=(["'])(.*?)\2/g)].map(
        (m) => [m[1], m[3]],
      ),
    )
    return (
      card(attrs.title || '', attrs.href || '') +
      (attrs.description ? '<p>' + escape(attrs.description) + '</p>' : '') +
      (raw.endsWith('/>') ? endCard : '')
    )
  }
  if (raw === '</LinkCard>') return endCard
  if (
    /^<\/?(?:br|kbd|sub|sup|mark|strong|em|del|u|b|i|s|details|summary)\s*\/?>$/i.test(
      raw,
    )
  )
    return raw
  return escape(raw)
}
md.renderer.rules.html_block = md.renderer.rules.html_inline = renderTag
md.renderer.rules.image = (tokens, i, options, env, self) => {
  const t = tokens[i],
    src = t.attrGet('src')
  if (!/^\/(?![\/\\])|^https:\/\//i.test(src))
    return escape('[图片 · ' + t.content + ']')
  t.attrSet('src', env.imageUrl?.(src) || src)
  t.attrSet('alt', t.content)
  return self.renderToken(tokens, i, options)
}
md.renderer.rules.fence = (tokens, i, options, { highlighter }) => {
  const token = tokens[i]
  const lang =
    token.info
      .trim()
      .match(/^[\w+-]+/)?.[0]
      .toLowerCase() || 'text'
  const code = token.content.replace(/\n$/, '')
  let html = '<pre class="vp-code"><code>' + escape(code) + '</code></pre>'
  if (highlighter?.getLoadedLanguages().includes(lang)) {
    html = highlighter
      .codeToHtml(code, {
        lang,
        themes: { light: 'vitesse-light', dark: 'vitesse-dark' },
        defaultColor: false,
      })
      .replace('<pre class="', '<pre class="vp-code ')
  }
  const lines = '<div class="line-number"></div>'.repeat(
    code.split('\n').length,
  )
  return `<div class="language-${lang} line-numbers-mode" data-highlighter="shiki" data-ext="${lang}">${html}<div class="line-numbers" aria-hidden="true" style="counter-reset:line-number 0">${lines}</div></div>`
}

export function renderPreview(body, env = {}) {
  return md.render(body, env)
}

let math
export function enableMath() {
  math ??= import('@mdit/plugin-katex-slim').then(({ katex }) => {
    md.use(katex, { trust: false, throwOnError: false })
  })
  return math
}
