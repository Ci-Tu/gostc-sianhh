import {naiveThemeOverrides} from "../setting.js";

/**
 * [CUSTOM-WEBUI] 集中覆盖 Naive UI 主题变量，无需直接改写上游 web/src/setting.js
 */
export const customThemeOverrides = {
    common: {
        // 在此处按需覆盖主色、圆角、字体、卡片背景等变量
    },
};

export function applyCustomTheme() {
    if (!naiveThemeOverrides.common) {
        naiveThemeOverrides.common = {};
    }
    Object.assign(naiveThemeOverrides.common, customThemeOverrides.common);
    for (const [key, val] of Object.entries(customThemeOverrides)) {
        if (key === "common") continue;
        naiveThemeOverrides[key] = {
            ...(naiveThemeOverrides[key] || {}),
            ...val,
        };
    }
}
