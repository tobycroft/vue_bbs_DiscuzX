<template>
  <div class="post-page container">
    <div class="post-card">
      <h2 class="post-title">发表主题</h2>

      <div class="form-row">
        <label class="field-label">选择版块</label>
        <select v-model.number="form.fid" class="form-select">
          <option value="" disabled>请选择版块</option>
          <template v-for="group in siteStore.forumTree" :key="group.group_id">
            <optgroup :label="group.name">
              <option
                v-for="f in group.forums"
                :key="f.id"
                :value="f.id"
                :disabled="f.is_container || !f.canAccess || (!f.canPost && f.postLevel > 1)"
              >{{ f.name }}<template v-if="f.postLevel > 1">（{{ f.postLevel }} 级）</template></option>
            </optgroup>
          </template>
        </select>
        <div v-if="postLevelTip" class="post-level-tip">{{ postLevelTip }}</div>
      </div>

      <div class="form-row" v-if="types.length">
        <label class="field-label">主题分类</label>
        <select v-model.number="form.typeid" class="form-select">
          <option :value="0">不分类</option>
          <option v-for="t in types" :key="t.typeid" :value="t.typeid">{{ t.type_name }}</option>
        </select>
      </div>

      <div class="form-row">
        <label class="field-label">阅读等级</label>
        <select v-model.number="form.read_level" class="form-select">
          <option v-for="n in maxReadLevel + 1" :key="n" :value="n - 1">LV{{ n - 1 }}{{ n === 1 ? '（所有人可见）' : '' }}</option>
        </select>
        <div class="post-level-tip">最多可设置为 LV{{ maxReadLevel }}；LV0 表示所有人可见。</div>
      </div>

      <div class="form-row">
        <label class="check-line">
          <input v-model="form.only_author" type="checkbox" />
          <span>此帖仅作者可见</span>
        </label>
        <div class="post-level-tip">开启后，其他会员的回复内容仅你和版主/管理员可见。</div>
      </div>

      <div class="form-row">
        <label class="field-label">标题</label>
        <input v-model.trim="form.title" type="text" class="form-input" maxlength="80" placeholder="请输入标题（80 字以内）" />
      </div>

      <div class="form-row">
        <label class="field-label">正文</label>
        <RichEditor v-model="form.content" placeholder="请输入正文，支持图片粘贴上传…" />
      </div>

      <div class="post-actions">
        <button class="btn btn-primary" :disabled="busy || !form.fid || !form.title || !!postLevelTip" @click="submit">
          {{ busy ? '发布中…' : '发布主题' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/api'
import { useSiteStore } from '@/stores/site'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/components/common/useToast'
import RichEditor from '@/components/common/RichEditor.vue'
import { stripHtml } from '@/utils/format'

const router = useRouter()
const route = useRoute()
const siteStore = useSiteStore()
const userStore = useUserStore()
const { toast } = useToast()

const selectedForum = computed(() => {
  for (const group of siteStore.forumTree) {
    const all = (group.forums || []).flatMap((f) => [f, ...(f.subForums || [])])
    const hit = all.find((f) => f.id === Number(form.fid))
    if (hit) return hit
  }
  return null
})
const postLevelTip = computed(() => {
  const f = selectedForum.value
  if (!f || !f.postLevel || f.postLevel <= 1 || f.canPost) return ''
  return '当前 ' + userStore.level + ' 级，需 ' + f.postLevel + ' 级才能在该版块发帖'
})
const maxReadLevel = computed(() => {
  if (userStore.isAdmin || userStore.isSuperAdmin || userStore.isSuperModerator || userStore.isModerator) return 6
  return Math.max(0, Math.min(6, Number(userStore.level) || 1))
})

const form = reactive({
  fid: Number(route.query.fid) || '',
  typeid: 0,
  read_level: 0,
  only_author: false,
  title: '',
  content: '<p><br></p>',
})
const types = ref([])
const busy = ref(false)

onMounted(() => {
  siteStore.load()
  if (form.fid) loadTypes(form.fid)
})

async function loadTypes(fid) {
  try {
    const detail = await api.forum.detail(fid)
    types.value = detail?.types || []
  } catch {
    types.value = []
  }
}

// 切换版块时刷新分类
watch(
  () => form.fid,
  (v) => {
    form.typeid = 0
    if (v) loadTypes(v)
  },
)

async function submit() {
  if (postLevelTip.value) {
    toast(postLevelTip.value, 'warning')
    return
  }
  const plain = stripHtml(form.content, 0)
  if (plain.length < 2 && !/<img/i.test(form.content)) {
    toast('正文内容太少了', 'warning')
    return
  }
  busy.value = true
  try {
    const data = await api.thread.create({
      fid: form.fid,
      typeid: form.typeid,
      title: form.title,
      content_html: form.content,
      read_level: form.read_level,
      only_author: form.only_author ? 1 : 0,
    })
    toast(Number(data?.audit_status) === 0 ? '发布成功，等待管理员审核！' : '发布成功！', 'success')
    router.push(`/thread/${data.tid}`)
  } catch (e) {
    toast(e.message || '发布失败', 'error')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.post-page {
  padding: 20px 12px;
}
.post-card {
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 20px;
}
.post-title {
  margin: 0 0 16px;
  font-size: 18px;
}
.post-level-tip { color: var(--color-warning); font-size: 12px; margin: -8px 0 12px; }
.check-line { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--color-text); cursor: pointer; }
.check-line input { width: 15px; height: 15px; accent-color: var(--color-primary); }
.form-row {
  margin-bottom: 14px;
}
.field-label {
  display: block;
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 6px;
}
.form-select,
.form-input {
  width: 100%;
  height: 38px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 10px;
  font-size: 14px;
  box-sizing: border-box;
  outline: none;
  background: var(--color-bg-white);
}
.form-select:focus,
.form-input:focus {
  border-color: var(--color-primary);
}
.post-actions {
  margin-top: 16px;
}
.btn {
  border: none;
  border-radius: 4px;
  padding: 9px 22px;
  font-size: 14px;
  cursor: pointer;
}
.btn-primary {
  background: var(--color-primary);
  color: #fff;
}
.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
