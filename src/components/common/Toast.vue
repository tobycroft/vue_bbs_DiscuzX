<template>
  <teleport to="body">
    <transition-group name="toast" tag="div" class="toast-host">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="`toast-${t.type}`" role="alert">
        <span class="toast-icon">{{ icons[t.type] || icons.info }}</span>
        <span class="toast-msg">{{ t.message }}</span>
      </div>
    </transition-group>
  </teleport>
</template>

<script setup>
import { toasts } from './useToast'

const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '!' }
</script>

<style>
.toast-host {
  position: fixed;
  top: 70px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3000;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  pointer-events: none;
}
.toast {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 18px;
  border-radius: 4px;
  background: var(--color-bg-white);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  font-size: 14px;
  color: var(--color-text);
}
.toast-icon {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: #fff;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.toast-success .toast-icon { background: var(--color-success); }
.toast-error .toast-icon { background: var(--color-danger); }
.toast-warning .toast-icon { background: var(--color-warning); }
.toast-info .toast-icon { background: var(--color-primary); }
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
