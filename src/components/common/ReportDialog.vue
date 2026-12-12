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
      <button class="btn btn-primary" :disabled="!reason" @click="submit">提交举报</button>
    </template>
  </Modal>
</template>

<script setup>
/** 举报弹窗（接口后置：report API 待后端实现时接入） */
import { ref } from 'vue'
import Modal from './Modal.vue'
import { useToast } from './useToast'

defineProps({ visible: { type: Boolean, default: false } })
const emit = defineEmits(['update:visible'])
const { toast } = useToast()

const reasons = ['垃圾广告', '违法违规', '人身攻击', '色情低俗', '泄露隐私', '其他']
const reason = ref('')
const detail = ref('')

function submit() {
  // TODO: 接入 POST /interact/report
  toast('举报已提交，感谢反馈', 'success')
  emit('update:visible', false)
  reason.value = ''
  detail.value = ''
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
