# [CUSTOM-WEBUI] 独立多阶段生产构建 Dockerfile（零修改上游 server/Dockerfile 与 server/web/dist.zip）
# 使用 --platform=$BUILDPLATFORM 在本机原生架构执行前端打包与 Go 交叉编译，避免慢速 QEMU 模拟
FROM --platform=$BUILDPLATFORM node:20-alpine AS web-builder
RUN apk add --no-cache zip
WORKDIR /build/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build && zip -qr dist.zip dist

FROM --platform=$BUILDPLATFORM golang:1.24-alpine AS server-builder
ARG TARGETOS
ARG TARGETARCH
WORKDIR /build/server
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
COPY --from=web-builder /build/web/dist.zip ./web/dist.zip
RUN CGO_ENABLED=0 GOOS=${TARGETOS:-linux} GOARCH=${TARGETARCH:-amd64} go build -ldflags "-s -w" -o /out/server main.go

FROM alpine:latest
RUN apk add --no-cache tzdata && \
    ln -snf /usr/share/zoneinfo/Asia/Shanghai /etc/localtime && \
    echo Asia/Shanghai > /etc/timezone
WORKDIR /app/
COPY --from=server-builder /out/server /app/server
EXPOSE 8080
ENTRYPOINT ["./server"]
