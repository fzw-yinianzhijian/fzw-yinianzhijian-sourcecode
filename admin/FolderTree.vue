<script setup>
import { computed, ref, watch } from 'vue'
import {
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  Files,
} from 'lucide-vue-next'
import { ancestors } from './folders.js'
import { recordState } from './catalog.js'
import { sourcePath } from './frontmatter.js'

const props = defineProps({
  folders: Array,
  files: Array,
  current: Object,
  selected: String,
})
const emit = defineEmits(['select', 'edit'])
const expanded = ref(
  new Set(!props.current && !props.selected ? ['Articles'] : []),
)
watch(
  () => props.selected,
  (folder) => {
    if (folder) for (const path of ancestors(folder)) expanded.value.add(path)
  },
  { immediate: true },
)

function toggle(folder) {
  if (expanded.value.has(folder)) expanded.value.delete(folder)
  else expanded.value.add(folder)
}
function select(folder) {
  if (props.current?.sha) return toggle(folder)
  expanded.value.add(folder)
  emit('select', folder)
}

const root = computed(() => {
  const nodes = new Map()
  function node(path) {
    if (!nodes.has(path)) {
      const parts = path.split('/')
      const name = parts.pop()
      const item = { path, name, children: [], files: [], count: 0 }
      nodes.set(path, item)
      if (path) node(parts.join('/')).children.push(item)
    }
    return nodes.get(path)
  }
  for (const path of props.folders) node(path)
  const files = props.current ? [props.current, ...props.files] : props.files
  const seen = new Set()
  for (const file of files) {
    // An edit of a published post and its source share one tree entry.
    if (file.path && seen.has(file.path)) continue
    if (file.path) seen.add(file.path)
    const path = sourcePath(file)
    node(file.folder).files.push({ file, path, name: path.split('/').pop() })
    for (const folder of ancestors(file.folder))
      if (folder) node(folder).count++
    node('').count++
  }
  return node('')
})
const rows = computed(() => {
  const result = []
  function visit(item, depth) {
    for (const folder of item.children) {
      result.push({ folder, depth })
      if (expanded.value.has(folder.path)) visit(folder, depth + 1)
    }
    for (const file of item.files) result.push({ ...file, depth })
  }
  visit(root.value, 0)
  return result
})
</script>

<template>
  <div class="folder-tree">
    <button
      v-if="!current"
      class="tree-row"
      :class="{ active: !selected }"
      @click="emit('select', '')"
    >
      <Files />全部文章 <span class="count">{{ root.count }}</span>
    </button>
    <div
      v-for="row in rows"
      :key="row.folder?.path || row.file.id || row.path"
      :style="{ '--indent': Math.min(row.depth, 7) * 15 + 'px' }"
    >
      <div
        v-if="row.folder"
        class="tree-row"
        :class="{ active: selected === row.folder.path }"
      >
        <button
          class="twisty"
          :aria-expanded="expanded.has(row.folder.path)"
          :aria-label="
            (expanded.has(row.folder.path) ? '收起 ' : '展开 ') +
            row.folder.path
          "
          @click="toggle(row.folder.path)"
        >
          <ChevronRight />
        </button>
        <button
          class="folder-choice"
          :title="row.folder.path"
          :aria-pressed="selected === row.folder.path"
          @click="select(row.folder.path)"
        >
          <FolderOpen v-if="expanded.has(row.folder.path)" /><Folder v-else />
          <span class="tree-name">{{ row.folder.name }}</span><span
            class="count"
            >{{ row.folder.count }}</span
          >
        </button>
      </div>
      <component
        v-else
        :is="current ? 'div' : 'button'"
        class="tree-row tree-file"
        :class="{ active: row.file === current }"
        :title="row.path"
        @click="!current && emit('edit', row.file)"
      >
        <FileText /><span class="tree-name">{{ row.name }}</span>
        <span v-if="row.file === current || row.file.id" class="count">{{
          row.file === current ? '当前' : recordState(row.file)
        }}</span>
      </component>
    </div>
  </div>
</template>

<style scoped>
.folder-tree {
  font-size: 13px;
  overflow: auto;
  scrollbar-width: thin;
}
.tree-row,
.folder-choice {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  width: 100%;
  min-width: 0;
  gap: 7px;
  padding: 0 8px;
  min-height: 34px;
  border-radius: 6px;
}
.tree-row {
  padding-left: calc(6px + var(--indent, 0px));
  gap: 0;
}
button.tree-row,
.tree-file {
  gap: 8px;
  padding-left: calc(9px + var(--indent, 0px));
}
.tree-row:hover {
  background: var(--faint);
}
.tree-row.active {
  background: var(--tint);
  color: var(--brand);
  font-weight: 600;
}
.tree-row button {
  background: transparent;
  padding: 0;
}
button.twisty {
  flex: none;
  width: 22px;
  height: 32px;
  color: var(--hint);
}
.twisty svg {
  width: 14px;
  transition: transform 0.16s;
}
.twisty[aria-expanded='true'] svg {
  transform: rotate(90deg);
}
.folder-choice svg {
  color: var(--brand);
}
.tree-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.count {
  margin-left: auto;
  color: var(--hint);
  font-size: 12px;
  flex: none;
  font-weight: 400;
}
.tree-file {
  color: var(--hint);
  font-size: 12px;
  min-height: 30px;
  font-weight: 400;
}
.tree-file svg {
  width: 14px;
}
</style>
