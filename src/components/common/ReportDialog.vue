<template>
  <Modal :visible="visible" title="举报" width="400px" @update:visible="emit('update:visible', $event)">
    <div class="report-body">
      <div class="report-reasons">
        <label v-for="r in reasons" :key="r" class="report-reason">
          <input type="radio" :value="r" v-model="reason" name="report-reason" />
          {{ r }}
        </label>
      </div>
      <textarea
        class="report-detail"
        v-model="detail"
        rows="3"
        maxlength="200"
        placeholder="补充说明（可选）"
      />
    </div>
    <template #footer>
      <button class="btn btn-ghost" @click="emit('update:visible', false)">取消</button>
      <button class="btn btn-primary" :disabled="!reason || submitting" @click="submit">
        {{ submitting ? '提交中…' : '提交举报' }}
      </button>
    </template>
  </Modal>
</template>

<script setup>
/** 举报弹窗：提交到 POST /v1/interact/report，登录态由请求封装统一携带。 */
import { ref } from 'vue'
import api from '@/api'
import Modal from './Modal.vue'
import { useToast } from './useToast'

const props = defineProps({
  visible: { type: Boolean, default: false },
  tid: { type: Number, default: 0 },
  pid: { type: Number, default: 0 },
})
const emit = defineEmits(['update:visible'])
const { toast } = useToast()

const reasons = ['垃圾广告', '违法违规', '人身攻击', '色情低俗', '泄露隐私', '其他']
const reason = ref('')
const detail = ref('')
const submitting = ref(false)

async function submit() {
  if (!reason.value || submitting.value || !props.tid) return
  submitting.value = true
  try {
    const extra = detail.value.trim()
    const text = reason.value === '其他' ? extra || '其他' : reason.value + (extra ? `：${extra}` : '')
    await api.interact.report(props.tid, props.pid || 0, text)
    toast('举报已提交，感谢反馈', 'success')
    emit('update:visible', false)
    reason.value = ''
    detail.value = ''
  } catch (e) {
    toast(e?.message || '举报提交失败', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.report-reasons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 12px;
}
.report-reason {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  cursor: pointer;
}
.report-detail {
  width: 100%;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  padding: 8px;
  font-size: 13px;
  resize: vertical;
  box-sizing: border-box;
}
</style>
