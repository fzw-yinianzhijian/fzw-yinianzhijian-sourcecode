import { computed } from 'vue'
import { usePostsData } from 'vuepress-theme-plume/composables'

// The welcome page isn't inside a post collection. Read the same blog
// collection here and in the Introboard, regardless of the active route.
export function useStories(count: number) {
  const posts = usePostsData()
  return computed(() =>
    (posts.value['/blog/'] ?? [])
      .filter((post) => !post.draft && !post.tags?.includes('Pinned'))
      .sort(
        (a, b) =>
          b.createTime.localeCompare(a.createTime) ||
          a.path.localeCompare(b.path),
      )
      .slice(0, count),
  )
}
