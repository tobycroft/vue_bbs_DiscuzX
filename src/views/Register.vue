<template>
  <div class="auth-page container">
    <div class="auth-card">
      <template v-if="siteStore.registrationEnabled">
      <h2 class="auth-title">注册新账号</h2>
      <form class="auth-form" @submit.prevent="submit">
        <div class="form-row">
          <input v-model.trim="form.username" type="text" placeholder="用户名（3~20 字符）" required />
        </div>
        <div class="form-row">
          <input v-model="form.password" type="password" placeholder="密码（至少 6 位）" autocomplete="new-password" required />
        </div>
        <div class="form-row">
          <input v-model="form.password2" type="password" placeholder="确认密码" autocomplete="new-password" required />
        </div>
        <div class="form-row captcha-row">
          <input v-model.trim="form.captcha_code" type="text" placeholder="依次输入4帧字符" maxlength="4" required />
          <img v-if="captcha.image" class="captcha-img" :src="captcha.image" title="点击刷新" @click="loadCaptcha" />
          <span v-else class="captcha-loading" @click="loadCaptcha">验证码加载失败，点击重试</span>
        </div>
        <p class="captcha-hint">依次记住每帧字符（可能含字母，区分大小写），共 4 位。</p>
        <button class="btn btn-primary auth-submit" type="submit" :disabled="busy">
          {{ busy ? '注册中…' : '注 册' }}
        </button>
        <p class="auth-alt">
          已有账号？<router-link :to="{ name: 'Login' }">直接登录</router-link>
        </p>
      </form>
      </template>
      <template v-else>
        <h2 class="auth-title">注册已关闭</h2>
        <p class="auth-closed-tip">当前站点未开放注册，请联系管理员。</p>
        <p class="auth-alt"><router-link :to="{ name: 'Login' }">返回登录</router-link></p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/api'
import { useUserStore } from '@/stores/user'
import { useSiteStore } from '@/stores/site'
import { useToast } from '@/components/common/useToast'

const router = useRouter()
const userStore = useUserStore()
const siteStore = useSiteStore()
const { toast } = useToast()

const form = reactive({ username: '', password: '', password2: '', captcha_code: '' })
const captcha = reactive({ id: '', image: '' })
const busy = ref(false)

onMounted(() => { if (siteStore.registrationEnabled) loadCaptcha() })
// 站点设置异步加载；若开关后来变为开启且验证码还没加载，补一次。
watch(() => siteStore.registrationEnabled, (enabled) => { if (enabled && !captcha.image) loadCaptcha() })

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
  if (!siteStore.registrationEnabled) {
    toast('注册已关闭', 'warning')
    return
  }
  if (form.username.length < 3 || form.username.length > 20) {
    toast('用户名需要 3~20 个字符', 'warning')
    return
  }
  if (form.password.length < 6) {
    toast('密码至少 6 位', 'warning')
    return
  }
  if (form.password !== form.password2) {
    toast('两次密码不一致', 'warning')
    return
  }
  if (!captcha.id || !form.captcha_code) {
    toast('请填写验证码', 'warning')
    return
  }
  busy.value = true
  try {
    const data = await api.auth.register({
      username: form.username,
      password: form.password,
      captcha_id: captcha.id,
      captcha_code: form.captcha_code,
    })
    userStore.saveAuth(data.uid, data.token)
    await userStore.fetchProfile()
    toast('注册成功，欢迎加入社区！', 'success')
    router.push('/')
  } catch (e) {
    toast(e.message || '注册失败', 'error')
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
.auth-closed-tip {
  margin: 0 0 18px;
  color: var(--color-text-secondary);
  font-size: 13px;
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
