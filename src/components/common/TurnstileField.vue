<template>
  <div class="turnstile-field">
    <div ref="box" class="turnstile-box"></div>
    <p v-if="error" class="turnstile-error">{{ error }}</p>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { renderTurnstile } from '@/utils/turnstile'

const props = defineProps({
  theme: { type: String, default: 'auto' },
})
const emit = defineEmits(['verified'])
const box = ref(null)
const error = ref('')
let instance = null

onMounted(async () => {
  try {
    instance = await renderTurnstile(box.value, {
      theme: props.theme,
      onToken: (token) => {
        if (token) {
          error.value = ''
          emit('verified', token)
        }
      },
    })
  } catch {
    error.value = '人机验证加载失败，请检查网络后刷新页面'
  }
})

onBeforeUnmount(() => instance?.remove())

async function getToken() {
  const token = instance?.getToken() || ''
  if (!token) error.value = '请完成人机验证'
  return token
}

function reset() {
  instance?.reset()
}

defineExpose({ getToken, reset })
</script>

<style scoped>
.turnstile-field {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0 0 14px;
  min-height: 65px;
}
.turnstile-box {
  min-height: 65px;
  max-width: 100%;
  overflow: hidden;
}
.turnstile-error {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--color-danger);
}
</style>
