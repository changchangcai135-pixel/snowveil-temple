# 构建与部署指南

## 1. 本地开发 / 直接运行

**要求**：Node.js 18+、Python 3.10+（仅用作静态服务器）、支持 WebGL2 与 ES Modules 的现代浏览器。

```bash
cd web
npm install            # three 0.180.0 / cannon-es / esbuild / javascript-obfuscator
npm run vendor         # vendor_entry.js -> vendor_three.js (three + addons + cannon-es)
npm run build          # app_snow.js -> app_snow.bundle.js (external: ./vendor_three.js)
npm run serve          # python start_snow_server.py  → http://127.0.0.1:8080/snow.html
```

- `vendor_three.js` 与 `app_snow.bundle.js` 属于构建产物，已在 `.gitignore` 中忽略；克隆后需按上面 3 条命令生成。
- 也可以用任意静态服务器：`cd web && python -m http.server 8080`，访问 `/snow.html`。
- 不要用 `file://` 直接打开 `snow.html`：ES Module 与 `fetch` 在本地文件协议下会被浏览器拦截。

### 目录与资源的对应关系（dev 模式）

| 资源 | 路径 | 大小 |
| --- | --- | --- |
| 场景（精简版，含雪被 / 溪桥 / 签亭所需的全部 PBR） | `web/assets/crimson_sanctuary_snow_v4.glb` | ≈ 5.9 MB |
| 天空 HDRI 缩档 | `web/assets/sky_winter_dusk.jpg` | 390 KB |
| 供桌 + 五供 + 签筒与签（Meshopt） | `web/assets/altar/altar.glb` | 1.0 MB |
| 骨骼锦鲤 + 三套配色图集 | `web/assets/koi/koi_anim_cc0.glb`、`koi_kohaku.jpg`、`koi_hi.jpg`、`koi_ogon.jpg` | ≈ 1.4 MB |
| 林鸟三友 + 四段鸣叫 | `web/assets/birds/*.glb`、`calls/*.mp3` | ≈ 1.6 MB |
| 原创配乐 | `web/assets/music/snow_temple_theme.mp3` | 3.2 MB |

> 仓库中的 `crimson_sanctuary_snow_v4.glb` 是经过 `scripts/blender/recompress_scene_glb.py` 缩档后的 6 MB 版本（贴图 1024/512），
> 与完整 46 MB 源 GLB 共用同一套几何与材质；高分辨率版本可由 `scripts/blender/build_scene_v4.py` 重新生成（需要 Blender 4.5 与 CREDITS 中列出的原始扫描贴图）。

---

## 2. 发布版（加密 + 渐进加载 + Service Worker）

发布版是把资源封进加密包、把应用代码混淆后的独立静态站，输出到仓库根的 `mobile_site/`。

```bash
cd web
npm install
npm run pack           # python ../scripts/web/pack_mobile.py  → ../mobile_site/
python start_mobile_server.py    # 监听 0.0.0.0，打印局域网地址，手机同一 Wi-Fi 可访问
```

`pack_mobile.py` 做的事情：

1. 把场景 GLB + 供桌 GLB 拼成 `scene_pack.dat`（`"SNV7"` 头 + 两段长度 + 数据，XOR / LCG 流加密，密钥与种子写在脚本常量里）；
2. 锦鲤 GLB → `koi_pack.dat`；三只林鸟 GLB + 四段鸣叫 → `bird_pack.dat`（`"SNVB"` 头 + 条目表）；
3. 用 esbuild 重新生成未混淆的 `vendor_three.js`；用 esbuild 打包 `app_snow.js`（注入 `__SNOW_PACK__` 配置）再用 javascript-obfuscator 做应用层混淆；
4. 复制 `snow.html` → `index.html`（写入 `?v=<hash>`、注册 Service Worker），生成内容哈希命名的 `sw.js`（导航 network-first，静态 cache-first，忽略 `?v=`）。

> 说明：这套封装只是**提高随手抓取 / 逆向门槛的威慑**，并非不可破解的 DRM；密钥与算法都在开源代码里。
> 如果你的部署环境不需要这层保护，直接部署第 1 节的 dev 目录（`web/`）也可以。

### 部署到任意静态托管

- **发布版**：把 `mobile_site/` 整个目录上传到任意 HTTPS 静态托管（GitHub Pages / Cloudflare Pages / 对象存储 + CDN 均可）。
  注意 `mobile_site/` 只包含加密后的 `.dat` 包，不要误把 `web/assets/` 原文件一起上传。
- **开发版**：把 `web/`（含构建产物与 assets）作为静态根，入口改到 `snow.html`（或复制为 `index.html`）。
  首次加载为「场景包 6 MB + 配乐 3 MB + 天空 + 脚本」，之后走浏览器缓存。

---

## 3. 资源生产管线（脚本保留作参考）

仓库包含完整的生产脚本，但**未包含**体积巨大的原始下载与中间文件（`assets_v2~v4/`、`tools/vendor/`、`output/` 等）。脚本中的输入路径按原始工作目录约定书写，重跑前请按 CREDITS.md 准备对应素材并调整路径。

| 脚本 | 作用 | 主要输入 |
| --- | --- | --- |
| `scripts/blender/build_scene_v3.py` | 冬季扩建：雪被、雪松、宝塔、回廊、远山、HDRI 与体积雾；Cycles 成片 | `assets_v3/textures/*`、Poly Haven HDRI |
| `scripts/blender/build_scene_v4.py` | 溪桥扩建：石拱桥、溪床、锦鲤位、碣石、枯苇、卵石浅滩 | `assets_v4/textures/*` |
| `scripts/blender/recompress_scene_glb.py` | 场景 GLB 缩档（贴图降采样，≈46 MB → ≈5.9 MB） | v4 场景 GLB |
| `scripts/blender/prepare_textures_v3.py` | 雪地 / 冬叶 / 红墙贴图调色与打包 | `assets_v3/textures/` |
| `scripts/blender/build_altar.py` | 供桌、五供、签筒、竹签、签诗簿、木鱼、点心建模 | Poly Haven 贴图 |
| `scripts/blender/prep_altar_textures.py` | 供桌贴图调色 / 合成（胡桃木、织锦、竹筒等） | `scripts_v5` 原 `assets_v5` |
| `scripts/blender/optimize_altar_glb.py` | 供桌 GLB 量化 + Meshopt | 供桌源 GLB |
| `scripts/assets/prepare_koi.py` | 锦鲤贴图重编码 + 三套配色图集 | mint.gg 动画锦鲤 GLB |
| `scripts/assets/bird_recolor.py` | 三种鸣禽贴图 HSV 分区重映射（羽色改造） | mint.gg robin / house-sparrow GLB（置于 `output_v11/birds_raw/`） |
| `scripts/assets/build_bird_variant.py` | Blender 减面至 5.2k 三角、仅保留 5 段动作、导出 GLB | 上一步产物（`output_v11/birds_mid/`） |
| `scripts/audio/compose_music.py` | 配乐合成、混音与母带 → `web/assets/music/snow_temple_theme.mp3` | `tools/vendor/sakura-audio/*.mp3` 采样（CC BY 4.0） |

林鸟鸣叫片段由一行 scipy / soundfile 脚本从 `bamboo.mp3`（Freesound 843520）按秒区间剪出并做 320–6800 Hz 带通与峰值归一，区间见 `docs/ARCHITECTURE.md`。

---

## 4. 调试与自检钩子

- 开发模式下 `window.__snowDebug` 暴露：`birds`（`dump()` / `spotlight()` / `signAction()` / `debugSetFlying` / `debugFreeze`）、`fortune.debugDraw(id)`、`playResponse(sign)`、`goToView(name)`、`setMood(name)`、`view()` 等，便于在控制台做快速检查。
- 发布模式不挂载该对象。
- 调试鸟群时建议给无头浏览器加 `--use-angle=d3d11 --ignore-gpu-blocklist --enable-webgl`，否则软件光栅会让 1440×900 视口降到个位数帧率（动画看起来像卡住）。
