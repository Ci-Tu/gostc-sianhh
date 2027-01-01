<script setup>
import {ref} from "vue";
import ExpireEditor from "./ExpireEditor.vue";
import {dateOnly, expireFromRow, isAdminUser, saveRowExpire} from "../forward_expire.js";

// [CUSTOM-WEBUI] 端口转发卡片上的「改到期」按钮 + 弹窗
const props = defineProps({
  row: {type: Object, required: true},
})
const emit = defineEmits(['saved'])

const open = ref(false)
const loading = ref(false)
const expire = ref(expireFromRow(props.row))

const show = () => {
  expire.value = expireFromRow(props.row)
  open.value = true
}

const save = async () => {
  try {
    loading.value = true
    await saveRowExpire(props.row, expire.value)
    $message.success('日期已更新', {closable: true, duration: 1500})
    open.value = false
    emit('saved')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <template v-if="isAdminUser()">
    <n-button size="tiny" :focusable="false" quaternary type="warning" @click.stop="show">日期</n-button>
    <n-modal v-model:show="open" preset="card" :title="`修改日期 · ${row.name}`" style="width: 560px; max-width: 95vw">
      <n-space vertical>
        <n-text depth="3">当前：{{ row.config?.chargingType === 2 ? dateOnly(row.config.expAt) : '永不到期' }}</n-text>
        <ExpireEditor v-model="expire"/>
      </n-space>
      <template #footer>
        <n-space justify="end">
          <n-button size="small" @click="open = false">取消</n-button>
          <n-button size="small" type="primary" :loading="loading" @click="save">保存</n-button>
        </n-space>
      </template>
    </n-modal>
  </template>
</template>
