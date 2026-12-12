<template>
  <label class="image-uploader" :class="{ uploading }">
    <input type="file" accept="image/*" hidden @change="onChange" />
    <img v-if="preview" :src="preview" class="uploader-preview" />
    <div v-else class="uploader-placeholder">
      <span class="uploader-plus">＋</span>
      <span>{{ hint }}</span>
    </div>
    <span v-if="uploading" class="uploader-mask">上传中…</span>
  </label>
</template>

<script setup>
/**
 * 单图上传（头像等）：选图 → 后端接口 → AOSS 临时地址。
 * v-model:url 绑定上传后的临时地址。
 */
import { ref } from 'vue'
import api from '@/api'
import { useToast } from './useToast'

const props = defineProps({
  modelValue: { type: String, default: '' },
  hint: { type: String, default: '点击上传图片' },
})
const emit = defineEmits(['update:modelValue', 'uploaded'])
const { toast } = useToast()

const uploading = ref(false)
const preview = ref(props.modelValue)

async function onChange(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    toast('图片不能超过 5MB', 'error')
    return
  }
  uploading.value = true
  try {
    const data = await api.upload.image(file)
    preview.value = data.url
    emit('update:modelValue', data.url)
    emit('uploaded', data)
  } catch (err) {
    toast(err.message || '上传失败', 'error')
  } finally {
    uploading.value = false
  }
}
</script>

<style scoped>
.image-uploader {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  border: 1px dashed var(--color-border);
  border-radius: 6px;
  cursor: pointer;
  overflow: hidden;
  background: var(--color-bg);
}
.image-uploader:hover {
  border-color: var(--color-primary);
}
.uploader-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.uploader-plus {
  font-size: 26px;
  color: var(--color-text-light);
}
.uploader-preview {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.uploader-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}
</style>
