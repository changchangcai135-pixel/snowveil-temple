// ---------------------------------------------------------------------------
// 应签 · Sign-Response FX — every one of the 64 fortunes owns a small piece of
// choreography in the live scene: the pavilion answers the sign you drew.
//   e.g. 檐冰滴水 → icicles melt and drip in time · 松风满袖 → pine boughs shed
//        snow · 灯开长夜 → the two paper lanterns light one after the other …
// One light-weight particle layer (gold / tier dust, eave drips, pooled point
// lights + halos, synth bell / woodblock / chime) powers 64 tiny programs.
// The app owns the camera & caption; this module only runs scene effects.
// ---------------------------------------------------------------------------
import * as THREE from './vendor_three.js';

// stream centre line (kept in sync with app_snow.js) so water ripples land on real pools
const streamCenter = x => 9.305 - 1.10 * Math.sin(.11 * x + .4) - .45 * Math.sin(.27 * x - .8)
  + 4.0 * Math.exp(-Math.pow((x - 7.2) / 4.0, 2)) + 2.8 * Math.exp(-Math.pow((x + 7.2) / 3.9, 2));
const POOLS = { A: { x: 7.2, z: streamCenter(7.2) }, B: { x: -7.2, z: streamCenter(-7.2) }, C: { x: 0, z: streamCenter(0) } };

const GOLD = 0xffdf9a, AMBER = 0xffc27a, WARM = 0xffb36b, WHITE = 0xf2f8ff, COOL = 0xa9c8ff, ROSE = 0xffb9a0, JADE = 0xbfe8cf;

// where temporary lights / glows sit in world space
const LIGHT_AT = {
  lantern: [-5.78, 2.95, -0.55], lantern2: [5.76, 2.95, -1.35],
  bridge: [0, 2.9, 10.8], pagodaTop: [-18.6, 20.4, -21.6],
  gate: [0, 6.2, -11.2], temple: [0, 8.6, -12.2], maple: [-7.4, 6.4, -0.9],
  pav: [3.1, 2.05, 16.55], poolA: [POOLS.A.x, 0.7, POOLS.A.z], poolB: [POOLS.B.x, 0.7, POOLS.B.z], poolC: [0, 0.7, POOLS.C.z]
};
// where drifting dust blooms
const DUST_AT = {
  pav: [3.05, 3.15, 16.5], temple: [0, 9.6, -11.4], maple: [-7.4, 6.6, -0.8],
  bridge: [0, 3.3, 10.9], pagoda: [-17.5, 16.5, -21.0], lantern: [-5.8, 3.4, -0.5],
  poolA: [POOLS.A.x, 1.4, POOLS.A.z], poolB: [POOLS.B.x, 1.4, POOLS.B.z], poolC: [0, 1.4, POOLS.C.z],
  path: [0.5, 2.2, 9.0]
};
// loose-snow burst clusters on landmarks: [x, y, z, radius]
const CLUSTERS = {
  temple: [[-3.0, 9.0, -11.4, .7], [0, 10.6, -12.6, .8], [3.0, 9.0, -11.4, .7], [0.2, 7.2, -10.2, .5]],
  pagoda: [[-17.6, 18.8, -21.4, .7], [-19.2, 15.2, -20.4, .7], [-15.8, 14.4, -21.8, .6]],
  bridge: [[-3.0, 1.9, 11.4, .5], [0, 2.65, 10.2, .5], [3.0, 1.9, 11.4, .5], [-1.7, 1.8, 12.5, .4], [1.7, 1.8, 12.5, .4]],
  maple: [[-7.4, 6.9, -1.2, .9], [-8.3, 5.8, -0.5, .8], [-6.5, 5.2, 0.2, .8], [-6.9, 8.0, -1.8, .7]],
  pine: [[-9.4, 8.2, -4.2, .9], [-10.4, 6.4, -3.0, .7], [-8.6, 6.9, -4.6, .7]],
  path: [[0.6, 1.2, 6.5, .5], [1.8, 0.9, 9.5, .5], [-0.8, 1.1, 11.2, .5], [-2.2, 1.0, 8.4, .5], [0.2, 1.5, 13.2, .5]]
};

// ---------------------------------------------------------------------------
// Step helpers — concise notation for the choreography table below.
// [ timeMs, action, ...args ]
// ---------------------------------------------------------------------------
const L = (side, p) => ['lantern', side, p];
const RF = (k = 1, which = 'all') => ['roof', k, which];
const CL = (name, k = 1) => ['cluster', name, k];
const DU = (where, n, color) => ['dust', where, n, color];
const RI = (pool, n, s) => ['ripple', pool, n, s];
const KO = (mode, p = 0.5, pool = 'A') => ['koi', mode, p, pool];
const LI = (where, color, power, dur = 2600, radius = 9) => ['light', where, color, power, dur, radius];
const DR = (n = 14, k = 1) => ['drip', n, k];
const SM = (p = 2, dur = 2600) => ['smoke', p, dur];
const SO = (kind, gain = 1) => ['sound', kind, gain];
const BI = (mode, arg = '') => ['birds', mode, arg];
const st = steps => steps.map((s, i) => [s[0], ...s.slice(1)]);
const S = (t, ...rest) => [t, ...rest];

// ---------------------------------------------------------------------------
// 64 应签 programs — one per fortune title.
//   view : camera key used by the app (main/stroll/overview/bridge/pagoda/temple/maple/lantern/fortune/show)
//   caption : the line shown under the title while the scene answers
//   dur : total show length (ms) — 上上/大吉/特签 are held a little longer by the app
// ---------------------------------------------------------------------------
export const PROGRAMS = {
  // ----- NO.01–28 -----
  '雪霁听钟': { view: 'temple', caption: '雪霁云开，钟声一洗旧尘', dur: 4700, steps: st([
    S(0, ...SO('bell', 1)), S(200, ...RF(1)), S(420, ...CL('temple', .85)), S(720, ...DU('temple', 22, GOLD)),
    S(900, ...LI('temple', WARM, 14, 3000, 12)), S(1050, ...L('L', .7)), S(1350, ...L('R', .7))]) },
  '梅信先春': { view: 'fortune', caption: '梅破残雪，第一枝春到檐前', dur: 4400, steps: st([
    S(150, ...RF(.6, 'front')), S(300, ...DR(10)), S(500, ...L('L', .9)), S(640, ...BI('sing', 2)), S(820, ...DU('pav', 14, ROSE)), S(1150, ...L('R', .6))]) },
  '灯开长夜': { view: 'show', caption: '长夜灯开，一豆微光也渡人', dur: 4900, steps: st([
    S(100, ...L('L', 1)), S(500, ...L('R', 1)), S(900, ...L('both', .8)), S(1000, ...RF(.8, 'front')),
    S(1300, ...DU('pav', 26, GOLD)), S(1700, ...RI('A', 1, .03)), S(1800, ...KO('rise', .4, 'A')), S(900, ...BI('alight', 'pav'))]) },
  '枫前问灯': { view: 'maple', caption: '红叶照雪，一盏灯为归人留', dur: 4600, steps: st([
    S(150, ...LI('maple', WARM, 16, 3200, 11)), S(250, ...CL('maple', .9)), S(500, ...L('L', .8)),
    S(900, ...DU('maple', 18, AMBER)), S(1500, ...LI('bridge', WARM, 8, 2400, 8))]) },
  '桥下观鱼': { view: 'bridge', caption: '石桥影里，锦鳞不问前程', dur: 4600, steps: st([
    S(200, ...RI('A', 3, .03)), S(500, ...KO('gather', .5, 'A')), S(900, ...KO('feed', .5, 'A')),
    S(1200, ...DU('poolA', 10, AMBER)), S(1600, ...RI('C', 2, .025))]) },
  '松风满袖': { view: 'maple', caption: '松风过处，抖落两袖尘灰', dur: 4500, steps: st([
    S(150, ...CL('maple', 1.1)), S(260, ...BI('scatter', 'maple')), S(420, ...CL('maple', .7)), S(700, ...CL('pine', 1.2)), S(950, ...DU('maple', 12, WHITE)), S(1250, ...L('both', .5))]) },
  '茶烟候客': { view: 'fortune', caption: '炉上茶烟，柴门半掩待客来', dur: 4600, steps: st([
    S(200, ...SM(2.4, 3200)), S(350, ...L('L', .85)), S(700, ...RF(.5, 'front')), S(900, ...DU('pav', 10, AMBER)), S(1150, ...L('R', .85))]) },
  '雪径留踪': { view: 'stroll', caption: '一行浅印，梅花开在来时路', dur: 4500, steps: st([
    S(200, ...RF(.7)), S(400, ...CL('path', 1)), S(800, ...DU('path', 14, WHITE)), S(1100, ...L('R', .7)), S(1400, ...SO('chime', .8))]) },
  '苔痕古壁': { view: 'fortune', caption: '旧壁生苔，雨来新绿满庭阴', dur: 4300, steps: st([
    S(150, ...DR(12)), S(400, ...RF(.5, 'front')), S(600, ...SM(1.2, 2200)), S(900, ...DU('pav', 8, JADE)), S(1200, ...RI('B', 1, .02))]) },
  '竹雪低垂': { view: 'fortune', caption: '竹枝低垂，压雪终要一抬头', dur: 4400, steps: st([
    S(150, ...RF(.9, 'front')), S(300, ...RF(.6)), S(650, ...CL('path', .6)), S(950, ...L('L', .6)), S(1150, ...DU('pav', 8, JADE))]) },
  '石阶听雨': { view: 'fortune', caption: '雪落石阶，一层一步自有声', dur: 4400, steps: st([
    S(150, ...DR(16)), S(420, ...DR(16)), S(700, ...RI('A', 1, .018)), S(900, ...L('R', .7)), S(1000, ...SM(.8, 1800))]) },
  '竹筒摇签': { view: 'fortune', caption: '竹筒一动，百签应声落浮尘', dur: 4300, steps: st([
    S(100, ...SO('wood', 1)), S(260, ...SO('wood', .7)), S(420, ...SO('wood', .9)), S(520, ...RF(.6, 'front')),
    S(720, ...DU('pav', 12, GOLD)), S(950, ...L('both', .6)), S(1050, ...RI('A', 1, .02))]) },
  '烟起山腹': { view: 'temple', caption: '云深不见路，烟起处有钟声', dur: 4700, steps: st([
    S(100, ...SM(2, 2800)), S(250, ...CL('temple', .7)), S(600, ...SO('bell', .85)), S(900, ...DU('temple', 14, WHITE)),
    S(1100, ...RI('B', 2, .02)), S(1300, ...L('L', .6))]) },
  '檐冰滴水': { view: 'fortune', caption: '檐冰滴落，一滴一声细入耳', dur: 4500, steps: st([
    S(100, ...DR(18)), S(520, ...DR(18)), S(860, ...SO('drip', 1)), S(940, ...DR(14)), S(1250, ...RI('A', 1, .022)),
    S(1400, ...RF(.5, 'front')), S(1600, ...DU('pav', 6, COOL))]) },
  '炉火残更': { view: 'fortune', caption: '炉红一点，慢煨长夜到晓晴', dur: 4600, steps: st([
    S(150, ...LI('pav', WARM, 10, 3200, 6)), S(250, ...SM(1.8, 2800)), S(600, ...L('L', .7)), S(900, ...DU('pav', 10, WARM)), S(1400, ...L('both', .55))]) },
  '旧钟新雪': { view: 'temple', caption: '旧钟一撞，新雪无声覆旧梁', dur: 4600, steps: st([
    S(100, ...SO('bell', 1)), S(200, ...CL('temple', 1)), S(500, ...RF(.8)), S(800, ...DU('temple', 16, AMBER)), S(1100, ...RI('A', 1, .02))]) },
  '竹影扫阶': { view: 'fortune', caption: '竹影扫阶，尘自不动心自闲', dur: 4300, steps: st([
    S(150, ...RF(.45, 'front')), S(400, ...DU('pav', 8, WHITE)), S(700, ...L('R', .6)), S(1000, ...RI('B', 1, .016)), S(1300, ...SO('chime', .6))]) },
  '雪压松枝': { view: 'maple', caption: '风来抖落，压枝之雪又还轻', dur: 4500, steps: st([
    S(200, ...CL('pine', 1.3)), S(280, ...BI('scatter', 'maple')), S(380, ...CL('pine', .9)), S(700, ...CL('maple', .8)), S(1000, ...DU('maple', 10, WHITE)), S(1300, ...RF(.6))]) },
  '水边石灯': { view: 'lantern', caption: '石灯照影，影中有月月非灯', dur: 4600, steps: st([
    S(150, ...LI('lantern', WARM, 18, 3600, 10)), S(300, ...RI('A', 2, .03)), S(700, ...KO('rise', .45, 'A')),
    S(1100, ...DU('lantern', 10, COOL)), S(1500, ...DR(8))]) },
  '短桥半边': { view: 'bridge', caption: '桥有南端雪未尽，半程亦关情', dur: 4300, steps: st([
    S(200, ...CL('bridge', .7)), S(500, ...RI('C', 2, .025)), S(800, ...KO('trail', .4, 'C')), S(1100, ...DU('bridge', 8, WHITE)), S(1400, ...LI('bridge', WARM, 6, 2200, 7))]) },
  '山雾初晴': { view: 'bridge', caption: '雾散半山，天留一线晚来晴', dur: 4500, steps: st([
    S(150, ...LI('bridge', AMBER, 10, 2800, 10)), S(300, ...RI('A', 3, .03)), S(600, ...KO('feed', .5, 'A')),
    S(900, ...DU('bridge', 14, AMBER)), S(1300, ...CL('bridge', .6))]) },
  '落果埋泥': { view: 'fortune', caption: '熟果坠泥，来春此处有新藤', dur: 4300, steps: st([
    S(150, ...RF(.6, 'front')), S(400, ...CL('path', .5)), S(700, ...RI('B', 1, .02)), S(1000, ...DU('pav', 8, JADE)), S(1300, ...L('L', .55))]) },
  '经声入雪': { view: 'fortune', caption: '诵至无声，雪落经窗字字轻', dur: 4400, steps: st([
    S(100, ...SO('wood', .8)), S(350, ...SM(1, 2000)), S(500, ...RF(.4, 'front')), S(800, ...DR(10)), S(1100, ...DU('pav', 8, WHITE)), S(1400, ...L('both', .45))]) },
  '雪拥柴门': { view: 'fortune', caption: '雪拥柴门，且将炉火养中宵', dur: 4300, steps: st([
    S(200, ...RF(.55)), S(500, ...LI('pav', WARM, 8, 3000, 6)), S(800, ...DR(8)), S(1200, ...DU('pav', 5, AMBER))]) },
  '暮钟已歇': { view: 'temple', caption: '暮钟已歇，余音犹自绕晚松', dur: 4500, steps: st([
    S(100, ...SO('bell', .75)), S(500, ...DU('temple', 10, WHITE)), S(900, ...CL('temple', .4)), S(1400, ...RI('A', 1, .016))]) },
  '云深无路': { view: 'overview', caption: '云深不知处，停步听水认西东', dur: 4200, steps: st([
    S(200, ...CL('temple', .5)), S(500, ...RI('A', 2, .022)), S(800, ...KO('trail', .35, 'A')), S(1100, ...DU('pav', 6, WHITE))]) },
  '灯残影长': { view: 'fortune', caption: '灯残尚有三分暖，留明候晓光', dur: 4200, steps: st([
    S(200, ...L('L', .5)), S(600, ...LI('pav', WARM, 6, 2600, 5)), S(900, ...DR(6)), S(1200, ...DU('pav', 4, AMBER))]) },
  '待雪封山': { view: 'fortune', caption: '一炉温火，守到梅开月自圆', dur: 4400, steps: st([
    S(200, ...RF(.6)), S(500, ...SM(1.4, 2600)), S(800, ...L('R', .6)), S(1100, ...DU('pav', 8, WHITE)), S(1400, ...RI('A', 1, .016))]) },

  // ----- NO.29–62 · 新增 34 签 -----
  '松间得月': { view: 'maple', caption: '松影筛月，清辉不请自盈怀', dur: 4800, steps: st([
    S(100, ...LI('maple', COOL, 14, 3400, 11)), S(250, ...CL('pine', .7)), S(500, ...DU('maple', 22, GOLD)), S(560, ...BI('sing', 3)), S(900, ...RF(.6)), S(1200, ...SO('chime', .7))]) },
  '石灯长明': { view: 'lantern', caption: '石灯一盏，夜雪无声自照人', dur: 4700, steps: st([
    S(100, ...LI('lantern', WARM, 22, 3800, 11)), S(300, ...DR(8)), S(600, ...DU('lantern', 16, GOLD)), S(1000, ...LI('lantern2', AMBER, 10, 2600, 8)), S(1300, ...RF(.6))]) },
  '扫雪烹泉': { view: 'fortune', caption: '扫开阶雪，汲泉煮一壶清茶', dur: 4500, steps: st([
    S(100, ...RF(.8, 'front')), S(400, ...RF(.5)), S(650, ...SM(2.2, 2800)), S(900, ...DR(8)), S(1100, ...L('L', .7)), S(1300, ...DU('pav', 8, JADE))]) },
  '雪落无声': { view: 'fortune', caption: '雪落无声，推门忽见一庭白', dur: 4400, steps: st([
    S(100, ...RF(.45)), S(520, ...RF(.45, 'front')), S(900, ...DU('pav', 10, WHITE)), S(1300, ...RI('A', 1, .018))]) },
  '溪云初起': { view: 'bridge', caption: '溪云初起，一线金波破晓天', dur: 4700, steps: st([
    S(150, ...LI('bridge', AMBER, 12, 3000, 11)), S(300, ...RI('A', 4, .032)), S(650, ...RI('C', 2, .026)), S(900, ...KO('feed', .4, 'A')),
    S(1200, ...DU('bridge', 18, GOLD)), S(1600, ...RF(.4))]) },
  '梅影横窗': { view: 'fortune', caption: '梅影横窗，暗香不用人争看', dur: 4400, steps: st([
    S(150, ...L('L', .8)), S(400, ...DR(8)), S(700, ...DU('pav', 10, ROSE)), S(1000, ...RF(.4, 'front')), S(1300, ...LI('pav', AMBER, 6, 2200, 5))]) },
  '檐下风铃': { view: 'fortune', caption: '檐铃三响，烦绪随风散尽时', dur: 4300, steps: st([
    S(100, ...SO('chime', 1)), S(520, ...SO('chime', .7)), S(920, ...SO('chime', .5)), S(150, ...DR(10)), S(260, ...BI('scatter', 'pav')), S(400, ...RF(.4, 'front')), S(800, ...DU('pav', 6, WHITE))]) },
  '古塔铃风': { view: 'pagoda', caption: '古塔铃风，一响清音万里晴', dur: 4800, steps: st([
    S(100, ...SO('bell', .8)), S(260, ...SO('chime', .8)), S(450, ...CL('pagoda', 1)), S(750, ...DU('pagoda', 24, GOLD)),
    S(1000, ...LI('pagodaTop', GOLD, 22, 3400, 14)), S(1400, ...CL('pagoda', .6))]) },
  '曲径通幽': { view: 'stroll', caption: '曲径通幽，转过山腰又是春', dur: 4500, steps: st([
    S(150, ...CL('path', .9)), S(500, ...RF(.5)), S(800, ...DU('path', 14, JADE)), S(1100, ...L('both', .55)), S(1400, ...RI('B', 1, .018))]) },
  '桥头等雪': { view: 'bridge', caption: '桥头等雪，一路有灯为君留', dur: 4400, steps: st([
    S(150, ...CL('bridge', .8)), S(550, ...RI('C', 2, .026)), S(850, ...KO('rise', .4, 'A')), S(1100, ...LI('bridge', WARM, 9, 2400, 8)), S(1400, ...DU('bridge', 10, WHITE))]) },
  '雪压疏枝': { view: 'maple', caption: '雪重枝低，待风来，且低头', dur: 4300, steps: st([
    S(150, ...CL('maple', 1.4)), S(240, ...BI('scatter', 'maple')), S(420, ...CL('maple', 1)), S(700, ...CL('pine', .9)), S(1000, ...DU('maple', 8, WHITE))]) },
  '木鱼一声': { view: 'fortune', caption: '木鱼一声，尘心自定路非遥', dur: 4600, steps: st([
    S(100, ...SO('wood', 1)), S(320, ...SO('wood', .6)), S(500, ...SM(1.8, 2600)), S(800, ...RF(.5, 'front')), S(1000, ...L('both', .6)), S(1200, ...DU('pav', 12, GOLD))]) },
  '山门迎客': { view: 'temple', caption: '山门不掩，一襟风雪入松来', dur: 4800, steps: st([
    S(150, ...CL('temple', 1)), S(450, ...LI('gate', WARM, 16, 3000, 12)), S(750, ...DU('temple', 22, GOLD)), S(700, ...BI('sing', 3)), S(1100, ...SO('bell', .85)), S(1400, ...RF(.6))]) },
  '石径微霜': { view: 'stroll', caption: '霜沾石径，慢一步稳到山门', dur: 4200, steps: st([
    S(150, ...CL('path', .5)), S(500, ...RF(.35, 'front')), S(800, ...DU('path', 8, WHITE)), S(1100, ...L('R', .5))]) },
  '雪窗夜读': { view: 'fortune', caption: '雪窗夜读，字里春风已暗生', dur: 4400, steps: st([
    S(150, ...L('L', .85)), S(400, ...LI('pav', WARM, 8, 3000, 6)), S(600, ...RF(.35, 'front')), S(900, ...DU('pav', 8, AMBER)), S(1200, ...DR(6))]) },
  '雪满空山': { view: 'main', caption: '雪满空山，一庭清寂养精神', dur: 5200, steps: st([
    S(100, ...RF(1)), S(260, ...RF(.8)), S(450, ...CL('temple', .9)), S(650, ...CL('bridge', .8)), S(900, ...DU('pav', 26, GOLD)),
    S(1100, ...DU('temple', 20, WHITE)), S(1400, ...KO('scatter', .45)), S(1700, ...RI('A', 3, .03))]) },
  '枫叶题诗': { view: 'maple', caption: '拾叶题诗，凭流水寄相思', dur: 4500, steps: st([
    S(150, ...CL('maple', .9)), S(400, ...RI('B', 3, .028)), S(520, ...BI('scatter', 'maple')), S(750, ...DU('maple', 16, ROSE)), S(1000, ...DU('poolB', 8, AMBER)), S(1300, ...KO('trail', .4, 'B'))]) },
  '红枫晚照': { view: 'maple', caption: '霜枫似火，丹心犹照万山红', dur: 4900, steps: st([
    S(100, ...LI('maple', AMBER, 20, 3600, 12)), S(250, ...CL('maple', 1.1)), S(340, ...BI('scatter', 'maple')), S(550, ...DU('maple', 28, ROSE)), S(850, ...DU('maple', 16, GOLD)), S(1200, ...SO('bell', .7)), S(1400, ...RF(.7))]) },
  '水面浮灯': { view: 'bridge', caption: '一灯入水，影逐微波慢慢行', dur: 4600, steps: st([
    S(150, ...LI('poolA', WARM, 10, 3200, 7)), S(250, ...RI('A', 4, .03)), S(600, ...KO('gather', .45, 'A')), S(900, ...DU('poolA', 14, AMBER)), S(1300, ...RI('A', 3, .024))]) },
  '小桥流水': { view: 'bridge', caption: '小桥流水，原来身在画中栖', dur: 4300, steps: st([
    S(100, ...RI('C', 3, .026)), S(400, ...RI('A', 2, .024)), S(700, ...KO('trail', .4, 'A')), S(1000, ...DU('bridge', 8, JADE)), S(1300, ...LI('bridge', AMBER, 7, 2400, 7))]) },
  '山门扫雪': { view: 'temple', caption: '扫阶亦扫心，雪尽日初温', dur: 4700, steps: st([
    S(100, ...CL('temple', 1)), S(320, ...CL('temple', .7)), S(600, ...RF(.7)), S(900, ...LI('gate', AMBER, 12, 2800, 11)), S(1200, ...DU('temple', 12, WHITE)), S(1500, ...SO('bell', .6))]) },
  '塔影摇金': { view: 'pagoda', caption: '金轮出云，十载寒窗塔影金', dur: 5200, steps: st([
    S(100, ...SO('bell', 1)), S(150, ...LI('pagodaTop', GOLD, 26, 3800, 16)), S(350, ...CL('pagoda', 1.1)), S(650, ...DU('pagoda', 34, GOLD)),
    S(1000, ...DU('pagoda', 20, AMBER)), S(1300, ...CL('pagoda', .7)), S(1500, ...RI('A', 2, .024))]) },
  '雾锁溪桥': { view: 'bridge', caption: '雾锁溪桥，且候云开自有桥', dur: 4200, steps: st([
    S(200, ...RI('A', 2, .022)), S(600, ...KO('scatter', .28)), S(1000, ...RI('C', 2, .02)), S(1400, ...DU('bridge', 6, WHITE))]) },
  '石上清泉': { view: 'bridge', caption: '清泉石上，细水长流到汀洲', dur: 4700, steps: st([
    S(150, ...RI('A', 4, .032)), S(500, ...RI('C', 3, .03)), S(850, ...RI('B', 2, .026)), S(1100, ...KO('feed', .45, 'A')), S(1400, ...DU('poolA', 14, JADE)), S(1600, ...SO('drip', .8))]) },
  '长明灯下': { view: 'fortune', caption: '长明灯下，添油一盏照人一步', dur: 4600, steps: st([
    S(150, ...L('L', .9)), S(550, ...L('R', .9)), S(900, ...DU('pav', 14, GOLD)), S(1200, ...SM(1.6, 2400)), S(1500, ...RF(.5, 'front'))]) },
  '檐角星垂': { view: 'fortune', caption: '檐角星垂，仰首银河入眼明', dur: 4400, steps: st([
    S(150, ...RF(.3)), S(500, ...DU('pav', 10, COOL)), S(800, ...L('R', .6)), S(1100, ...DU('pav', 14, GOLD)), S(1400, ...SO('chime', .5))]) },
  '虹桥渡月': { view: 'bridge', caption: '明月浮桥，清辉渡水照归人', dur: 5200, steps: st([
    S(100, ...LI('bridge', COOL, 18, 3800, 12)), S(300, ...RI('A', 4, .032)), S(700, ...KO('scatter', .5)), S(1000, ...DU('bridge', 26, GOLD)),
    S(1300, ...DU('poolA', 14, WHITE)), S(1600, ...RF(.6))]) },
  '待月西厢': { view: 'fortune', caption: '西厢待月，圆时自会照归程', dur: 4300, steps: st([
    S(200, ...L('R', .75)), S(500, ...RF(.35, 'front')), S(800, ...DU('pav', 10, AMBER)), S(1100, ...LI('pav', COOL, 6, 2600, 6))]) },
  '添灯续火': { view: 'fortune', caption: '添灯续火，微光接力照行人', dur: 4600, steps: st([
    S(100, ...L('L', .85)), S(420, ...L('R', .85)), S(760, ...L('both', .8)), S(1000, ...SM(1.6, 2400)), S(1200, ...RF(.6, 'front')), S(1400, ...DU('pav', 12, GOLD))]) },
  '孤灯听雪': { view: 'fortune', caption: '孤灯听雪，心中自留一分春', dur: 4200, steps: st([
    S(200, ...L('L', .55)), S(600, ...RF(.3, 'front')), S(900, ...DR(8)), S(1300, ...DU('pav', 4, AMBER))]) },
  '冷月照溪': { view: 'bridge', caption: '冷月照溪，波心碎过还会圆', dur: 4500, steps: st([
    S(150, ...LI('poolC', COOL, 12, 3200, 10)), S(300, ...RI('C', 2, .026)), S(800, ...RI('A', 2, .022)), S(1200, ...DU('poolC', 10, COOL)), S(1500, ...KO('rise', .35, 'C'))]) },
  '云掩重山': { view: 'overview', caption: '云掩重山，守到云开月自圆', dur: 4200, steps: st([
    S(200, ...RF(.5)), S(600, ...CL('temple', .5)), S(1000, ...RI('A', 1, .018)), S(1300, ...DU('pav', 5, WHITE))]) },
  '香云盖顶': { view: 'show', caption: '香云盖顶，钟鼓齐鸣瑞气生', dur: 5600, steps: st([
    S(100, ...SM(3.2, 3600)), S(150, ...SO('bell', 1)), S(300, ...L('L', 1)), S(650, ...L('R', 1)), S(950, ...L('both', .95)),
    S(1000, ...RF(1.1)), S(1000, ...BI('sing', 3)), S(1300, ...DU('pav', 34, GOLD)), S(1500, ...BI('alight', 'pav')), S(1700, ...RF(.9)), S(1900, ...L('both', .8)), S(2200, ...DU('temple', 22, GOLD)),
    S(2400, ...KO('scatter', .7)), S(2600, ...DU('pav', 24, AMBER)), S(2800, ...CL('temple', .9))]) },
  '客行未归': { view: 'fortune', caption: '残雪封阶，留灯一盏待归人', dur: 4300, steps: st([
    S(200, ...RF(.5, 'front')), S(500, ...RF(.35)), S(800, ...L('R', .65)), S(1100, ...DR(8)), S(1400, ...DU('pav', 6, AMBER))]) },

  // ----- NO.63–64 · 隐藏特签 -----
  '初雪叩门': { view: 'show', caption: '初雪叩门，旧尘皆白，步步新', dur: 5400, steps: st([
    S(100, ...RF(.9)), S(420, ...RF(.7)), S(800, ...L('both', .85)), S(900, ...DU('pav', 30, WHITE)),
    S(1200, ...DU('pav', 18, GOLD)), S(1300, ...BI('sing', 3)), S(1500, ...DR(14)), S(1800, ...RF(.6, 'front')), S(1900, ...BI('alight', 'pav')), S(2100, ...RI('A', 3, .028)), S(2400, ...KO('rise', .45, 'A'))]) },
  '除夕守岁': { view: 'show', caption: '除夕守岁，红灯映雪，一岁将除', dur: 5800, steps: st([
    S(100, ...L('L', 1)), S(380, ...L('R', 1)), S(700, ...L('both', .95)), S(900, ...SO('bell', 1)), S(1100, ...RF(1)),
    S(1300, ...DU('pav', 34, GOLD)), S(1600, ...L('L', .9)), S(1850, ...L('R', .9)), S(1900, ...BI('alight', 'pav')), S(2100, ...L('both', .9)), S(2150, ...BI('sing', 3)),
    S(2300, ...DU('pav', 28, ROSE)), S(2600, ...SM(2.6, 3000)), S(2800, ...RF(.8)), S(3000, ...DU('pav', 24, GOLD)), S(3300, ...SO('wood', .8))]) }
};

// radial soft sprite texture for halos
const makeRadial = () => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.28, 'rgba(255,255,255,.62)'); g.addColorStop(.62, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};

export function createSignFX({ scene, pavilion, waterSystem, koiSchool, snowInteract, getAltar, getBirds }) {
  const P = pavilion.group;
  const DUST_N = 280, DRIP_N = 110, LIGHT_N = 3;

  const _v = new THREE.Vector3();
  const toWorld = (x, y, z) => P.localToWorld(new THREE.Vector3(x, y, z));
  const ROOF_LOCAL = [[-1.72, 2.86, 1.72], [1.72, 2.86, 1.72], [-1.72, 2.86, -1.72], [1.72, 2.86, -1.72], [0, 3.36, 0.15]];
  const SIGN_LOCAL = [[1.02, 1.62, 2.40], [1.05, 1.28, 2.46]];

  // ------------------------------------------------------------- dust layer --
  const dGeo = new THREE.BufferGeometry();
  const dPos = new Float32Array(DUST_N * 3), dAlpha = new Float32Array(DUST_N), dSize = new Float32Array(DUST_N), dCol = new Float32Array(DUST_N * 3);
  const dVel = new Float32Array(DUST_N * 3), dLife = new Float32Array(DUST_N), dMax = new Float32Array(DUST_N), dTw = new Float32Array(DUST_N);
  for (let i = 0; i < DUST_N; i++) dPos[i * 3 + 1] = -999;
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dAlpha, 1));
  dGeo.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1));
  dGeo.setAttribute('aColor', new THREE.BufferAttribute(dCol, 3));
  const dMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uScale: { value: 900 }, uDpr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float aAlpha; attribute float aSize; attribute vec3 aColor; varying float vA; varying vec3 vC; uniform float uScale, uDpr;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uDpr * uScale / max(0.5, -mv.z), 1.5, 60.0); gl_Position = projectionMatrix * mv; vA = aAlpha; vC = aColor; }`,
    fragmentShader: `varying float vA; varying vec3 vC;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); float core = smoothstep(.5, .0, d); float a = core * core * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * (0.85 + 0.35 * core), a); }`
  });
  const dust = new THREE.Points(dGeo, dMat); dust.frustumCulled = false; dust.renderOrder = 8; scene.add(dust);
  let dCur = 0, dAlive = 0;
  const _c = new THREE.Color();
  function spawnDust(center, count, colorHex, opt = {}) {
    _c.setHex(colorHex);
    const r = opt.r ?? 1.9, h = opt.h ?? 2.3;
    dMat.uniforms.uScale.value = opt.scale ?? 900;
    for (let n = 0; n < count; n++) {
      const i = dCur; dCur = (dCur + 1) % DUST_N;
      const a = Math.random() * Math.PI * 2, rr = Math.pow(Math.random(), .65) * r;
      dPos[i * 3] = center[0] + Math.cos(a) * rr;
      dPos[i * 3 + 1] = center[1] + (Math.random() - .35) * h;
      dPos[i * 3 + 2] = center[2] + Math.sin(a) * rr * .8;
      dVel[i * 3] = (Math.random() - .5) * .16 + .04;
      dVel[i * 3 + 1] = -(0.06 + Math.random() * .17) * (opt.fall ?? 1);
      dVel[i * 3 + 2] = (Math.random() - .5) * .12;
      dMax[i] = 2.2 + Math.random() * 2.2; dLife[i] = dMax[i];
      dSize[i] = (0.022 + Math.random() * 0.034) * (opt.size ?? 1);
      dTw[i] = Math.random() * 6.28;
      dCol[i * 3] = _c.r; dCol[i * 3 + 1] = _c.g; dCol[i * 3 + 2] = _c.b;
      dAlpha[i] = 0;
    }
    dAlive = Math.min(DUST_N, dAlive + count);
  }
  function updateDust(dt, t) {
    if (dAlive <= 0) return;
    let any = 0;
    for (let i = 0; i < DUST_N; i++) {
      if (dLife[i] <= 0) continue;
      dLife[i] -= dt;
      if (dLife[i] <= 0) { dAlpha[i] = 0; dPos[i * 3 + 1] = -999; continue; }
      any++;
      const k = dLife[i] / dMax[i];
      dPos[i * 3] += (dVel[i * 3] + Math.sin(t * 1.6 + dTw[i]) * .07) * dt;
      dPos[i * 3 + 1] += dVel[i * 3 + 1] * dt;
      dPos[i * 3 + 2] += (dVel[i * 3 + 2] + Math.cos(t * 1.3 + dTw[i] * 1.4) * .06) * dt;
      dAlpha[i] = Math.min(1, k * 3.2) * Math.pow(k, .75) * (0.72 + 0.28 * Math.sin(t * 7 + dTw[i] * 3));
    }
    dAlive = any; dust.visible = any > 0;
    if (any) { dGeo.attributes.position.needsUpdate = true; dGeo.attributes.aAlpha.needsUpdate = true; dGeo.attributes.aSize.needsUpdate = true; dGeo.attributes.aColor.needsUpdate = true; }
  }

  // -------------------------------------------------------------- drip layer --
  const rGeo = new THREE.BufferGeometry();
  const rPos = new Float32Array(DRIP_N * 3), rAlpha = new Float32Array(DRIP_N), rSize = new Float32Array(DRIP_N);
  const rVel = new Float32Array(DRIP_N), rGnd = new Float32Array(DRIP_N);
  for (let i = 0; i < DRIP_N; i++) rPos[i * 3 + 1] = -999;
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rGeo.setAttribute('aAlpha', new THREE.BufferAttribute(rAlpha, 1));
  rGeo.setAttribute('aSize', new THREE.BufferAttribute(rSize, 1));
  const rMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uColor: { value: new THREE.Color(0xd6ecff) }, uScale: { value: 620 }, uDpr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: `attribute float aAlpha; attribute float aSize; varying float vA; uniform float uScale, uDpr;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uDpr * uScale / max(0.4, -mv.z), 1.5, 22.0); gl_Position = projectionMatrix * mv; vA = aAlpha; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); float a = smoothstep(.5, .12, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uColor, a); }`
  });
  const drips = new THREE.Points(rGeo, rMat); drips.frustumCulled = false; drips.renderOrder = 6; scene.add(drips);
  let rCur = 0, rAlive = 0;
  const GND_Y = pavilion.position.y + 0.34;
  function spawnDrip(signToo = true) {
    const i = rCur; rCur = (rCur + 1) % DRIP_N;
    if (Math.random() < .72 || !signToo) {
      const side = Math.floor(Math.random() * 4), along = (Math.random() * 2 - 1) * 1.72;
      if (side === 0) _v.set(along, 2.72, 1.86); else if (side === 1) _v.set(along, 2.72, -1.86);
      else if (side === 2) _v.set(1.86, 2.72, along); else _v.set(-1.86, 2.72, along);
      _v.applyMatrix4(P.matrixWorld);
    } else {
      const s = SIGN_LOCAL[Math.random() < .5 ? 0 : 1];
      _v.set(s[0] + (Math.random() - .5) * .22, s[1], s[2] + (Math.random() - .5) * .05); _v.applyMatrix4(P.matrixWorld);
    }
    rPos[i * 3] = _v.x; rPos[i * 3 + 1] = _v.y; rPos[i * 3 + 2] = _v.z;
    rVel[i] = -0.15 - Math.random() * .25;
    rGnd[i] = GND_Y + (Math.random() < .2 ? 0.12 : 0);
    rSize[i] = 0.038 + Math.random() * 0.030;
    rAlpha[i] = 0.92;
    rAlive = Math.min(DRIP_N, rAlive + 1);
  }
  function updateDrips(dt) {
    if (rAlive <= 0) return;
    let any = 0;
    for (let i = 0; i < DRIP_N; i++) {
      if (rAlpha[i] <= 0) continue;
      rVel[i] -= 4.2 * dt;
      rPos[i * 3 + 1] += rVel[i] * dt;
      if (rPos[i * 3 + 1] <= rGnd[i]) {
        if (Math.random() < .45 && snowInteract) snowInteract.burst(rPos[i * 3], rGnd[i] + .02, rPos[i * 3 + 2], 2, { radius: .07, up: .04, speed: .16, lift: .16, life: .55, size: .04 });
        rAlpha[i] = 0; rPos[i * 3 + 1] = -999; continue;
      }
      any++;
    }
    rAlive = any; drips.visible = any > 0;
    if (any) { rGeo.attributes.position.needsUpdate = true; rGeo.attributes.aAlpha.needsUpdate = true; rGeo.attributes.aSize.needsUpdate = true; }
  }

  // ------------------------------------------------------- lights & halos ----
  const haloRadial = makeRadial();
  const lights = [];
  for (let i = 0; i < LIGHT_N; i++) {
    const light = new THREE.PointLight(0xffffff, 0, 12, 1.8); light.visible = false; scene.add(light);
    const sm = new THREE.SpriteMaterial({ map: haloRadial, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const sp = new THREE.Sprite(sm); sp.visible = false; sp.renderOrder = 4; scene.add(sp);
    lights.push({ light, sp, sm, age: 0, dur: 0, power: 0, size: 6, on: false });
  }
  function triggerLight(where, color, power, dur, radius) {
    const pos = LIGHT_AT[where] || where; if (!pos) return;
    let L0 = lights.find(l => !l.on) || lights.reduce((a, b) => (a.age / a.dur > b.age / b.dur ? a : b));
    L0.on = true; L0.age = 0; L0.dur = dur / 1000; L0.power = power; L0.size = Math.max(3.2, radius * 0.72);
    L0.light.position.set(pos[0], pos[1], pos[2]); L0.light.color.setHex(color); L0.light.distance = radius * 2.4; L0.light.intensity = 0;
    L0.sp.position.set(pos[0], pos[1], pos[2]); L0.sp.scale.setScalar(L0.size); L0.sm.color.setHex(color); L0.sm.opacity = 0;
    L0.light.visible = true; L0.sp.visible = true;
  }
  function updateLights(dt) {
    for (const L0 of lights) {
      if (!L0.on) continue;
      L0.age += dt;
      const k = Math.min(1, L0.age / L0.dur), bell = Math.pow(Math.sin(Math.PI * k), 0.75);
      L0.light.intensity = L0.power * bell;
      L0.sm.opacity = 0.34 * bell;
      L0.sp.scale.setScalar(L0.size * (0.82 + 0.26 * bell));
      if (k >= 1) { L0.on = false; L0.light.visible = false; L0.sp.visible = false; L0.light.intensity = 0; L0.sm.opacity = 0; }
    }
  }

  // ------------------------------------------------------------- audio synth --
  let actx = null;
  function ac() { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; if (!actx) actx = new AC(); if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } }
  function partials(base, parts, gain = 1) {
    const c = ac(); if (!c) return; const now = c.currentTime + 0.02;
    for (const [ratio, amp, dur] of parts) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = base * ratio * (1 + (Math.random() - .5) * .004);
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(amp * gain, now + 0.014); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + dur + 0.05);
    }
  }
  function noiseBurst(freq, q, gain, dur) {
    const c = ac(); if (!c) return; const now = c.currentTime + 0.02;
    const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = c.createBufferSource(); s.buffer = buf; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(now);
  }
  function playSound(kind, gain = 1) {
    if (kind === 'bell') {
      partials(98, [[1, .17, 3.4], [2.02, .09, 2.8], [2.76, .055, 2.0], [4.1, .028, 1.2], [5.43, .014, .8]], gain);
      noiseBurst(1400, 2.4, .035 * gain, .06);
    } else if (kind === 'chime') {
      partials(880, [[1, .075, 1.5], [2.0, .032, .95], [3.01, .014, .55]], gain);
    } else if (kind === 'wood') {
      partials(430, [[1, .1, .14], [1.62, .03, .08]], gain);
      noiseBurst(900, 2.0, .05 * gain, .04);
    } else if (kind === 'drip') {
      partials(1320, [[1, .055, .09], [2.4, .02, .05]], gain);
    }
  }

  // ------------------------------------------------------------- primitives --
  function roofWave(k = 1, which = 'all') {
    if (!snowInteract) return;
    const idx = which === 'front' ? [0, 1] : which === 'back' ? [2, 3] : which === 'top' ? [4] : which === 'sign' ? [] : [0, 1, 2, 3, 4];
    for (const i of idx) {
      const p = toWorld(...ROOF_LOCAL[i]);
      snowInteract.burst(p.x, p.y, p.z, Math.round(8 + 12 * k), { radius: .42, up: .22, speed: .30 * (.7 + .3 * k), lift: .36, life: 2.3, size: .085, windX: .12, windZ: .08, power: k });
    }
    if (which === 'sign' || which === 'all') for (const s of SIGN_LOCAL) {
      const p = toWorld(...s);
      snowInteract.burst(p.x, p.y, p.z, Math.round(5 + 5 * k), { radius: .20, up: .10, speed: .22, lift: .24, life: 1.6, size: .06, windX: .10, windZ: .06, power: k });
    }
  }
  function cluster(name, k = 1) {
    if (!snowInteract) return;
    for (const [x, y, z, r] of (CLUSTERS[name] || [])) {
      snowInteract.burst(x, y, z, Math.round(8 + 11 * k), { radius: r, up: .32, speed: .34, lift: .28, life: 2.4, size: .095, windX: .14, windZ: .08, power: k });
    }
  }
  function dustBurst(where, n, color) {
    const c = DUST_AT[where] || LIGHT_AT[where] || where;
    if (c) spawnDust(c, n, color, { r: where === 'pav' ? 2.0 : where.startsWith('pool') ? 1.2 : 2.0, h: 2.4 });
  }
  function ripples(pool, n, s) {
    const P0 = POOLS[pool] || POOLS.A;
    for (let i = 0; i < n; i++) {
      const dx = (Math.random() - .5) * 1.5, dz = (Math.random() - .5) * .9;
      setTimeout(() => { if (active && waterSystem && waterSystem.rippleAt) waterSystem.rippleAt(P0.x + dx, P0.z + dz, s * (i === 0 ? 1 : .8), .26 + i * .03, i === 0 && s >= .028); }, i * 170);
    }
  }
  function koiAct(mode, p, pool) {
    const P0 = POOLS[pool] || POOLS.A;
    if (mode === 'scatter' && koiSchool) koiSchool.celebrate(p);
    else if (mode === 'feed' && koiSchool) koiSchool.feed(P0.x, P0.z);
    else if (mode === 'gather' && koiSchool) {
      koiSchool.trail(P0.x, P0.z);
      if (waterSystem) waterSystem.rippleAt(P0.x, P0.z, .022, .24, false);
      setTimeout(() => { if (active) koiSchool.trail(P0.x + .3, P0.z - .2); }, 420);
    } else if (mode === 'rise' && koiSchool) koiSchool.snowDot(P0.x, P0.z);
    else if (mode === 'trail' && koiSchool) koiSchool.trail(P0.x, P0.z);
  }
  function prim(act, args) {
    switch (act) {
      case 'lantern': if (pavilion.lanternPulse) pavilion.lanternPulse(args[0], args[1]); break;
      case 'roof': roofWave(args[0], args[1]); break;
      case 'cluster': cluster(args[0], args[1]); break;
      case 'dust': dustBurst(args[0], args[1], args[2]); break;
      case 'ripple': ripples(args[0], args[1], args[2]); break;
      case 'koi': koiAct(args[0], args[1], args[2]); break;
      case 'light': triggerLight(args[0], args[1], args[2], args[3], args[4]); break;
      case 'drip': for (let i = 0; i < args[0]; i++) setTimeout(() => { if (active) spawnDrip(true); }, i * 110 / (args[1] || 1)); break;
      case 'smoke': { const al = getAltar && getAltar(); if (al && al.fxSmoke) al.fxSmoke(args[0], args[1]); break; }
      case 'sound': playSound(args[0], args[1]); break;
      case 'birds': { const b = getBirds && getBirds(); if (b && b.signAction) b.signAction(args[0], args[1]); break; }
      default: break;
    }
  }

  // ------------------------------------------------------------ run / stop ---
  let active = false, timers = [], cur = null;
  const FALLBACK = { view: 'fortune', caption: '', dur: 4300, steps: st([S(150, ...RF(.6)), S(600, ...DU('pav', 10, GOLD))]) };
  function program(sign) {
    if (!sign) return FALLBACK;
    const p = PROGRAMS[sign.title];
    return p ? { ...p, title: sign.title } : { ...FALLBACK, caption: sign.poem ? sign.poem[0] : '', title: sign.title };
  }
  function stop() {
    active = false; timers.forEach(clearTimeout); timers = []; cur = null;
  }
  function run(sign) {
    stop();
    const prog = program(sign); cur = prog; active = true;
    for (const [t, act, ...args] of prog.steps) {
      timers.push(setTimeout(() => { if (active) prim(act, args); }, t));
    }
    // safety: effects keep drifting after the show ends, but the programme stops accepting new steps
    timers.push(setTimeout(() => { if (cur === prog) { active = false; cur = null; } }, (prog.dur || 4500) + 400));
    return prog;
  }
  function update(dt, t) {
    updateDust(dt, t); updateDrips(dt); updateLights(dt);
  }
  // QA: how many effects are live right now
  function debugState() {
    return { active, cur: cur && cur.title, dust: dAlive, drips: rAlive, lights: lights.filter(l => l.on).length, timers: timers.length };
  }
  // QA: fire every step of a programme immediately (no timeline) to prove all 64 choreographies
  // reference valid landmarks / pools / actions. Returns any errors instead of throwing.
  function dryRun(sign) {
    const prog = program(sign); const errors = []; let n = 0;
    for (const [t, act, ...args] of prog.steps) { try { prim(act, args); n++; } catch (e) { errors.push(act + ':' + (e && e.message || e)); } }
    stop();
    return { title: sign.title, view: prog.view, acts: n, errors, cap: prog.caption, dur: prog.dur };
  }
  return { program, run, stop, update, dryRun, debugState, PROGRAMS, get current() { return cur; }, get active() { return active; } };
}
