<template>
  <span class="topic-tag" :class="`tag-${type}`">{{ label }}</span>
</template>

<script setup>
/** 主题标签：置顶/精华/投票/普通分类 */
import { computed } from 'vue'

const props = defineProps({
  /** displayorder(1,2,3) / digest>0 / is_poll / 或直接传 label+type */
  sticky: { type: Number, default: 0 },
  digest: { type: Number, default: 0 },
  poll: { type: Boolean, default: false },
  typeName: { type: String, default: '' },
})

const label = computed(() => {
  if (props.sticky === 3) return '公告'
  if (props.sticky > 0) return props.sticky === 2 ? '全局置顶' : '置顶'
  if (props.digest > 0) return '精华'
  if (props.poll) return '投票'
  return props.typeName
})
const type = computed(() => {
  if (props.sticky === 3 || props.sticky > 0) return 'sticky'
  if (props.digest > 0) return 'digest'
  if (props.poll) return 'poll'
  return 'normal'
})
</script>

<style scoped>
.topic-tag {
  display: inline-block;
  font-size: 11px;
  line-height: 18px;
  padding: 0 6px;
  border-radius: 2px;
  margin-right: 6px;
  white-space: nowrap;
}
.tag-sticky {
  background: var(--color-danger);
  color: #fff;
}
.tag-digest {
  background: var(--color-warning);
  color: #fff;
}
.tag-poll {
  background: var(--color-primary-light);
  color: var(--color-primary);
}
.tag-normal {
  background: var(--color-border-light);
  color: var(--color-text-secondary);
}
</style>
