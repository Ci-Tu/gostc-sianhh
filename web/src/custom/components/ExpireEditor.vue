<script setup>
import moment from "moment";

// [CUSTOM-WEBUI] 到期时间编辑器：v-model = {never: boolean, date: number(ms)}
const model = defineModel({type: Object, required: true})

const quick = [
  {label: '+1月', n: 1, unit: 'months'},
  {label: '+3月', n: 3, unit: 'months'},
  {label: '+半年', n: 6, unit: 'months'},
  {label: '+1年', n: 1, unit: 'years'},
]

const addFromSelected = (n, unit) => {
  const base = model.value.never ? moment() : moment(model.value.date)
  model.value = {never: false, date: base.add(n, unit).endOf('day').valueOf()}
}

const setDate = (v) => {
  if (!v) return
  model.value = {never: false, date: moment(v).endOf('day').valueOf()}
}

const setNever = (v) => {
  model.value = {...model.value, never: v}
}

const remainText = () => {
  if (model.value.never) return '永不到期'
  const days = moment(model.value.date).startOf('day').diff(moment().startOf('day'), 'days')
  if (days < 0) return `已过期 ${-days} 天`
  return `还剩 ${days} 天`
}
</script>

<template>
  <n-space vertical :size="8">
    <n-space align="center" :wrap="true">
      <n-date-picker
          type="date"
          :value="model.never ? null : model.date"
          :disabled="model.never"
          format="yyyy-MM-dd"
          placeholder="选择到期日期"
          style="width: 180px"
          @update:value="setDate"
      />
      <n-checkbox :checked="model.never" @update:checked="setNever">永不到期</n-checkbox>
      <n-button-group size="small">
        <n-button v-for="q in quick" :key="q.label" :focusable="false" @click="addFromSelected(q.n, q.unit)">
          {{ q.label }}
        </n-button>
      </n-button-group>
      <n-text :type="model.never ? 'success' : 'info'">{{ remainText() }}</n-text>
    </n-space>
    <n-text depth="3" style="font-size: 12px">
      到期当天 23:59:59 后隧道停止工作；过期超过 30 天仍未续期，系统会自动删除这条隧道（官方逻辑）。
      快捷按钮在当前所选日期上累加。
    </n-text>
  </n-space>
</template>
