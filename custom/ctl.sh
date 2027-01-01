#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUNTIME_DIR="${ROOT_DIR}/custom/.runtime"
COMPOSE_DEV="${ROOT_DIR}/custom/docker-compose.dev.yml"
COMPOSE_PROD="${ROOT_DIR}/custom/docker-compose.prod.yml"

mkdir -p "${RUNTIME_DIR}" "${ROOT_DIR}/data"

build_backend() {
    echo "[ctl] Compiling Go backend (CGO_ENABLED=0)..."
    (
        cd "${ROOT_DIR}/server"
        CGO_ENABLED=0 go build -ldflags "-s -w" -o "${RUNTIME_DIR}/server-bin.tmp" main.go
    )
    mv -f "${RUNTIME_DIR}/server-bin.tmp" "${RUNTIME_DIR}/server-bin"
    date +%s%N > "${RUNTIME_DIR}/server-bin.stamp"
    echo "[ctl] Backend binary updated -> ${RUNTIME_DIR}/server-bin"
}

cmd="${1:-help}"
case "${cmd}" in
    up)
        build_backend
        docker compose -f "${COMPOSE_DEV}" up -d
        echo "[ctl] Live single-port WebUI container is starting on port ${WEBUI_PORT:-8088}"
        ;;
    reload-backend)
        build_backend
        echo "[ctl] Container supervisor will hot-reload /app/server within ~1s."
        ;;
    down)
        docker compose -f "${COMPOSE_DEV}" down
        ;;
    logs)
        docker compose -f "${COMPOSE_DEV}" logs -f --tail=100
        ;;
    status)
        docker compose -f "${COMPOSE_DEV}" ps
        ;;
    build-prod)
        docker compose -f "${COMPOSE_PROD}" build
        echo "[ctl] Production image built: gostc-admin:custom"
        ;;
    push-amd64)
        IMAGE="${IMAGE:-citux2/gostc-admin}"
        TAG="${TAG:-2.0.11-custom}"
        BUILDER="${BUILDER:-revweb-builder}"
        echo "[ctl] Building and pushing linux/amd64 -> ${IMAGE}:${TAG}, ${IMAGE}:latest"
        docker buildx build \
            --builder "${BUILDER}" \
            --platform linux/amd64 \
            -f "${ROOT_DIR}/custom/Dockerfile" \
            -t "${IMAGE}:${TAG}" \
            -t "${IMAGE}:latest" \
            --push \
            "${ROOT_DIR}"
        ;;
    *)
        echo "Usage: $0 {up|reload-backend|down|logs|status|build-prod|push-amd64}"
        exit 1
        ;;
esac
