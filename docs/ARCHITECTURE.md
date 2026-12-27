# 架构与实现说明

## 1. 总览

```
                     ┌──────────────────────────── web/snow.html ───────────────────────────┐
                     │  HUD / 氛围面板 / 镜头坞 / 热点层 / 弹层 / 仪式 HUD(#ftStage)           │
                     └───────────────▲───────────────────────────────▲──────────────────────┘
                                     │ DOM / CSS                     │ DOM + canvas 2D
┌───────────────────────────┐   ┌────┴───────────────────┐   ┌───────┴────────────────┐
│ web/app_snow.js  (主循环)  │──▶│ fortune_ui_v2.js       │   │ fortune_data.js        │
│ 加载/镜头/天气/模式/演出    │   │ 雪隐档案 UI / 2.5D签卡  │──▶│ 64 签数据 + 抽取算法    │
└───┬───┬───┬───┬───┬───┬───┘   └────────────────────────┘   └────────────────────────┘
    │   │   │   │   │   │
    │   │   │   │   │   └──▶ atmosphere.js   五时刻调色、光晕、离焦雪花
    │   │   │   │   └──────▶ sign_fx.js      64 套应签编排（灯光/粒子/涟漪/鸟/声音）
    │   │   │   └──────────▶ snow_interact.js 雪地脚印/抖雪/点枝 → birds.startle
    │   │   └──────────────▶ birds.js       林鸟三友：骨架克隆、飞行、鸣叫、作息、热点选鸟
    │   └──────────────────▶ altar.js       供桌 + cannon-es 签筒、出签、祝福演出
    ├──────────────────────▶ pavilion.js    签亭壳体/雪被/冰凌/吹雪/灯笼/立牌/AO
    ├──────────────────────▶ koi_school.js  骨骼锦鲤群
    └──────────────────────▶ water_system.js 高度场水面 / 折射 / 镜像反射
```

所有模块都是工厂函数（`createXxx(...)`），由 `app_snow.js` 在场景模型加载完成后依次创建、在 `animate()` 里按固定顺序更新。

## 2. 主循环（`app_snow.js`）

1. `requestAnimationFrame` → `dt = min(clock.getDelta(), 0.04)`，记 `t = clock.elapsedTime`；
2. 自适应画质：启动后 1 秒统计 1.7 秒窗口帧率，低于 40 fps 自动降档（关阴影、降像素比、减雪量、收灯光）；
3. 镜头过渡 `transition`（三次缓动）→ `controls.update()`（OrbitControls；求签 / 近观鸟时会临时放开 `minDistance`）；
4. 由当前 `activeMood` 计算雾密度、雪 uniforms 与 `weather` 对象（wind / squall / lantern / sun / snow / fog / night）；
5. 更新顺序：`koiSchool → birds → waterSystem → pavilion → snowInteract → altar → signFX → atmosphere`，再更新黑板灯笼闪烁、地面雾、水汽、配乐音量、罗盘、热点投影；
6. `waterSystem.renderRefraction()`（干场景进折射 RT）→ `renderer.render(scene, camera)`（水面着色时采样折射 RT、镜像 RT 与深度）。

### 2.1 场景加载

- **开发模式**：`GLTFLoader` 直接读 `./assets/...`；KOI / 供桌 / 林鸟在首帧后延时加载（900–2300 ms），避免拖慢首屏。
- **发布模式**：`PACK_CONFIG`（由 esbuild `--define:__SNOW_PACK__` 注入）存在时改为 `fetchPack(url)` + `snowDecrypt()` 拉取加密包：
  - `scene_pack.dat`：`"SNV7" | u32 sceneLen | u32 altarLen | scene GLB | altar GLB`（首屏必需，进度条按字节显示）
  - `koi_pack.dat`：单独锦鲤 GLB
  - `bird_pack.dat`：`"SNVB" | u32 count | { u16 nameLen, name, u32 len, bytes }…`（`glb:hwamei` 等 + `call:*`）
  - 解密：`SEED = 0x5EEDC0DE` 的 LCG 生成字节流与密文 XOR；密钥 `KEY[8]` 写死在脚本中（**仅为提高抓取门槛，不是密码学安全**）。
- `fetchPack` 必须带 `credentials: 'same-origin'`（托管带 sharecode 的站点靠 Cookie 鉴权）。

## 3. 各模块要点

### 3.1 `water_system.js` — 实时水面
- **高度场**：浮点纹理 ping-pong，片元里做二维波动方程（中心差分），指尖 / 雨点 / 鱼尾写入扰动；法线由高度梯度求得。
- **折射**：每帧把「隐藏水面后的干场景」渲进 `HalfFloat` RT（0.62× 分辨率），水面按法线偏移采样，叠水下卵石与锦鲤的深度染色。
- **平面镜像反射**：`renderMirror()` 用斜切近平面把相机关于水面镜像，渲染 0.62× RT；`mirrorHidden()` 隐藏天空球与锦鲤群，视锥不含溪流时跳过；水面按 `uReflMatrix` 投影采样，`uReflMix` 与菲涅尔混合。
- **指针手势**：`pointerdown/move/up` 统一处理——点按 `rippleAt` 并 `onTapFish`；慢划 240 ms 后 `pushDrop` 划水并 `onWaterTrail`；静止长按 620 ms 触发 `fireFeed`（撒饵）；移动 > 9 px 取消喂养计时。

### 3.2 `koi_school.js` — 骨骼锦鲤
- `skeletonClone` 克隆 14 尾，每尾独立 `AnimationMixer`（`Swim` / `SwimFast`）与配色变体材质；
- 状态：绕桥巡游（泳道 A/B/C + 上下层）→ 聚食 → 受惊下潜 → 探头；`feed / trail / poke / snowDot` 四个外部触发接口；
- 外部可选传入 `onRipple` 把摆尾/探头涟漪写回水面高度场。

### 3.3 `pavilion.js` — 雪隐签亭
- 本地坐标建模，整体放置在 `position ≈ (3.35, 0.10, 15.7)`、`rotationY = -0.233 rad`；`group.matrixWorld` 用于把局部编排换算到世界坐标（`sign_fx`、应签机位、林鸟栖点都依赖它）。
- 组成：四柱亭壳（无匾额）、四坡雪被 `makeSnowCapGeometry`、戗脊雪棱、台基雪堆与 AO 贴图、指路立牌（Canvas 手绘牌面 + 流苏）、124 枚冰凌 `InstancedMesh`、204 枚雪晶闪点、210 粒吹雪、两只纸灯笼（独立 `lanternMats[2]` / `haloMats[2]`，`lanternPulse(side, power)` 供演出调用）。

### 3.4 `altar.js` — 供桌与物理签筒
- 模型来自 `altar.glb`（Meshopt 量化多子网格），加载时 `bakeParts / mergeParts` 按材质烘焙合并；`stick` 单独拆出做 InstancedMesh；
- 碰撞体：签筒内壁 2 环 × 16 片**切向**薄片 + 筒底 + 桌面，16 根竹签以 1 + 5 + 10 花芯排布；世界 `fixedStep = 1/120` 步进；筒内加兜底约束防止数值逃逸；
- 交互：`startRitual()` → 按住或快速连点积累能量 → 松手触发 `triggerEject()`：一根签沿抛物线弹出，起点在左檐外侧上方，放平落在桌面；落定后调用 `fortune.beginDraw()` 取得签，再 `fortune.presentDraw()`；
- 演出：`celebrate(tier, meta)`（灯闪、金尘、震感、锦鲤反应）、`blessingShow(tier)`（上上 / 大吉 / 特签：三波金尘与檐雪、两灯分侧脉冲、锦鲤惊散）；`dailyDraw()` 供「今日一签」脚本化摇签；
- `fxSmoke(power, dur)` 给香炉加烟；`debugEject()` / `debugInfo` 供压测穿模回归。

### 3.5 `fortune_data.js` — 64 签
- 62 常规签（上上 8 / 大吉 11 / 吉 18 / 小吉 15 / 平 10）+ 2 隐藏特签（NO.63 初雪叩门、NO.64 除夕守岁），每支含：`id / no / tier / title / poem[4] / dims{xinxu,yinyuan,qiancheng} / yi[] / ji[]`。
- `drawFortune({collected, book, today})`：按权重抽签等（7/16/32/27/18），尽量给出未得过的签；特签规则：入冬首签日（`book.firstSnow`）必得初雪签、除夕（2027-02-05 / 2026-02-16）必得除夕签、平时约 1.5% 偶得；每日一签（`dailyFortune(date)`）按日期哈希 + 签等权重，全站同签、不出特签。
- 旧版 1–28 号签保留编号与签题，升级为七言四句，原藏签册 `localStorage`（键 `snowveil_fortune_v1`）直接兼容。

### 3.6 `fortune_ui_v2.js` — 「雪隐档案」UI
- 三种视图：`card`（签文卡，2.5D 分层）、`book`（64 格藏签册 + 筛选 chips）、分享弹层（720×1280 Canvas 长图，`toDataURL` 同步导出）。
- 2.5D：`.ft-card3d` 内分层 `translateZ`（纸底 0、顶栏 +10、内容 6–20、签等色块 +14、藏印 +40、投影 −46），外层 `perspective`；开卡 `rotateY(-68°)→0` 铰链翻入；桌面 `pointermove` 倾斜 ±9°/±7°；`preserve-3d` 链上禁止 `overflow/filter/clip-path`；`.ft-scan` 用 `opacity:0` + `animation-fill-mode: backwards` 避免撑高面板。
- 仪式 HUD（`.ft-bar`）：进度、文案、`今日一签`、`藏签册`、关闭；`setRitualBar(on, progress, text)` 由 altar 驱动。
- 回调：`onReveal(sign, meta)`（落签后）、`onClose({again, respond, readOnly, sign, daily})`、`onAgain`、`onDailyDraw`、`onBarClose`。
- 无障碍 / 测试钩子：`data-ft` 按钮、`#ftStage`、`.ft-mini`、`debugDraw(id)`、`debugShare()`。

### 3.7 `sign_fx.js` — 64 套应签
- `PROGRAMS[title] = { view, caption, dur, steps: [[tMs, ...action]...] }`，与 64 个签题一一对应（已校验 0 缺失）。
- 动作原语：`lantern(side, power)` 灯笼脉冲、`roof(k, side)` 檐雪、`cluster(where, k)` 枝头抖雪、`dust(where, n, color)` 金尘、`ripple(pool, n, amp)` 涟漪、`koi(dir, power, pool)` 锦鲤、`light(where, color, intensity, dist, decay)` 临时点光、`drip(where, n)` 檐冰滴水、`smoke(power, dur)` 香烟、`sound(kind, gain)`（bell / chime / wood / drip，WebAudio 合成）、`birds(kind, arg)`（scatter / sing / alight）。
- 资源池：金尘 280、水滴 110、点光 + 光晕 3 组；`update(dt, t)` 驱动粒子。
- 调试：`ensureSignFX()` 懒创建；`dryRun` 可在不显示的情况下逐条跑完所有程序。

### 3.8 `birds.js` — 林鸟三友
- **模型**：三只 GLB（各 17 骨、约 5.2k 三角、5 段动作）克隆自 `models[sp].scene`，挂 `AnimationMixer`，`Idle / LookAround / Eat` 循环、`Call / Jump` 单次；肩部挂程序化羽翼（Canvas 羽片贴图、alphaTest、飞行时显示、12–16 Hz 振翅、越顶短暂滑翔、末段抬头拉平）。
- **栖点**：25 个 `ANCHORS`（世界坐标 + 朝向 + 分组：pav / bridge / maple / lantern / temple / pagoda / ground + 是否可归巢 roost），包含签亭四檐角、宝顶、立牌顶、额枋、纸灯笼顶、长明石灯顶、溪桥望柱 / 栏板、红枫三枝、山寺重檐、古塔檐角、雪地与签亭前雪地。
- **编队**：桌面 14 只（画眉 3 / 树莺 4 / 绣眼 7），手机 7 只；观赏性放大 2.5× / 1.85× / 1.4×。
- **入场飞掠**：`initFlock()` 设 `ready` 后约 0.95 s，三只鸟从前景坐标（z≈21）依次掠入并落到宝顶 / 桥望柱 / 檐角，落地鸣叫；随后 `onFlockReady` 回调（app 弹提示）。
- **飞行**：栖点间二次贝塞尔弧（抬升 0.55–1.9 m，时长 `clamp(dist/6.2, 0.55, 1.9)` s，纵向俯仰跟随切线、转弯侧倾）。
- **鸣叫**：从 CC0 竹林实录剪出的 4 段 MP3（`call_hwamei_a/_b`、`call_whistle`、`call_chatter`）经 WebAudio 变调（画眉 0.95–1.05、树莺 0.9–1.04、绣眼 1.34–1.52）、距离衰减与立体声像；振翅 / 惊飞为带通噪声合成。
- **作息**：`ACTIVITY = { morning 1.0, sunset 0.85, bluehour 0.42, night 0.07, blizzard 0.1 }`；低活跃时不再主动飞鸣并陆续迁往 roost 栖点；时间用模块内 `simT`（`dt` 累加）而不是墙钟，避免卡顿后群鸟齐飞。
- **惊飞**：`startle(x, y, z, radius)` 最多 4 只错峰起飞（40–110 ms 间隔），伴随警报颤鸣、抖雪、飞往 3.5–14 m 外的空闲栖点；由点鸟（屏幕投影拾取）或 `snow_interact` 的点枝回调触发。
- **热点选鸟**：`spotlight()` 以投影范围（|x|<0.8, |y|<0.72）筛选栖鸟，按「距相机距离 + pav/bridge 加权 + 水平偏心」打分；当前选中鸟出画或起飞时重选。
- **应签**：`signAction('scatter'|'sing'|'alight', arg)` 供 `sign_fx` 的 `birds` 原语调用（枫区惊飞、群鸟齐鸣、群鸟落签亭等 13 处编排）。

### 3.9 `snow_interact.js` — 雪地
- 近景雪面网格（模型材质名含 `Snow`）做顶点位移：轻点留印、按住拖动沿轨迹踩出脚印并带压雪声；`burst(x,y,z,...)` 给抖雪 / 惊飞提供雪粉。
- 点枫 / 松 / 竹枝叶会触发 `onBranchTap(point)`：先让 `birds.startle` 处理，若有鸟被惊起则返回 `true` 抑制通用提示，否则走默认「枝叶轻颤 · 积雪簌簌」提示。

### 3.10 `atmosphere.js`
- 五时刻的 CSS 调色变量、太阳 / 灯笼光晕精灵、9 枚离焦雪花（按景深 / 风速漂移与缩放）。

## 4. 资源与数据格式

| 文件 | 格式 | 说明 |
| --- | --- | --- |
| `web/assets/crimson_sanctuary_snow_v4.glb` | GLB + Meshopt | 完整场景（量化子网格、多材质）；贴图已缩至 1024/512 |
| `web/assets/altar/altar.glb` | GLB + Meshopt | 供桌、五供、签筒、签（InstancedMesh），约 1 MB |
| `web/assets/koi/koi_anim_cc0.glb` | GLB（骨骼 + 8 段动作） | 18,828 tris，6 骨（Body/Head/Tail1-4），只用 Swim / SwimFast |
| `web/assets/birds/*.glb` | GLB（骨骼 + 5 段动作） | 17 骨、约 5.2k tris；贴图 color 640–768 / orm 256 / normal 384 |
| `web/assets/birds/calls/*.mp3` | MP3 32 kHz mono | 4 段（共 ≈116 KB），剪自 Freesound 843520 |
| `scene_pack.dat` / `koi_pack.dat` / `bird_pack.dat` | 加密容器 | 见 §2.1；发布模式由 `fetchPack` 拉取 |
| `localStorage["snowveil_fortune_v1"]` | JSON | `{draws:{id:{count,first,last}}, total, last, daily:{date,id}, flags:{firstSnow,snowSeason}}` |

## 5. 音效合成

- `sign_fx` 的 `sound` 原语：钟（多分音衰减正弦 + 轻微失谐）、风铃（高频非谐分音短衰减）、木鱼（带噪脉冲 + 带通）、滴水（短降频正弦 + 噪声头）。
- 求签 UI：`woodDrop()`（落签）与 `chime(tier)`（按签等给不同基频：上上 659 Hz、大吉 587 Hz、吉 523 Hz、小吉 494 Hz、平 440 Hz）。
- 配乐为循环 `<audio>`，音量平滑淡入淡出。

## 6. 性能取舍

- 渲染像素比上限 1.5（移动端 `pixelCap()` 更低），低于 40 fps 时自动切到低画质预设；
- 水面 RT 为 0.62× HalfFloat，并在 `lowQuality` 下自动降低；
- 林鸟与锦鲤只在首帧后加载，不阻塞首屏；发布模式中每个包独立请求，允许并行渐进出图；
- 与全部 64 签对应的应签粒子池预先分配，运行期零 GC。
