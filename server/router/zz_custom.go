package router

import (
	"github.com/gin-gonic/gin"
	"server/bootstrap"
	"server/custom"
)

// [CUSTOM-WEBUI] 利用同包文件名字典序 init 机制包装 bootstrap.Route，零修改上游 server/router/router.go
func init() {
	prev := bootstrap.Route
	bootstrap.Route = func(engine *gin.Engine) {
		custom.RegisterMiddleware(engine)
		if prev != nil {
			prev(engine)
		}
		custom.RegisterRoutes(engine)
	}
}
