<script setup>
import { computed } from 'vue'
import { threadIconOption } from '@/utils/threadIcons'
import readIcon from '@/assets/icons/thread-read.png'
import unreadIcon from '@/assets/icons/thread-unread.png'

const props = defineProps({
  icon: { type: String, default: '' },
  isPoll: { type: Boolean, default: false },
  isNew: { type: Boolean, default: false },
})

// 显示优先级：版主手工指定图标 > 特殊主题类型（投票）> 默认已读/未读（提供的两张 PNG 图标）。
const kind = computed(() => {
  if (props.icon) return props.icon
  if (props.isPoll) return 'poll'
  return 'default'
})
const option = computed(() => threadIconOption(kind.value))
const label = computed(() => (kind.value === 'default' ? '普通帖' : option.value?.label || kind.value))
const tip = computed(() => `${label.value} · ${props.isNew ? '未读' : '已读'}`)
</script>

<template>
  <span class="thread-icon" :class="{ unread: isNew }" :title="tip">
    <img v-if="kind === 'default'" class="icon-img" :src="isNew ? unreadIcon : readIcon" alt="" />
    <i v-else-if="option?.fa" class="icon-fa fa-solid" :class="option.fa" aria-hidden="true"></i>
    <span v-else class="icon-emoji">📄</span>
  </span>
</template>

<style scoped>
.thread-icon {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-light);
  flex-shrink: 0;
}

.thread-icon.unread {
  color: var(--color-warning);
}

.icon-img {
  width: 17px;
  height: 17px;
  display: block;
  image-rendering: -webkit-optimize-contrast;
}

.icon-fa {
  font-size: 16px;
  line-height: 1;
}

.icon-emoji {
  font-size: 16px;
  line-height: 1;
}
</style>
