<script setup lang="ts">
import { ArrowRight, ArrowUpRight, Mail } from 'lucide-vue-next'
import { useStories } from '../stories'

const stories = useStories(4)
const shelves: Record<string, string> = {
  Articles: '随笔',
  Drinks: '茶水单',
  Memory: '旧事',
  Study: '学习',
}
</script>

<template>
  <section class="tea-shelf" aria-label="茶馆近况">
    <div class="journal">
      <div class="shelf-heading">
        <h2>最近的故事</h2>
        <RouterLink class="more-link" to="/blog/"
          >全部文章 <ArrowRight :size="16"
        /></RouterLink>
      </div>
      <RouterLink
        v-for="post in stories"
        :key="post.path"
        class="story"
        :to="post.path"
      >
        <time :datetime="post.createTime.slice(0, 10).replaceAll('/', '-')">{{
          post.createTime.slice(0, 10).replaceAll('/', '.')
        }}</time>
        <span>{{ post.title }}</span>
        <small v-if="post.categoryList?.length">{{
          shelves[post.categoryList[0].name] || post.categoryList[0].name
        }}</small>
        <ArrowUpRight class="story-arrow" :size="17" />
      </RouterLink>
    </div>
    <div class="postcard">
      <div class="stamp" aria-hidden="true"></div>
      <h2>旅人来信</h2>
      <p>你是从哪里来的？<br />路上遇见了什么好玩的事？</p>
      <a
        class="more-link"
        href="mailto:ynzj-teahouse@foxmail.com?subject=旅人来信"
        ><Mail :size="17" /> 写封信给茶馆</a
      >
    </div>
  </section>
</template>

<style scoped>
.tea-shelf {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: clamp(42px, 7vw, 120px);
  align-items: center;
  margin: auto;
  width: min(84%, 1140px);
  padding: clamp(56px, 6vw, 96px) 0;
}
.tea-shelf h2 {
  color: var(--tea-ink);
  font: 400 clamp(30px, 2.4vw, 40px)/1.3 var(--tea-brush);
  letter-spacing: 0.06em;
}
.shelf-heading,
.story,
.more-link {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}
.shelf-heading {
  margin-bottom: 20px;
}
.more-link {
  width: fit-content;
  color: var(--vp-c-brand-1);
  font-size: 14px;
  font-weight: 550;
}
.story {
  color: var(--vp-c-text-1);
  padding: 18px 0;
  gap: 18px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.story span {
  flex: 1;
  font: 600 18px/1.6 var(--tea-serif);
  overflow-wrap: anywhere;
}
.story time,
.story small {
  color: var(--vp-c-text-2);
  font-size: 13px;
}
.story time {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
}
.story-arrow {
  color: var(--vp-c-text-3);
  transition: transform 0.2s;
}
.story:hover .story-arrow {
  transform: translate(2px, -2px);
}
.story:hover,
.more-link:hover {
  color: var(--tea-rust);
}
.postcard {
  position: relative;
  padding: 36px 32px;
  transform: rotate(1.5deg);
  background: var(--tea-letter);
  border: 1px solid var(--vp-c-divider);
  border-radius: 4px;
  box-shadow:
    0 8px 18px #533e2310,
    0 2px 4px #533e2309;
}
.postcard::after {
  content: '';
  position: absolute;
  inset: 7px;
  border: 1px solid var(--vp-c-divider);
  pointer-events: none;
}
.postcard p {
  margin: 20px 0 28px;
  font: 16px/2.25 var(--tea-serif);
  background: repeating-linear-gradient(
    transparent 0 calc(2.25em - 1px),
    var(--vp-c-divider) calc(2.25em - 1px) 2.25em
  );
}
.stamp {
  position: absolute;
  right: 24px;
  top: 21px;
  width: 64px;
  height: 74px;
  transform: rotate(6deg);
  border: 5px solid #fffcf0;
  outline: 2px dashed var(--tea-letter);
  background: url(/additionfile/teahouse/morning.webp) 52% 65% / auto 135%;
  box-shadow: 0 0 0 1px #78512531;
}
.stamp::before {
  content: '';
  position: absolute;
  right: 29px;
  top: 25px;
  width: 72px;
  height: 30px;
  opacity: 0.7;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='30' fill='none' stroke='%23867760'%3E%3Cpath d='M1 6q9 -6 18 0t18 0t18 0t18 0M1 12q9 -6 18 0t18 0t18 0M1 18q9 -6 18 0t18 0t18 0t18 0M1 24q9 -6 18 0t18 0t18 0'/%3E%3C/svg%3E");
}
@media (max-width: 960px) {
  .tea-shelf {
    width: 88%;
    gap: 32px;
    grid-template-columns: 1.2fr 1fr;
  }
  .story {
    gap: 10px;
  }
  .story small {
    display: none;
  }
}
@media (max-width: 760px) {
  .tea-shelf {
    grid-template-columns: 100%;
    max-width: 520px;
    gap: 56px;
  }
  .story span {
    font-size: 17px;
  }
  .postcard {
    padding: 32px 24px;
  }
  .stamp {
    width: 52px;
    height: 60px;
  }
  .stamp::before {
    right: 8px;
    width: 50px;
  }
}
</style>
