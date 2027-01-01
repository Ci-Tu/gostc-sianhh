<script setup>
import {computed, onBeforeMount, ref} from "vue";
import MenuIconSvg from "../../../layout/components/MenuIconSvg.vue";
import {apiCustomUiSave} from "../../api.js";
import {applyHiddenMenus, getHiddenMenus, getMenuCatalog, loadUiConfig} from "../../menu.js";

const catalog = getMenuCatalog()

const state = ref({
  hidden: new Set(),
  submitLoading: false,
})

const isVisible = (name) => !state.value.hidden.has(name)

const toggle = (name, visible) => {
  const next = new Set(state.value.hidden)
  if (visible) {
    next.delete(name)
  } else {
    next.add(name)
  }
  state.value.hidden = next
}

const hiddenCount = computed(() => state.value.hidden.size)

const showAll = () => {
  state.value.hidden = new Set()
}

const submit = async () => {
  try {
    state.value.submitLoading = true
    const hiddenMenus = [...state.value.hidden]
    await apiCustomUiSave({hiddenMenus})
    applyHiddenMenus(hiddenMenus)
    $message.success('保存成功，菜单已更新', {
      showIcon: true,
      closable: true,
      duration: 1500,
    })
  } finally {
    state.value.submitLoading = false
  }
}

onBeforeMount(async () => {
  await loadUiConfig(true)
  state.value.hidden = new Set(getHiddenMenus())
})
</script>

<template>
  <div style="padding: 20px">
    <n-alert type="info" :show-icon="true" style="margin-bottom: 16px">
      这里的开关只控制左侧菜单是否显示，不会关闭功能，也不影响接口和已有隧道。
      如果要真正禁用某项功能，请到「系统配置 → 隧道配置」里操作。
    </n-alert>

    <n-card title="用户菜单" style="margin-bottom: 16px">
      <template #header-extra>
        <n-text depth="3">所有用户都能看到的菜单</n-text>
      </template>
      <div class="menu-grid">
        <div v-for="item in catalog.userMenus" :key="item.name" class="menu-item"
             :class="{'menu-item--off': !isVisible(item.name)}">
          <div class="menu-item__label">
            <n-icon size="18" class="menu-item__icon">
              <MenuIconSvg :svg="item.icon || ''"/>
            </n-icon>
            <span>{{ item.title }}</span>
            <n-tag v-if="item.link" size="small" :bordered="false">外链</n-tag>
          </div>
          <n-switch
              :round="false"
              :disabled="item.locked"
              :value="isVisible(item.name)"
              @update:value="v => toggle(item.name, v)"
          >
            <template #checked>显示</template>
            <template #unchecked>隐藏</template>
          </n-switch>
        </div>
      </div>
    </n-card>

    <n-card title="后台管理菜单">
      <template #header-extra>
        <n-text depth="3">只有管理员能看到的菜单</n-text>
      </template>
      <div class="menu-grid">
        <div v-for="item in catalog.adminMenus" :key="item.name" class="menu-item"
             :class="{'menu-item--off': !isVisible(item.name)}">
          <div class="menu-item__label">
            <n-icon size="18" class="menu-item__icon">
              <MenuIconSvg :svg="item.icon || ''"/>
            </n-icon>
            <span>
              <n-text v-if="item.parentTitle" depth="3">{{ item.parentTitle }} / </n-text>{{ item.title }}
            </span>
          </div>
          <n-switch
              :round="false"
              :disabled="item.locked"
              :value="isVisible(item.name)"
              @update:value="v => toggle(item.name, v)"
          >
            <template #checked>显示</template>
            <template #unchecked>隐藏</template>
          </n-switch>
        </div>
      </div>
    </n-card>

    <n-space style="margin-top: 16px" align="center">
      <n-button type="info" :loading="state.submitLoading" @click="submit">保存</n-button>
      <n-button @click="showAll">全部显示</n-button>
      <n-text depth="3">当前隐藏 {{ hiddenCount }} 项；灰色锁定的菜单不能隐藏</n-text>
    </n-space>
  </div>
</template>

<style scoped lang="scss">
.menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--border-color, rgba(255, 255, 255, 0.09));
  border-radius: 6px;
  transition: opacity .2s;

  &--off {
    opacity: .55;
  }

  &__label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  &__icon {
    flex-shrink: 0;
  }
}
</style>
