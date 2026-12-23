// 帖子图标预设：与后端 ThreadIcon.go 的合法 key 保持一致；空 key 表示自动显示（已读/未读或特殊主题类型）。
// 已读/未读默认使用两张 PNG 图标；特殊类型与版主指定图标使用 Font Awesome。
export const THREAD_ICON_OPTIONS = [
  { key: '', label: '自动（已读/未读）', fa: '' },
  { key: 'poll', label: '投票', fa: 'fa-chart-simple' },
  { key: 'star', label: '星标', fa: 'fa-star' },
  { key: 'flame', label: '热门', fa: 'fa-fire' },
  { key: 'alert', label: '公告', fa: 'fa-bullhorn' },
  { key: 'question', label: '求助', fa: 'fa-circle-question' },
  { key: 'idea', label: '建议', fa: 'fa-lightbulb' },
  { key: 'book', label: '教程', fa: 'fa-book' },
  { key: 'image', label: '图片', fa: 'fa-image' },
  { key: 'music', label: '音乐', fa: 'fa-music' },
  { key: 'game', label: '游戏', fa: 'fa-gamepad' },
  { key: 'heart', label: '推荐', fa: 'fa-heart' },
]

const ICON_MAP = Object.fromEntries(THREAD_ICON_OPTIONS.map((item) => [item.key, item]))

export function threadIconOption(key) {
  return ICON_MAP[key] || null
}
