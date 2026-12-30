import { defineClientConfig } from 'vuepress/client'
import RecentPosts from './theme/components/RecentPosts.vue'
import TeaShelf from './theme/components/TeaShelf.vue'
import TeahouseLayout from './theme/TeahouseLayout.vue'
import './theme/styles/custom.css'

export default defineClientConfig({
  layouts: { Layout: TeahouseLayout, NotFound: TeahouseLayout },
  enhance({ app }) {
    app.component('RecentPosts', RecentPosts)
    app.component('TeaShelf', TeaShelf)
  },
})
