<script setup>
import {ref, watch} from "vue";
import ExpireEditor from "./ExpireEditor.vue";
import {applyExpireAfterCreate, defaultExpire, isAdminUser} from "../forward_expire.js";

// [CUSTOM-WEBUI] 新建端口转发页：选完套餐后显示到期时间，默认按套餐计算，可改
const props = defineProps({
  config: {type: Object, default: () => ({})},
})

const expire = ref(defaultExpire(props.config))

watch(() => props.config?.code, () => {
  expire.value = defaultExpire(props.config)
})

defineExpose({
  applyAfterCreate: (data) => applyExpireAfterCreate(data, props.config, expire.value),
})
</script>

<template>
  <template v-if="isAdminUser() && config?.code">
    <n-h4 style="font-weight: bold">到期时间：</n-h4>
    <ExpireEditor v-model="expire"/>
  </template>
</template>
