import {onBeforeMount, ref} from "vue";
import {apiNormalGostNodeList} from "../api/normal/gost_node.js";

// [CUSTOM-WEBUI] 端口转发列表的筛选选项（节点、套餐类型）
export const CHARGING_TYPE_OPTIONS = [
    {value: '全部', key: 0},
    {value: '免费', key: 3},
    {value: '一次性', key: 1},
    {value: '循环计费（有到期日）', key: 2},
]

export function useForwardNodeOptions() {
    const nodes = ref([])
    onBeforeMount(async () => {
        try {
            const res = await apiNormalGostNodeList({bind: 0})
            nodes.value = (res.data || []).filter(n => n.forward === 1)
        } catch (e) {
            nodes.value = []
        }
    })
    return nodes
}
