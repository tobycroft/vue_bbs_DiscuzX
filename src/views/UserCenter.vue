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
            <div class="pf-row">
              <label>界面风格</label>
              <select v-model="themeForm" class="pf-select">
                <option value="">跟随站点默认</option>
                <option value="default">默认风格</option>
                <option value="classic">经典风格（老版 Discuz）</option>
              </select>
              <button class="btn btn-ghost btn-small" :disabled="savingTheme" @click="saveTheme">
                {{ savingTheme ? '切换中…' : '切换风格' }}
              </button>
            </div>
            <div class="pf-row">
              <label>色彩模式</label>
              <select class="pf-select" :value="siteStore.colorMode" @change="onColorModeChange">
                <option value="auto">自动（跟随系统）</option>
                <option value="light">明亮模式</option>
                <option value="dark">暗黑模式</option>
              </select>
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

        <!-- 浏览历史 -->
        <section v-else-if="activeTab === 'history'" class="card uc-panel">
          <div class="panel-head">
            <h3>浏览历史</h3>
            <button
              class="btn btn-ghost btn-small"
              :disabled="historyLoading || !historyRows.length"
              @click="clearAllHistory"
            >
              清空
            </button>
          </div>
          <Loading v-if="historyLoading && !historyRows.length" />
          <EmptyState v-else-if="!historyRows.length" text="暂无浏览历史" />
          <ul v-else class="item-list">
            <li v-for="h in historyRows" :key="h.tid" class="item-row">
              <router-link :to="`/thread/${h.tid}`" class="item-title">
                {{ h.title || `#${h.tid}` }}
              </router-link>
              <span class="item-meta">{{ h.author_name || '匿名' }} · {{ relativeTime(h.dateline) }}</span>
              <button class="btn-mini ghost" @click="clearOneHistory(h)">删除</button>
            </li>
          </ul>
          <div v-if="historyHasMore" class="load-more">
            <button class="btn btn-ghost btn-small" :disabled="historyLoading" @click="loadHistory({ more: true })">
              {{ historyLoading ? '加载中…' : '加载更多' }}
            </button>
          </div>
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
              <div class="friend-actions">
                <button class="btn-mini" @click="openChat(f)">聊天</button>
                <button class="friend-remove" @click="removeFriend(f)">移除</button>
              </div>
            </li>
          </ul>
          <div class="apply-block">
            <h4>收到的申请（{{ applies.length }}）</h4>
            <p v-if="!applies.length" class="apply-empty">暂无收到的申请</p>
            <div v-for="a in applies" :key="a.id" class="apply-row">
              <router-link :to="`/space/${a.uid}`">{{ a.apply_name || `uid:${a.uid}` }}</router-link>
              <span class="apply-msg">{{ a.message }}</span>
              <button class="btn-mini" @click="acceptApply(a)">同意</button>
              <button class="btn-mini ghost" @click="rejectApply(a)">拒绝</button>
            </div>
          </div>

          <div class="apply-block">
            <h4>发出的申请（{{ sentApplies.length }}）</h4>
            <p v-if="!sentApplies.length" class="apply-empty">暂无发出的申请</p>
            <div v-for="a in sentApplies" :key="a.id" class="apply-row">
              <router-link :to="`/space/${a.to_uid}`">{{ a.target_name || `uid:${a.to_uid}` }}</router-link>
              <span class="apply-msg">{{ a.message }}</span>
              <span class="apply-status">{{ applyStatusText(a.status) }}</span>
              <span class="item-meta">{{ relativeTime(a.dateline) }}</span>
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

        <!-- 账号安全 -->
        <section v-else-if="activeTab === 'security'" class="card uc-panel">
          <h3>账号安全</h3>
          <div class="setting-form">
            <div class="pf-row">
              <label>邮箱</label>
              <input
                v-model.trim="emailForm.email"
                class="pf-input"
                type="email"
                maxlength="100"
                placeholder="用于接收账号通知"
              />
              <button class="btn btn-primary btn-small" :disabled="savingEmail" @click="saveEmail">
                {{ savingEmail ? '保存中…' : '保存邮箱' }}
              </button>
            </div>
            <div class="pf-row">
              <label>原密码</label>
              <input v-model="passwordForm.oldPassword" class="pf-input" type="password" autocomplete="current-password" />
            </div>
            <div class="pf-row">
              <label>新密码</label>
              <input v-model="passwordForm.newPassword" class="pf-input" type="password" autocomplete="new-password" />
            </div>
            <div class="pf-row">
              <label></label>
              <button class="btn btn-primary" :disabled="savingPassword" @click="savePassword">
                {{ savingPassword ? '修改中…' : '修改密码' }}
              </button>
            </div>
          </div>
        </section>

        <!-- MFA / 通行密钥 -->
        <section v-else-if="activeTab === 'mfa'" class="card uc-panel">
          <h3>MFA 设置 · 通行密钥</h3>
          <p class="mfa-hint">
            可以为账号绑定多个通行密钥（Touch ID / Face ID / 硬件安全密钥）。使用密钥登录无需密码与 Turnstile 人机验证；
            修改密码后，所有设备的登录状态（包括通过密钥登录的会话）都会立即失效。
            密钥被删除或在服务端失效时，会自动通知浏览器调用 Signal API 清理本地不可用的密钥。
          </p>
          <div class="mfa-add">
            <input
              v-model.trim="passkeyName"
              class="pf-input"
              maxlength="64"
              placeholder="密钥名称（可选，如 MacBook Touch ID）"
            />
            <button class="btn btn-primary btn-small" :disabled="addingPasskey" @click="addPasskey">
              {{ addingPasskey ? '添加中…' : '添加通行密钥' }}
            </button>
          </div>
          <Loading v-if="passkeysLoading" />
          <EmptyState v-else-if="!passkeys.length" text="尚未绑定通行密钥" />
          <ul v-else class="item-list mfa-list">
            <li v-for="k in passkeys" :key="k.id" class="item-row">
              <div class="mfa-key-info">
                <b>{{ k.name || `通行密钥 #${k.id}` }}</b>
                <span class="item-meta">
                  添加于 {{ fullTime(k.created_at) }}
                  <template v-if="k.last_used_at"> · 最近使用 {{ fullTime(k.last_used_at) }}</template>
                  <template v-if="k.rp_id"> · 域名 {{ k.rp_id }}</template>
                </span>
              </div>
              <button class="btn-mini ghost" :disabled="deletingPasskeyId === k.id" @click="removePasskey(k)">
                {{ deletingPasskeyId === k.id ? '删除中…' : '删除' }}
              </button>
            </li>
          </ul>
        </section>

        <!-- 隐私设置 -->
        <section v-else-if="activeTab === 'privacy'" class="card uc-panel">
          <h3>隐私设置</h3>
          <Loading v-if="privacyLoading" />
          <div v-else class="setting-form">
            <label v-for="option in privacyOptions" :key="option.key" class="switch-row">
              <span class="switch-text">
                <b>{{ option.label }}</b>
                <small>{{ option.desc }}</small>
              </span>
              <input v-model="privacyForm[option.key]" type="checkbox" />
            </label>
            <button class="btn btn-primary" :disabled="savingPrivacy" @click="savePrivacy">
              {{ savingPrivacy ? '保存中…' : '保存设置' }}
            </button>
          </div>
        </section>
      </main>
    </div>

    <ChatWindow
      :visible="chatVisible"
      :peer-uid="chatPeer.uid"
      :peer-name="chatPeer.name"
      :peer-avatar="chatPeer.avatar"
      @update:visible="onChatVisibleChange"
      @close="onChatVisibleChange(false)"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import { relativeTime, fullTime, abbrNumber } from '@/utils/format'
import { createPasskey, isPasskeySupported, passkeyErrorMessage, signalUnknownCredential } from '@/utils/passkey'
import { useToast } from '@/components/common/useToast'
import Avatar from '@/components/common/Avatar.vue'
import ImageUploader from '@/components/common/ImageUploader.vue'
import Loading from '@/components/common/Loading.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import TopicTypeTag from '@/components/common/TopicTypeTag.vue'
import ChatWindow from '@/components/chat/ChatWindow.vue'

const userStore = useUserStore()
const siteStore = useSiteStore()
const router = useRouter()
const { toast } = useToast()

function onColorModeChange(e) {
  siteStore.setColorMode(e.target.value)
}

const tabs = [
  { key: 'profile', label: '编辑资料' },
  { key: 'threads', label: '我的主题' },
  { key: 'replies', label: '我的回复' },
  { key: 'favorites', label: '我的收藏' },
  { key: 'history', label: '浏览历史' },
  { key: 'friends', label: '好友' },
  { key: 'security', label: '账号安全' },
  { key: 'mfa', label: 'MFA 设置' },
  { key: 'privacy', label: '隐私设置' },
  { key: 'pokes', label: '打招呼' },
  { key: 'credits', label: '积分' },
]
const activeTab = ref('profile')
const tabLabel = computed(() => tabs.find((t) => t.key === activeTab.value)?.label || '')

const loading = ref(false)
const list = ref([])
const friends = ref([])
const applies = ref([])
const sentApplies = ref([])
const historyRows = ref([])
const historyLoading = ref(false)
const historyHasMore = ref(false)
let historyBeforeTid = 0

const avatarUrl = ref('')
const saving = ref(false)
const profileForm = ref({ gender: 0, location: '', bio: '' })
const themeForm = ref('')
const savingTheme = ref(false)
const emailForm = ref({ email: '' })
const passwordForm = ref({ oldPassword: '', newPassword: '' })
const savingEmail = ref(false)
const savingPassword = ref(false)

const passkeys = ref([])
const passkeyRpId = ref('')
const passkeysLoading = ref(false)
const passkeyName = ref('')
const addingPasskey = ref(false)
const deletingPasskeyId = ref(0)

const privacyOptions = [
  { key: 'allow_search', label: '允许他人搜索到我', desc: '关闭后他人无法通过用户名搜索到我的资料' },
  { key: 'allow_friend', label: '允许接收好友申请', desc: '关闭后他人不能向我发送好友申请' },
  { key: 'show_online', label: '显示在线状态', desc: '关闭后其他用户看不到我的在线状态' },
  { key: 'history_enabled', label: '记录浏览历史', desc: '关闭后将不再记录我的主题浏览历史' },
]
const privacyForm = ref({ allow_search: true, allow_friend: true, show_online: true, history_enabled: true })
const privacyLoading = ref(false)
const savingPrivacy = ref(false)

const chatVisible = ref(false)
const chatPeer = ref({ uid: 0, name: '', avatar: '' })

onMounted(async () => {
  await userStore.fetchProfile()
  if (userStore.profile) {
    profileForm.value.gender = userStore.profile.gender ?? 0
    profileForm.value.location = userStore.profile.location ?? ''
    profileForm.value.bio = userStore.profile.bio ?? ''
    themeForm.value = userStore.profile.theme === 'classic' || userStore.profile.theme === 'default' ? userStore.profile.theme : ''
    avatarUrl.value = userStore.profile.avatar_url ?? ''
    emailForm.value.email = userStore.profile.email ?? ''
  }
})

function switchTab(key) {
  activeTab.value = key
  if (['threads', 'replies', 'favorites', 'pokes', 'credits'].includes(key)) loadList(key)
  if (key === 'history') loadHistory()
  if (key === 'friends') loadFriends()
  if (key === 'privacy') loadPrivacy()
  if (key === 'mfa') loadPasskeys()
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
    const [received, sent] = await Promise.all([
      api.user.friendApplies().catch(() => []),
      api.user.sentFriendApplies().catch(() => []),
    ])
    applies.value = Array.isArray(received) ? received : received?.list || []
    sentApplies.value = Array.isArray(sent) ? sent : sent?.list || []
  } catch (e) {
    toast(e.message || '加载好友失败', 'error')
    friends.value = []
    applies.value = []
    sentApplies.value = []
  } finally {
    loading.value = false
  }
}

async function loadHistory({ more = false } = {}) {
  if (historyLoading.value) return
  if (more && !historyBeforeTid) return
  historyLoading.value = true
  try {
    const data = await api.user.history({ before_tid: more ? historyBeforeTid : 0, limit: 20 })
    const rows = Array.isArray(data) ? data : data?.list || []
    historyRows.value = more ? [...historyRows.value, ...rows] : rows
    historyBeforeTid = historyRows.value.reduce((min, row) => {
      const tid = Number(row.tid ?? row.id ?? 0)
      return tid > 0 && (!min || tid < min) ? tid : min
    }, 0)
    historyHasMore.value = !!data?.has_more && rows.length > 0 && historyBeforeTid > 0
  } catch (e) {
    toast(e.message || '加载浏览历史失败', 'error')
    if (!more) historyRows.value = []
  } finally {
    historyLoading.value = false
  }
}

async function clearOneHistory(row) {
  try {
    await api.user.clearHistoryOne(row.tid)
    historyRows.value = historyRows.value.filter((x) => Number(x.tid) !== Number(row.tid))
    historyBeforeTid = historyRows.value.reduce((min, x) => {
      const tid = Number(x.tid ?? 0)
      return tid > 0 && (!min || tid < min) ? tid : min
    }, 0)
    toast('已删除该条记录', 'success')
  } catch (e) {
    toast(e.message || '删除失败', 'error')
  }
}

async function clearAllHistory() {
  if (!window.confirm('确定清空全部浏览历史吗？')) return
  try {
    await api.user.clearHistory()
    historyRows.value = []
    historyBeforeTid = 0
    historyHasMore.value = false
    toast('浏览历史已清空', 'success')
  } catch (e) {
    toast(e.message || '清空失败', 'error')
  }
}

async function saveEmail() {
  const email = emailForm.value.email.trim()
  if (!email.includes('@') || Array.from(email).length > 100) {
    toast('邮箱格式不正确', 'error')
    return
  }
  savingEmail.value = true
  try {
    await api.user.updateEmail(email)
    if (userStore.profile) userStore.profile.email = email
    toast('邮箱已更新', 'success')
  } catch (e) {
    toast(e.message || '保存失败', 'error')
  } finally {
    savingEmail.value = false
  }
}

async function savePassword() {
  const { oldPassword, newPassword } = passwordForm.value
  if (!oldPassword) {
    toast('请输入原密码', 'error')
    return
  }
  if (Array.from(newPassword).length < 6) {
    toast('新密码至少 6 位', 'error')
    return
  }
  savingPassword.value = true
  try {
    await api.user.updatePassword(oldPassword, newPassword)
    passwordForm.value = { oldPassword: '', newPassword: '' }
    // 后端已吊销全部会话（含密钥登录），本地登录态同步清空并引导重新登录。
    userStore.logout()
    toast('密码已更新，所有设备已下线，请重新登录', 'success')
    router.push({ name: 'Login' })
  } catch (e) {
    toast(e.message || '修改失败', 'error')
  } finally {
    savingPassword.value = false
  }
}

async function loadPasskeys() {
  passkeysLoading.value = true
  try {
    const data = await api.user.passkeys()
    passkeys.value = data?.list || []
    passkeyRpId.value = data?.rp_id || ''
  } catch (e) {
    toast(e.message || '加载通行密钥失败', 'error')
    passkeys.value = []
  } finally {
    passkeysLoading.value = false
  }
}

async function addPasskey() {
  if (!isPasskeySupported()) {
    toast(
      window.isSecureContext
        ? '当前浏览器不支持通行密钥，请改用 Microsoft Edge 或 Chrome'
        : `当前页面不是 HTTPS 安全上下文，请通过 https://${window.location.hostname} 打开`,
      'warning',
    )
    return
  }
  addingPasskey.value = true
  let rpId = ''
  try {
    const { session, options } = await api.user.passkeyRegisterOptions()
    rpId = options?.publicKey?.rp?.id || options?.rp_id || window.location.hostname
    if (window.location.hostname !== rpId) {
      toast(
        `通行密钥绑定域名为 ${rpId}，请通过 https://${rpId}/user/center 添加`,
        'warning',
      )
      return
    }
    const response = await createPasskey(options)
    const data = await api.user.passkeyRegister({ session, response, name: passkeyName.value })
    passkeys.value = data?.list || passkeys.value
    passkeyName.value = ''
    toast('通行密钥已添加', 'success')
  } catch (e) {
    toast(passkeyErrorMessage(e, rpId), 'error')
  } finally {
    addingPasskey.value = false
  }
}

async function removePasskey(k) {
  if (!window.confirm(`确定删除通行密钥「${k.name || `#${k.id}`}」吗？`)) return
  deletingPasskeyId.value = k.id
  try {
    const data = await api.user.passkeyDelete(k.id)
    passkeys.value = data?.list || passkeys.value.filter((x) => x.id !== k.id)
    // 服务端已删除，同步通知浏览器清理本地残留的通行密钥（best-effort）。
    const cleaned = await signalUnknownCredential(
      data?.credential_id || k.credential_id,
      k.rp_id || passkeyRpId.value,
    )
    toast(cleaned ? '通行密钥已删除，已同步清理浏览器本地密钥' : '通行密钥已删除', 'success')
  } catch (e) {
    toast(e.message || '删除失败', 'error')
  } finally {
    deletingPasskeyId.value = 0
  }
}

async function loadPrivacy() {
  privacyLoading.value = true
  try {
    const data = await api.user.privacy()
    for (const option of privacyOptions) {
      privacyForm.value[option.key] = Number(data?.[option.key] ?? 1) === 1
    }
  } catch (e) {
    toast(e.message || '加载隐私设置失败', 'error')
  } finally {
    privacyLoading.value = false
  }
}

async function savePrivacy() {
  savingPrivacy.value = true
  try {
    const payload = {}
    for (const option of privacyOptions) {
      payload[option.key] = privacyForm.value[option.key] ? 1 : 0
    }
    const data = await api.user.updatePrivacy(payload)
    if (data) {
      for (const option of privacyOptions) {
        privacyForm.value[option.key] = Number(data?.[option.key] ?? payload[option.key]) === 1
      }
    }
    toast('隐私设置已保存', 'success')
  } catch (e) {
    toast(e.message || '保存失败', 'error')
  } finally {
    savingPrivacy.value = false
  }
}

function openChat(friend) {
  chatPeer.value = {
    uid: friend.friend_uid,
    name: friend.friend_name || `uid:${friend.friend_uid}`,
    avatar: friend.friend_avatar || '',
  }
  chatVisible.value = true
}

function onChatVisibleChange(visible) {
  chatVisible.value = visible
  if (!visible) chatPeer.value = { uid: 0, name: '', avatar: '' }
}

const applyStatusText = (status) => ({ 0: '待处理', 1: '已同意', 2: '已拒绝' })[Number(status)] || '待处理'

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

async function saveTheme() {
  savingTheme.value = true
  try {
    await userStore.saveTheme(themeForm.value)
    toast('界面风格已切换', 'success')
  } catch (e) {
    toast(e.message || '切换失败', 'error')
  } finally {
    savingTheme.value = false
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
  margin: 0 0 16px;
  font-size: 16px;
  font-weight: 600;
}
.profile-form,
.setting-form {
  max-width: 760px;
}
.profile-form > .btn,
.setting-form > .btn {
  margin-top: 6px;
}
.profile-form > .btn {
  margin-left: 72px;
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
  min-width: 0;
  height: 36px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 10px;
  outline: none;
  background: var(--color-bg-white);
  font-size: 14px;
  color: var(--color-text);
}
.pf-select:focus,
.pf-input:focus,
.pf-textarea:focus {
  border-color: var(--color-primary);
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
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.panel-head h3 {
  margin-bottom: 14px;
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-white);
  color: var(--color-text);
  border-radius: 4px;
  padding: 8px 18px;
  font-size: 14px;
  line-height: 1.2;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.btn:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.btn-primary {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
}
.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-dark);
  border-color: var(--color-primary-dark);
  color: #fff;
}
.btn-ghost {
  background: transparent;
  color: var(--color-text-secondary);
}
.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.btn-small {
  padding: 5px 12px;
  font-size: 12px;
}
.load-more {
  text-align: center;
  padding-top: 12px;
}
.setting-form .pf-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}
.setting-form .pf-row label {
  width: 70px;
  flex-shrink: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
  padding-top: 9px;
}
.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  width: 100%;
  padding: 12px 14px;
  margin-bottom: 10px;
  border: 1px solid var(--color-border-light);
  border-radius: 4px;
  background: var(--color-sidebar);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.switch-row:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-light);
}
.switch-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.switch-text b {
  font-size: 14px;
  color: var(--color-text);
}
.switch-text small {
  font-size: 12px;
  color: var(--color-text-light);
}
.switch-row input {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  margin: 0;
  accent-color: var(--color-primary);
  cursor: pointer;
}
.friend-actions {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
}
.apply-empty {
  margin: 4px 0;
  font-size: 12px;
  color: var(--color-text-light);
}
.apply-status {
  font-size: 12px;
  color: var(--color-text-secondary);
  flex-shrink: 0;
}
.mfa-hint {
  margin: -4px 0 16px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--color-text-secondary);
}
.mfa-add {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}
.mfa-add .pf-input {
  max-width: 420px;
}
.mfa-key-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}
.mfa-key-info b {
  font-size: 14px;
}
@media (max-width: 760px) {
  .uc-layout {
    display: block;
  }
  .uc-side {
    width: 100%;
    margin-bottom: 12px;
  }
  .uc-nav {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    padding: 6px;
  }
  .uc-nav-item {
    padding: 9px 10px;
    border-radius: 4px;
  }
  .profile-form > .btn {
    margin-left: 0;
  }
}
</style>
