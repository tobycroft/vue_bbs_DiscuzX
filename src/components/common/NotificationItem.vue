<template>
  <div class="notify-item" :class="{ unread: !item.is_read }" @click="read">
    <Avatar :url="item.actor_avatar" :name="item.actor_name" size="sm" />
    <div class="notify-body">
      <span class="notify-text">
        <router-link v-if="item.actor_uid" :to="`/space/${item.actor_uid}`" class="notify-actor">
          {{ item.actor_name || '用户' }}
        </router-link>
        {{ typeLabel }}
        <span class="notify-content">{{ item.content }}</span>
      </span>
      <span class="notify-time">{{ relativeTime(item.dateline) }}</span>
    </div>
    <span v-if="!item.is_read" class="notify-dot" />
  </div>
</template>

<script setup>
/** 通知条目：type → 文案 */
import { computed } from 'vue'
import api from '@/api'
import { relativeTime } from '@/utils/format'
import Avatar from './Avatar.vue'

const props = defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['read'])

const typeLabels = {
  reply: '回复了你',
  quote: '引用了你',
  like: '赞了你',
  poke: '向你打了招呼',
  friend: '加你为好友',
  friend_apply: '向你发来好友申请',
  system: '',
}
const typeLabel = computed(() => typeLabels[props.item.type] ?? props.item.type)

async function read() {
  if (props.item.is_read) return
  try {
    await api.user.notifyRead(props.item.id)
    emit('read', props.item.id)
  } catch {
    /* 静默 */
  }
}
</script>

<style scoped>
.notify-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--color-border-light);
  cursor: pointer;
  position: relative;
}
.notify-item:hover {
  background: var(--color-sidebar);
}
.notify-item.unread {
  background: var(--color-primary-light);
}
.notify-body {
  flex: 1;
  min-width: 0;
}
.notify-text {
  font-size: 14px;
  line-height: 1.5;
}
.notify-actor {
  font-weight: 500;
}
.notify-content {
  color: var(--color-text-secondary);
}
.notify-time {
  display: block;
  font-size: 12px;
  color: var(--color-text-light);
  margin-top: 2px;
}
.notify-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-danger);
  margin-top: 6px;
  flex-shrink: 0;
}
</style>
