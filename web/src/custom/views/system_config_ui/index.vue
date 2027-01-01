<script setup>
import {computed, onBeforeMount, ref} from "vue";
import MenuIconSvg from "../../../layout/components/MenuIconSvg.vue";
import {apiCustomUiSave} from "../../api.js";
import {applyHiddenMenus, getHiddenMenus, getMenuCatalog, loadUiConfig, PAGE_ELEMENTS} from "../../menu.js";
import {apiAdminSystemConfigGost, apiAdminSystemConfigQuery} from "../../../api/admin/system_config.js";
import {apiSystemConfigQuery} from "../../../api/public/index.js";
import {appStore} from "../../../store/app.js";

const catalog = getMenuCatalog()

// 与「系统配置 → 隧道配置」共用同一份数据（SystemConfigGost）
const FUNCS = [
  {key: 'funcForward', title: '端口转发'},
  {key: 'funcWeb', title: '域名解析'},
  {key: 'funcTunnel', title: '私有隧道'},
  {key: 'funcP2P', title: 'P2P隧道'},
  {key: 'funcProxy', title: '代理隧道'},
  {key: 'funcCfg', title: '配置隧道'},
  {key: 'funcNode', title: '自建节点（我的节点）'},
]

const state = ref({
  hidden: new Set(),
  gost: null,
  submitLoading: false,
})

const isVisible = (name) => !state.value.hidden.has(name)
const funcOn = (key) => !key || state.value.gost?.[key] === '1'

const toggle = (name, visible) => {
  const next = new Set(state.value.hidden)
  visible ? next.delete(name) : next.add(name)
  state.value.hidden = next
}

const setFunc = (key, on) => {
  state.value.gost[key] = on ? '1' : '2'
}

const hiddenCount = computed(() => state.value.hidden.size)

const showAll = () => {
  state.value.hidden = new Set()
}

const refreshSiteConfig = async () => {
  const res = await apiSystemConfigQuery()
  const store = appStore()
  store.siteConfig = {...store.siteConfig, ...res.data, isLoading: true}
}

const submit = async () => {
  try {
    state.value.submitLoading = true
    const hiddenMenus = [...state.value.hidden]
    await apiCustomUiSave({hiddenMenus})
    if (state.value.gost) {
      await apiAdminSystemConfigGost(state.value.gost)
      await refreshSiteConfig()
    }
    applyHiddenMenus(hiddenMenus)
    $message.success('保存成功，菜单已更新', {showIcon: true, closable: true, duration: 1500})
  } finally {
    state.value.submitLoading = false
  }
}

onBeforeMount(async () => {
  await loadUiConfig(true)
  state.value.hidden = new Set(getHiddenMenus())
  const res = await apiAdminSystemConfigQuery({kind: 'SystemConfigGost'})
  state.value.gost = res.data
})
</script>

<template>
  <div style="padding: 20px">
    <n-card title="功能开关" style="margin-bottom: 16px">
      <template #header-extra>
        <n-text depth="3">真正启用/关闭功能，与「隧道配置」是同一份设置</n-text>
      </template>
      <n-alert type="warning" :show-icon="true" style="margin-bottom: 12px">
        关闭后：对应菜单自动隐藏，且不能再新建这类隧道；已存在的隧道不会被删除。
      </n-alert>
      <n-spin :show="!state.gost">
        <div class="menu-grid" v-if="state.gost">
          <div v-for="f in FUNCS" :key="f.key" class="menu-item" :class="{'menu-item--off': !funcOn(f.key)}">
            <span>{{ f.title }}</span>
            <n-switch :round="false" :value="funcOn(f.key)" @update:value="v => setFunc(f.key, v)">
              <template #checked>启用</template>
              <template #unchecked>关闭</template>
            </n-switch>
          </div>
        </div>
        <n-form-item v-if="state.gost" label="客户端版本号（只用于客户端页的「最新版本」提示）" style="margin-top: 12px; max-width: 420px">
          <n-input v-model:value="state.gost.version" placeholder="v1.0.0"/>
        </n-form-item>
      </n-spin>
    </n-card>

    <n-card title="用户菜单" style="margin-bottom: 16px">
      <template #header-extra>
        <n-text depth="3">只控制菜单是否显示，不影响功能</n-text>
      </template>
      <div class="menu-grid">
        <div v-for="item in catalog.userMenus" :key="item.name" class="menu-item"
             :class="{'menu-item--off': !isVisible(item.name) || !funcOn(item.funcKey)}">
          <div class="menu-item__label">
            <n-icon size="18" class="menu-item__icon">
              <MenuIconSvg :svg="item.icon || ''"/>
            </n-icon>
            <span>{{ item.title }}</span>
            <n-tag v-if="item.link" size="small" :bordered="false">外链</n-tag>
          </div>
          <n-tag v-if="!funcOn(item.funcKey)" size="small" type="warning" :bordered="false">功能已关闭</n-tag>
          <n-switch
              v-else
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

    <n-card title="后台管理菜单" style="margin-bottom: 16px">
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

    <n-card title="页面元素">
      <template #header-extra>
        <n-text depth="3">页面里的提示框等</n-text>
      </template>
      <div class="menu-grid">
        <div v-for="item in PAGE_ELEMENTS" :key="item.name" class="menu-item"
             :class="{'menu-item--off': !isVisible(item.name)}">
          <span>{{ item.title }}</span>
          <n-switch :round="false" :value="isVisible(item.name)" @update:value="v => toggle(item.name, v)">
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
