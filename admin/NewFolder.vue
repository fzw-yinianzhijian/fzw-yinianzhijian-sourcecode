<script setup>
import { computed, onMounted, ref } from 'vue'
import { FolderPlus } from 'lucide-vue-next'
import { folderProblem } from './folders.js'
const props = defineProps({ folders: Array, parent: String, writing: Boolean })
const emit = defineEmits(['create'])
const parent = ref(props.parent || '')
const name = ref('')
const input = ref()
const folder = computed(() =>
  [parent.value, name.value.trim().normalize('NFC')].filter(Boolean).join('/'),
)
const problem = computed(() =>
  name.value.trim()
    ? folderProblem(folder.value, props.folders)
    : '请输入目录名。',
)
onMounted(() => input.value.focus())
</script>
<template>
  <form
    @submit.prevent="!problem && emit('create', folder, !writing)"
    class="new-folder"
  >
    <label
      >上级目录
      <select v-model="parent">
        <option value="">docs/blog</option>
        <option v-for="f in folders" :key="f" :value="f">
          docs/blog/{{ f }}
        </option>
      </select>
    </label>
    <label
      >目录名称
      <input
        ref="input"
        v-model="name"
        placeholder="例如 旅行 或 旅行/杭州"
        autocomplete="off"
        required
      />
    </label>
    <p v-if="problem && name.trim()" role="alert">{{ problem }}</p>
    <p v-else class="path">
      <FolderPlus />docs/blog/{{ folder }}{{ folder ? '/' : '' }}
    </p>
    <p v-if="writing">选「仅用于草稿」，目录先保存在本机，随文章一起发布。</p>
    <p>
      选「创建并同步」，立即将空目录提交到源码仓库并触发构建，文章和草稿保持不变。
    </p>
    <div class="row">
      <button
        v-if="writing"
        type="button"
        class="outline"
        :disabled="!!problem"
        @click="emit('create', folder, true)"
      >
        创建并同步
      </button>
      <button class="primary" :disabled="!!problem">
        {{ writing ? '仅用于草稿' : '创建并同步' }}
      </button>
    </div>
  </form>
</template>
<style scoped>
.new-folder label {
  display: block;
  font-weight: 500;
  margin-top: 16px;
}
.new-folder select,
.new-folder input {
  display: block;
  width: 100%;
  margin: 6px 0 0;
}
.new-folder p {
  font-size: 13px;
  color: var(--hint);
}
.new-folder .path {
  display: flex;
  gap: 6px;
  align-items: center;
  color: var(--brand);
  overflow-wrap: anywhere;
}
.new-folder .row {
  justify-content: flex-end;
  flex-wrap: wrap;
  margin-top: 22px;
}
.new-folder button {
  margin: 0;
  padding: 8px 12px;
}
</style>
