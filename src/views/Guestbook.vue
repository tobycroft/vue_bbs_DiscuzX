<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/api'
import { useToast } from '@/components/common/useToast'

const router = useRouter()
const { toast } = useToast()

const form = reactive({ contact: '', content: '', captcha_code: '' })
const captcha = reactive({ id: '', image: '' })
const busy = ref(false)

onMounted(loadCaptcha)

async function loadCaptcha() {
  try {
    const data = await api.guestbook.captcha()
    captcha.id = data?.captcha_id || ''
    captcha.image = data?.image || ''
    form.captcha_code = ''
  } catch {
    captcha.id = ''
    captcha.image = ''
    toast('验证码加载失败，请点击图片重试', 'error')
  }
}

async function submit() {
  if (!form.content.trim()) {
    toast('请填写留言内容', 'warning')
    return
  }
  if (!captcha.id || !form.captcha_code.trim()) {
    toast('请填写验证码', 'warning')
    return
  }
  if (form.contact.length > 48) {
    toast('联系方式最多 48 个字符', 'warning')
    return
  }
  busy.value = true
  try {
    await api.guestbook.submit({
      contact: form.contact,
      content: form.content,
      captcha_id: captcha.id,
      captcha_code: form.captcha_code.trim(),
    })
    toast('留言已提交，感谢反馈', 'success')
    form.contact = ''
    form.content = ''
    await loadCaptcha()
  } catch (e) {
    toast(e.message || '留言提交失败', 'error')
    await loadCaptcha()
  } finally {
    busy.value = false
  }
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push('/')
}
</script>

<template>
  <div class="guestbook-page container">
    <div class="card guestbook-card">
      <h1 class="guestbook-title">站长留言板</h1>
      <p class="guestbook-tip">对站点有任何意见或建议，欢迎留言反馈；联系方式选填，方便站长回复。</p>
      <form class="guestbook-form" @submit.prevent="submit">
        <label class="form-row">
          <span class="field-label">联系方式</span>
          <input v-model.trim="form.contact" type="text" maxlength="48" placeholder="联系方式（选填，最多 48 位）" autocomplete="off" />
        </label>
        <label class="form-row">
          <span class="field-label">留言内容</span>
          <textarea v-model="form.content" rows="6" maxlength="2000" placeholder="请填写留言内容"></textarea>
        </label>
        <div class="form-row captcha-row">
          <input v-model.trim="form.captcha_code" type="text" maxlength="4" placeholder="依次输入4帧字符" autocomplete="off" />
          <img v-if="captcha.image" class="captcha-img" :src="captcha.image" alt="验证码" title="点击刷新" @click="loadCaptcha" />
          <span v-else class="captcha-loading" @click="loadCaptcha">验证码加载失败，点击重试</span>
        </div>
        <p class="captcha-hint">依次记住每帧字符（可能含字母，区分大小写），共 4 位；点击图片可刷新。</p>
        <div class="guestbook-actions">
          <button class="btn btn-primary" type="submit" :disabled="busy">{{ busy ? '提交中…' : '提交' }}</button>
          <button class="btn btn-plain" type="button" @click="goBack">返回</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.guestbook-page {
  padding: 24px 12px 40px;
}
.guestbook-card {
  max-width: 620px;
  margin: 0 auto;
  padding: 24px 26px;
}
.guestbook-title {
  margin: 0 0 8px;
  font-size: 20px;
}
.guestbook-tip {
  margin: 0 0 20px;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.guestbook-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.form-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field-label {
  font-size: 13px;
  color: var(--color-text-secondary);
}
.form-row input,
.form-row textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 10px 12px;
  font-size: 14px;
  font-family: inherit;
  color: var(--color-text);
  background: var(--color-bg-white);
  outline: none;
}
.form-row textarea {
  resize: vertical;
  line-height: 1.6;
}
.form-row input:focus,
.form-row textarea:focus {
  border-color: var(--color-primary);
}
.captcha-row {
  flex-direction: row;
  align-items: center;
  gap: 10px;
}
.captcha-row input {
  flex: 1;
  height: 40px;
}
.captcha-img {
  height: 40px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--color-border);
}
.captcha-loading {
  height: 40px;
  line-height: 38px;
  padding: 0 10px;
  border: 1px dashed var(--color-border);
  border-radius: 4px;
  font-size: 12px;
  color: var(--color-text-secondary);
  cursor: pointer;
  white-space: nowrap;
}
.captcha-hint {
  margin: -8px 0 0;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.guestbook-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
}
.guestbook-actions .btn-primary {
  min-width: 110px;
  height: 38px;
}
</style>
