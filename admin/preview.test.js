import test from 'node:test'
import assert from 'node:assert/strict'
import { enableMath, renderPreview } from './preview.js'

test('Plume hints, alignment, footnotes and ordinary line breaks render together', () => {
  const html = renderPreview(
    ':::note 公告板\n第一行\n第二行[^1]\n:::\n\n::: center\n居中\n:::\n\n[^1]: 脚注',
  )
  assert.match(html, /class="hint-container note"/)
  assert.match(html, /class="hint-container-title">公告板/)
  assert.match(html, /第一行\n第二行/)
  assert.equal(html.match(/class="footnotes"/g).length, 1)
  assert.match(html, /text-align:center/)
})
test('announcement board renders links, local attachments and two recent unpinned articles', () => {
  const body =
    '<RecentPosts />\n\n<LinkCard title="栏目" href="/blog/Drinks/">\n\n![图片](/image.png)\n\n</LinkCard>'
  const posts = ['P', 'A', 'B', 'C'].map((title) => ({
    title,
    tags: title === 'P' ? ['Pinned'] : [],
    permalink: '/blog/' + title + '/',
    createTime: '2026-12-01',
  }))
  const html = renderPreview(body, { posts, imageUrl: () => 'blob:preview' })
  assert.match(html, /href="\/blog\/A\/"/)
  assert.match(html, /href="\/blog\/B\/"/)
  assert.doesNotMatch(html, /href="\/blog\/[PC]\/"/)
  assert.match(html, /class="vp-link-card"/)
  assert.match(html, /src="blob:preview"/)
  assert.doesNotMatch(html, /RecentPosts|<LinkCard/)
})
test('no raw scripts, unsafe URLs or event handlers are emitted by component previews', () => {
  const html = renderPreview(
    '<script>alert(1)</script>\n\n<!-- secret -->\n\n<LinkCard title="title" href="javascript:alert(1)" onload="bad" />\n\n![](//other.test/pixel)',
  )
  assert.doesNotMatch(html, /<script|secret|javascript:|onload=|<img/)
})
test('math and code use KaTeX and dual-theme Shiki with numbered lines', async () => {
  await enableMath()
  const highlighter = await (await import('./highlight.js')).default
  const body = '$E=mc^2$\n\n```python\nimport sys\nprint(sys.version)\n```'
  const html = renderPreview(body, { highlighter })
  assert.match(html, /class="katex"/)
  assert.match(html, /--shiki-dark:/)
  assert.match(html, /--shiki-light:/)
  assert.equal(html.match(/class="line-number"/g).length, 2)
})
