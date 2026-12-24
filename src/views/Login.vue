<template>
  <div class="auth-page container">
    <div class="auth-card">
      <h2 class="auth-title">登录 DiscuzX 社区</h2>
      <p v-if="!siteStore.loginEnabled" class="auth-notice">登录已关闭，仅管理员可登录。</p>
      <form class="auth-form" @submit.prevent="submit">
        <div class="form-row">
          <input v-model.trim="form.username" type="text" placeholder="用户名" autocomplete="username" required />
        </div>
        <div class="form-row">
          <input v-model="form.password" type="password" placeholder="密码" autocomplete="current-password" required />
        </div>
        <div class="form-row captcha-row">
          <input v-model.trim="form.captcha_code" type="text" placeholder="依次输入4帧字符" maxlength="4" required />
          <img v-if="captcha.image" class="captcha-img" :src="captcha.image" title="点击刷新" @click="loadCaptcha" />
          <span v-else class="captcha-loading" @click="loadCaptcha">验证码加载失败，点击重试</span>
        </div>
        <p class="captcha-hint">依次记住每帧字符（可能含字母，区分大小写），共 4 位。</p>
        <button class="btn btn-primary auth-submit" type="submit" :disabled="busy">
          {{ busy ? '登录中…' : '登 录' }}
        </button>
        <p class="auth-alt">
          还没有账号？<router-link v-if="siteStore.registrationEnabled" :to="{ name: 'Register' }">立即注册</router-link><span v-else>注册已关闭</span>
        </p>
      </form>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import { useToast } from '@/components/common/useToast'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const siteStore = useSiteStore()
const { toast } = useToast()

const form = reactive({ username: '', password: '', captcha_code: '' })
const captcha = reactive({ id: '', image: '' })
const busy = ref(false)

onMounted(loadCaptcha)

async function loadCaptcha() {
  try {
    const data = await api.auth.captcha()
    captcha.id = data.captcha_id
    captcha.image = data.image
    form.captcha_code = ''
  } catch {
    captcha.id = ''
    captcha.image = ''
    toast('验证码加载失败，请点击图片重试', 'error')
  }
}

async function submit() {
  if (!captcha.id || !form.captcha_code) {
    toast('请填写验证码', 'warning')
    return
  }
  busy.value = true
  try {
    const data = await api.auth.login({
      username: form.username,
      password: form.password,
      captcha_id: captcha.id,
      captcha_code: form.captcha_code,
    })
    userStore.saveAuth(data.uid, data.token)
    await userStore.fetchProfile()
    toast(`欢迎回来，${userStore.username}`, 'success')
    router.push(route.query.redirect || '/')
  } catch (e) {
    toast(e.message || '登录失败', 'error')
    loadCaptcha()
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.auth-page {
  display: flex;
  justify-content: center;
  padding: 48px 12px;
}
.auth-card {
  width: 380px;
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 28px;
}
.auth-title {
  margin: 0 0 20px;
  text-align: center;
  font-size: 18px;
}
.auth-notice {
  margin: -8px 0 16px;
  padding: 8px 10px;
  border-radius: 4px;
  background: var(--color-surface-warning);
  color: var(--color-warning-text);
  font-size: 12px;
  text-align: center;
}
.form-row {
  margin-bottom: 14px;
}
.form-row input {
  width: 100%;
  height: 40px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 0 12px;
  font-size: 14px;
  box-sizing: border-box;
  outline: none;
}
.form-row input:focus {
  border-color: var(--color-primary);
}
.captcha-row {
  display: flex;
  gap: 10px;
}
.captcha-row input {
  flex: 1;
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
  margin: -6px 0 14px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.auth-submit {
  width: 100%;
  height: 42px;
  font-size: 15px;
}
.auth-alt {
  text-align: center;
  font-size: 13px;
  color: var(--color-text-secondary);
  margin: 14px 0 0;
}
</style>
