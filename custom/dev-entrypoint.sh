#!/bin/sh
set -eu

RUNTIME_DIR="/workspace/custom/.runtime"
BIN_SRC="${RUNTIME_DIR}/server-bin"
STAMP_FILE="${RUNTIME_DIR}/server-bin.stamp"
APP_DIR="/app"
APP_BIN="${APP_DIR}/server"
LOCK_HASH_FILE="${RUNTIME_DIR}/package-lock.sha256"

mkdir -p "${RUNTIME_DIR}" "${APP_DIR}/data"

# 1. 前端依赖检查与增量安装
cd /workspace/web
CUR_HASH="$(sha256sum package-lock.json | awk '{print $1}')"
OLD_HASH=""
if [ -f "${LOCK_HASH_FILE}" ]; then
    OLD_HASH="$(cat "${LOCK_HASH_FILE}")"
fi

if [ ! -x "./node_modules/.bin/vite" ] || [ "${CUR_HASH}" != "${OLD_HASH}" ]; then
    echo "[custom-dev] Installing frontend dependencies (npm ci)..."
    npm ci
    echo "${CUR_HASH}" > "${LOCK_HASH_FILE}"
fi

# 2. 后端进程热重载守护协程（监听 server-bin.stamp 变化自动平滑重启 /app/server）
start_backend_supervisor() {
    SERVER_PID=""
    LAST_STAMP=""

    stop_server() {
        if [ -n "${SERVER_PID}" ] && kill -0 "${SERVER_PID}" 2>/dev/null; then
            kill "${SERVER_PID}" 2>/dev/null || true
            wait "${SERVER_PID}" 2>/dev/null || true
        fi
        SERVER_PID=""
    }

    trap 'stop_server; exit 0' INT TERM

    while true; do
        if [ -f "${BIN_SRC}" ]; then
            CUR_STAMP=""
            if [ -f "${STAMP_FILE}" ]; then
                CUR_STAMP="$(cat "${STAMP_FILE}")"
            else
                CUR_STAMP="$(stat -c '%Y-%s' "${BIN_SRC}" 2>/dev/null || echo 'init')"
            fi

            if [ "${CUR_STAMP}" != "${LAST_STAMP}" ]; then
                echo "[custom-dev] Loading backend binary (stamp=${CUR_STAMP})..."
                stop_server
                cp -f "${BIN_SRC}" "${APP_BIN}"
                chmod +x "${APP_BIN}"
                (
                    cd "${APP_DIR}"
                    GOSTC_ADMIN_ADDR="127.0.0.1:8080" exec ./server --log-level info
                ) &
                SERVER_PID="$!"
                LAST_STAMP="${CUR_STAMP}"
                echo "[custom-dev] Backend listening on 127.0.0.1:8080 (pid=${SERVER_PID})"
            elif [ -n "${SERVER_PID}" ] && ! kill -0 "${SERVER_PID}" 2>/dev/null; then
                echo "[custom-dev] Backend exited unexpectedly, restarting in 2s..."
                sleep 2
                LAST_STAMP=""
            fi
        fi
        sleep 1
    done
}

start_backend_supervisor &
SUPERVISOR_PID="$!"
trap 'kill "${SUPERVISOR_PID}" 2>/dev/null || true; exit 0' INT TERM

# 等待后端首次就绪（最多 8 秒）
i=0
while [ "$i" -lt 16 ]; do
    if wget -q -O /dev/null "http://127.0.0.1:8080/api/v1/public/custom/health" 2>/dev/null; then
        echo "[custom-dev] Backend health verified!"
        break
    fi
    i=$((i + 1))
    sleep 0.5
done

echo "[custom-dev] Starting Vite single-port WebUI on 0.0.0.0:${WEBUI_PORT:-8088} ..."
cd /workspace/web
exec ./node_modules/.bin/vite --config ../custom/vite.dev.config.mjs
