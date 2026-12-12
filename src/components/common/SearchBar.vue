<template>
  <form class="search-bar" @submit.prevent="submit">
    <input
      class="search-input"
      v-model="keyword"
      type="search"
      :placeholder="placeholder"
      @focus="emit('focus')"
    />
    <button class="search-btn" type="submit">搜索</button>
  </form>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps({
  placeholder: { type: String, default: '搜索本版块主题…' },
  fid: { type: [Number, String], default: '' },
})
const emit = defineEmits(['focus'])
const router = useRouter()
const keyword = ref('')

function submit() {
  const kw = keyword.value.trim()
  if (!kw) return
  const query = { keyword: kw }
  if (props.fid) query.fid = props.fid
  router.push({ name: 'Search', query })
}
</script>

<style scoped>
.search-bar {
  display: flex;
  gap: 0;
}
.search-input {
  flex: 1;
  height: 32px;
  border: 1px solid var(--color-border);
  border-right: none;
  border-radius: 3px 0 0 3px;
  padding: 0 10px;
  font-size: 13px;
  outline: none;
  min-width: 120px;
}
.search-input:focus {
  border-color: var(--color-primary);
}
.search-btn {
  height: 32px;
  padding: 0 16px;
  border: 1px solid var(--color-primary);
  background: var(--color-primary);
  color: #fff;
  border-radius: 0 3px 3px 0;
  cursor: pointer;
  font-size: 13px;
}
.search-btn:hover {
  background: var(--color-primary-dark);
}
</style>
