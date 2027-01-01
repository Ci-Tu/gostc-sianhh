import {ref} from "vue";
import {adminRouters} from "../router/routers/admin.js";
import {normalRouters} from "../router/routers/normal.js";
import {appStore} from "../store/app.js";
import {apiCustomUiQuery} from "./api.js";

/**
 * [CUSTOM-WEBUI] 菜单显示控制（界面配置）
 *
 * 原理：上游菜单由 utils/routerToMenu.js 根据路由 meta.hidden 生成（1=隐藏，2=显示）。
 * 这里只修改路由对象的 meta.hidden，再触发 appStore().siteConfig 更新让菜单重新计算，
 * 不修改任何上游菜单组件。隐藏仅影响菜单入口，不影响路由访问与后端功能。
 */

// 不允许隐藏的菜单：防止把「界面配置」自己藏掉导致无法恢复
export const PROTECTED_MENUS = new Set([
    'Dashboard',
    'Admin',
    'AdminSystemConfig',
    'AdminSystemConfigUi',
])

const UI_CONFIG_ROUTE = {
    path: 'ui',
    name: 'AdminSystemConfigUi',
    component: () => import('./views/system_config_ui/index.vue'),
    meta: {
        title: '界面配置',
        layout: 'simple',
        hidden: 2,
        icon: '',
    },
}

// 必须在 router/index.js 执行前调用（main.js 中 custom 模块被放在第一个 import）
function registerCustomRoutes() {
    const admin = adminRouters.find(r => r.name === 'Admin')
    const systemConfig = admin?.children?.find(r => r.name === 'AdminSystemConfig')
    if (!systemConfig) {
        console.warn('[custom-webui] 未找到 AdminSystemConfig 路由，界面配置入口未注册')
        return
    }
    if (systemConfig.children.some(r => r.name === UI_CONFIG_ROUTE.name)) {
        return // HMR 重复执行时避免重复插入
    }
    UI_CONFIG_ROUTE.meta.icon = systemConfig.children[0]?.meta?.icon || ''
    systemConfig.children.push(UI_CONFIG_ROUTE)
}

registerCustomRoutes()

function walk(routes, fn, parent = null) {
    routes.forEach(route => {
        fn(route, parent)
        if (route.children) {
            walk(route.children, fn, route)
        }
    })
}

/**
 * 界面配置页使用的菜单清单（只列出原本在菜单中显示的项）
 */
export function getMenuCatalog() {
    const isMenuItem = (route) => {
        const hidden = route.meta?._origHidden ?? route.meta?.hidden
        return route.name && hidden === 2
    }
    const userMenus = normalRouters.filter(isMenuItem).map(route => ({
        name: route.name,
        title: route.meta.title,
        icon: route.meta.icon,
        link: route.meta.link,
        funcKey: route.meta.funcKey,
        locked: PROTECTED_MENUS.has(route.name),
    }))
    const adminMenus = []
    const admin = adminRouters.find(r => r.name === 'Admin')
    walk(admin?.children || [], (route, parent) => {
        if (!isMenuItem(route)) return
        adminMenus.push({
            name: route.name,
            title: route.meta.title,
            icon: route.meta.icon,
            parentTitle: parent?.name === 'AdminSystemConfig' ? parent.meta.title : '',
            hasChildren: !!route.children,
            locked: PROTECTED_MENUS.has(route.name),
        })
    })
    return {userMenus, adminMenus}
}

let hiddenMenusState = []

// 页面元素开关（非菜单），key 统一用 el: 前缀，和菜单名一起存在 hiddenMenus 里
export const PAGE_ELEMENTS = [
    {name: 'el:dashNotice', title: '仪表盘 · 通知公告（隐藏后流量趋势移到右上角）'},
    {name: 'el:dashHostRank', title: '仪表盘 · 域名解析流量排行'},
    {name: 'el:dashTunnelRank', title: '仪表盘 · 私有隧道流量排行'},
    {name: 'el:clientCmdTip', title: '客户端页 · 运行命令提示'},
    {name: 'el:clientVersionTip', title: '客户端页 · 最新版本提示'},
    {name: 'el:forwardDeleteTip', title: '端口转发页 · 删除不退积分提示'},
]

// 响应式的隐藏集合，页面元素用 isUiHidden() 读取
const hiddenSetRef = ref(new Set())

export function isUiHidden(name) {
    return hiddenSetRef.value.has(name)
}

/**
 * 某个功能在界面上是否应隐藏：菜单被「界面配置」隐藏，或功能开关已关闭。
 * 用于仪表盘统计 / 排行等跟随菜单一起隐藏。
 */
export function isFeatureHidden(routeName, funcKey) {
    if (routeName && hiddenSetRef.value.has(routeName)) return true
    if (funcKey) {
        try {
            const v = appStore().siteConfig?.[funcKey]
            if (v !== undefined && v !== '1') return true
        } catch (e) {
            // pinia 未就绪时按不隐藏处理
        }
    }
    return false
}

export function getHiddenMenus() {
    return [...hiddenMenusState]
}

export function applyHiddenMenus(names) {
    const hidden = new Set((names || []).filter(n => !PROTECTED_MENUS.has(n)))
    hiddenMenusState = [...hidden]
    hiddenSetRef.value = hidden
    walk([...normalRouters, ...adminRouters], route => {
        if (!route.meta || !route.name) return
        if (route.meta._origHidden === undefined) {
            route.meta._origHidden = route.meta.hidden
        }
        route.meta.hidden = hidden.has(route.name) ? 1 : route.meta._origHidden
    })
    // 触发上游 Menu.vue / SideMenu.vue 的 computed 重新计算
    try {
        const store = appStore()
        store.siteConfig = {...store.siteConfig}
    } catch (e) {
        // pinia 尚未就绪时忽略，首次渲染会读取到已修改的 meta
    }
}

let loaded = false

export async function loadUiConfig(force = false) {
    if (loaded && !force) return
    try {
        const res = await apiCustomUiQuery()
        applyHiddenMenus(res.data?.hiddenMenus || [])
        loaded = true
    } catch (e) {
        // 接口异常时保持上游默认菜单
    }
}

export function setupMenuGuard(router) {
    router.beforeEach(async () => {
        await loadUiConfig()
        return true
    })
}
