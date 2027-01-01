package custom

import (
	"github.com/gin-gonic/gin"
	"net/http"
	"server/global"
)

// RegisterMiddleware 在默认路由初始化前挂载自定义全局中间件（按需扩展，零侵入上游 router.go）
func RegisterMiddleware(engine *gin.Engine) {
}

// RegisterRoutes 在默认路由初始化后挂载自定义接口（按需扩展，零侵入上游 router.go）
func RegisterRoutes(engine *gin.Engine) {
	customGroup := engine.Group("api/v1/public/custom")
	customGroup.GET("health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"code": 0,
			"msg":  "ok",
			"data": gin.H{
				"version": global.VERSION,
				"custom":  true,
			},
		})
	})

	registerUiConfigRoutes(engine)
}
