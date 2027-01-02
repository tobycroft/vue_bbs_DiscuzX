// WebAuthn 通行密钥（Passkey）浏览器适配：
// 后端 go-webauthn 返回标准 PublicKeyCredentialCreationOptions / RequestOptions JSON，
// 这里负责 base64url ↔ ArrayBuffer 转换与 PublicKeyCredential 结果序列化。

// 与后端 WEBAUTHN_RP_ID 保持一致；通行密钥只在该域名（及其子域）下可用。
export const PASSKEY_RP_ID = 'stboy.tuuz.fun'

export function isPasskeySupported() {
  return typeof window !== 'undefined' && !!window.PublicKeyCredential
}

export function base64urlToBuffer(value) {
  if (!value) return new Uint8Array()
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function bufferToBase64url(buffer) {
  if (!buffer) return ''
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function toCreationOptions(raw) {
  const pk = raw?.publicKey || raw
  return {
    ...pk,
    challenge: base64urlToBuffer(pk.challenge),
    user: {
      ...pk.user,
      id: base64urlToBuffer(pk.user?.id),
    },
    excludeCredentials: (pk.excludeCredentials || []).map((item) => ({
      ...item,
      id: base64urlToBuffer(item.id),
    })),
  }
}

function toRequestOptions(raw) {
  const pk = raw?.publicKey || raw
  return {
    ...pk,
    challenge: base64urlToBuffer(pk.challenge),
    allowCredentials: (pk.allowCredentials || []).map((item) => ({
      ...item,
      id: base64urlToBuffer(item.id),
    })),
  }
}

function serializeCredential(cred) {
  const res = cred.response || {}
  const response = {
    clientDataJSON: bufferToBase64url(res.clientDataJSON),
  }
  if (res.attestationObject) {
    response.attestationObject = bufferToBase64url(res.attestationObject)
    response.transports = typeof res.getTransports === 'function' ? res.getTransports() : []
  }
  if (res.authenticatorData) {
    response.authenticatorData = bufferToBase64url(res.authenticatorData)
    response.signature = bufferToBase64url(res.signature)
    response.userHandle = res.userHandle ? bufferToBase64url(res.userHandle) : null
  }
  return {
    id: cred.id,
    rawId: bufferToBase64url(cred.rawId),
    type: cred.type || 'public-key',
    authenticatorAttachment: cred.authenticatorAttachment || null,
    clientExtensionResults: typeof cred.getClientExtensionResults === 'function' ? cred.getClientExtensionResults() : {},
    response,
  }
}

/** 注册新通行密钥：返回可直接提交给后端的 PublicKeyCredential JSON。 */
export async function createPasskey(options) {
  if (!isPasskeySupported()) throw new Error('当前浏览器不支持通行密钥')
  const cred = await navigator.credentials.create({ publicKey: toCreationOptions(options) })
  if (!cred) throw new Error('未创建通行密钥')
  return serializeCredential(cred)
}

/** 使用通行密钥登录（discoverable，免用户名）：返回断言 JSON。 */
export async function getPasskeyAssertion(options) {
  if (!isPasskeySupported()) throw new Error('当前浏览器不支持通行密钥')
  const cred = await navigator.credentials.get({ publicKey: toRequestOptions(options) })
  if (!cred) throw new Error('未获取通行密钥')
  return serializeCredential(cred)
}

// 服务端按 credential_id 查不到凭据时返回的专用码；仅此码可触发 Signal API 清理，
// 避免把签名错误、账号禁用或 userHandle 不匹配误判为「可删本地密钥」。
export const PASSKEY_UNKNOWN_CREDENTIAL_CODE = 4101

/**
 * WebAuthn Signal API：通知浏览器/凭据提供者移除服务端已不存在的通行密钥。
 * 规范没有提供 navigator.credentials.delete()，这是站点主动清理本地残留的唯一途径。
 * 属于 best-effort 提示：仅 Chrome 132+ 等支持该 API 的环境生效，不支持时静默返回 false。
 */
export async function signalUnknownCredential(credentialId, rpId) {
  if (!credentialId || typeof window === 'undefined' || typeof PublicKeyCredential === 'undefined') {
    return false
  }
  const signal = PublicKeyCredential.signalUnknownCredential
  if (typeof signal !== 'function') return false
  try {
    await signal.call(PublicKeyCredential, {
      rpId: rpId || window.location.hostname,
      credentialId,
    })
    return true
  } catch {
    return false
  }
}

export function passkeyErrorMessage(error, expectedRpId = '') {
  const name = error?.name || ''
  if (name === 'NotAllowedError' || name === 'AbortError') return '已取消通行密钥验证或验证超时'
  if (name === 'NotSupportedError') return '当前设备不支持通行密钥'
  if (name === 'SecurityError') {
    const secure = typeof window !== 'undefined' && window.isSecureContext
    if (!secure) {
      return `当前页面不是 HTTPS 安全上下文，请通过 https://${expectedRpId || window.location.host} 重新打开`
    }
    const host = typeof window !== 'undefined' ? window.location.hostname : ''
    if (expectedRpId && host !== expectedRpId) {
      return `当前访问域名 ${host} 与通行密钥绑定域名 ${expectedRpId} 不一致，请通过 https://${expectedRpId} 打开`
    }
    // HTTPS 下仍报 SecurityError 多由浏览器策略（内嵌窗口、权限策略、凭据提供者拒绝）引起，
    // 不能笼统提示为「需要 HTTPS」，否则会把真正原因掩盖掉。
    return `浏览器拒绝了通行密钥验证（${error?.message || '安全策略限制'}），请确认在 https://${expectedRpId || host} 直接打开且未被内嵌窗口限制`
  }
  if (name === 'InvalidStateError') return '该通行密钥已在本设备注册过'
  return error?.message || '通行密钥操作失败'
}
