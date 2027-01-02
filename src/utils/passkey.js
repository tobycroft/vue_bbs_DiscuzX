// WebAuthn 通行密钥（Passkey）浏览器适配：
// 后端 go-webauthn 返回标准 PublicKeyCredentialCreationOptions / RequestOptions JSON，
// 这里负责 base64url ↔ ArrayBuffer 转换与 PublicKeyCredential 结果序列化。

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

export function passkeyErrorMessage(error) {
  const name = error?.name || ''
  if (name === 'NotAllowedError' || name === 'AbortError') return '已取消通行密钥验证或验证超时'
  if (name === 'NotSupportedError') return '当前设备不支持通行密钥'
  if (name === 'SecurityError') return '通行密钥需要在 HTTPS 安全环境下使用'
  if (name === 'InvalidStateError') return '该通行密钥已在本设备注册过'
  return error?.message || '通行密钥操作失败'
}
