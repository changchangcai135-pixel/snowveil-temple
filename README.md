# 雪隐古寺 · Snowveil Sanctuary

> 一座被雪封住的冬日山寺：红枫、石桥、活水、锦鲤、求签亭与林鸟——全部由代码建模、在浏览器里实时呼吸。
>
> *A playable winter sanctuary in the browser — an interactive diorama built with Three.js, Blender Python and a little generative music.*

![雪隐古寺 · 参考构图](docs/media/hero.jpg)

<p>
  <img src="docs/media/fortune-card.jpg" alt="2.5D 宣纸签卡" width="49%" />
  <img src="docs/media/respond.jpg" alt="应签演出" width="49%" />
</p>

**在线体验**：<https://snowveil-temple.app.workbuddy.host/?sharecode=A3XOBO6H2M>
（链接须带 `?sharecode=A3XOBO6H2M`；首次加载 6–20 秒，之后走浏览器缓存约 3 秒；手机与桌面皆可，手机端建议竖屏。）

---

## 这里有什么

- **一座雪中古寺**：重檐山门、四重宝塔、回廊角楼、朱墙、石狮香炉与 200+ 处细节，全部在 Blender 4.5 里用 Python 脚本程序化建模（Cycles + OptiX 出成片），同一份模型经减面压图后进网页。
- **活着的雪溪**：GPU 高度场波方程实时涟漪、折射水下卵石与游鱼、石桥与亭檐的平面镜像倒影，指尖点水成漪、长按撒饵。
- **14 尾 CC0 骨骼锦鲤**：六骨改色（红白 / 朱红 / 金黄），在脚下投影里绕桥巡游；长按撒饵聚食、指尖慢划尾随、点中惊散、雪点落水时探头。
- **雪隐签亭 · 64 支丁未开年签**：
  - 五档签等（上上 8 / 大吉 11 / 吉 18 / 小吉 15 / 平 10）+ 2 支隐藏特签（初雪签、除夕签）；
  - 每支 **七言四句** 原创签诗 + 心绪 / 因缘 / 前程三维解析 + 宜忌，共 256 行签诗；
  - 按住左右拖动（或连点三下）**物理摇签筒**——cannon-es 驱动 16 根竹签 120Hz 步进，签子落筒、弹出、落到桌面；
  - 「雪隐档案」一色一职的平面 UI：2.5D 分层宣纸签卡、翻页、藏印、64 格藏签册；每日首开可领「今日一签」；
  - **每支签都有一场专属「应签」**：檐冰滴落、松枝抖雪、两灯次第亮起、古塔摇金、锦鲤聚散、林鸟惊飞……共 64 套场景编排。
- **林鸟三友**：按配乐里的竹林鸟鸣复原的 **画眉**（主鸣）/ **日本树莺** / **暗绿绣眼**——写实鸣禽模型换羽改造，栖在签亭檐角、雪顶宝顶、立牌、纸灯笼顶、溪桥望柱、栏板与红枫枝头；会理羽、张望、啄食、鸣叫，点鸟或点枝惊飞抖雪，晨昏活跃、入夜与风雪归巢；点画面里的「林鸟」圆点可推到 3/4 侧近观。
- **会应人的雪地**：轻点留脚印、按住拖出一串足迹，点枫、松、竹枝头会抖落一树积雪；九枚离焦雪花与五时刻氛围调色（雪霁夕照 / 晨雪初晴 / 蓝调暮雪 / 月夜雪寺 / 风雪迷寺）。
- **原创配乐《雪落古寺》**：2 分 47 秒可循环的五声音阶氛围曲——古筝、洞箫、梵钟、风铃、木鱼与山风，由 `scripts/audio/compose_music.py` 从零合成并混音（CC0 / CC BY 4.0 采样与原创合成音色）。

<p>
  <img src="docs/media/bird-hwamei.jpg" alt="签亭宝顶上的画眉" width="32%" />
  <img src="docs/media/bird-mejiro.jpg" alt="桥望柱上的暗绿绣眼" width="32%" />
  <img src="docs/media/koi.jpg" alt="桥下锦鲤与倒影" width="32%" />
</p>
<p>
  <img src="docs/media/signbook.jpg" alt="64 格藏签册" width="49%" />
  <img src="docs/media/ritual.jpg" alt="求签仪式" width="34%" />
</p>

---

## 快速开始（本地运行）

**要求**：Node.js 18+、Python 3.10+（只用来起静态服务），支持 WebGL2 的现代浏览器。

```bash
git clone https://github.com/changchangcai135-pixel/snowveil-temple.git
cd snowveil-temple/web

npm install          # three 0.180 / cannon-es / esbuild
npm run vendor       # 打包 three.js 运行时 → vendor_three.js（未混淆，MIT）
npm run build        # 打包应用 → app_snow.bundle.js
npm run serve        # http://127.0.0.1:8080/snow.html
```

> 不要直接双击 `snow.html`（`file://` 协议读不到模块与资源）。用 `npm run serve` 或任意静态服务器。
>
> 仓库自带可直接运行的网页资源：场景 GLB（6 MB 精简版）、供桌与签筒、骨骼锦鲤、三只林鸟、配乐与天空 HDRI 缩档。

想体验「加密 + 渐进加载」的发布版（离线 Service Worker 缓存、包体混淆）：

```bash
cd web
npm install
npm run pack                       # → ../mobile_site/index.html
python start_mobile_server.py      # 局域网可打开的静态站
```

更多（资源管线、重新打包、部署到任意静态托管）见 [docs/BUILD.md](docs/BUILD.md)。

---

## 玩法速览

| 位置 | 能做什么 |
| --- | --- |
| 底部镜头 | `01 构图` 参考构图 · `02 漫游` 雪桥漫游 · `03 鸟瞰` 建筑鸟瞰 · `04 溪桥` 溪桥锦鲤 · `05 雪塔` 雪塔回廊 · `06 求签` 雪隐签亭 |
| 水面 | 点水起漪 · 慢划引鱼尾随 · 长按撒饵 · 点鱼惊散 · 点水面小点惊鱼 |
| 雪地 | 轻点成印 · 按住拖出脚印 · 点枫 / 松 / 竹枝叶抖雪 |
| 林鸟 | 点鸟或点枝惊飞；点「林鸟 · 画眉/日本树莺/暗绿绣眼」热点推到 3/4 侧近看 |
| 求签 | 按住画面左右拖动摇签筒（或快速连点三下）→ 签落桌面 → 2.5D 签卡；可看「◆ 应签」、分享签卡、收起藏签册 |
| 签册 | HUD 上「今日一签」「藏签册」；64 格、按签等 / 特签筛选；已藏签可随时回看与重播应签 |
| 右上 | 「氛围设置」切换五种雪天光线、雪量、雾、风雪、飞雪、配乐；「创作手记」看设计说明 |
| 键盘 | `R` 回参考构图 · `Space` 自动环游 · `H` 隐藏界面 · `M` 配乐 |

五种时刻：**雪霁夕照 / 晨雪初晴 / 蓝调暮雪 / 月夜雪寺 / 风雪迷寺**。镜头、光线、雪色、灯笼亮度、林鸟作息与雾都会跟着换。

> 签文、签诗与「应签」演出仅供娱乐，不构成任何现实建议。

---

## 仓库结构

```
.
├─ README.md                 本文件
├─ README.en.md              English overview
├─ LICENSE                   MIT（代码）
├─ LICENSE-ASSETS            CC BY-NC-SA 4.0（原创美术、文本、音乐与成片）
├─ CREDITS.md                第三方素材、开源库与完整署名
├─ docs/
│  ├─ FEATURES.md            完整功能与玩法清单
│  ├─ ARCHITECTURE.md        前端架构、渲染管线与数据格式
│  ├─ BUILD.md               构建、打包、资源管线与部署
│  ├─ CHANGELOG.md           版本演进 v1 → v11.1
│  └─ media/                 README 与文档截图（压缩 JPG）
├─ web/                      可运行的前端（Three.js r180）
│  ├─ snow.html              页面与样式（HUD / 面板 / 热点 / 弹层）
│  ├─ app_snow.js            主场景：加载、镜头、天气、应签、日常逻辑
│  ├─ water_system.js        高度场波方程水面、折射 / 镜像反射 RT、指尖交互
│  ├─ koi_school.js          骨骼锦鲤群：绕桥巡游、喂食、受惊、雪点探头
│  ├─ pavilion.js            签亭：雪被、冰凌、吹雪、灯笼、指路立牌与 AO
│  ├─ altar.js               供桌与物理签筒（cannon-es 120Hz）
│  ├─ fortune_data.js        64 支签的数据与抽取算法
│  ├─ fortune_ui_v2.js       「雪隐档案」UI：签卡 / 藏签册 / 分享长图 / 仪式 HUD
│  ├─ sign_fx.js             64 套「应签」场景编排 + 粒子 / 声音原语
│  ├─ birds.js               林鸟三友：模型、飞行、鸣叫、作息、热点选鸟
│  ├─ snow_interact.js       雪地脚印、抖雪、点枝
│  ├─ atmosphere.js          五时刻调色、光晕、离焦雪花
│  ├─ vendor_entry.js        three.js + OrbitControls + GLTFLoader + Meshopt + cannon-es 出口
│  ├─ start_snow_server.py   开发静态服务
│  ├─ start_mobile_server.py 局域网发布版服务
│  └─ assets/                运行的资源（场景 / 锦鲤 / 林鸟 / 供桌 / 配乐 / 天空）
├─ scripts/
│  ├─ blender/               Blender 4.5 Python：场景 v3/v4、供桌、贴图、减面
│  ├─ assets/                锦鲤贴图重编码与配色、林鸟换羽与减面
│  ├─ audio/compose_music.py 原创配乐合成与混音
│  └─ web/pack_mobile.py     加密打包（场景 + 锦鲤 + 林鸟 + 混淆 + Service Worker）
└─ .gitignore
```

更细的模块接口与数据流：见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

---

## 技术一览

| 层 | 用了什么 | 关键做法 |
| --- | --- | --- |
| 三维场景 | Three.js r180、GLTFLoader、Meshopt | Blender 程序化生成的单一 GLB，材质与量化子网格；移动端贴图缩档至约 6 MB |
| 水 | 自定义 GLSL + WebGLRenderTarget | 高度场波方程（GPU ping-pong）、折射 RT、平面镜像反射 RT 斜切近平面、水面法线高光与岸边泡沫 |
| 鱼 | SkeletonUtils + AnimationMixer | 骨骼克隆、寻路 / 聚食 / 惊散 / 探头状态机，实例化 14 尾 |
| 物理 | cannon-es | 2 环 × 16 片切向筒壁的签筒碰撞体，16 根竹签 120Hz 步进与兜底约束，烘焙为实例化网格 |
| 求签 | 原生 JS + CSS 3D + Canvas 2D | 2.5D 分层宣纸卡（`preserve-3d` + `translateZ` 景深、铰链翻入、指针倾斜）、藏签册、720×1280 分享长图 |
| 林鸟 | GLTF 骨骼动画 + 程序化翼面 | CC0 鸣禽换羽减面；贝塞尔飞行、振翅 / 滑翔 / 拉平、WebAudio 原声变调与声像 |
| 配乐与音效 | Python(numpy/scipy) + WebAudio | 加法 / 物理建模音色、卷积混响；求签木鱼 / 钟 / 风铃 / 滴水 / 振翅为实时合成或剪自 CC0 实录 |
| 打包发布 | esbuild + javascript-obfuscator | 场景 / 锦鲤 / 林鸟分别走 XOR 流加密的 `.dat` 包与首帧后渐进加载；Service Worker 内容哈希缓存 |

---

## 许可

- **代码**（`web/*.js`、`web/*.py`、`scripts/`、HTML/CSS）：[MIT](LICENSE)。
- **本项目原创内容与美术资产**（64 支签诗与文案、UI 设计、原创纹理与模型、配乐《雪落古寺》、成片与截图）：[CC BY-NC-SA 4.0](LICENSE-ASSETS)（署名—非商业性使用—相同方式共享）。
- **第三方素材与开源库**：保留各自许可（CC0 1.0 / CC BY 4.0 / MIT 等），完整署名与来源见 [CREDITS.md](CREDITS.md)。其中配乐用到的部分真实采样为 CC BY 4.0，CREDITS 已按要求列明作者与来源。

若你希望把原创美术用于商业用途，请另行取得许可。

---

## 致谢

- [Poly Haven](https://polyhaven.com/) 的 CC0 HDRI 与 PBR 扫描贴图
- [floraZia](https://ffish.asia/) 的 CC0 红枫摄影测量扫描（经 [billpwchan/sakura-fantasy](https://github.com/billpwchan/sakura-fantasy)）
- [mint.gg](https://mint.gg/) 的 CC0 动画锦鲤与写实鸣禽
- Freesound 与 VCSL 的采样作者（详见 [CREDITS.md](CREDITS.md)）
- Three.js、cannon-es、meshoptimizer、esbuild、Blender、javascript-obfuscator 等开源项目

*English overview: [README.en.md](README.en.md)*
