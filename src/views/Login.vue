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
        <TurnstileField ref="turnstile" />
        <button class="btn btn-primary auth-submit" type="submit" :disabled="busy">
          {{ busy ? '登录中…' : '登 录' }}
        </button>
        <div class="auth-divider"><span>或</span></div>
        <button class="btn btn-ghost auth-submit" type="button" :disabled="busy" @click="loginWithPasskey">
          使用通行密钥登录
        </button>
        <p class="auth-alt">
          还没有账号？<router-link v-if="siteStore.registrationEnabled" :to="{ name: 'Register' }">立即注册</router-link><span v-else>注册已关闭</span>
        </p>
      </form>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import { useToast } from '@/components/common/useToast'
import TurnstileField from '@/components/common/TurnstileField.vue'
import { ApiError } from '@/api/request'
import {
  PASSKEY_UNKNOWN_CREDENTIAL_CODE,
  getPasskeyAssertion,
  isPasskeySupported,
  passkeyErrorMessage,
  signalUnknownCredential,
} from '@/utils/passkey'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const siteStore = useSiteStore()
const { toast } = useToast()

const form = reactive({ username: '', password: '' })
const turnstile = ref(null)
const busy = ref(false)

async function submit() {
  if (!form.username || !form.password) {
    toast('请填写用户名和密码', 'warning')
    return
  }
  const token = await turnstile.value?.getToken()
  if (!token) {
    toast('请完成人机验证', 'warning')
    return
  }
  busy.value = true
  try {
    const data = await api.auth.login({
      username: form.username,
      password: form.password,
      turnstile_token: token,
    })
    userStore.saveAuth(data.uid, data.token)
    await userStore.fetchProfile()
    toast(`欢迎回来，${userStore.username}`, 'success')
    router.push(route.query.redirect || '/')
  } catch (e) {
    toast(e.message || '登录失败', 'error')
    turnstile.value?.reset()
  } finally {
    busy.value = false
  }
}

// 通行密钥登录无需 Turnstile：WebAuthn 挑战-签名本身完成身份认证。
async function loginWithPasskey() {
  if (!isPasskeySupported()) {
    toast(
      window.isSecureContext
        ? '当前浏览器不支持通行密钥，请使用密码登录'
        : `当前页面不是 HTTPS 安全上下文，请通过 https://${window.location.hostname} 打开`,
      'warning',
    )
    return
  }
  busy.value = true
  let assertionId = ''
  let rpId = ''
  try {
    const result = await api.auth.passkeyLoginOptions()
    const { session, options } = result
    rpId = result.rp_id || options?.publicKey?.rp?.id || window.location.hostname
    if (window.location.hostname !== rpId) {
      toast(`通行密钥绑定域名为 ${rpId}，请通过 https://${rpId}/login 登录`, 'warning')
      return
    }
    const response = await getPasskeyAssertion(options)
    assertionId = response.rawId || response.id || ''
    const data = await api.auth.passkeyLoginVerify({ session, response })
    userStore.saveAuth(data.uid, data.token)
    await userStore.fetchProfile()
    toast(`欢迎回来，${userStore.username}`, 'success')
    router.push(route.query.redirect || '/')
  } catch (e) {
    if (e instanceof ApiError && e.code === PASSKEY_UNKNOWN_CREDENTIAL_CODE) {
      // 服务端确认凭据已不存在：通知浏览器清理本地残留，改用密码登录。
      const cleaned = await signalUnknownCredential(assertionId, rpId)
      toast(
        cleaned
          ? '该通行密钥已在服务端失效，已通知浏览器清理本地密钥，请改用密码登录'
          : '该通行密钥已在服务端失效，请在浏览器密码管理器中删除后改用密码登录',
        'warning',
      )
      return
    }
    toast(passkeyErrorMessage(e, rpId), 'error')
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
.auth-submit {
  width: 100%;
  height: 42px;
  font-size: 15px;
}
.auth-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 16px 0;
  color: var(--color-text-light);
  font-size: 12px;
}
.auth-divider::before,
.auth-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--color-border-light);
}
.auth-alt {
  text-align: center;
  font-size: 13px;
  color: var(--color-text-secondary);
  margin: 14px 0 0;
}
</style>
