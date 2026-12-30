<script setup>
import { ref, shallowRef, defineAsyncComponent, onMounted } from 'vue'
import { Github, ArrowRight, LockKeyhole, LoaderCircle } from 'lucide-vue-next'
import { connect, repo, disconnect } from './github'
import { rememberHours, rememberLogin, readLogin, forgetLogin } from './session'
const remember = ref(false)
const restoring = ref(false)
const cacheWarning = ref('')
const Workspace = defineAsyncComponent(() => import('./App.vue'))
const initial = shallowRef(),
  secret = ref(),
  busy = ref(false),
  error = ref('')
async function login(automatic = false) {
  if (busy.value) return
  const key = automatic ? readLogin() : secret.value.value.trim()
  if (!key) return
  busy.value = true
  restoring.value = automatic
  error.value = ''
  secret.value.value = ''
  if (!automatic) forgetLogin()
  try {
    const data = await connect(key)
    if (!automatic && remember.value && !rememberLogin(key)) {
      cacheWarning.value =
        '浏览器无法临时保存登录信息，本次登录仅在当前页面有效。'
    }
    initial.value = data
  } catch (e) {
    if (automatic && e.invalidLogin) forgetLogin()
    error.value =
      e instanceof TypeError
        ? '连接 GitHub 失败，请检查网络后重试。'
        : e.message
  } finally {
    busy.value = false
    restoring.value = false
  }
}
onMounted(() => login(true))
window.addEventListener('pagehide', () => {
  disconnect()
  initial.value = null
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
</script>
<template>
  <Workspace v-if="initial" :initial="initial" :cache-warning="cacheWarning" />
  <div class="gate" v-else>
    <a href="/" class="brand"
      ><img :src="'/additionfile/avatar.jpg'" alt="" />YNZJ's teahouse</a
    >
    <div class="card signin">
      <img
        :src="'/additionfile/teahouse/morning.webp'"
        alt="旅人在茶馆窗边看地图"
      />
      <form @submit.prevent="login()">
        <h1>茶馆后台</h1>
        <p>管理文章、草稿和图片</p>
        <p v-if="restoring" class="restoring" role="status">
          <LoaderCircle class="spin" />正在恢复登录并同步仓库…
        </p>
        <div v-show="!restoring">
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
          <label class="remember">
            <input type="checkbox" v-model="remember" :disabled="busy" />
            本标签页保持登录 {{ rememberHours }} 小时
          </label>
          <small v-if="remember"
            >仅在个人设备上使用。本站同源脚本可读取临时保存的
            Token，退出时清除。</small
          >
          <p v-if="error" role="alert">{{ error }}</p>
          <button type="submit" class="primary" :disabled="busy">
            <template v-if="busy"
              ><LoaderCircle class="spin" />正在验证并同步仓库…</template
            ><template v-else>连接仓库并进入<ArrowRight /></template>
          </button>
          <small
            ><LockKeyhole />{{
              remember
                ? '刷新或返回后台时会自动向 GitHub 验证。'
                : '未勾选时，Token 仅保留在当前页面内存中。'
            }}</small
          >
        </div>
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
