package custom

import (
	"encoding/json"
	"errors"
	"server/global"
	"server/model"
	"server/pkg/bean"
	"server/router/middleware"
	"strings"
	"sync"

	"github.com/gin-gonic/gin"
)

// [CUSTOM-WEBUI] 界面配置：只控制前端菜单显示，不改变任何业务功能开关。
// 存储复用上游 SystemConfig 表（kind/key/value），使用独立 kind，不影响上游配置读写。
const (
	uiConfigKind           = "CustomUiConfig"
	uiConfigKeyHiddenMenus = "hiddenMenus"
)

type UiConfig struct {
	HiddenMenus []string `json:"hiddenMenus"`
}

var (
	uiConfigMu    sync.RWMutex
	uiConfigCache *UiConfig
)

func loadUiConfig() UiConfig {
	uiConfigMu.RLock()
	if uiConfigCache != nil {
		cfg := *uiConfigCache
		uiConfigMu.RUnlock()
		return cfg
	}
	uiConfigMu.RUnlock()

	cfg := UiConfig{HiddenMenus: []string{}}
	var row model.SystemConfig
	err := global.DB.GetDB().
		Where(&model.SystemConfig{Kind: uiConfigKind, Key: uiConfigKeyHiddenMenus}).
		Limit(1).Find(&row).Error
	if err == nil && row.Value != "" {
		_ = json.Unmarshal([]byte(row.Value), &cfg.HiddenMenus)
	}
	if cfg.HiddenMenus == nil {
		cfg.HiddenMenus = []string{}
	}

	uiConfigMu.Lock()
	uiConfigCache = &cfg
	uiConfigMu.Unlock()
	return cfg
}

func saveUiConfig(cfg UiConfig) error {
	seen := map[string]bool{}
	clean := make([]string, 0, len(cfg.HiddenMenus))
	for _, name := range cfg.HiddenMenus {
		name = strings.TrimSpace(name)
		if name == "" || seen[name] {
			continue
		}
		seen[name] = true
		clean = append(clean, name)
	}
	value, _ := json.Marshal(clean)

	db := global.DB.GetDB()
	if err := db.Where(&model.SystemConfig{Kind: uiConfigKind, Key: uiConfigKeyHiddenMenus}).
		Delete(&model.SystemConfig{}).Error; err != nil {
		return err
	}
	if err := db.Create(&model.SystemConfig{
		Kind:  uiConfigKind,
		Key:   uiConfigKeyHiddenMenus,
		Value: string(value),
	}).Error; err != nil {
		return err
	}

	uiConfigMu.Lock()
	uiConfigCache = &UiConfig{HiddenMenus: clean}
	uiConfigMu.Unlock()
	return nil
}

func registerUiConfigRoutes(engine *gin.Engine) {
	// 公开读取：登录页之前也需要知道菜单显示规则，内容只有菜单路由名，不敏感
	engine.POST("api/v1/public/custom/ui/query", func(c *gin.Context) {
		bean.Response.OkData(c, loadUiConfig())
	})

	// 仅管理员可保存
	admin := engine.Group("api/v1/admin/custom/ui", middleware.Auth(global.Jwt), middleware.AuthAdmin())
	admin.POST("save", func(c *gin.Context) {
		var req UiConfig
		if err := c.ShouldBindJSON(&req); err != nil {
			bean.Response.Param(c, errors.New("参数错误"))
			return
		}
		if err := saveUiConfig(req); err != nil {
			global.Logger.Error("保存界面配置失败: " + err.Error())
			bean.Response.Fail(c, "操作失败")
			return
		}
		bean.Response.Ok(c)
	})
}
