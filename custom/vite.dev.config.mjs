import baseConfig from '../web/vite.config.js'

const port = Number(process.env.WEBUI_PORT || 8088)
const backendTarget = process.env.BACKEND_TARGET || 'http://127.0.0.1:8080'

// [CUSTOM-WEBUI] 外部扩展 Vite 开发配置，零修改上游 web/vite.config.js
export default {
    ...baseConfig,
    server: {
        ...(baseConfig.server || {}),
        host: '0.0.0.0',
        port,
        strictPort: true,
        allowedHosts: true,
        proxy: {
            '/api': {
                target: backendTarget,
                changeOrigin: true,
            },
            '/rpc': {
                target: backendTarget,
                changeOrigin: true,
                ws: true,
            },
        },
    },
}
