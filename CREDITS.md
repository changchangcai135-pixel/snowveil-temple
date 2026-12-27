# 素材来源、署名与许可 / Credits & Licenses

本项目只使用 **CC0 / CC BY 4.0** 的可再分发素材与开源库；所有引用与处理均在下方列明。
大部分第三方原始下载（高分辨率扫描、HDRI、音频采样包）体积较大，**未随仓库分发**；仓库内 `web/assets/` 与 `docs/media/` 是处理后的产物。处理脚本见 `scripts/`。

---

## 1. 三维模型与贴图 — CC0 1.0

### Poly Haven（CC0 1.0，可商用、可修改、无需署名）
<https://polyhaven.com/>

| 素材 | 用途 |
| --- | --- |
| `Pisztyk` 2K HDRI（<https://polyhaven.com/a/pisztyk>） | 雪暮天空、世界环境光；网页天空图 `web/assets/sky_winter_dusk.jpg` 由其以 AgX 曝光 −0.85 转为 2048×1024 |
| `river_small_rocks` | 溪底河床、卵石浅滩、水边散石 |
| `snow_floor` / `snow_02` / `snow_04` / `winter_leaves` | 庭院雪地、屋瓦积雪、踩踏泥雪、雪下湿落叶 |
| `plaster_old`、`rough_plaster_03`、`worn_mossy_plasterwall` | 朱红寺墙（调色派生）、苔痕旧墙 |
| `dark_wood`、`black_walnut_veneer_01` | 木柱、木梁、门窗格栅；供桌与签诗簿（复染胡桃木） |
| `roof_slates_03` | 炭灰屋瓦 |
| `stone_pavers`、`stone_pathway_02` | 庭院石材、石阶、潮湿地面 |
| `bamboo_veneer`（<https://polyhaven.com/a/bamboo_veneer>） | 签筒、竹签皮、竹节 |
| `floral_jacquard`（<https://polyhaven.com/a/floral_jacquard>） | 织锦桌围基底（调为深朱红） |

### 红枫 — floraZia / ffish.asia（CC0 1.0）
- `maple_atlas`、`trident_maple_bark_c`、`trident_maple_bark_n` 红枫叶簇与树皮摄影测量扫描，
  经 [billpwchan/sakura-fantasy](https://github.com/billpwchan/sakura-fantasy)（代码 MIT）分发。
- 用途：真实红枫叶簇卡片、落叶、树皮颜色与法线。制作思路参考其 `trees.js` 的枝干与叶簇层次，场景在 Blender 中以 Python 重写并扩展。

### mint.gg（CC0 1.0）
<https://mint.gg/>

| 素材 | 页面 | 用途与改造 |
| --- | --- | --- |
| Koi Fish（animated rig，18,828 tris，6 骨，8 段动作） | <https://mint.gg/free-3d-models/koi-fish> | 贴图重编码与三套配色 `kohaku / hi / ogon`（`scripts/assets/prepare_koi.py`）；网页 `web/assets/koi/` |
| Robin、House Sparrow 写实动画鸣禽（各 10 段动作） | <https://mint.gg/animated-3d-models> | 换羽重着色、减面至约 5.2k 三角、压贴图并只保留 Idle / LookAround / Eat / Call / Jump 五段动作（`scripts/assets/bird_recolor.py`、`build_bird_variant.py`）→ 画眉 / 日本树莺 / 暗绿绣眼 `web/assets/birds/` |

---

## 2. 音频

### 2.1 原创配乐《雪落古寺 / Snowfall at the Old Temple》— 本项目原创
- 作曲、编曲、合成、混音与母带：`scripts/audio/compose_music.py`。
- 五声音阶平调子色彩（Eb–Gb–Ab–B–Db）、约 54.5 BPM、38 小节、约 2 分 47 秒，可循环。
- 原创合成音色：暖弦乐铺底、低频持续音、箫（加法波形 + 气噪 + 滑音 + 颤音）、高频微光铃音、雪风噪底、生成式卷积混响。
- 成曲：`web/assets/music/snow_temple_theme.mp3`。

### 2.2 配乐中使用的真实采样 — CC BY 4.0（保留署名）
以下采样来自 [billpwchan/sakura-fantasy](https://github.com/billpwchan/sakura-fantasy) 仓库 `public/assets/audio`，按 **CC BY 4.0** 许可使用，均经过裁剪、滤波、电平与混响处理：

| 采样 | 来源 / 作者 |
| --- | --- |
| 古筝 `koto_51…koto_83`（_mf / _f） | VCSL Đàn tranh samples by **Sam Gossner**（CC0），由 Sakura Fantasy 重新调音 |
| 梵钟 `bonsho_0` / `bonsho_1` | Freesound [843521](https://freesound.org/s/843521/) **Echograin**；Freesound [462757](https://freesound.org/s/462757/) **LG** — CC BY 4.0 |
| 磬 / 佛碗 `keisu` | Freesound [367128](https://freesound.org/s/367128/) **milivolt** — CC BY 4.0 |
| 风铃 `furin_0` / `furin_1` | Freesound [212818](https://freesound.org/s/212818/) **Taira Komori**；Freesound [501168](https://freesound.org/s/501168/) **ayustat2001** — CC BY 4.0 |
| 木鱼 `mokugyo` | Freesound [607215](https://freesound.org/s/607215/) **jonopodmore** — CC BY 4.0 |
| 竹林环境 `bamboo` | Freesound [843520](https://freesound.org/s/843520/) **tomasloos**（日本鸟取县岩美郡实录）— CC BY 4.0 |

参考思路（未直接使用其音频或代码）：Sakura Fantasy 的生成式声景结构与 `docs/SOUND.md`、`pipeline/audio/build.py` 的采样整理方式；开源程序化作曲项目 `steveast/synth-tracks`、`ratdl/twelve-tones` 的分段编排思路。

### 2.3 林鸟鸣叫 — 剪自 Freesound 843520（CC BY 4.0）
- `web/assets/birds/calls/*.mp3` 四段（`call_hwamei_a / _b`、`call_whistle`、`call_chatter`）直接剪自同一段 tomasloos 竹林实录（320–6800 Hz 轻带通去风噪，32 kHz 单声道 MP3）。
- 网页按鸟种做变调与声像、距离衰减；振翅 / 惊飞扑翅声为 WebAudio 噪声合成（原创）。

### 2.4 实时音效 — 本项目原创
求签的木鱼落筒、落案、签等提示钟、风铃、檐冰滴水、锦鲤摆尾等均为 WebAudio 实时合成或采样处理，无额外外部采样。

---

## 3. 开源库与工具

| 名称 | 许可 | 用途 |
| --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) r180 | MIT | 三维渲染核心、OrbitControls / GLTFLoader / SkeletonUtils / MeshoptDecoder |
| [cannon-es](https://github.com/pmndrs/cannon-es) 0.20 | MIT | 签筒与 16 根竹签的刚体物理 |
| [meshoptimizer / gltfpack](https://github.com/zeux/meshoptimizer) | MIT | GLB 量化与 Meshopt 压缩（`KHR_mesh_quantization`、`EXT_meshopt_compression`） |
| [esbuild](https://github.com/evanw/esbuild) 0.25 | MIT | 打包 `app_snow.bundle.js` 与 `vendor_three.js` |
| [javascript-obfuscator](https://github.com/javascript-obfuscator/javascript-obfuscator) 5.x | BSD-2-Clause | 发布版应用层混淆（`scripts/web/pack_mobile.py`） |
| [Blender](https://www.blender.org/) 4.5 | GPL-3.0（仅作工具，未随仓库分发） | 程序化建模、Cycles + OptiX 渲染 |
| Python：numpy、scipy、Pillow、soundfile | BSD / HPND / MIT | 贴图处理、音频分析合成、GLB 二进制改写 |

---

## 4. 未使用任何付费素材
- 未使用付费插件、闭源模型或需授权 / 禁止再分发的素材。
- 场景的建筑、石灯笼、屋脊、瓦垄、斗拱、格扇、香炉、石桥、雪盖碣石、签亭、供桌、五供器物、立牌、冰凌、林鸟羽翼网格与全部程序化贴图均为本项目代码生成。
- 用户提供的参考图仅作构图、色彩与氛围依据，未作为贴图投影进三维场景，也未包含在本仓库内。

---

## 5. 本项目原创内容的授权
- 代码：MIT（见 [LICENSE](LICENSE)）。
- 64 支签文 / 签诗 / 解读 / 应签文案、UI 设计、原创模型与贴图、配乐《雪落古寺》、成片与截图：CC BY-NC-SA 4.0（见 [LICENSE-ASSETS](LICENSE-ASSETS)）。
- 签文、签诗与「应签」演出仅供娱乐参考，不构成任何决策建议。
