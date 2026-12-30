<script setup lang="ts">
import { usePageFrontmatter } from 'vuepress/client'
import { Layout as PlumeLayout, NotFound } from 'vuepress-theme-plume/client'
import TeaPlayer from './components/TeaPlayer.vue'

const frontmatter = usePageFrontmatter()
</script>

<template>
  <component :is="frontmatter.layout === 'NotFound' ? NotFound : PlumeLayout">
    <template #footer-content>
      <div class="trail-end">
        <svg
          viewBox="0 0 180 38"
          width="164"
          height="35"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="97" cy="14" r="10" fill="#eca743" />
          <g
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              d="M1 30q21 0 35-5l24-11 8 3 14-10 28 18 16-9 16 8q14 6 36 6"
              fill="var(--vp-c-bg)"
            />
            <path
              d="M27 30q19-2 35-2t34 2q18 2 44-2M54 22l6-3 7 3m2-5 13 7m16-4 24 10M80 35h26"
            />
            <path d="m125 5 4 2 5-3m4 6 3 2 4-2" />
          </g>
        </svg>
        <p>茶馆一直在，路上见。</p>
        <small>YNZJ's teahouse &nbsp;·&nbsp; VuePress &amp; Plume</small>
      </div>
    </template>
    <template #nav-bar-content-before><TeaPlayer /></template>
  </component>
</template>
