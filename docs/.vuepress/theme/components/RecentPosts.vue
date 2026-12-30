<script setup lang="ts">
import { useStories } from '../stories'

const recentPosts = useStories(2)
</script>

<template>
  <div class="recent-posts">
    <LinkCard
      v-for="post in recentPosts"
      :key="post.path"
      :title="post.title"
      :href="post.path"
    >
      发布于 {{ post.createTime.slice(0, 10).replaceAll('/', '-') }}
    </LinkCard>
    <p v-if="recentPosts.length === 0">新故事还在路上，过会儿再来坐坐。</p>
  </div>
</template>
