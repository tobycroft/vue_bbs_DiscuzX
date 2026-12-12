<template>
  <div class="rich-editor" :class="{ compact }">
    <Toolbar class="editor-toolbar" :editor="editorRef" :default-config="toolbarConfig" :mode="mode" />
    <Editor
      class="editor-content"
      :style="{ height }"
      v-model="modelValue"
      :default-config="editorConfig"
      :mode="mode"
      @on-created="handleCreated"
    />
    <div v-if="!compact" class="editor-footer">
      <span class="editor-tip">支持粘贴/拖拽图片自动上传</span>
      <span class="editor-count">{{ plainLength }}/30000</span>
    </div>
  </div>
</template>

<script setup>
/**
 * wangEditor 封装：发帖 / 回复（compact 精简模式）双形态。
 * 图片粘贴、拖拽、选择上传一律走后端 /upload/image → AOSS 临时地址。
 */
import '@wangeditor/editor/dist/css/style.css'
import { shallowRef, ref, onBeforeUnmount, computed } from 'vue'
import { Editor, Toolbar } from '@wangeditor/editor-for-vue'
import api from '@/api'
import { useToast } from './useToast'

const props = defineProps({
  modelValue: { type: String, default: '' },
  /** compact=回复精简模式 */
  compact: { type: Boolean, default: false },
  placeholder: { type: String, default: '请输入内容…' },
  height: { type: String, default: '320px' },
  mode: { type: String, default: 'default' }, // default | simple
})
const emit = defineEmits(['update:modelValue'])

const { toast } = useToast()
const editorRef = shallowRef(null)
const uploading = ref(0)

// wangEditor v-model 双向：syncContent 由 @change 调用
const modelValue = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v || '<p><br></p>'),
})

const toolbarConfig = {
  excludeKeys: props.compact
    ? ['group-video', 'insertTable', 'codeBlock', 'fullScreen', 'group-image']
    : ['fullScreen'],
}

const editorConfig = {
  placeholder: props.placeholder,
  maxLength: 30000,
  MENU_CONF: {
    uploadImage: {
      // 自定义上传：文件 → 后端接口 → AOSS 临时地址
      async customUpload(file, insertFn) {
        if (file.size > 10 * 1024 * 1024) {
          toast('图片不能超过 10MB', 'error')
          return
        }
        uploading.value++
        try {
          const data = await api.upload.image(file)
          // 落库只存 aoss://bucket/md5 引用：这里插入永久地址供编辑器显示，
          // 后端发帖时会改写成规范引用，读帖时再签临时地址（temp url 会过期，不能入库）。
          const displayUrl = data.detail || data.url
          insertFn(displayUrl, file.name || '图片', displayUrl)
        } catch (e) {
          toast(e.message || '图片上传失败', 'error')
        } finally {
          uploading.value--
        }
      },
      maxFileSize: 10 * 1024 * 1024,
      allowedFileTypes: ['image/*'],
    },
  },
}

const plainLength = computed(() => {
  const doc = new DOMParser().parseFromString(props.modelValue || '', 'text/html')
  return (doc.body.textContent || '').replace(/\s/g, '').length
})

function handleCreated(editor) {
  editorRef.value = editor
}

onBeforeUnmount(() => {
  const editor = editorRef.value
  if (editor) editor.destroy()
})
</script>

<style scoped>
.rich-editor {
  border: 1px solid var(--color-border);
  border-radius: 4px;
  background: var(--color-bg-white);
  z-index: 10;
}
.editor-toolbar {
  border-bottom: 1px solid var(--color-border);
}
.editor-content {
  overflow-y: hidden;
}
.editor-footer {
  display: flex;
  justify-content: space-between;
  padding: 4px 10px;
  border-top: 1px solid var(--color-border-light);
  color: var(--color-text-secondary);
  font-size: 12px;
}
.rich-editor.compact .editor-content {
  height: 160px !important;
}
</style>
