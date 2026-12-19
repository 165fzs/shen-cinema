# 双人影院

专属双人一起看 / 一起听网页应用，只叫「双人影院」。

- 主入口（豆包 HTML）：https://4ms2shyke4bpk.doubao.link/app/app_17m7vkgbrct
- 独立备用入口（GitHub Pages）：https://165fzs.github.io/shen-cinema/

## 功能

- 6 位验证码加入：任意一方输入对方验证码或打开邀请链接即可加入同一个放映室；下次进入自动换新码，旧码失效
- 默认昵称「用户1 / 用户2」，可自定义改名；每个房间是独立私域，只有验证码或邀请链接能进
- 一起看：全网搜索影视资源，**只提供检测到 1080P 或 4K 的线路**；点开先检测画质，播放时再次核对实际分辨率；支持双方换线路、播放、暂停、拖动进度
- 一起听：接入「神·综合音源」MusicFree 插件（Node 云端运行），全网全文搜索网易云、QQ音乐、酷我、酷狗、咪咕、歌曲宝、5sing、哔哩哔哩、开心汽水、猫耳FM等 18 个平台；在线解析播放，不下载、不往共享盘建歌库
- 音乐链接导入：支持粘贴网易云 / QQ音乐 / 酷我 / 酷狗 / 咪咕等歌曲分享链接或分享文字，自动识别平台、匹配可播放音源并双方同步播放
- 手机横屏适配：横屏自动变成全屏播放，聊天像抖音直播一样悬浮在左下角半透明小气泡、不挤占视频视野；右上角有选片/聊天/全屏按钮
- 聊天记录持久化到共享盘，重新加入不会丢
- AI 画质增强：集成 GitHub 开源项目 [monyone/Anime4K.js](https://github.com/monyone/Anime4K.js)（MIT，WebGL 实时 2x 画质增强）；桌面端默认开启，可随时开关；4K 线路不重复放大
- 视频画质参考：另关注 [sb2702/websr](https://github.com/sb2702/websr)（MIT，WebGPU AI 超分，仍处开发阶段），待稳定后再评估接入

## 7 天一次维护

- 云端定时任务：每周六 03:43（北京时间，Asia/Shanghai）自动执行，周期 7 天，首次 2026-12-26 03:43
- 维护脚本：`maintain.py`（云端副本 `/home/user/software/cinema-backend/cinema_weekly_maintenance.py`）
  - 把最新版双人影院 `index.html` 同步到 GitHub 仓库，检查 GitHub Pages 备用入口是否可访问
  - 检查 3 部精选影片线路是否仍为 1080P/4K
  - 检查 GitHub 上 Anime4K.js / WebSR 的最新提交、Star、License 动态，并搜索新出现的浏览器实时 AI 画质增强插件
  - 结果写入 `maintenance_status.json`

## 技术说明

- 前端：单文件 `index.html`（原文件 `双人影院.html`），适配手机与电脑
- 通信：公共 MQTT Broker + 云端桥接守护进程（全网音乐插件 RPC、聊天记录落共享盘、画质检测）
- 音乐：Node 运行 MusicFree 聚合插件，按需在线解析直链，不往共享盘存歌；聊天和状态保存在共享盘
