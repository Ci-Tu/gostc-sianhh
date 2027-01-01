import request from "../request/index.js";

// [CUSTOM-WEBUI] 自定义后端接口（对应 server/custom/*.go）
export const apiCustomUiQuery = () => {
    return request.request({
        url: '/v1/public/custom/ui/query',
        method: 'POST',
        data: {},
    })
}

export const apiCustomUiSave = (data) => {
    return request.request({
        url: '/v1/admin/custom/ui/save',
        method: 'POST',
        data,
    })
}
