import moment from "moment";
import {appStore} from "../store/app.js";
import {apiNormalGostClientForwardPage} from "../api/normal/gost_client_forward.js";
import {apiAdminGostClientForwardConfig} from "../api/admin/gost_client_forward.js";

/**
 * [CUSTOM-WEBUI] 端口转发自定义到期时间
 *
 * 复用上游管理员接口 POST /api/v1/admin/gost/client/forward/config（可改计费类型、周期、到期时间），
 * 后端无需改动。规则：
 * - 设置了日期：计费类型改为「循环计费」，到期时间 = 所选日期 23:59:59，周期沿用套餐（套餐无周期时按 365 天），
 *   之后点「续费」仍按周期顺延。
 * - 永不到期：循环套餐改为「免费」；一次性/免费套餐保持原样。
 * 注意（上游行为）：循环计费隧道到期后停止工作，过期超过 30 天会被系统自动删除。
 */

export const CHARGING_CYCLE = 2
export const CHARGING_FREE = 3

export const isAdminUser = () => appStore().userInfo?.admin === 1

// 只显示到天：'2028-02-01 23:59:59' -> '2028-02-01'，其它文本（如「免续费」）原样返回
export const dateOnly = (text) => {
    const s = String(text ?? '')
    return /^\d{4}-\d{2}-\d{2}\s/.test(s) ? s.slice(0, 10) : s
}

const endOfDay = (m) => moment(m).endOf('day').valueOf()

export function defaultExpire(config) {
    if (config?.chargingType === CHARGING_CYCLE && config.cycle > 0) {
        return {never: false, date: endOfDay(moment().add(config.cycle, 'days'))}
    }
    return {never: true, date: endOfDay(moment().add(365, 'days'))}
}

export function expireFromRow(row) {
    const cfg = row.config || {}
    if (cfg.chargingType === CHARGING_CYCLE && cfg.expAt) {
        return {never: false, date: endOfDay(moment(cfg.expAt))}
    }
    return {never: true, date: endOfDay(moment().add(365, 'days'))}
}

export function sameExpire(a, b) {
    if (a.never !== b.never) return false
    return a.never || moment(a.date).isSame(b.date, 'day')
}

export function buildConfigPayload(code, cfg, expire) {
    const base = {
        code,
        amount: String(cfg.amount ?? '0') || '0',
        limiter: cfg.limiter || 0,
        rLimiter: cfg.rLimiter || 0,
        cLimiter: cfg.cLimiter || 0,
    }
    if (expire.never) {
        return {
            ...base,
            chargingType: cfg.chargingType === CHARGING_CYCLE ? CHARGING_FREE : cfg.chargingType,
            cycle: cfg.cycle || 0,
            expAt: moment().format('YYYY-MM-DD HH:mm:ss'),
        }
    }
    return {
        ...base,
        chargingType: CHARGING_CYCLE,
        cycle: cfg.cycle > 0 ? cfg.cycle : 365,
        expAt: moment(expire.date).endOf('day').format('YYYY-MM-DD HH:mm:ss'),
    }
}

// 新建成功后调用：和套餐默认到期一致时不做任何事
export async function applyExpireAfterCreate(data, pkgConfig, expire) {
    if (!isAdminUser() || !expire) return
    if (sameExpire(expire, defaultExpire(pkgConfig))) return
    const res = await apiNormalGostClientForwardPage({page: 1, size: 50, name: data.name, clientCode: data.clientCode})
    const row = (res.data?.list || []).find(r => r.name === data.name && r.node?.code === data.nodeCode)
    if (!row) {
        $message.warning('隧道已创建，但没能自动设置到期时间，请在列表里点「改到期」', {closable: true, duration: 4000})
        return
    }
    await apiAdminGostClientForwardConfig(buildConfigPayload(row.code, pkgConfig, expire))
}

export async function saveRowExpire(row, expire) {
    await apiAdminGostClientForwardConfig(buildConfigPayload(row.code, row.config || {}, expire))
}
