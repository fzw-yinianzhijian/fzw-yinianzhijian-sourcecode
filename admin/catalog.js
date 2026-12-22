import { parseArticle, settings, tagList } from './frontmatter.js'

export const publicDir = 'docs/.vuepress/public'
export function isImage(path) {
  return (
    path.startsWith(publicDir + '/additionfile/') &&
    /\.(png|jpe?g|webp|gif|avif)$/i.test(path)
  )
}

export function references(article, images) {
  const text = article.cover + '\n' + article.body
  return images
    .filter(
      (img) => text.includes(img.url) || text.includes(encodeURI(img.url)),
    )
    .map((img) => img.url)
}

export function summarize(file, source, images) {
  const article = parseArticle(source)
  const { cover, createTime, permalink, pinned } = settings(article.meta)
  return {
    ...file,
    title: article.title,
    tags: tagList(article.tags),
    folder: file.path.split('/')[2],
    cover,
    createTime,
    permalink,
    pinned,
    images: references({ ...article, cover }, images),
  }
}
