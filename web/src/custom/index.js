import "../style.css"; // 先加载上游样式，保证 custom.css 的覆盖顺序在其之后（ESM 去重，不会重复加载）
import "./custom.css";
import {applyCustomTheme} from "./theme.js";
import {setupMenuGuard} from "./menu.js"; // 导入即注册「界面配置」路由（需早于 router/index.js 执行）

/**
 * [CUSTOM-WEBUI] 前端非破坏性扩展统一入口
 * 可在此集中注入：
 * 1. Naive UI 主题定制 (theme.js)
 * 2. 全局样式覆盖 (custom.css)
 * 3. 菜单显示控制 / 新增页面 (menu.js + views/)
 * 4. 路由守卫与全局组件注册
 */
export function setupCustomWebUI({app, router, pinia}) {
    applyCustomTheme();
    setupMenuGuard(router);
}
