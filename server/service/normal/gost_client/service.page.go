package service

import (
	"server/pkg/bean"
	"server/pkg/jwt"
	"server/pkg/utils"
	"server/repository"
	cache2 "server/repository/cache"
	"time"
)

type PageReq struct {
	bean.PageParam
	Name string `json:"name"` // [CUSTOM-WEBUI] 按名称搜索
}

type Item struct {
	Code        string `json:"code"`
	Name        string `json:"name"`
	Key         string `json:"key"`
	Online      int    `json:"online"`
	LastTime    string `json:"lastTime"`
	Version     string `json:"version"`
	CreatedAt   string `json:"createdAt"`
	InputBytes  int64  `json:"inputBytes"`
	OutputBytes int64  `json:"outputBytes"`
}

func (service *service) Page(claims jwt.Claims, req PageReq) (list []Item, total int64) {
	db, _, _ := repository.Get("")
	// [CUSTOM-WEBUI] 增加名称模糊搜索
	clientQuery := db.GostClient.Where(db.GostClient.UserCode.Eq(claims.Code))
	if req.Name != "" {
		clientQuery = clientQuery.Where(db.GostClient.Name.Like("%" + req.Name + "%"))
	}
	clients, total, _ := clientQuery.Order(db.GostClient.Id.Desc()).FindByPage(req.GetOffset(), req.GetLimit())
	for _, client := range clients {
		obsInfo := cache2.GetClientObsDateRange(cache2.MONTH_DATEONLY_LIST, client.Code)
		list = append(list, Item{
			Code:        client.Code,
			Name:        client.Name,
			Key:         client.Key,
			Online:      utils.TrinaryOperation(cache2.GetClientOnline(client.Code), 1, 2),
			LastTime:    cache2.GetClientLastTime(client.Code),
			Version:     cache2.GetClientVersion(client.Code),
			CreatedAt:   client.CreatedAt.Format(time.DateTime),
			InputBytes:  obsInfo.InputBytes,
			OutputBytes: obsInfo.OutputBytes,
		})
	}
	return list, total
}
