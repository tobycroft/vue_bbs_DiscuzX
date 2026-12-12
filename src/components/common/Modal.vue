<template>
  <teleport to="body">
    <transition name="modal">
      <div v-if="visible" class="modal-mask" @click.self="onMaskClick">
        <div class="modal-box" :style="{ width }">
          <div class="modal-header">
            <h3>{{ title }}</h3>
            <button v-if="closable" class="modal-close" @click="close">✕</button>
          </div>
          <div class="modal-body">
            <slot />
          </div>
          <div v-if="$slots.footer" class="modal-footer">
            <slot name="footer" />
          </div>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup>
/**
 * 通用弹窗。v-model:visible 控制显隐。
 */
const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  width: { type: String, default: '460px' },
  closable: { type: Boolean, default: true },
  /** 点击遮罩是否关闭 */
  maskClose: { type: Boolean, default: true },
})
const emit = defineEmits(['update:visible', 'close'])

function close() {
  emit('update:visible', false)
  emit('close')
}
function onMaskClick() {
  if (props.maskClose) close()
}
</script>

<style scoped>
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 2000;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 10vh;
}
.modal-box {
  background: var(--color-bg-white);
  border-radius: 6px;
  max-width: calc(100vw - 32px);
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--color-border-light);
}
.modal-header h3 {
  margin: 0;
  font-size: 16px;
}
.modal-close {
  border: none;
  background: none;
  cursor: pointer;
  font-size: 14px;
  color: var(--color-text-secondary);
}
.modal-body {
  padding: 18px;
  overflow-y: auto;
}
.modal-footer {
  padding: 12px 18px;
  border-top: 1px solid var(--color-border-light);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
