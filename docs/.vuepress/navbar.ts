/**
 * @see https://theme-plume.vuejs.press/config/navigation/ 查看文档了解配置详情
 *
 * Navbar 配置文件，它在 `.vuepress/plume.config.ts` 中被导入。
 */

import { defineNavbarConfig } from 'vuepress-theme-plume'

export default defineNavbarConfig([
  { text: '首页', link: '/' },
  { text: '博客', link: '/blog/' },
  { text: '标签', link: '/blog/tags/' },
  { text: '归档', link: '/blog/archives/' },
  {
    text: '笔记',
    items: [
      { text: '每日茶水单', link: '/blog/Drinks/Daily_tea_list_board/' },
      { text: '早些时候', link: '/blog/Memory/Past_memories/' },
      { text: '闲书与抄写', link: '/blog/Articles/Reading_clips/' },
      { text: '茶馆地图', link: '/demo/' },
    ],
  },
  { text: '写作', link: '/admin/', target: '_self' },
])
