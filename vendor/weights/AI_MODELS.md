# 双人影院 AI 画质增强 · 自托管说明

本目录（`web/vendor/`）是「双人影院」AI 画质增强的完整本地资源目录，页面运行时只读取本目录内的脚本与权重，不依赖任何外网 CDN。

## 1. 实时引擎

| 引擎 | 版本 | 许可证 | 本地路径 | 用途 |
|---|---|---|---|---|
| `@websr/websr` | 0.2.0 | MIT | `vendor/websr/websr.js` | WebGPU 实时超分（f16 优先、分块 tile） |
| `@websr/webgl` | 0.1.0 | MIT | `vendor/websr-webgl/websr-webgl.js` | WebGL2 后端（无 WebGPU 设备） |
| `anime4k.js` | 1.1.9 | MIT | `vendor/anime4k/anime4k.js` | WebGL 兜底增强（已从 CDN 改成本地 UMD，file:// 也可用） |

各引擎目录内保留原始 `LICENSE` 与 `package.json`，来源包：
- https://registry.npmjs.org/@websr/websr/-/websr-0.2.0.tgz
- https://registry.npmjs.org/@websr/webgl/-/websr-webgl-0.1.0.tgz
- https://registry.npmjs.org/anime4k.js/-/anime4k.js-1.1.9.tgz

## 2. 权重

全部来自 `sb2702/websr` 仓库 tag `v0.1.0` 的 `weights/` 目录：

- `websr/`：`cnn-xs`、`cnn-s`、`cnn-m`、`cnn-l`（2x），`gan-s`、`gan-m`（2x，Real-ESRGAN 蒸馏）
- `realesrgan/`：`x4v3`（4x，BSD-3-Clause，xinntao/Real-ESRGAN）
- `anime4k/`：`cnn-2x-s/m/l` 的原始（`-an`）、Real Life（`-rl`）、3D（`-3d`）共 9 个权重；`cnn-restore-s/m/l-an` 3 个恢复权重

`weights-manifest.json` 记录了每个文件的原始 URL、字节数、SHA-256、许可证和适配后端。下载后已逐文件比对官方 `WEIGHTS.md` 的 SHA-256/大小并全部通过（19/19）。运行时模型加载前还会再次校验大小与 SHA-256；缺失或损坏会在设置卡片和按钮中明确标记为「不可用」并触发降级。

许可证与归属：
- `WEBSR 仓库/LICENSE-websr-repo.txt`（MIT）
- `LICENSE-Anime4K.txt`（MIT，bloc97/Anime4K）
- `LICENSE-RealESRGAN.txt`（BSD-3-Clause，xinntao/Real-ESRGAN）
- `anime4k/README.md`（原始权重说明）

## 3. 不接入实时链路的离线大模型

**SeedVR2、FlashVSR 不适用于本应用的实时画质增强链路，未下载、未打包。**

原因：这类 12GB 显存以上离线扩散/视频超分模型需要独立高端 GPU 与大显存，而云端环境只有 2 核 4GB 内存且无 GPU，手机端也没有足够显存和算力保证实时播放；强行下载只会占用大量空间且无法实时运行。它们仅作为「不适用」记录在本说明文档中，不进入前端 vendor，也不参与自动/手动降级链。

## 4. 运行策略摘要

- 片源已是 4K：提示「已是4K」，不启动增强。
- 无 `crossorigin`/CORS 不允许上传 GPU 纹理：自动走 Canvas2D 兼容增强。
- WebGPU 可用：动漫优先 `anime4k/cnn-2x-l`；真人优先 `gan-s`（画质优先试 `gan-m`，省电用 `cnn-m`）；判断不了用 `cnn-m`。
- 无 WebGPU 或模型初始化失败：使用 `@websr/webgl` 的 `cnn-m`/`cnn-s` 或 `realesrgan/x4v3` → `anime4k.js` → Canvas2D。
- 自动模式启动后观察前几秒帧率，低于约 20fps 或明显卡顿按 `gan-m → gan-s → cnn-l → cnn-m → cnn-s → Anime4K.js → Canvas2D` 降档，并显示降级原因。
- 手动模式尊重所选模型；设备不支持时明确提示原因并逐级降级，绝不悄悄换模型还显示成功。
- 暂停、切后台、切集时释放 GPU/渲染循环，回到播放时自动恢复。
- 所有增强设置仅保存在本机 localStorage，不同步到房间、不影响一起看进度。