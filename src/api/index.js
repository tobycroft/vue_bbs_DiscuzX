import request from './request'

/**
 * 接口定义（与 go_bbs_DiscuzX /v1 路由一一对应）。
 * 所有方法 resolve 的是 RET 的 data 字段；失败 reject ApiError。
 */
const auth = {
  // 图形验证码：返回 { captcha_id, image(base64) }
  captcha: () => request.get('/auth/captcha'),
  login: (payload) => request.post('/auth/login', payload),
  register: (payload) => request.post('/auth/register', payload),
  logout: () => request.post('/auth/logout'),
}

const forum = {
  tree: () => request.get('/forum/tree'),
  stats: () => request.get('/forum/stats'),
  detail: (fid) => request.get(`/forum/${fid}`),
  // 游标分页：before_tid 为上一页最后一个 tid（首页传 0）
  threads: (fid, { beforeTid = 0, typeid = 0, limit = 20 } = {}) =>
    request.get(`/forum/${fid}/threads`, { params: { before_tid: beforeTid, typeid, limit } }),
}

const thread = {
  detail: (tid, { page = 1, limit = 20 } = {}) =>
    request.get(`/thread/${tid}`, { params: { page, limit } }),
  create: (payload) => request.post('/thread', payload),
  update: (tid, payload) => request.put(`/thread/${tid}`, payload),
  remove: (tid) => request.delete(`/thread/${tid}`),
  reply: (tid, payload) => request.post(`/thread/${tid}/reply`, payload),
  // 版主操作
  stick: (tid, level) => request.put(`/thread/${tid}/displayorder`, { level }),
  digest: (tid, level) => request.put(`/thread/${tid}/digest`, { level }),
}

const user = {
  profile: () => request.get('/user/profile'),
  updateProfile: (payload) => request.put('/user/profile', payload),
  avatar: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request.post('/user/avatar', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
  space: (uid, { beforeTid = 0, limit = 20 } = {}) =>
    request.get(`/user/${uid}/threads`, { params: { before_tid: beforeTid, limit } }),
  info: (uid) => request.get(`/user/${uid}`),

  threads: (params) => request.get('/user/threads', { params }),
  replies: (params) => request.get('/user/replies', { params }),
  favorites: (params) => request.get('/user/favorites', { params }),
  friends: (params) => request.get('/user/friends', { params }),
  friendApplies: () => request.get('/user/friend_applies'),
  pokes: (params) => request.get('/user/pokes', { params }),
  credits: (params) => request.get('/user/credits', { params }),
  notifications: (params) => request.get('/user/notifications', { params }),
  notifyUnread: () => request.get('/user/notifications/unread'),
  notifyRead: (id) => request.put(`/user/notifications/${id}/read`),
  notifyReadAll: () => request.put('/user/notifications/read_all'),
}

const interact = {
  like: (likeType, itemId) => request.post('/interact/like', { like_type: likeType, item_id: itemId }),
  unlike: (likeType, itemId) => request.delete('/interact/like', { data: { like_type: likeType, item_id: itemId } }),
  favorite: (favType, itemId) => request.post('/interact/favorite', { fav_type: favType, item_id: itemId }),
  unfavorite: (favType, itemId) => request.delete('/interact/favorite', { data: { fav_type: favType, item_id: itemId } }),
  poke: (uid) => request.post(`/interact/poke/${uid}`),
  friendApply: (uid, message = '') => request.post(`/interact/friend_apply/${uid}`, { message }),
  friendAccept: (applyId) => request.put(`/interact/friend_apply/${applyId}/accept`),
  friendReject: (applyId) => request.put(`/interact/friend_apply/${applyId}/reject`),
  friendRemove: (uid) => request.delete(`/interact/friend/${uid}`),
}

const upload = {
  // 编辑器图片上传：返回 { url(临时地址), hash }
  image: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request.post('/upload/image', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },
}

const search = {
  // 版块内搜索（全站搜索待搜索引擎接入后开放）
  forum: (fid, keyword, { beforeTid = 0, limit = 20 } = {}) =>
    request.get(`/search/forum/${fid}`, { params: { keyword, before_tid: beforeTid, limit } }),
}

export default { auth, forum, thread, user, interact, upload, search }
