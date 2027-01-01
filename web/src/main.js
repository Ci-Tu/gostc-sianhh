import {setupCustomWebUI} from "./custom/index.js"; // [CUSTOM-WEBUI] 必须放在第一行：需在 router 初始化前注册自定义路由
import {createApp} from 'vue'
import './style.css'
import App from './App.vue'
import {createPinia} from "pinia";
import piniaPluginPersistence from 'pinia-plugin-persistedstate'
import router from "./router/index.js";
import naive from 'naive-ui'
import {setupStore} from "./store/index.js";
const pinia = createPinia()
pinia.use(piniaPluginPersistence)

const app = createApp(App)
setupStore(app)
app.use(naive)
app.use(router)
setupCustomWebUI({app, router, pinia}) // [CUSTOM-WEBUI]
app.mount('#app')
