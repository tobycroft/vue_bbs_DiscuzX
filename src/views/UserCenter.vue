<template>
  <div class="uc-page container">
    <div class="uc-layout">
      <!-- 侧栏：用户信息 -->
      <aside class="uc-side">
        <div class="uc-user card">
          <Avatar :url="userStore.avatarUrl" :name="userStore.username" size="xl" />
          <h3 class="uc-uname">{{ userStore.username }}</h3>
          <p class="uc-group">{{ userStore.profile?.group_name || '注册用户' }}</p>
          <div class="uc-credits">
            <div><b>{{ abbrNumber(userStore.profile?.threads) }}</b><span>主题</span></div>
            <div><b>{{ abbrNumber(userStore.profile?.replies) }}</b><span>回复</span></div>
            <div><b>{{ abbrNumber(userStore.profile?.credits) }}</b><span>积分</span></div>
          </div>
        </div>
        <nav class="uc-nav card">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            class="uc-nav-item"
            :class="{ active: activeTab === tab.key }"
            @click="switchTab(tab.key)"
          >
            {{ tab.label }}
            <span v-if="tab.key === 'notifications' && userStore.unreadNotify" class="nav-badge">
              {{ userStore.unreadNotify }}
            </span>
          </button>
        </nav>
      </aside>

      <!-- 主区 -->
      <main class="uc-main">
        <!-- 资料编辑 -->
        <section v-if="activeTab === 'profile'" class="card uc-panel">
          <h3>编辑资料</h3>
          <div class="profile-form">
            <div class="pf-row">
              <label>头像</label>
              <ImageUploader v-model="avatarUrl" @uploaded="onAvatarUploaded" />
            </div>
            <div class="pf-row">
              <label>性别</label>
              <select v-model="profileForm.gender" class="pf-select">
                <option :value="0">保密</option>
                <option :value="1">男</option>
                <option :value="2">女</option>
              </select>
            </div>
            <div class="pf-row">
              <label>所在地</label>
              <input v-model.trim="profileForm.location" class="pf-input" maxlength="50" />
            </div>
            <div class="pf-row">
              <label>个人简介</label>
              <textarea v-model.trim="profileForm.bio" class="pf-textarea" rows="4" maxlength="300" />
            </div>
            <button class="btn btn-primary" :disabled="saving" @click="saveProfile">
              {{ saving ? '保存中…' : '保存' }}
            </button>
          </div>
        </section>

        <!-- 我的主题 / 回复 / 收藏 -->
        <section v-else-if="['threads', 'replies', 'favorites'].includes(activeTab)" class="card uc-panel">
          <h3>{{ tabLabel }}</h3>
          <Loading v-if="loading" />
          <EmptyState v-else-if="!list.length" text="还没有内容" />
          <ul v-else class="item-list">
            <li v-for="it in list" :key="listKey(it)" class="item-row">
              <router-link :to="itemLink(it)" class="item-title">
                <TopicTypeTag :sticky="it.displayorder || 0" :digest="it.digest || 0" />
                {{ it.title || it.thread_title || `#${it.tid || it.item_id}` }}
              </router-link>
              <span class="item-meta">{{ relativeTime(it.dateline) }}</span>
            </li>
          </ul>
        </section>

        <!-- 好友 -->
        <section v-else-if="activeTab === 'friends'" class="card uc-panel">
          <h3>我的好友</h3>
          <Loading v-if="loading" />
          <EmptyState v-else-if="!friends.length" text="还没有好友，去用户卡片加一个吧" />
          <ul v-else class="friend-grid">
            <li v-for="f in friends" :key="f.friend_uid" class="friend-item">
              <router-link :to="`/space/${f.friend_uid}`">
                <Avatar :url="f.friend_avatar" :name="f.friend_name" size="lg" />
                <span class="friend-name">{{ f.friend_name }}</span>
              </router-link>
              <button class="friend-remove" @click="removeFriend(f)">移除</button>
            </li>
          </ul>
          <div v-if="applies.length" class="apply-block">
            <h4>收到的申请（{{ applies.length }}）</h4>
            <div v-for="a in applies" :key="a.id" class="apply-row">
              <b>{{ a.apply_name || `uid:${a.uid}` }}</b>
              <span class="apply-msg">{{ a.message }}</span>
              <button class="btn-mini" @click="acceptApply(a)">同意</button>
              <button class="btn-mini ghost" @click="rejectApply(a)">拒绝</button>
            </div>
          </div>
        </section>

        <!-- 打招呼记录 -->
        <section v-else-if="activeTab === 'pokes'" class="card uc-panel">
          <h3>打招呼记录</h3>
          <Loading v-if="loading" />
          <EmptyState v-else-if="!list.length" text="暂无打招呼记录" />
          <ul class="item-list">
            <li v-for="p in list" :key="p.id" class="item-row">
              <span>{{ p.direction === 'in' ? '收到' : '发出' }} · </span>
              <router-link :to="`/space/${p.other_uid}`">{{ p.other_name || `uid:${p.other_uid}` }}</router-link>
              <span class="item-meta">{{ relativeTime(p.dateline) }}</span>
            </li>
          </ul>
        </section>

        <!-- 积分 -->
        <section v-else-if="activeTab === 'credits'" class="card uc-panel">
          <h3>积分流水</h3>
          <Loading v-if="loading" />
          <EmptyState v-else-if="!list.length" text="暂无积分记录" />
          <ul class="item-list">
            <li v-for="c in list" :key="c.id" class="item-row">
              <span>{{ c.action }}</span>
              <b :class="c.delta >= 0 ? 'delta-plus' : 'delta-minus'">
                {{ c.delta >= 0 ? '+' : '' }}{{ c.delta }}
              </b>
              <span class="item-meta">{{ relativeTime(c.dateline) }}</span>
            </li>
          </ul>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { relativeTime, abbrNumber } from '@/utils/format'
import { useToast } from '@/components/common/useToast'
import Avatar from '@/components/common/Avatar.vue'
import ImageUploader from '@/components/common/ImageUploader.vue'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import TopicTypeTag from '@/components/common/TopicTypeTag.vue'

const userStore = useUserStore()
const { toast } = useToast()

const tabs = [
  { key: 'profile', label: '编辑资料' },
  { key: 'threads', label: '我的主题' },
  { key: 'replies', label: '我的回复' },
  { key: 'favorites', label: '我的收藏' },
  { key: 'friends', label: '好友' },
  { key: 'pokes', label: '打招呼' },
  { key: 'credits', label: '积分' },
]
const activeTab = ref('profile')
const tabLabel = computed(() => tabs.find((t) => t.key === activeTab.value)?.label || '')

const loading = ref(false)
const list = ref([])
const friends = ref([])
const applies = ref([])

const avatarUrl = ref('')
const saving = ref(false)
const profileForm = ref({ gender: 0, location: '', bio: '' })

onMounted(async () => {
  await userStore.fetchProfile()
  if (userStore.profile) {
    profileForm.value.gender = userStore.profile.gender ?? 0
    profileForm.value.location = userStore.profile.location ?? ''
    profileForm.value.bio = userStore.profile.bio ?? ''
    avatarUrl.value = userStore.profile.avatar_url ?? ''
  }
})

function switchTab(key) {
  activeTab.value = key
  if (['threads', 'replies', 'favorites', 'pokes', 'credits'].includes(key)) loadList(key)
  if (key === 'friends') loadFriends()
}

async function loadList(key) {
  loading.value = true
  try {
    const loader = { threads: 'threads', replies: 'replies', favorites: 'favorites', pokes: 'pokes', credits: 'credits' }[key]
    const data = await api.user[loader]()
    list.value = Array.isArray(data) ? data : data?.list || []
  } catch (e) {
    toast(e.message || '加载失败', 'error')
    list.value = []
  } finally {
    loading.value = false
  }
}

async function loadFriends() {
  loading.value = true
  try {
    const friendData = await api.user.friends()
    friends.value = Array.isArray(friendData) ? friendData : friendData?.list || []
    applies.value = (await api.user.friendApplies().catch(() => [])) || []
  } finally {
    loading.value = false
  }
}

const listKey = (it) => it.id ?? it.tid ?? it.pid ?? Math.random()
const itemLink = (it) => (it.tid ? `/thread/${it.tid}` : it.thread_tid ? `/thread/${it.thread_tid}` : '/')

async function saveProfile() {
  saving.value = true
  try {
    await api.user.updateProfile(profileForm.value)
    if (avatarUrl.value !== userStore.profile?.avatar_url) {
      // 头像已在上传接口落库；此处同步本地展示
    }
    await userStore.fetchProfile()
    toast('资料已保存', 'success')
  } catch (e) {
    toast(e.message || '保存失败', 'error')
  } finally {
    saving.value = false
  }
}

function onAvatarUploaded(data) {
  if (userStore.profile) userStore.profile.avatar_url = data.url
}

async function removeFriend(f) {
  try {
    await api.interact.friendRemove(f.friend_uid)
    friends.value = friends.value.filter((x) => x.friend_uid !== f.friend_uid)
    toast('已移除好友', 'success')
  } catch (e) {
    toast(e.message || '操作失败', 'error')
  }
}

async function acceptApply(a) {
  try {
    await api.interact.friendAccept(a.id)
    applies.value = applies.value.filter((x) => x.id !== a.id)
    toast('已同意好友申请', 'success')
  } catch (e) {
    toast(e.message || '操作失败', 'error')
  }
}

async function rejectApply(a) {
  try {
    await api.interact.friendReject(a.id)
    applies.value = applies.value.filter((x) => x.id !== a.id)
    toast('已拒绝', 'info')
  } catch (e) {
    toast(e.message || '操作失败', 'error')
  }
}
</script>

<style scoped>
.uc-page {
  padding: 20px 12px;
}
.uc-layout {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}
.uc-side {
  width: 220px;
  flex-shrink: 0;
}
.uc-user {
  text-align: center;
  padding: 20px 14px;
}
.uc-uname {
  margin: 10px 0 2px;
  font-size: 16px;
}
.uc-group {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.uc-credits {
  display: flex;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border-light);
}
.uc-credits > div {
  flex: 1;
}
.uc-credits b {
  display: block;
  font-size: 15px;
}
.uc-credits span {
  font-size: 11px;
  color: var(--color-text-secondary);
}
.uc-nav {
  padding: 6px 0;
  margin-top: 12px;
}
.uc-nav-item {
  display: flex;
  width: 100%;
  border: none;
  background: none;
  padding: 10px 18px;
  font-size: 14px;
  cursor: pointer;
  color: var(--color-text);
  align-items: center;
  justify-content: space-between;
}
.uc-nav-item:hover {
  background: var(--color-primary-light);
}
.uc-nav-item.active {
  color: var(--color-primary);
  font-weight: 500;
  border-left: 3px solid var(--color-primary);
}
.nav-badge {
  background: var(--color-danger);
  color: #fff;
  border-radius: 8px;
  font-size: 11px;
  padding: 0 6px;
  line-height: 16px;
}
.uc-main {
  flex: 1;
  min-width: 0;
}
.uc-panel {
  padding: 18px;
}
.uc-panel h3 {
  margin: 0 0 14px;
  font-size: 16px;
}
.profile-form .pf-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}
.profile-form label {
  width: 60px;
  font-size: 13px;
  color: var(--color-text-secondary);
  padding-top: 8px;
}
.pf-select,
.pf-input {
  flex: 1;
  height: 36px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 10px;
  outline: none;
}
.pf-textarea {
  flex: 1;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 8px 10px;
  font-size: 14px;
  resize: vertical;
}
.item-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.item-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border-light);
}
.item-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-meta {
  font-size: 12px;
  color: var(--color-text-light);
  flex-shrink: 0;
}
.delta-plus { color: var(--color-success); }
.delta-minus { color: var(--color-danger); }
.friend-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 14px;
}
.friend-item {
  text-align: center;
}
.friend-item a {
  display: block;
  color: var(--color-text);
}
.friend-name {
  display: block;
  margin-top: 6px;
  font-size: 13px;
}
.friend-remove {
  margin-top: 4px;
  border: 1px solid var(--color-border);
  background: none;
  border-radius: 3px;
  font-size: 11px;
  padding: 2px 8px;
  color: var(--color-text-secondary);
  cursor: pointer;
}
.friend-remove:hover {
  color: var(--color-danger);
  border-color: var(--color-danger);
}
.apply-block {
  margin-top: 18px;
  border-top: 1px solid var(--color-border-light);
  padding-top: 12px;
}
.apply-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
}
.apply-msg {
  flex: 1;
  color: var(--color-text-secondary);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.btn-mini {
  border: 1px solid var(--color-primary);
  background: var(--color-primary);
  color: #fff;
  border-radius: 3px;
  font-size: 12px;
  padding: 3px 10px;
  cursor: pointer;
}
.btn-mini.ghost {
  background: none;
  color: var(--color-text-secondary);
  border-color: var(--color-border);
}
</style>
