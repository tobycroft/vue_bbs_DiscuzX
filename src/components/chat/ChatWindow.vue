<template>
  <Teleport to="body">
    <div v-if="visible && peerUid" class="chat-shell">
      <div class="chat-head">
        <div class="chat-title">
          <Avatar :url="peerAvatar" :name="peerName" size="sm" />
          <div class="chat-title-text">
            <b>{{ peerName || `uid:${peerUid}` }}</b>
            <span class="chat-status" :class="{ online: loggedIn, offline: !loggedIn }">
              {{ statusText }}
            </span>
          </div>
        </div>
        <button class="chat-close" title="关闭" @click="close">✕</button>
      </div>

      <div ref="messageListRef" class="chat-messages">
        <div v-if="historyLoading && !messages.length" class="chat-tip">加载消息中…</div>
        <EmptyState v-else-if="!messages.length" text="暂无消息，打个招呼吧" />
        <div v-if="hasMore" class="chat-more">
          <button :disabled="historyLoading" @click="loadMoreHistory">
            {{ historyLoading ? '加载中…' : '加载更早消息' }}
          </button>
        </div>
        <div
          v-for="m in messages"
          :key="m.key"
          class="chat-row"
          :class="{ mine: m.fromUid === currentUid }"
        >
          <div class="chat-bubble">{{ m.content }}</div>
          <span class="chat-time">{{ formatTime(m.time) }}</span>
        </div>
      </div>

      <div class="emoji-bar">
        <button
          v-for="emoji in emojis"
          :key="emoji"
          type="button"
          :title="`插入 ${emoji}`"
          @click="appendEmoji(emoji)"
        >
          {{ emoji }}
        </button>
      </div>

      <div class="chat-compose">
        <textarea
          ref="draftRef"
          v-model="draft"
          rows="2"
          :placeholder="canSend ? '输入消息，Enter 发送' : '登录后可聊天'"
          @keydown.enter.exact.prevent="sendMessage"
        ></textarea>
        <div class="chat-compose-foot">
          <span class="draft-count" :class="{ over: draftLength > 2000 }">{{ draftLength }}/2000</span>
          <button
            class="chat-send"
            :disabled="!canSend || !draft.trim() || draftLength > 2000"
            @click="sendMessage"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
/**
 * 独立悬浮聊天窗。
 * WebSocket 登录字段与 src/stores/user.js 保持一致：localStorage 的 bbs_auth。
 * 消息持久化完全由后端负责，本组件只负责展示与收发。
 */
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import api from '@/api'
import { useToast } from '@/components/common/useToast'
import Avatar from '@/components/common/Avatar.vue'
import EmptyState from '@/components/common/EmptyState.vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  peerUid: { type: [Number, String], default: 0 },
  peerName: { type: String, default: '' },
  peerAvatar: { type: String, default: '' },
})
const emit = defineEmits(['update:visible', 'close'])
const { toast } = useToast()

const AUTH_KEY = 'bbs_auth'
const emojis = [
  '😀', '😂', '🥰', '😎', '🤔', '😭', '😅', '😴',
  '👍', '👎', '👏', '🙏', '💪', '🎉', '❤️', '🔥',
]

const draft = ref('')
const messages = ref([])
const pending = ref([])
const historyLoading = ref(false)
const hasMore = ref(false)
const loggedIn = ref(false)
const connecting = ref(false)
const authReady = ref(false)
const currentUid = ref(0)
const draftRef = ref(null)
const messageListRef = ref(null)

let socket = null
let reconnectTimer = null
let heartbeatTimer = null
let reconnectAttempts = 0
let manualClose = false
let historyBeforeId = 0
const seenKeys = new Set()

const draftLength = computed(() => Array.from(draft.value).length)
const canSend = computed(() => authReady.value && Number(props.peerUid) > 0)
const statusText = computed(() => {
  if (loggedIn.value) return '已连接'
  if (connecting.value) return '连接中…'
  return '未连接'
})

watch(
  [() => props.visible, () => props.peerUid],
  ([visible, uid]) => {
    if (visible && Number(uid) > 0) {
      startConversation()
    } else {
      stopConversation()
    }
  },
  { immediate: true },
)

onUnmounted(stopConversation)

function readAuth() {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')
    return { uid: Number(saved?.uid || 0), token: String(saved?.token || '') }
  } catch {
    return { uid: 0, token: '' }
  }
}

function startConversation() {
  stopConversation()
  const auth = readAuth()
  currentUid.value = auth.uid
  if (!auth.uid || !auth.token) {
    toast('请先登录后再聊天', 'error')
    return
  }
  if (Number(props.peerUid) === auth.uid) {
    toast('不能和自己聊天', 'error')
    return
  }

  authReady.value = true
  messages.value = []
  pending.value = []
  seenKeys.clear()
  historyBeforeId = 0
  hasMore.value = false
  draft.value = ''
  loadHistory()
  connectSocket()
}

function stopConversation() {
  manualClose = true
  clearTimeout(reconnectTimer)
  clearInterval(heartbeatTimer)
  reconnectTimer = null
  heartbeatTimer = null
  reconnectAttempts = 0
  if (socket) {
    try {
      socket.close()
    } catch {
      /* 忽略关闭异常 */
    }
    socket = null
  }
  connecting.value = false
  loggedIn.value = false
  authReady.value = false
  pending.value = []
}

function connectSocket() {
  if (!authReady.value || socket) return
  manualClose = false
  connecting.value = true
  const ws = new WebSocket(api.chat.wsUrl())
  socket = ws

  ws.onopen = () => {
    if (ws !== socket) return
    const auth = readAuth()
    ws.send(JSON.stringify({ route: 'login', uid: String(auth.uid), token: auth.token }))
    clearInterval(heartbeatTimer)
    heartbeatTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ route: 'ping' }))
      }
    }, 30000)
  }

  ws.onmessage = (event) => {
    if (ws !== socket) return
    handleWsMessage(event.data)
  }

  ws.onerror = () => {
    // 由 onclose 统一处理重连，避免重复启动定时器
  }

  ws.onclose = () => {
    if (ws !== socket) return
    socket = null
    loggedIn.value = false
    connecting.value = false
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
    if (!manualClose && props.visible && authReady.value) scheduleReconnect()
  }
}

function scheduleReconnect() {
  if (reconnectTimer || !props.visible || !authReady.value) return
  const delay = Math.min(1000 * 2 ** reconnectAttempts, 10000)
  reconnectAttempts += 1
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    if (props.visible && authReady.value) connectSocket()
  }, delay)
}

function handleWsMessage(raw) {
  let payload
  try {
    payload = JSON.parse(raw)
  } catch {
    return
  }

  if (payload?.route === 'login') {
    if (Number(payload.code) === 0) {
      loggedIn.value = true
      connecting.value = false
      reconnectAttempts = 0
      flushPending()
      scrollToBottom()
    } else {
      toast(payload.echo || '聊天登录失败', 'error')
      stopConversation()
    }
    return
  }

  if (payload?.route === 'chat.message') {
    const msg = normalizeMessage(payload.data)
    const peerUid = Number(props.peerUid)
    if (msg.fromUid !== peerUid && msg.toUid !== peerUid) return
    appendMessages([msg])
    scrollToBottom()
    return
  }

  if (payload?.route === 'chat.error') {
    toast(payload.echo || '消息发送失败', 'error')
  }
}

function normalizeMessage(raw = {}) {
  const id = raw.id ?? raw.msg_id ?? raw.message_id ?? ''
  const fromUid = Number(raw.from_uid ?? raw.fromUid ?? 0)
  const toUid = Number(raw.to_uid ?? raw.toUid ?? 0)
  const content = String(raw.content ?? '')
  const time = raw.created_at ?? raw.createdAt ?? raw.dateline ?? ''
  return {
    id,
    fromUid,
    toUid,
    content,
    time,
    key: id ? `id:${id}` : `${fromUid}:${time}:${content}`,
  }
}

function appendMessages(rows, prepend = false) {
  const fresh = []
  for (const row of rows) {
    const msg = normalizeMessage(row)
    if (!msg.content || seenKeys.has(msg.key)) continue
    seenKeys.add(msg.key)
    fresh.push(msg)
  }
  if (!fresh.length) return
  messages.value = prepend ? [...fresh, ...messages.value] : [...messages.value, ...fresh]
}

async function loadHistory({ more = false } = {}) {
  if (historyLoading.value || !authReady.value) return
  if (more && !historyBeforeId) return
  historyLoading.value = true
  try {
    const data = await api.chat.messages(props.peerUid, {
      beforeId: more ? historyBeforeId : 0,
      limit: 30,
    })
    const rows = Array.isArray(data) ? data : data?.list || []
    appendMessages(rows.slice().reverse(), true)
    const oldestId = rows.reduce((min, row) => {
      const id = Number(row.id ?? row.msg_id ?? row.message_id ?? 0)
      return id > 0 && (!min || id < min) ? id : min
    }, 0)
    historyBeforeId = oldestId
    hasMore.value = !!data?.has_more && rows.length > 0 && oldestId > 0
    if (!more) scrollToBottom()
  } catch (e) {
    toast(e.message || '加载历史消息失败', 'error')
  } finally {
    historyLoading.value = false
  }
}

function loadMoreHistory() {
  loadHistory({ more: true })
}

function flushPending() {
  if (!pending.value.length) return
  const queue = pending.value.slice()
  pending.value = []
  for (const content of queue) {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ route: 'chat.send', to_uid: Number(props.peerUid), content }))
    } else {
      pending.value.push(content)
    }
  }
}

function sendMessage() {
  const content = draft.value.trim()
  if (!content || !canSend.value) return
  if (Array.from(content).length > 2000) {
    toast('消息最多 2000 个字符', 'error')
    return
  }

  if (loggedIn.value && socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ route: 'chat.send', to_uid: Number(props.peerUid), content }))
  } else {
    pending.value.push(content)
    toast('连接中，消息将在连接后发送', 'info')
  }
  draft.value = ''
  nextTick(() => draftRef.value?.focus())
}

function appendEmoji(emoji) {
  const next = draft.value + emoji
  if (Array.from(next).length > 2000) return
  draft.value = next
  nextTick(() => draftRef.value?.focus())
}

function formatTime(input) {
  if (!input) return ''
  const d = new Date(String(input).replace(/-/g, '/'))
  if (Number.isNaN(d.getTime())) return String(input)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function scrollToBottom() {
  nextTick(() => {
    const el = messageListRef.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

function close() {
  emit('update:visible', false)
  emit('close')
}
</script>

<style scoped>
.chat-shell {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1500;
  width: 360px;
  height: min(520px, calc(100vh - 48px));
  display: flex;
  flex-direction: column;
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.18);
  overflow: hidden;
}
.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid var(--color-border-light);
}
.chat-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.chat-title-text {
  min-width: 0;
}
.chat-title-text b {
  display: block;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 210px;
}
.chat-status {
  font-size: 11px;
}
.chat-status.online { color: var(--color-success); }
.chat-status.offline { color: var(--color-text-light); }
.chat-close {
  border: none;
  background: none;
  cursor: pointer;
  color: var(--color-text-secondary);
  font-size: 14px;
  padding: 4px;
}
.chat-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  background: var(--color-bg-page, var(--color-surface-input));
}
.chat-tip,
.chat-more {
  text-align: center;
  font-size: 12px;
  color: var(--color-text-light);
  padding: 6px 0;
}
.chat-more button {
  border: none;
  background: none;
  color: var(--color-primary);
  font-size: 12px;
  cursor: pointer;
}
.chat-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin-bottom: 10px;
}
.chat-row.mine {
  align-items: flex-end;
}
.chat-bubble {
  max-width: 82%;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--color-bg-white);
  border: 1px solid var(--color-border-light);
  font-size: 13px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.chat-row.mine .chat-bubble {
  background: var(--color-primary-light);
  border-color: transparent;
}
.chat-time {
  font-size: 10px;
  color: var(--color-text-light);
  margin-top: 2px;
}
.emoji-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 6px 10px;
  border-top: 1px solid var(--color-border-light);
}
.emoji-bar button {
  border: none;
  background: none;
  font-size: 16px;
  line-height: 1;
  padding: 3px;
  cursor: pointer;
  border-radius: 3px;
}
.emoji-bar button:hover {
  background: var(--color-primary-light);
}
.chat-compose {
  padding: 8px 10px 10px;
  border-top: 1px solid var(--color-border-light);
}
.chat-compose textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 7px 8px;
  font-size: 13px;
  resize: none;
  outline: none;
}
.chat-compose textarea:focus {
  border-color: var(--color-primary);
}
.chat-compose-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}
.draft-count {
  font-size: 11px;
  color: var(--color-text-light);
}
.draft-count.over {
  color: var(--color-danger);
}
.chat-send {
  border: none;
  background: var(--color-primary);
  color: #fff;
  border-radius: 4px;
  font-size: 12px;
  padding: 5px 14px;
  cursor: pointer;
}
.chat-send:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
@media (max-width: 520px) {
  .chat-shell {
    right: 8px;
    bottom: 8px;
    width: calc(100vw - 16px);
    height: min(520px, calc(100vh - 16px));
  }
}
</style>
