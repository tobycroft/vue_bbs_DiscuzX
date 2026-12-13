<script setup>
import { onMounted } from 'vue'
import { useSiteStore } from '@/stores/site'
import AnnouncementBar from '../components/forum/AnnouncementBar.vue'
import ForumDashboard from '../components/forum/ForumDashboard.vue'
import ForumSectionList from '../components/forum/ForumSectionList.vue'

const siteStore = useSiteStore()
onMounted(() => siteStore.load())
</script>

<template>
  <div class="forum-index container">
    <ForumDashboard />
    <AnnouncementBar />
    <ForumSectionList />
  </div>
</template>

<style scoped>
.forum-index {
  padding-top: 16px;
  padding-bottom: 8px;
}
</style>
