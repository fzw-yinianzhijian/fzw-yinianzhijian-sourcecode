<script setup>
import { ref, shallowRef, defineAsyncComponent } from 'vue'
import { Github, ArrowRight, LockKeyhole, LoaderCircle } from 'lucide-vue-next'
import { connect, repo, disconnect } from './github'
const Workspace = defineAsyncComponent(() => import('./App.vue'))
const initial = shallowRef(),
  secret = ref(),
  busy = ref(false),
  error = ref('')
async function login() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const key = secret.value.value.trim()
  secret.value.value = ''
  try {
    initial.value = await connect(key)
  } catch (e) {
    error.value =
      e instanceof TypeError
        ? '连接 GitHub 失败，请检查网络后重试。'
        : e.message
  } finally {
    busy.value = false
  }
}
window.addEventListener('pagehide', () => {
  disconnect()
  initial.value = null
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
</script>
<template>
  <Workspace v-if="initial" :initial="initial" />
  <div class="gate" v-else>
    <a href="/" class="brand"
      ><img :src="'/additionfile/avatar.jpg'" alt="" />YNZJ's teahouse</a
    >
    <div class="card signin">
      <img :src="'/additionfile/intro-board.png'" alt="茶馆公告板" />
      <form @submit.prevent="login">
        <h1>茶馆后台</h1>
        <p>管理文章、草稿和图片</p>
        <label for="key"><Github />GitHub Token</label>
        <input
          id="key"
          ref="secret"
          type="password"
          autocomplete="off"
          required
          placeholder="输入仓库所有者的 Token"
          :disabled="busy"
        />
        <p v-if="error" role="alert">{{ error }}</p>
        <button type="submit" class="primary" :disabled="busy">
          <template v-if="busy"
            ><LoaderCircle class="spin" />正在验证并同步仓库…</template
          ><template v-else>连接仓库并进入<ArrowRight /></template>
        </button>
        <small
          ><LockKeyhole />Token 只保留在本页内存中，刷新后需重新登录。</small
        >
        <details>
          <summary>如何获取 Token？</summary>
          <p>
            用仓库所有者账号<a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noopener noreferrer"
              >创建 Fine-grained Token</a
            >，仅选择 {{ repo }}，将 Contents 设为 Read and write。
          </p>
        </details>
      </form>
    </div>
  </div>
</template>
