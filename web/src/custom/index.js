import "./custom.css";
import {applyCustomTheme} from "./theme.js";

/**
 * [CUSTOM-WEBUI] 前端非破坏性扩展统一入口
 * 可在此集中注入：
 * 1. Naive UI 主题定制 (theme.js)
 * 2. 全局样式覆盖 (custom.css)
 * 3. 路由覆盖或新增页面 (router.addRoute 同名覆盖，零侵入替换单个视图)
 * 4. 路由守卫与全局组件注册
 */
export function setupCustomWebUI({app, router, pinia}) {
    applyCustomTheme();
}
