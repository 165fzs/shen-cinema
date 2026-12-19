# 双人影院 · 三端 App 预留协议（Android / iOS / Windows）

> 现状：网页版已经在 Android / iOS / Windows 手机上统一适配，**三端原生 App 暂不开发**（神说了后期要做的时候再叫我）。这份文档只把通信协议、账号资料和三端入口预留好，以后做 App 可以直接复用同一套云端桥接、房间和聊天记录。

## 1. 总体架构

- 前端（现为单文件网页）：静态页面，手机和电脑浏览器统一。
- 实时同步：公共 MQTT Broker
  - WebSocket：`wss://broker.emqx.io:8084/mqtt`，备用 `wss://broker-cn.emqx.io:8084/mqtt`
  - 原生 App 可用 MQTT 3.1.1 over WSS / TCP（broker.emqx.io:1883）
- 云端桥接：`/home/user/software/cinema-backend/bridge.py`（Python）+ `/home/user/software/cinema-backend/plugin_runner/runner.js`（Node 运行「神·综合音源」MusicFree 插件 v2.2.2）
- 持久化：聊天记录保存在共享盘 `/home/user/Doubao/chats/38457709543662850/双人影院数据/archives/<archiveId>.jsonl`

## 2. MQTT Topics（当前 v3，后续升级走 v4）

| Topic | 用途 |
|---|---|
| `shen-cinema/v3/room/<6位验证码>` | 房间内同步：在线状态、资料、选片、播放进度、音乐、聊天兜底 |
| `shen-cinema/v3/control` | 云端桥接 RPC 请求 |
| `shen-cinema/v3/reply/<clientId>` | 云端桥接 RPC 返回 |
| `shen-cinema/v3/archive/<archiveId>` | 聊天持久化与历史记录查询 |

## 3. 房间消息格式

所有房间消息 JSON 公共字段：`{from, name, host, sentAt, type, ...}`。

- `hello`：加入时打招呼；收到 hello 的一方回 `presence` + `profile`；房主还会补发 `state`
- `presence`：在线心跳（每 10 秒）
- `profile`：`{avatar, platform}`；头像为 160×160 JPEG data URL，建议 ≤ 200KB；platform 现为 `web-android` / `web-ios` / `web-windows` / `web-macos` / `web-linux` / `web-other`，未来 App 可写 `android` / `ios` / `windows`
- `state`：房主发给新加入者的完整当前状态（mode、archiveId、movie、song、time、playing）
- `mode`：`{mode:'watch'|'listen', movie, song, time, playing}`
- `select`：`{movieId, movie, playing}`
- `sync`：`{action:'play'|'pause'|'seek'|'rate'|'heartbeat', movieId, movie, time, playing, rate}`
- `song`：`{song, playing, time}`
- `music`：`{action:'play'|'pause'|'seek'|'rate'|'heartbeat', song, time, playing, rate}`
- `music_queue`：`{queue:[songPayload...], index}`
- `chat`：`{id, text}`
- `probe` / `probe_ok`：验证码加入探测；只要任意一方输入对方的 6 位验证码或打开 `?code=xxxxxx&guest=1` 邀请链接即可进入同一房间

## 4. Archive 消息

- 发布 `chat`：`{type:'chat', id, text, name, sentAt}`，桥接去重后追加写入共享盘 JSONL
- 请求历史：`{type:'history_req', from:clientId, requestId, limit}` → 桥接在 archive topic 回 `{type:'history_res', to, requestId, messages}`

## 5. 云端 RPC（type='rpc'）

请求 `{type:'rpc', id, action, from, payload}`；返回 `{type:'rpc_result', id, ok, data, error}`。

- `music_online_search` `{q, limit}` → `{total, songs:[{id,title,artist,album,duration,source,sourceLabel,artwork}]}`
- `music_online_resolve` `{song}` → `{url, quality, from}`
- `music_online_lyric` `{song}` → `{lrc}`
- `music_link_import` `{text}` → `{song:{...,url,quality}}`
- `probe_quality` `{url}` → `{width,height,label:'4K'|'2K'|'1080P'|'720P'|...,ok}`（所有清晰度均可用，按画质排序高画质优先）

## 6. 三端 App 接入路径（预留，暂不开发）

1. 原生 App 只需实现 MQTT 3.1.1 客户端 + 与网页相同的消息结构，即可直接连入现有房间和云端桥接，不需要改服务端。
2. 房间入口统一：6 位验证码或邀请参数 `code`；昵称、头像、platform 走 `profile` 消息；聊天走 archive topic，自动沿用共享盘历史。
3. 建议每端维护：`clientId`（持久化）、`myName`、`myAvatar`（160×160 JPEG data URL）、`archiveId`（房主本地生成并随 `state` 下发）。
4. 后续技术选型不限定：Android 可用 Kotlin + Paho MQTT、iOS 可用 Swift + CocoaMQTT、Windows 可用 WinUI/WPF + MQTTnet，或 Flutter/React Native/Tauri 跨三端；后端协议保持 v3 兼容，破坏性变更走 v4。
5. 何时开始做三端 App：等神下指令再开工，本阶段只保留协议与数据字段，不创建 App 工程。

### 动漫 Kazumi 规则 RPC（新增）

- `anime_search` `{q, limit}` → `{ok, ruleCount, okRules, groups:[{title, year, tag, desc, poster, sources:[{name, rule, sourceId, detailUrl, baseURL, kind:'anime', episodes:[]}]}]}`
- `anime_episodes` `{rule, sourceId, detailUrl, probeFirst}` → `{ok, rule, roadName, episodes:[{label,url,pageUrl,kind,sourceId}], episodeCount, firstResolved:{ok,url,quality}}`
- `anime_probe_sources` `{sources:[{rule,sourceId,detailUrl}]}` → `{results:[{rule,sourceId,detailUrl,data: <anime_episodes 返回>}]}`（批量检测，减少并发 MQTT 消息）
- `anime_resolve` `{rule, sourceId, episode}` → `{ok, url, quality, error}`（返回直链 m3u8/mp4 与画质等级；前端按 4K → 1080P → 720P → 更低排序，高画质优先）

动漫规则来源：`/home/user/software/kazumi/shen_kazumi_rules/dist/rules/*.json`（22 条，神·动漫规则包每周同步）；移动端横屏自适应沿用同一套页面与协议。

## 前端新增交互（PWA / 续播 / 截图 / 队列）

- 观看进度：localStorage `cinema_watch_progress`（按 片名|集数|来源 记录 time/duration）与 `cinema_last_watch`（最近一次）；选择同一部片或重新打开页面提示「上次看到 mm:ss，继续？」。
- 截图聊天消息：`{type:'chat', id, text:'', image:'data:image/jpeg;base64,...', name, sentAt}`；房间 topic 与 archive topic 同时发送，桥接归档支持 `image` 字段（≤260KB），历史 `history_res` 原样返回。
- 音乐队列消息：`{type:'music_queue', queue:[...], index, shuffle:boolean}`，随机状态与队列一起同步。
- PWA 文件：`manifest.webmanifest`、`sw.js`、`icon-192.png`、`icon-512.png`（GitHub Pages 入口启用 Service Worker；单文件 doubao 入口自动跳过注册）。
- 画中画：网页端调用 `video.requestPictureInPicture()` / iOS `webkitSetPresentationMode`，不涉及后端协议。
