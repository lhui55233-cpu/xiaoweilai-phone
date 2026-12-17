# Mac 同步 v1

小未来继续从 GitHub Pages 静态运行。**设置 → Mac 同步**为空时，宠物、护照和剧本可在本机游玩，应用不请求同步服务。首次成功在线启动后，浏览器安装离线缓存，可离线重开页面、首次打开本轮两个 3D 场景和阅读原创剧本。浏览器清理站点数据、禁用 Service Worker 或首次在线加载未完成时，需要重新联网加载。

## 在 Mac 上使用

推荐 **Python 3.10+ 标准库 + SQLite**。把前端和同步 API 放在同一个源，先在 Mac 本机使用。需要从手机或 Pages 版访问时，再给这个服务添加自己控制的 HTTPS 反向代理，限制在可信设备或私有网络内。SQLite 保存在独立数据目录，提交通过事务比较版本。

```bash
cd xiaoweilai-phone
export XWL_SYNC_TOKEN="$(openssl rand -hex 24)"
python3 tools/mac_sync.py --port 8765
```

1. Mac 本机打开 `http://127.0.0.1:8765/`。在应用的「设置 → Mac 同步」填入 `http://127.0.0.1:8765` 与本次启动使用的令牌，点「保存连接」。
2. 持续使用时，在 Mac 钥匙串或信任的密码管理器保存同一个令牌，启动服务时注入。数据库默认为 `~/.local/share/xiaoweilai-phone/state.sqlite3`，可用 `--db` 指定路径。服务默认绑定本机回环，静态文件仅允许应用资源目录和入口，文件写入仅接受认证同步请求。
3. 手机连 Mac 时，先通过可信 HTTPS 地址打开同源前端，再把该 HTTPS 基址填进设置。要从 GitHub Pages 跨源同步，额外给 Mac 服务传入 `--origin https://lhui55233-cpu.github.io`，反向代理需转发 `Authorization`、`OPTIONS` 和 `PUT`。浏览器可能另行要求本地网络访问许可。手机自己的 `127.0.0.1` 指向手机，无法访问 Mac。
4. Pages、本机、不同域名是独立的浏览器源。希望转移其他旧内容时，用原有整屋备份导出并在新源导入。剧本进度也随整屋备份走。令牌与设备标识排除在备份外，导入后手动配置连接。

## 接口

所有响应均为 JSON。客户端要求 `Cache-Control: no-store` 语义，并拒绝重定向。单用户令牌由使用者生成，放在 `Authorization: Bearer <token>`。跨源只放行服务启动时明确登记的 HTTPS 前端源。

| 方法和路径 | 请求 | 成功响应 |
| --- | --- | --- |
| `GET /v1/health` | 无需令牌 | `{"status":"ok","protocol":1}` |
| `GET /v1/state` | 令牌 | `{"revision":0,"snapshot":{"version":1,"pet":null,"visits":{}}}` |
| `PUT /v1/state` | 令牌、`application/json`、`{"baseRevision":0,"snapshot":…}` | `{"revision":1,"snapshot":…}`。写入只在数据库中的 revision 与 baseRevision 相等时生效 |
| `OPTIONS /v1/state` | 浏览器发送 Origin 与请求头预检 | 对已登记源返回 204 和允许的头与方法 |

提交成功后 revision 严格递增。401 代表令牌无效，409 代表读取后另一端又提交了，400 代表数据结构错误，413 代表超过 128 KiB，503 代表数据库暂时不可用。失败响应返回 `{"error":"…"}`。

```json
{
  "version": 1,
  "pet": {
    "stamp": [1785506700000, "browser-id-a"],
    "value": {
      "kind": "cat",
      "name": "阿橘",
      "satiety": 72.5,
      "mood": 81,
      "energy": 70,
      "cleanliness": 93,
      "hydration": 78,
      "bond": 15,
      "xp": 24,
      "level": 2,
      "coins": 20,
      "owned": [],
      "equipped": {},
      "pats": 2,
      "feeds": 3,
      "sleeping": false,
      "adoptedAt": 1785506600000,
      "lastTick": 1785506700000,
      "xwlWalkUntil": 0,
      "xwlLastWalkAt": 0
    }
  },
  "visits": {
    "kyoto": {
      "first": 1785506701000,
      "stamp": [1785506701000, "browser-id-a"],
      "note": "傍晚从第一道门走过。"
    }
  }
}
```

- 客户端先把进度写在原有 `otome_home_v1.pet` 和新增的 `phone_starlight_life_v1.visits`。本地记录加上最近服务端确认签名，构成可重放的合并队列。修改合并成最新快照，刷新不会丢掉待同步操作。可见时定期回查，恢复联网立即重试，失败后以 5 秒起步退避到 2 分钟，可手动同步。
- 每次主动宠物操作更新 `[毫秒时间戳, 浏览器标识]`，时间相同以标识排序。共享宠物作为一个整体，最新主动操作胜出，避免把半套属性与装备拼到另一只宠物身上。单纯衰减不会抢走编辑版本。设备时钟应保持自动校时。
- 旅行印章按景点并集，保留首次到达的最早时间。同一地点的手记按最新主动编辑胜出。冲突时重新读取并合并，掉线时本机继续写。当前协议没有跨设备删除或多用户账户。
- 同步范围为共享宠物的结构化属性和八座岛的护照。角色信箱、聊天、角色资料、剧本进度、模型/语音配置、钥匙和大型附件使用本机原有保存或整屋备份。
