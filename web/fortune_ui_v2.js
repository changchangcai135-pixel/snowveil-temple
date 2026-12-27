// ---------------------------------------------------------------------------
// 求签 UI — v7 「雪隐档案」 design system, paired with the physical 3D 签筒.
//   Design language (after Hypergryph / Arknights terminal-dossier graphics, plus
//   Persona-style cut blocks and HSR gold hairlines, fused with temple paper):
//     · one colour one job — gold = structure, tier accent = 签等 only, vermilion = seal
//     · hard geometry: zero radius, notched corners, registration crosses, rulers
//     · heavy display serif titles vs. wide-tracked uppercase Latin micro-type
//     · oversized index numerals as texture; halftone + 45° hatch only on "locked" states
//   Views: ritual HUD bar · 签文卡 dossier · 藏签册 ledger (filters + tier index) · share poster
// ---------------------------------------------------------------------------
import { FORTUNES, TIERS, TIER_ORDER, TOTAL_FORTUNES, drawFortune, dailyFortune, getFortune, dateKey, winterSeason } from './fortune_data.js';

const STORE_KEY = 'snowveil_fortune_v1';
const pad2 = n => String(n).padStart(2, '0');
const TIER_VIS = {
  ss: { rank: '01', en: 'SUPREME' },
  dj: { rank: '02', en: 'GREAT' },
  ji: { rank: '03', en: 'AUSPICIOUS' },
  xj: { rank: '04', en: 'MINOR' },
  ping: { rank: '05', en: 'STILL' },
  sp: { rank: '00', en: 'SPECIAL' }
};
const TIER_HEX = {
  ss: ['#e3b24c', '#1a1306'], dj: ['#e2703a', '#1d0d05'], ji: ['#48a07b', '#06140e'],
  xj: ['#6094cc', '#07111b'], ping: ['#98a0a8', '#0e1114'], sp: ['#e8d7ae', '#221a0c']
};

const CSS = `
.ft-stage{position:fixed;inset:0;z-index:62;display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;visibility:hidden;transition:opacity .28s ease,visibility .28s;font-family:"Microsoft YaHei","PingFang SC",sans-serif;-webkit-tap-highlight-color:transparent}
.ft-stage.open{opacity:1;visibility:visible}
.ft-scrim{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 26%,rgba(10,14,21,.62),rgba(4,6,10,.93));backdrop-filter:blur(10px) saturate(.85);-webkit-backdrop-filter:blur(10px) saturate(.85)}
.ft-panel{position:relative;z-index:3;width:min(468px,100%);max-height:calc(100vh - 30px);max-height:calc(100dvh - 30px);overflow-y:auto;overflow-x:hidden;scrollbar-width:none;padding:2px;color:#efe7da}
.ft-panel::-webkit-scrollbar{display:none}
.ft-stage[data-view="book"] .ft-panel{width:min(920px,100%)}
.ft-close{position:absolute;right:0;top:0;z-index:8;width:36px;height:36px;border:0;border-left:1px solid rgba(217,178,115,.35);background:rgba(10,13,19,.92);color:#efe4cf;font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:.18s}
.ft-close:hover{background:#d9b273;color:#11151c}
.ft-view{display:none;flex-direction:column;align-items:center;width:100%}
.ft-view.on{display:flex}
.ft-view.on.turn-next{animation:ftTurnNext .52s cubic-bezier(.2,.8,.22,1) both;transform-origin:right center}
.ft-view.on.turn-prev{animation:ftTurnPrev .52s cubic-bezier(.2,.8,.22,1) both;transform-origin:left center}
@keyframes ftTurnNext{0%{opacity:0;transform:perspective(1500px) rotateY(-36deg) translateX(56px) scale(.97)}100%{opacity:1;transform:none}}
@keyframes ftTurnPrev{0%{opacity:0;transform:perspective(1500px) rotateY(36deg) translateX(-56px) scale(.97)}100%{opacity:1;transform:none}}
@keyframes ftLayerIn{0%{opacity:0;transform:translate3d(0,14px,var(--z,0px))}100%{opacity:1;transform:translate3d(0,0,var(--z,0px))}}
@keyframes ftRise{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes ftCardIn{from{opacity:0;transform:translateY(24px) scale(.975)}to{opacity:1;transform:none}}
@keyframes ftScan{0%{transform:translate3d(0,-10%,8px);opacity:0}12%{opacity:1}100%{transform:translate3d(0,1050%,8px);opacity:0}}
/* ====================== 签文卡 · DOSSIER ====================== */
.ft-paper{position:relative;width:100%;color:#1f1811;perspective:1500px;perspective-origin:50% 42%}
.ft-card3d{position:relative;width:100%;transform-style:preserve-3d;transform-origin:8% 50%;animation:ftCardFlip .84s cubic-bezier(.2,.84,.22,1) both;will-change:transform}
.ft-card3d.ready{animation:none;transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .55s cubic-bezier(.2,.8,.25,1)}
.ft-card3d.ready.tilting{transition:transform .12s linear}
.ft-card3d.ready.auto{animation:ftFloat 9s ease-in-out infinite}
@keyframes ftCardFlip{0%{transform:translate3d(46px,18px,-90px) rotateY(-68deg) rotateX(6deg)}100%{transform:none}}
@keyframes ftFloat{0%,100%{transform:rotateX(1.3deg) rotateY(-3deg)}50%{transform:rotateX(-1.6deg) rotateY(3deg)}}
.ft-shadow{position:absolute;left:4%;right:4%;top:7%;bottom:2%;background:rgba(0,0,0,.66);filter:blur(26px);transform:translateZ(-46px);pointer-events:none}
.ft-paper-bg{position:absolute;inset:0;transform:translateZ(0);pointer-events:none;
  background:
    radial-gradient(120% 70% at 12% 0%,rgba(255,255,255,.6),transparent 55%),
    radial-gradient(90% 60% at 100% 100%,rgba(150,122,84,.2),transparent 62%),
    repeating-linear-gradient(0deg,rgba(120,96,64,.04) 0 1px,transparent 1px 4px),
    linear-gradient(158deg,#f4edde 0%,#ebe1cf 54%,#e1d5bf 100%);
  clip-path:polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%)}
.ft-paper-bg:after{content:"";position:absolute;left:0;bottom:0;width:150px;height:120px;pointer-events:none;opacity:.5;
  background:radial-gradient(rgba(56,40,24,.34) 1.15px,transparent 1.3px) 0 0/6px 6px;
  -webkit-mask-image:linear-gradient(45deg,#000,transparent 72%);mask-image:linear-gradient(45deg,#000,transparent 72%)}
.ft-rail{position:relative;display:flex;justify-content:space-between;align-items:center;gap:10px;height:38px;padding:0 46px 0 18px;transform:translateZ(10px);color:#a8a090;
  background:linear-gradient(90deg,#0a0e14,#151b25 58%,#0b1016);color:#a8a090;font-size:9px;letter-spacing:.2em;white-space:nowrap}
.ft-rail:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--tc)}
.ft-rail:after{content:"";position:absolute;left:0;bottom:0;height:2px;width:100%;background:linear-gradient(90deg,var(--tc) 0 80px,#b08c58 80px 100%)}
.ft-rail-brand{display:flex;align-items:center;gap:7px}
.ft-rail-mark{font-family:"SimSun","Songti SC",serif;font-weight:700;font-size:13px;letter-spacing:.26em;color:#f4ead6}
.ft-rail-slash{color:#c99c5e;font-family:Georgia,serif}
.ft-rail-en{font:9.5px Georgia,"Times New Roman",serif;letter-spacing:.24em;color:#c99c5e}
.ft-rail-id{display:flex;align-items:center;gap:8px;font:10px Georgia,serif;color:#8f95a0;letter-spacing:.14em}
.ft-rail-id i{width:16px;height:1px;background:rgba(201,156,94,.65)}
.ft-rail-id b{font-weight:400;color:#f3e4c8;letter-spacing:.12em}
.ft-sheet{position:relative;padding:20px 22px 18px 24px;transform-style:preserve-3d}
.ft-sheet>*{position:relative}
.ft-scan{position:absolute;left:0;right:0;top:0;height:12%;pointer-events:none;opacity:0;
  background:linear-gradient(180deg,transparent,rgba(255,248,228,.68) 55%,rgba(201,156,94,.32) 78%,transparent);
  mix-blend-mode:screen;animation:ftScan .62s cubic-bezier(.3,.1,.4,1) .16s backwards}
.ft-ghost{position:absolute;right:-6px;top:22px;transform:translateZ(1px);font:700 178px/.78 Georgia,"Times New Roman",serif;color:rgba(29,23,17,.062);letter-spacing:-.05em;pointer-events:none;user-select:none}
.ft-vside{position:absolute;right:5px;top:132px;transform:translateZ(3px);writing-mode:vertical-rl;font:7.5px Georgia,serif;letter-spacing:.32em;color:rgba(56,40,24,.42);text-transform:uppercase;pointer-events:none;user-select:none}
.ft-reg{position:absolute;width:11px;height:11px;transform:translateZ(4px);opacity:.6;background:linear-gradient(#7f6440,#7f6440) center/11px 1px no-repeat,linear-gradient(#7f6440,#7f6440) center/1px 11px no-repeat;pointer-events:none}
.ft-reg-tl{left:8px;top:8px}.ft-reg-tr{right:8px;top:8px}.ft-reg-bl{left:8px;bottom:8px}.ft-reg-br{right:8px;bottom:8px}
.ft-toprow{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0 0 11px;font-size:9.5px;letter-spacing:.22em;color:#7c6850;--z:8px;transform:translateZ(var(--z));animation:ftLayerIn .5s cubic-bezier(.2,.8,.25,1) .14s both}
.ft-toprow span{font-weight:600}
.ft-toprow span em{font-style:normal;color:var(--tc-deep,#a0491f);margin:0 2px}
.ft-toprow b{font-family:"SimSun","Songti SC",serif;font-weight:700;font-size:12px;letter-spacing:.16em;color:#9c3223}
.ft-head{display:grid;grid-template-columns:108px minmax(0,1fr);gap:15px;align-items:stretch;--z:20px;transform-style:preserve-3d;transform:translateZ(var(--z));animation:ftLayerIn .5s cubic-bezier(.2,.8,.25,1) .18s both}
.ft-seal{position:relative;min-height:116px;background:var(--tc);color:var(--tc-ink);padding:21px 9px 8px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;
  clip-path:polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%);transform:translateZ(14px);filter:drop-shadow(0 9px 10px rgba(20,12,4,.28))}
.ft-seal:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.32;mix-blend-mode:overlay;background:radial-gradient(rgba(255,255,255,.75) 1px,transparent 1.15px) 0 0/5px 5px}
.ft-seal:after{content:"";position:absolute;right:6px;bottom:6px;width:9px;height:9px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;opacity:.55}
.ft-seal span{position:relative;z-index:1;display:block}
.ft-seal-glyph{font-family:"SimSun","Songti SC",serif;font-weight:700;font-size:50px;line-height:.98;letter-spacing:-.02em;margin:0 0 0 -1px;white-space:nowrap}
.ft-seal-glyph.two{font-size:39px;letter-spacing:.01em;line-height:1.04}
.ft-seal-epi{font-size:10.5px;letter-spacing:.32em;font-weight:600;opacity:.86;margin-top:3px}
.ft-seal span.ft-seal-rank{position:absolute;left:9px;top:7px;right:auto;font:7.5px Georgia,serif;letter-spacing:.14em;opacity:.72;white-space:nowrap;display:block}
.ft-headtxt{display:flex;flex-direction:column;justify-content:center;min-width:0}
.ft-no{font-size:10px;letter-spacing:.2em;color:#7a674e;font-weight:600;margin-bottom:4px}
.ft-title{font-family:"SimSun","Songti SC","STSong",serif;font-weight:700;font-size:37px;letter-spacing:.09em;line-height:1.08;color:#1c150e;margin:0}
.ft-tierline{display:flex;align-items:center;gap:7px;margin-top:8px;font-size:10px;letter-spacing:.12em;color:#4b3b29}
.ft-tierline i{width:16px;height:2px;background:var(--tc);display:inline-block}
.ft-poem{position:relative;margin:12px 0 5px;padding:13px 6px 11px;border-top:1px solid rgba(56,40,24,.26);border-bottom:1px solid rgba(56,40,24,.26);text-align:center;--z:16px;transform:translateZ(var(--z));animation:ftLayerIn .5s cubic-bezier(.2,.8,.25,1) .22s both}
.ft-poem:before,.ft-poem:after{content:"";position:absolute;left:50%;width:6px;height:6px;background:#e9dfcc;border:1px solid rgba(56,40,24,.45);transform:translateX(-50%) rotate(45deg)}
.ft-poem:before{top:-3.5px}.ft-poem:after{bottom:-3.5px}
.ft-poem-tag{display:block;font:8.5px Georgia,"Microsoft YaHei",sans-serif;letter-spacing:.3em;color:#9a8467;margin-bottom:4px}
.ft-poem p{margin:0;font-family:"SimSun","Songti SC","STSong",serif;font-size:20px;letter-spacing:.16em;line-height:1.68;color:#211910;text-indent:.16em}
.ft-poem p:nth-child(3){margin-top:2px}
.ft-dims{--z:10px;transform:translateZ(var(--z));animation:ftLayerIn .5s cubic-bezier(.2,.8,.25,1) .26s both}
.ft-dim{display:grid;grid-template-columns:24px 42px minmax(0,1fr);gap:10px;align-items:start;padding:7px 0;border-bottom:1px solid rgba(56,40,24,.14)}
.ft-dim:last-child{border-bottom:0}
.ft-dim .di{font:italic 400 12px Georgia,serif;color:#9c815a;padding-top:4px;letter-spacing:.02em}
.ft-dim i{font-style:normal;display:flex;align-items:center;justify-content:center;width:42px;height:46px;background:#1b1610;color:#f2e7d3;font-family:"SimSun",serif;font-size:12px;letter-spacing:.1em;writing-mode:vertical-rl;text-orientation:upright;line-height:1;padding-top:1px}
.ft-dim p{margin:0;font-size:12.5px;line-height:1.8;color:#30261a;letter-spacing:.02em;padding-top:2px}
.ft-yiji{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:5px;--z:8px;transform:translateZ(var(--z));animation:ftLayerIn .5s cubic-bezier(.2,.8,.25,1) .3s both}
.ft-yj{display:grid;grid-template-columns:27px minmax(0,1fr);gap:7px;align-items:start;background:rgba(255,252,244,.46);border:1px solid rgba(56,40,24,.16);padding:7px 8px}
.ft-yj b{font:700 12px "SimSun",serif;display:flex;align-items:center;justify-content:center;height:26px;color:#fbf3e4}
.ft-yj.yi b{background:#2c6a4f}.ft-yj.ji b{background:#9c3527}
.ft-yj span{font-size:11.5px;line-height:1.68;color:#3a2d20;letter-spacing:.02em}
.ft-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;padding:9px 58px 0 0;border-top:1px dashed rgba(56,40,24,.3);font-size:9px;letter-spacing:.15em;color:#85725a;--z:6px;transform:translateZ(var(--z));animation:ftLayerIn .5s cubic-bezier(.2,.8,.25,1) .33s both}
.ft-foot-r{color:#a4542c;white-space:nowrap}
.ft-cardbtns{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:11px;--z:10px;transform:translateZ(var(--z));animation:ftLayerIn .5s cubic-bezier(.2,.8,.25,1) .36s both}
.ft-cardbtns button{height:42px;border:1px solid rgba(27,21,14,.55);background:rgba(255,252,244,.22);color:#241b11;font-size:11px;letter-spacing:.03em;cursor:pointer;transition:.18s;font-family:inherit;white-space:nowrap;border-radius:0;position:relative;padding:0 2px}
.ft-cardbtns button:hover{background:#1b1610;border-color:#1b1610;color:#f5ebd8}
.ft-cardbtns button.respond{border-color:rgba(154,106,22,.75);color:#5a3d10;background:rgba(227,178,76,.16);font-weight:600}
.ft-cardbtns button.respond:hover{background:#9a6a16;border-color:#9a6a16;color:#fff6e2}
.ft-cardbtns button.respond:before{content:"";display:inline-block;width:5px;height:5px;background:#b0762a;transform:rotate(45deg);margin-right:6px;vertical-align:1px}
.ft-cardbtns button.respond:hover:before{background:#ffe3a8}
.ft-cardbtns button.primary{background:#1b1610;border-color:#1b1610;color:#f7eedc;font-weight:600;box-shadow:inset 0 -2px 0 #c59a5c}
.ft-cardbtns button.primary:hover{background:#2b2218}
.ft-stamp{position:absolute;right:20px;bottom:66px;z-index:6;width:54px;height:54px;border:2.5px solid rgba(168,42,30,.84);color:rgba(168,42,30,.92);font-family:"SimSun",serif;font-size:24px;font-weight:700;display:flex;align-items:center;justify-content:center;background:rgba(168,42,30,.05);box-shadow:inset 0 0 0 1.5px rgba(168,42,30,.35);transform:translateZ(40px) rotate(-12deg) scale(2.4);opacity:0;pointer-events:none;mix-blend-mode:multiply;letter-spacing:0}
.ft-stamp.go{animation:ftStamp .5s cubic-bezier(.18,.9,.3,1.25) .68s forwards}
@keyframes ftStamp{0%{opacity:0;transform:translateZ(40px) rotate(-22deg) scale(2.3)}60%{opacity:1;transform:translateZ(40px) rotate(-9deg) scale(.92)}100%{opacity:.9;transform:translateZ(40px) rotate(-12deg) scale(1)}}
.ft-t-ss{--tc:#e3b24c;--tc-ink:#1a1306;--tc-deep:#9a6a16}
.ft-t-dj{--tc:#e2703a;--tc-ink:#1d0d05;--tc-deep:#a8461c}
.ft-t-ji{--tc:#48a07b;--tc-ink:#06140e;--tc-deep:#256b4f}
.ft-t-xj{--tc:#6094cc;--tc-ink:#07111b;--tc-deep:#365f96}
.ft-t-ping{--tc:#98a0a8;--tc-ink:#0e1114;--tc-deep:#5f686f}
.ft-t-sp{--tc:#e8d7ae;--tc-ink:#221a0c;--tc-deep:#8a6a2e}
.ft-paper.special .ft-paper-bg{background:
    radial-gradient(120% 70% at 12% 0%,rgba(255,244,224,.72),transparent 56%),
    radial-gradient(90% 60% at 100% 100%,rgba(150,110,60,.24),transparent 62%),
    repeating-linear-gradient(0deg,rgba(120,96,64,.045) 0 1px,transparent 1px 4px),
    linear-gradient(158deg,#f6ecd8 0%,#eddfc4 54%,#e3d2b2 100%)}
.ft-paper.special .ft-rail{background:linear-gradient(90deg,#15100a,#2a1e10 58%,#140e08)}
/* ====================== 藏签册 · LEDGER ====================== */
.ft-book{position:relative;width:100%;color:#e9e1d2;overflow:hidden;
  background:
    linear-gradient(rgba(217,178,115,.045) 1px,transparent 1px) 0 0/100% 34px,
    linear-gradient(90deg,rgba(217,178,115,.035) 1px,transparent 1px) 0 0/34px 100%,
    linear-gradient(165deg,#131a24 0%,#0c1118 58%,#0a0e14 100%);
  border:1px solid rgba(217,178,115,.32);box-shadow:0 30px 80px rgba(0,0,0,.66);
  clip-path:polygon(0 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%);
  }
.ft-book:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:linear-gradient(180deg,#e6bd7c,#7c5c35)}
.bk-head{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;padding:20px 62px 12px 30px}
.bk-overline{display:flex;align-items:center;gap:7px;font:9.5px Georgia,serif;letter-spacing:.24em;color:#cf9f5f;text-transform:uppercase}
.bk-overline i{width:6px;height:6px;background:#d9b273;display:inline-block;flex:none}
.bk-overline span{opacity:.45}
.ft-bk-title{font-family:"SimSun","Songti SC",serif;font-weight:700;font-size:35px;letter-spacing:.18em;color:#f6eddc;margin:5px 0 2px;line-height:1.1}
.bk-sub{font-size:11px;letter-spacing:.16em;color:#8c94a1}
.bk-sub .bk-sub-en{color:#8c94a1}
.bk-sub .bk-sub-en i{font-style:normal;color:#c59a5c;margin:0 4px}
.bk-stat{text-align:right;white-space:nowrap;flex:none}
.ft-bk-count{display:flex;align-items:baseline;justify-content:flex-end;gap:5px;font-family:Georgia,serif}
.ft-bk-count b{font-size:54px;font-weight:400;line-height:.86;color:#f0cf95;letter-spacing:-.02em}
.ft-bk-count span{font-size:13px;color:#8f97a4;letter-spacing:.05em}
.bk-stat-cap{font-size:9px;letter-spacing:.22em;color:#8b7a62;margin-top:7px}
.bk-strip{display:grid;grid-template-columns:repeat(64,minmax(0,1fr));gap:2px;margin:0 28px;height:6px}
.bk-seg{background:rgba(255,255,255,.075)}
.bk-seg.on{background:var(--tc);box-shadow:0 0 6px -1px var(--tc)}
.bk-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 28px 12px;border-bottom:1px solid rgba(217,178,115,.15);margin-top:10px}
.bk-filters{display:flex;flex-wrap:wrap;gap:5px;flex:1;min-width:0;padding-bottom:1px}
.bk-fchip{flex:none;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 10px;background:transparent;border:1px solid rgba(233,225,210,.18);color:#b8bfca;font:10.5px "Microsoft YaHei",sans-serif;letter-spacing:.1em;cursor:pointer;border-radius:0;transition:.18s;white-space:nowrap;font-family:inherit}
.bk-fchip em{font-style:normal;font-family:Georgia,serif;font-size:9.5px;color:#7f8794;letter-spacing:.02em}
.bk-fchip:hover{border-color:rgba(217,178,115,.6);color:#efe6d4}
.bk-fchip.on{background:#d9b273;border-color:#d9b273;color:#12161d;font-weight:600}
.bk-fchip.on em{color:#4c3d25}
.bk-legend{display:flex;gap:10px;flex:none;font-size:9px;letter-spacing:.08em;color:#8b93a0}
.bk-legend span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.bk-legend i{width:6px;height:6px;display:inline-block;flex:none}
.bk-body{display:grid;grid-template-columns:206px minmax(0,1fr);gap:22px;padding:18px 28px 4px}
.bk-side{padding-right:18px;border-right:1px solid rgba(217,178,115,.15);display:flex;flex-direction:column;gap:17px;min-height:320px}
.side-block h4{font:10px Georgia,serif;letter-spacing:.2em;color:#c59a5c;margin:0 0 9px;font-weight:400;display:flex;justify-content:space-between;align-items:baseline}
.side-block h4 span{font-family:"Microsoft YaHei",sans-serif;color:#8a92a0;letter-spacing:.12em;font-size:9.5px}
.dist-row{display:grid;grid-template-columns:30px 1fr 32px;align-items:center;gap:7px;margin-bottom:7px}
.dist-row b{font-weight:400;color:#e7ddca;font-family:"SimSun",serif;letter-spacing:.04em;font-size:11px;white-space:nowrap}
.dist-bar{height:3px;background:rgba(255,255,255,.08);position:relative;overflow:hidden}
.dist-bar i{position:absolute;left:0;top:0;bottom:0;background:var(--tc)}
.dist-row em{font-style:normal;font-family:Georgia,serif;font-size:10px;text-align:right;color:#8c94a1}
.latest{display:block;width:100%;text-align:left;background:rgba(255,255,255,.035);border:1px solid rgba(217,178,115,.22);padding:11px 12px;color:#e9e1d2;cursor:pointer;font-family:inherit;position:relative;transition:.18s;border-radius:0}
.latest:hover{border-color:var(--tc);background:rgba(255,255,255,.065)}
.latest:before{content:"";position:absolute;left:0;top:0;bottom:0;width:2px;background:var(--tc)}
.latest .lt-tier{font-size:9px;letter-spacing:.16em;color:var(--tc);display:flex;justify-content:space-between;gap:4px}
.latest .lt-tier em{font-style:normal;color:#7f8794;font-family:Georgia,serif}
.latest .lt-title{display:block;font-family:"SimSun",serif;font-size:19px;letter-spacing:.08em;margin:5px 0 5px;color:#f4ecdb}
.latest .lt-date{display:block;font-size:9.5px;letter-spacing:.1em;color:#858d9a;font-family:Georgia,serif}
.side-empty{font-size:10.5px;line-height:1.8;color:#69717d;border:1px dashed rgba(255,255,255,.12);padding:10px;letter-spacing:.04em}
.bk-barcode{height:24px;opacity:.5;background:repeating-linear-gradient(90deg,#c8a066 0 2px,transparent 2px 4px,#c8a066 4px 5px,transparent 5px 8px,#c8a066 8px 11px,transparent 11px 13px)}
.side-foot{font:8.5px Georgia,serif;letter-spacing:.18em;color:#6c7481;margin-top:auto;line-height:1.7}
.bk-main{min-width:0}
.ft-bk-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.ft-mini{position:relative;display:flex;flex-direction:column;justify-content:space-between;text-align:left;min-height:92px;padding:9px 8px 7px;background:rgba(255,255,255,.035);border:1px solid rgba(233,225,210,.09);color:#efe6d6;font-family:inherit;cursor:pointer;border-radius:0;overflow:hidden;transition:transform .18s ease,border-color .18s ease,background .18s ease;animation:ftRise .34s cubic-bezier(.2,.8,.25,1) both;animation-delay:calc(var(--i,0)*13ms)}
.ft-mini:before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:var(--tc);opacity:.92}
.ft-mini:after{content:"";position:absolute;right:-18px;top:-18px;width:56px;height:56px;background:var(--tc);opacity:.11;clip-path:polygon(100% 0,0 0,100% 100%);pointer-events:none}
.ft-mini:hover{transform:translateY(-2px);border-color:var(--tc);background:rgba(255,255,255,.068)}
.ft-mini .m-top{display:flex;justify-content:space-between;align-items:center;gap:4px}
.ft-mini .mno{font:10px Georgia,serif;letter-spacing:.05em;color:#9ba3b0}
.ft-mini .mchip{font-size:8.5px;line-height:1;padding:3px 4px 2px;background:var(--tc);color:var(--tc-ink);font-weight:700;letter-spacing:.02em;font-family:"Microsoft YaHei",sans-serif;white-space:nowrap}
.ft-mini .mtitle{font-family:"SimSun","Songti SC",serif;font-size:16px;letter-spacing:.05em;line-height:1.22;margin-top:7px;color:#f5edde;display:block}
.ft-mini .mtier{display:flex;justify-content:space-between;align-items:baseline;gap:4px;font-size:8.5px;letter-spacing:.05em;color:#8a92a0;margin-top:7px;font-family:Georgia,"Microsoft YaHei",sans-serif}
.ft-mini .mtier em{font-style:normal;color:#d6b27b;font-size:9px;letter-spacing:.02em}
.ft-mini.locked{cursor:default;border-color:rgba(255,255,255,.055);background:repeating-linear-gradient(135deg,rgba(255,255,255,.022) 0 5px,transparent 5px 11px),rgba(255,255,255,.012)}
.ft-mini.locked:before{background:rgba(255,255,255,.09)}
.ft-mini.locked:after{display:none}
.ft-mini.locked:hover{transform:none;border-color:rgba(255,255,255,.055);background:repeating-linear-gradient(135deg,rgba(255,255,255,.022) 0 5px,transparent 5px 11px),rgba(255,255,255,.012)}
.ft-mini.locked .mno{color:#3f4855}
.ft-mini.locked .mtitle{font-size:12px;letter-spacing:.24em;color:#3c4653;margin-top:9px}
.ft-mini.locked .mtier{color:#39424f;letter-spacing:.18em;font-size:8px;margin-top:9px}
.bk-empty{grid-column:1/-1;padding:30px 12px;text-align:center;font-size:12px;letter-spacing:.14em;color:#7d8693;border:1px dashed rgba(255,255,255,.12)}
/* hidden special signs: gold-leaf cell when collected, a sealed gold hatch before */
.ft-mini.special:not(.locked){border-color:rgba(232,215,174,.42);background:linear-gradient(160deg,rgba(232,215,174,.11),rgba(255,255,255,.028))}
.ft-mini.special:not(.locked):after{opacity:.2}
.ft-mini.locked.special{border-color:rgba(217,178,115,.22);background:repeating-linear-gradient(135deg,rgba(217,178,115,.06) 0 5px,transparent 5px 11px),rgba(217,178,115,.025)}
.ft-mini.locked.special:before{background:linear-gradient(90deg,#e8d7ae,#8a6a2e);opacity:.7}
.ft-mini.locked.special .mno{color:#6f6046}
.ft-mini.locked.special .mtitle{color:#9a8256;letter-spacing:.2em}
.ft-mini.locked.special .mtier{color:#6f6046}
.bk-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px;padding:13px 28px 22px;border-top:1px solid rgba(217,178,115,.15)}
.bk-foot-note{font:9px Georgia,serif;letter-spacing:.16em;color:#77808d}
.bk-foot-btns{display:flex;gap:8px}
.bk-foot-btns button{height:38px;padding:0 22px;border:1px solid rgba(217,178,115,.5);background:transparent;color:#ecd9b8;font:11.5px "Microsoft YaHei",sans-serif;letter-spacing:.14em;cursor:pointer;border-radius:0;transition:.18s;font-family:inherit;white-space:nowrap}
.bk-foot-btns button:hover{background:rgba(217,178,115,.14)}
.bk-foot-btns button.primary{background:#d9b273;border-color:#d9b273;color:#12161d;font-weight:600}
.bk-foot-btns button.primary:hover{background:#e8c489}
/* ====================== 仪式 HUD 条 ====================== */
.ft-bar{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(14px);z-index:58;width:min(94vw,500px);opacity:0;visibility:hidden;transition:.3s;pointer-events:none;font-family:"Microsoft YaHei","PingFang SC",sans-serif}
.ft-bar.on{opacity:1;visibility:visible;transform:translateX(-50%);pointer-events:auto}
.ft-bar-card{display:flex;align-items:center;gap:10px;padding:8px 0 8px 0;background:rgba(9,12,18,.86);border:1px solid rgba(217,178,115,.36);backdrop-filter:blur(16px) saturate(1.1);-webkit-backdrop-filter:blur(16px) saturate(1.1);box-shadow:0 14px 40px rgba(0,0,0,.55);clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);position:relative}
.ft-bar-card:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#d9b273}
.ft-bar-lead{flex:none;display:flex;flex-direction:column;align-items:center;gap:3px;padding:0 2px 0 12px;min-width:40px}
.ft-bar-lead b{font:600 9.5px Georgia,serif;letter-spacing:.14em;color:#e6c78c}
.ft-bar-lead em{font-style:normal;font:9px Georgia,serif;color:#7f8794;letter-spacing:.06em}
.ft-bar-pulse{width:5px;height:5px;background:#d9b273;border-radius:50%;box-shadow:0 0 6px #d9b273;animation:ftPulse 1.3s ease-in-out infinite}
@keyframes ftPulse{0%,100%{opacity:.35}50%{opacity:1}}
.ft-bar-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:7px}
.ft-bar-txt{font-size:11.5px;letter-spacing:.09em;color:#f1e5cf;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ft-bar-meter{height:4px;background:rgba(255,255,255,.1);position:relative;overflow:hidden}
.ft-bar-meter:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 7px,rgba(9,12,18,.92) 7px 9px);pointer-events:none}
.ft-bar-meter i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#9e7a48,#f3d596);transition:width .09s linear}
.ft-bar-pct{flex:none;font:11px Georgia,serif;letter-spacing:.04em;color:#f0cf95;min-width:32px;text-align:right}
.ft-bar-daily{flex:none;height:30px;padding:0 11px;border:1px solid rgba(232,215,174,.62);background:rgba(232,215,174,.18);color:#f8e8c4;font:10.5px "Microsoft YaHei",sans-serif;letter-spacing:.06em;cursor:pointer;border-radius:0;font-family:inherit;white-space:nowrap;transition:.18s;position:relative}
.ft-bar-daily:hover{background:rgba(232,215,174,.34)}
.ft-bar-daily.done{border-color:rgba(233,225,210,.2);background:rgba(255,255,255,.04);color:#a9a08f}
.ft-bar-daily:not(.done):before{content:"";display:inline-block;width:5px;height:5px;background:#ffd98a;border-radius:50%;margin-right:5px;vertical-align:1px;box-shadow:0 0 6px #ffd98a}
.ft-bar-book{flex:none;height:30px;padding:0 11px;border:1px solid rgba(217,178,115,.5);background:rgba(217,178,115,.1);color:#f0dcb8;font:10.5px "Microsoft YaHei",sans-serif;letter-spacing:.08em;cursor:pointer;border-radius:0;font-family:inherit;white-space:nowrap;transition:.18s}
.ft-bar-book:hover{background:rgba(217,178,115,.24)}
.ft-bar-x{flex:none;width:32px;height:30px;margin-right:6px;border:1px solid rgba(233,225,210,.18);background:rgba(255,255,255,.03);color:#cfc8bb;font-size:15px;line-height:1;cursor:pointer;border-radius:0;transition:.18s}
.ft-bar-x:hover{background:#d9b273;border-color:#d9b273;color:#11151c}
/* ====================== 屏幕特效层 ====================== */
.ft-fx{position:absolute;inset:0;z-index:2;overflow:hidden;pointer-events:none}
.ft-rays{position:absolute;left:50%;top:40%;width:160vmax;height:160vmax;transform:translate(-50%,-50%);border-radius:50%;
  background:repeating-conic-gradient(from 0deg,rgba(255,221,160,.26) 0deg .9deg,transparent .9deg 12deg);
  -webkit-mask-image:radial-gradient(circle,rgba(0,0,0,.95) 0%,rgba(0,0,0,.45) 32%,transparent 64%);
  mask-image:radial-gradient(circle,rgba(0,0,0,.95) 0%,rgba(0,0,0,.45) 32%,transparent 64%);
  animation:ftRays 16s linear infinite,ftRaysFade 3.6s ease forwards}
@keyframes ftRays{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes ftRaysFade{0%{opacity:0}14%{opacity:1}72%{opacity:.8}100%{opacity:0}}
.ft-spark{position:absolute;top:-6%;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fffdf2,var(--sc) 55%,transparent 100%);box-shadow:0 0 8px var(--sc);opacity:0;animation:ftSpark var(--dur) cubic-bezier(.25,.5,.4,1) var(--delay) forwards}
@keyframes ftSpark{0%{opacity:0;transform:translate3d(0,-4vh,0) scale(.5) rotate(0)}12%{opacity:1}100%{opacity:0;transform:translate3d(var(--dx),112vh,0) scale(1.05) rotate(var(--rot))}}
/* ====================== 分享浮层 ====================== */
.ft-share{position:absolute;inset:0;z-index:30;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(4,6,10,.92);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);padding:18px}
.ft-share.on{display:flex}
.ft-share img{max-width:min(86vw,360px);max-height:66vh;max-height:66dvh;box-shadow:0 24px 70px rgba(0,0,0,.72),0 0 0 1px rgba(217,178,115,.35)}
.ft-share-tip{font-size:10.5px;letter-spacing:.14em;color:#b9b2a4;text-align:center;line-height:1.7}
.ft-share-btns{display:flex;gap:8px}
.ft-share-btns button{height:40px;padding:0 24px;border:1px solid rgba(217,178,115,.55);background:transparent;color:#f1e0c2;font-size:11.5px;letter-spacing:.14em;cursor:pointer;font-family:inherit;border-radius:0;transition:.18s}
.ft-share-btns button:hover{background:rgba(217,178,115,.16)}
.ft-share-btns button.primary{background:#d9b273;border-color:#d9b273;color:#11151c;font-weight:600}
@media (max-width:960px){
  .ft-stage{padding:10px;align-items:center}
  .ft-panel,.ft-stage[data-view="book"] .ft-panel{width:min(430px,100%);max-height:calc(100dvh - 18px);padding-bottom:4px}
  .ft-close{position:fixed;right:12px;top:calc(10px + env(safe-area-inset-top));background:rgba(9,12,18,.86);border:1px solid rgba(217,178,115,.36);border-left:1px solid rgba(217,178,115,.36)}
  .ft-sheet{padding:18px 15px 10px 17px}
  .ft-rail{padding:0 0 0 16px}
  .ft-rail-id span:first-child,.ft-rail-id i{display:none}
  .ft-ghost{font-size:150px;top:26px;right:-8px}
  .ft-head{grid-template-columns:92px minmax(0,1fr);gap:12px}
  .ft-seal{min-height:100px;padding:19px 7px 7px}
  .ft-seal-glyph{font-size:44px}
  .ft-seal-glyph.two{font-size:34px}
  .ft-seal span.ft-seal-rank{font-size:6.8px;left:7px;top:6px}
  .ft-title{font-size:30px}
  .ft-poem{padding:12px 2px 11px;margin-top:11px}
  .ft-poem p{font-size:17.5px;letter-spacing:.12em;line-height:1.66}
  .ft-dim{grid-template-columns:20px 40px minmax(0,1fr);gap:8px;padding:8px 0}
  .ft-dim i{width:40px;height:44px}
  .ft-dim p{font-size:12px;line-height:1.74}
  .ft-yiji{gap:6px}
  .ft-yj{grid-template-columns:25px minmax(0,1fr);gap:6px;padding:6px 7px}
  .ft-yj span{font-size:11px}
  .ft-foot{padding-right:56px;font-size:8.5px}
  .ft-stamp{width:48px;height:48px;font-size:21px;right:16px;bottom:64px}
  .ft-cardbtns{gap:5px;margin-top:8px}
  .ft-cardbtns button{height:40px;font-size:10.5px;letter-spacing:0}
  .ft-cardbtns button.respond:before{margin-right:4px}
  /* book */
  .bk-head{padding:16px 46px 10px 18px;gap:8px}
  .bk-overline{font-size:8px;letter-spacing:.16em}
  .ft-bk-title{font-size:27px;letter-spacing:.14em}
  .bk-sub{font-size:9.5px;letter-spacing:.08em}
  .bk-sub .bk-sub-en{display:none}
  .ft-bk-count b{font-size:40px}
  .bk-stat-cap{font-size:8px;letter-spacing:.12em}
  .bk-strip{margin:0 16px 0 18px;gap:1px}
  .bk-toolbar{flex-direction:column;align-items:stretch;gap:7px;padding:9px 12px 8px 18px;margin-top:7px}
  .bk-filters{gap:4px}
  .bk-fchip{height:25px;padding:0 7px;gap:4px;font-size:10px;letter-spacing:.03em}
  .bk-fchip em{font-size:8.5px}
  .bk-legend{display:none}
  .bk-body{display:block;padding:10px 12px 2px 18px}
  .bk-side{display:none}
  .ft-bk-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
  .ft-mini{min-height:76px;padding:7px 6px 5px}
  .ft-mini .mtitle{font-size:13.5px;letter-spacing:.03em;margin-top:4px}
  .ft-mini .mchip{font-size:7.5px;padding:2px 3px}
  .ft-mini .mtier{font-size:7.5px;letter-spacing:0;margin-top:4px}
  .ft-mini .mtier em{font-size:7.5px}
  .ft-mini.locked .mtitle{margin-top:6px}
  .ft-mini.locked .mtier{margin-top:6px}
  .bk-foot{padding-top:8px}
  .bk-foot{padding:10px 12px 16px 18px;margin-top:10px}
  .bk-foot-note{display:none}
  .bk-foot-btns{width:100%}
  .bk-foot-btns button{flex:1;padding:0 8px}
  .ft-bar{bottom:calc(80px + env(safe-area-inset-bottom));width:min(95vw,460px)}
  .ft-bar-card{gap:8px}
  .ft-bar-lead{padding-left:10px;min-width:34px}
  .ft-bar-daily{height:30px;padding:0 8px;font-size:10px;letter-spacing:.02em}
  .ft-bar-daily:not(.done):before{margin-right:3px}
  .ft-bar-book{padding:0 8px;font-size:10px;letter-spacing:.02em}
  .ft-bar-txt{font-size:10.5px;letter-spacing:.04em}
  .ft-bar-pct{display:none}
}
@media (max-width:370px){
  .ft-bar-lead{display:none}
  .ft-bar-card{padding-left:10px}
  .ft-rail-en{display:none}
}
@media (max-width:360px){.ft-bk-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (prefers-reduced-motion:reduce){.ft-card3d,.ft-view.on,.ft-book,.ft-stamp.go,.ft-spark,.ft-rays,.ft-scan,.ft-mini,.ft-sheet>*{animation-duration:.01s!important;animation-delay:0s!important}}
`;

function loadBook() {
  const empty = { draws: {}, total: 0, last: null, daily: {}, firstSnow: null, snowSeason: null };
  try {
    const raw = localStorage.getItem(STORE_KEY); if (!raw) return empty;
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || typeof o.draws !== 'object') return empty;
    for (const k of Object.keys(o.draws)) { const d = o.draws[k]; if (!d || typeof d.count !== 'number') delete o.draws[k]; }
    return {
      draws: o.draws, total: Number(o.total) || 0, last: o.last || null,
      daily: (o.daily && typeof o.daily === 'object') ? o.daily : {},
      firstSnow: typeof o.firstSnow === 'string' ? o.firstSnow : null,
      snowSeason: typeof o.snowSeason === 'string' ? o.snowSeason : null
    };
  } catch (e) { return empty; }
}
function saveBook(book) { try { localStorage.setItem(STORE_KEY, JSON.stringify(book)); } catch (e) { } }
function dateLabel(d = new Date()) { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`; }

const TIER_FX = {
  ss: { count: 34, colors: ['#ffe6a8', '#ffd27a', '#fff3cc', '#f6b85a'], rays: true },
  dj: { count: 24, colors: ['#ffd98a', '#ffc46a', '#ffe9bd'], rays: true },
  ji: { count: 14, colors: ['#d7e8c4', '#f2dca2', '#c6e0cf'], rays: false },
  xj: { count: 8, colors: ['#cfe0f2', '#e2eefb', '#b9d2ea'], rays: false },
  ping: { count: 0, colors: ['#dfe6ee'], rays: false },
  sp: { count: 40, colors: ['#fff3d6', '#ffe1a0', '#f4e6c4', '#ffffff'], rays: true }
};

export function createFortuneUI(opts = {}) {
  const { onReveal, onClose, onBarClose } = opts;
  if (!document.getElementById('ft-style')) {
    const st = document.createElement('style'); st.id = 'ft-style'; st.textContent = CSS; document.head.appendChild(st);
  }
  // --- overlay DOM ---
  const root = document.createElement('div');
  root.className = 'ft-stage'; root.id = 'ftStage'; root.dataset.view = 'card'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `
    <div class="ft-scrim" data-ft="scrim"></div>
    <div class="ft-fx" id="ftFx"></div>
    <div class="ft-panel" role="dialog" aria-modal="true" aria-label="雪隐灵签">
      <button class="ft-close" data-ft="close" aria-label="关闭">×</button>
      <section class="ft-view" data-v="card" id="ftCardHost"></section>
      <section class="ft-view" data-v="book" id="ftBookHost"></section>
    </div>
    <div class="ft-share" id="ftShare">
      <img id="ftShareImg" alt="签文卡图片">
      <div class="ft-share-tip">长按图片可保存到相册 · 或点下方保存<br>签文仅供娱乐参考，愿你新岁顺遂</div>
      <div class="ft-share-btns"><button data-ft="closeShare">返回</button><button class="primary" data-ft="saveShare">保存图片</button></div>
    </div>`;
  document.body.appendChild(root);
  // --- ritual HUD bar (outside overlay; visible while 3D shake is live) ---
  const bar = document.createElement('div');
  bar.className = 'ft-bar'; bar.id = 'ftBar';
  bar.innerHTML = `
    <div class="ft-bar-card">
      <span class="ft-bar-lead"><i class="ft-bar-pulse"></i><b>RITE</b><em>06</em></span>
      <div class="ft-bar-main">
        <span class="ft-bar-txt" id="ftBarTxt">按住画面左右拖动 · 摇动签筒</span>
        <div class="ft-bar-meter"><i id="ftBarFill"></i></div>
      </div>
      <span class="ft-bar-pct" id="ftBarPct">00%</span>
      <button class="ft-bar-daily" id="ftBarDaily" type="button">今日一签</button>
      <button class="ft-bar-book" id="ftBarBook" type="button">藏签册</button>
      <button class="ft-bar-x" id="ftBarX" type="button" aria-label="退出摇签">×</button>
    </div>`;
  document.body.appendChild(bar);

  const $ = sel => root.querySelector(sel);
  const cardHost = $('#ftCardHost'), bookHost = $('#ftBookHost'), shareEl = $('#ftShare'), shareImg = $('#ftShareImg'), fxEl = $('#ftFx');
  const barTxt = bar.querySelector('#ftBarTxt'), barFill = bar.querySelector('#ftBarFill'), barPct = bar.querySelector('#ftBarPct');
  const dailyBtn = bar.querySelector('#ftBarDaily'), bookBtn = bar.querySelector('#ftBarBook');

  // ---- audio synth ---------------------------------------------------------
  let actx = null;
  function ac() { try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; if (!actx) actx = new AC(); if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } }
  function woodDrop() {
    const c = ac(); if (!c) return; const now = c.currentTime;
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(420, now); o.frequency.exponentialRampToValueAtTime(190, now + 0.1);
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.11, now + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + 0.28);
  }
  function chime(tier) {
    const c = ac(); if (!c) return; const now = c.currentTime + 0.05;
    const base = { ss: 659.25, dj: 587.33, ji: 523.25, xj: 493.88, ping: 440, sp: 783.99 }[tier] || 523.25;
    const parts = [[1, 0.15, 2.8], [2.01, 0.07, 2.0], [2.76, 0.045, 1.4], [5.42, 0.02, 0.8], [8.93, 0.009, 0.45]];
    for (const [ratio, amp, dur] of parts) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = base * ratio * (1 + (Math.random() - 0.5) * 0.004);
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(amp, now + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + dur + 0.05);
    }
  }

  // ---- state ---------------------------------------------------------------
  let openState = false, view = 'card', book = loadBook(), cardSign = null, cardMeta = null, timers = [], shareUrl = null, bookFilter = 'all';
  let pendingDaily = null;
  const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let tiltCleanup = null;
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const collectedCount = () => Object.values(book.draws).reduce((n, d) => n + Math.min(1, d.count || 0), 0);

  function setView(v) {
    const prev = view;
    view = v; root.dataset.view = v;
    root.querySelectorAll('.ft-view').forEach(el => {
      el.classList.toggle('on', el.dataset.v === v);
      el.classList.remove('turn-next', 'turn-prev');
      // page-turn between 签文卡 and 藏签册: the incoming view swings in from its hinge edge
      if (el.dataset.v === v && prev && prev !== v && !reduceMotion) el.classList.add(v === 'book' ? 'turn-next' : 'turn-prev');
    });
    const panel = root.querySelector('.ft-panel'); if (panel) panel.scrollTop = 0;
  }
  // 2.5D stage: the paper flips in like a hinged sheet, then follows the pointer (desktop) or
  // floats gently (touch). Each layer of the dossier sits at its own translateZ, so tilting
  // separates the seal block, poem and stamp from the sheet like an exploded file.
  function wireCard3D() {
    if (tiltCleanup) { tiltCleanup(); tiltCleanup = null; }
    const card = cardHost.querySelector('.ft-card3d'); if (!card) return;
    const scene = card.parentElement;
    const settle = ev => {
      if (ev && ev.target !== card) return;
      card.classList.add('ready'); card.removeEventListener('animationend', settle);
      if (reduceMotion) return;
      if (matchMedia('(hover:none), (pointer:coarse)').matches) card.classList.add('auto');
    };
    if (reduceMotion) { card.classList.add('ready'); }
    else card.addEventListener('animationend', settle);
    if (reduceMotion || matchMedia('(hover:none)').matches) return;
    const onMove = ev => {
      if (!card.classList.contains('ready')) return;
      const b = scene.getBoundingClientRect(); if (!b.width || !b.height) return;
      const px = Math.max(-1, Math.min(1, ((ev.clientX - b.left) / b.width - 0.5) * 2.2));
      const py = Math.max(-1, Math.min(1, ((ev.clientY - b.top) / b.height - 0.5) * 2.2));
      card.classList.add('tilting');
      card.style.setProperty('--ry', `${(px * 9).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`);
    };
    const onLeave = () => { card.classList.remove('tilting'); card.style.setProperty('--ry', '0deg'); card.style.setProperty('--rx', '0deg'); };
    scene.addEventListener('pointermove', onMove);
    scene.addEventListener('pointerleave', onLeave);
    tiltCleanup = () => { scene.removeEventListener('pointermove', onMove); scene.removeEventListener('pointerleave', onLeave); };
  }

  // ---- ritual HUD bar -------------------------------------------------------
  function dailyState() {
    const today = dateKey();
    const id = book.daily && book.daily[today];
    return { today, id: id || null, done: !!id };
  }
  function refreshDailyBtn() {
    if (!dailyBtn) return;
    const d = dailyState();
    dailyBtn.textContent = d.done ? '今日已签' : '今日一签';
    dailyBtn.classList.toggle('done', d.done);
    dailyBtn.title = d.done ? '今日一签已入册 · 点此回看' : '每日首签 · 当日固定的一支签';
  }
  function setRitualBar(on, progress = 0, text = '') {
    if (on) {
      bar.classList.add('on');
      if (text) barTxt.textContent = text;
      const p = Math.round(Math.min(1, Math.max(0, progress)) * 100);
      barFill.style.width = `${p}%`;
      if (barPct) barPct.textContent = `${String(p).padStart(2, '0')}%`;
      refreshDailyBtn();
    } else {
      bar.classList.remove('on');
    }
  }
  bookBtn.addEventListener('click', e => { e.stopPropagation(); open('book'); });
  dailyBtn.addEventListener('click', e => {
    e.stopPropagation();
    const d = dailyState();
    if (d.done) { openDailyCard(); }
    else if (opts.onDailyDraw) opts.onDailyDraw();
    else if (openDailyCard()) refreshDailyBtn();
  });
  bar.querySelector('#ftBarX').addEventListener('click', e => { e.stopPropagation(); setRitualBar(false); if (onBarClose) onBarClose(); });

  // ---- 签文卡 · dossier -----------------------------------------------------
  function renderCard(sign, meta = {}) {
    const tier = TIERS[sign.tier], vis = TIER_VIS[sign.tier] || TIER_VIS.ping;
    const isNew = !!meta.isNew, count = meta.count || 1, when = meta.date || dateLabel();
    const isSp = sign.tier === 'sp';
    const btns = meta.readOnly
      ? `<button data-ft="backBook">返回签册</button><button class="respond" data-ft="respond">应签</button><button data-ft="share">分享签卡</button><button class="primary" data-ft="again">再摇一签</button>`
      : `<button data-ft="book">藏签册</button><button class="respond" data-ft="respond">应签</button><button data-ft="share">分享签卡</button><button class="primary" data-ft="again">再摇一签</button>`;
    const footL = meta.daily ? `今日一签 · DAILY ${meta.daily}` : (isNew ? '新签入册 · NEW ENTRY' : (count > 1 ? `复求之签 · 第 ${count} 次求得` : '珍藏于藏签册 · ARCHIVED'));
    const verse = sign.poem.map(l => `<p>${l}</p>`).join('');
    cardHost.innerHTML = `
      <div class="ft-paper ft-t-${sign.tier}${isSp ? ' special' : ''}">
       <div class="ft-card3d">
        <div class="ft-shadow" aria-hidden="true"></div>
        <div class="ft-paper-bg" aria-hidden="true"></div>
        <div class="ft-rail">
          <div class="ft-rail-brand"><span class="ft-rail-mark">雪隐古寺</span><span class="ft-rail-slash">/</span><span class="ft-rail-en">FORTUNE ARCHIVE</span></div>
          <div class="ft-rail-id"><span>DINGWEI 2027</span><i></i><b>NO.${pad2(sign.id)}</b></div>
        </div>
        <div class="ft-sheet">
          <span class="ft-scan" aria-hidden="true"></span>
          <span class="ft-ghost" aria-hidden="true">${pad2(sign.id)}</span>
          <span class="ft-vside" aria-hidden="true">SNOWVEIL ARCHIVE — ${sign.no} — DINGWEI 2027</span>
          <span class="ft-reg ft-reg-tl"></span><span class="ft-reg ft-reg-tr"></span><span class="ft-reg ft-reg-bl"></span><span class="ft-reg ft-reg-br"></span>
          <div class="ft-toprow"><span>${isSp ? '丁未开年签 <em>·</em> 隐藏特签' : '丁未开年签 <em>·</em> 签文档案'}</span><b>第${sign.no}签</b></div>
          <div class="ft-head">
            <div class="ft-seal">
              <span class="ft-seal-glyph${tier.label.length > 1 ? ' two' : ''}">${tier.label}</span>
              <span class="ft-seal-epi">${tier.epithet}</span>
              <span class="ft-seal-rank">RANK ${vis.rank}</span>
            </div>
            <div class="ft-headtxt">
              <div class="ft-no">丁未 · 第${sign.no}签 · ${tier.name} · ${vis.en}</div>
              <h3 class="ft-title">${sign.title}</h3>
              <div class="ft-tierline"><i></i>签等 · ${tier.label}　｜　所求 ${when}</div>
            </div>
          </div>
          <div class="ft-poem"><span class="ft-poem-tag">签诗 · VERSE</span>${verse}</div>
          <div class="ft-dims">
            <div class="ft-dim"><span class="di">01</span><i>心绪</i><p>${sign.dims.xinxu}</p></div>
            <div class="ft-dim"><span class="di">02</span><i>因缘</i><p>${sign.dims.yinyuan}</p></div>
            <div class="ft-dim"><span class="di">03</span><i>前程</i><p>${sign.dims.qiancheng}</p></div>
          </div>
          <div class="ft-yiji">
            <div class="ft-yj yi"><b>宜</b><span>${sign.yi.join(' · ')}</span></div>
            <div class="ft-yj ji"><b>忌</b><span>${sign.ji.join(' · ')}</span></div>
          </div>
          <div class="ft-foot"><span>${footL}</span><span class="ft-foot-r">${isNew ? '已盖藏印' : 'SNOWVEIL / 雪隐'}</span></div>
          <div class="ft-cardbtns">${btns}</div>
        </div>
        <div class="ft-stamp ${isNew ? 'go' : ''}">藏</div>
       </div>
      </div>`;
    setView('card');
    wireCard3D();
  }

  // ---- 藏签册 · ledger ------------------------------------------------------
  const FILTERS = [
    { key: 'all', label: '全部' }, { key: 'got', label: '已藏' },
    { key: 'ss', label: '上上' }, { key: 'dj', label: '大吉' }, { key: 'ji', label: '吉' }, { key: 'xj', label: '小吉' }, { key: 'ping', label: '平' }
  ];
  function renderBook() {
    const got = collectedCount();
    const tierGot = {}, tierAll = {};
    for (const k of TIER_ORDER) { tierGot[k] = 0; tierAll[k] = 0; }
    for (const f of FORTUNES) { tierAll[f.tier]++; if (book.draws[f.id] && book.draws[f.id].count > 0) tierGot[f.tier]++; }
    const segs = FORTUNES.map(f => {
      const on = book.draws[f.id] && book.draws[f.id].count > 0;
      return `<i class="bk-seg ft-t-${f.tier}${on ? ' on' : ''}"${f.tier === 'sp' ? ' style="outline:1px solid rgba(232,215,174,.55);outline-offset:1px"' : ''}></i>`;
    }).join('');
    const chip = (key, label, countText) => `<button class="bk-fchip${bookFilter === key ? ' on' : ''}" data-filter="${key}" type="button" style="${TIER_HEX[key] ? `--tc:${TIER_HEX[key][0]}` : ''}">${label}<em>${countText}</em></button>`;
    const chips = [
      chip('all', '全部', `${got}/${TOTAL_FORTUNES}`), chip('got', '已藏', `${got}`),
      ...TIER_ORDER.map(k => chip(k, TIERS[k].label, `${tierGot[k]}/${tierAll[k]}`))
    ].join('');
    const legend = TIER_ORDER.map(k => `<span style="--tc:${TIER_HEX[k][0]}"><i style="background:${TIER_HEX[k][0]}"></i>${TIERS[k].label}</span>`).join('');
    const list = FORTUNES.filter(f => {
      const on = book.draws[f.id] && book.draws[f.id].count > 0;
      if (bookFilter === 'got') return on;
      if (TIER_HEX[bookFilter]) return f.tier === bookFilter;
      return true;
    });
    const cards = list.map((f, i) => {
      const rec = book.draws[f.id], on = rec && rec.count > 0;
      if (on) {
        return `<button class="ft-mini ft-t-${f.tier}${f.tier === 'sp' ? ' special' : ''}" data-book="${f.id}" style="--i:${i}" type="button" aria-label="第${f.no}签 ${f.title}">
          <span class="m-top"><span class="mno">${pad2(f.id)}</span><span class="mchip">${TIERS[f.tier].label}</span></span>
          <span class="mtitle">${f.title}</span>
          <span class="mtier"><em>${rec.last || '—'}</em>${rec.count > 1 ? `<span>×${rec.count}</span>` : ''}</span>
        </button>`;
      }
      const sp = f.tier === 'sp';
      return `<div class="ft-mini locked ft-t-${f.tier}${sp ? ' special' : ''}" style="--i:${i}" aria-label="未得之签 第${f.no}签">
        <span class="m-top"><span class="mno">${pad2(f.id)}</span></span>
        <span class="mtitle">${sp ? '待缘' : '未启'}</span>
        <span class="mtier"><span>${sp ? 'SPECIAL' : 'SEALED'}</span></span>
      </div>`;
    }).join('');
    // latest collected
    let latest = null;
    for (const f of FORTUNES) { const r = book.draws[f.id]; if (r && r.count > 0 && (!latest || (r.last || '') >= (latest.r.last || ''))) latest = { f, r }; }
    const dist = TIER_ORDER.map(k => `<div class="dist-row ft-t-${k}"><b>${TIERS[k].label}</b><span class="dist-bar"><i style="width:${tierAll[k] ? (tierGot[k] / tierAll[k] * 100).toFixed(1) : 0}%"></i></span><em>${tierGot[k]}/${tierAll[k]}</em></div>`).join('');
    const latestHTML = latest
      ? `<button class="latest ft-t-${latest.f.tier}" data-book="${latest.f.id}" type="button"><span class="lt-tier"><span>最近求得</span><em>NO.${pad2(latest.f.id)}</em></span><span class="lt-title">${latest.f.title}</span><span class="lt-date">${latest.r.last || '—'} · 已藏${latest.r.count > 1 ? ` ×${latest.r.count}` : ''}</span></button>`
      : `<div class="side-empty">尚无签入册。<br>回签亭轻摇签筒，求一支丁未开年签。</div>`;
    bookHost.innerHTML = `
      <div class="ft-book">
        <header class="bk-head">
          <div class="bk-id">
            <div class="bk-overline"><i></i>SNOWVEIL ARCHIVE <span>/</span> LEDGER 01</div>
            <h2 class="bk-title ft-bk-title">藏签册</h2>
            <div class="bk-sub">丁未开年签 · 六十四签全录<span class="bk-sub-en"><i>·</i>FORTUNE LEDGER</span></div>
          </div>
          <div class="bk-stat">
            <div class="ft-bk-count"><b>${pad2(got)}</b><span>/ ${TOTAL_FORTUNES}</span></div>
            <div class="bk-stat-cap">已藏 · COLLECTED</div>
          </div>
        </header>
        <div class="bk-strip" aria-hidden="true">${segs}</div>
        <div class="bk-toolbar">
          <div class="bk-filters" role="tablist">${chips}</div>
          <div class="bk-legend" aria-hidden="true">${legend}</div>
        </div>
        <div class="bk-body">
          <aside class="bk-side">
            <div class="side-block"><h4>签等分布<span>BY GRADE</span></h4>${dist}</div>
            <div class="side-block"><h4>最近求得<span>LATEST</span></h4>${latestHTML}</div>
            <div class="side-block"><div class="bk-barcode"></div><div class="side-foot">SNOWVEIL · DINGWEI 2027<br>ARCHIVE LEDGER — 01/01</div></div>
          </aside>
          <main class="bk-main"><div class="ft-bk-grid">${cards || `<div class="bk-empty">此栏暂无签 · 换个筛选看看</div>`}</div></main>
        </div>
        <footer class="bk-foot">
          <div class="bk-foot-note">LEDGER UPDATED AUTOMATICALLY · 62 支常规签 + 初雪・除夕 2 支特签</div>
          <div class="bk-foot-btns"><button data-ft="close" type="button">收好</button><button class="primary" data-ft="again" type="button">再摇一签</button></div>
        </footer>
      </div>`;
    setView('book');
  }

  // ---- tier celebration fx (screen layer) ----------------------------------
  function showFx(tier) {
    fxEl.innerHTML = '';
    const cfg = TIER_FX[tier] || TIER_FX.ping;
    if (cfg.rays) { const r = document.createElement('div'); r.className = 'ft-rays'; fxEl.appendChild(r); }
    for (let i = 0; i < cfg.count; i++) {
      const s = document.createElement('span'); s.className = 'ft-spark';
      const sz = 3 + Math.random() * 6;
      s.style.left = `${Math.random() * 100}%`;
      s.style.width = `${sz}px`; s.style.height = `${sz}px`;
      s.style.setProperty('--dx', `${(Math.random() - 0.5) * (cfg.rays ? 26 : 12)}vw`);
      s.style.setProperty('--dur', `${1.9 + Math.random() * 1.8}s`);
      s.style.setProperty('--delay', `${Math.random() * 0.9}s`);
      s.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 360)}deg`);
      s.style.setProperty('--sc', cfg.colors[i % cfg.colors.length]);
      fxEl.appendChild(s);
    }
    later(() => { if (fxEl) fxEl.innerHTML = ''; }, 4600);
  }

  // ---- draw lifecycle ------------------------------------------------------
  // First draw of a winter season marks that day as this winter's 初雪日 (when the 初雪签 may come).
  function touchSeason(today) {
    const s = winterSeason(today);
    if (s && book.snowSeason !== s) { book.snowSeason = s; book.firstSnow = today; }
  }
  function beginDraw() {
    const today = dateKey();
    const ids = Object.keys(book.draws).map(Number);
    const sign = drawFortune({ collected: ids, book, today });
    const rec = book.draws[sign.id];
    const meta = { isNew: !rec || rec.count === 0, count: rec ? rec.count + 1 : 1, date: dateLabel() };
    return { sign, meta };
  }
  // 每日一签: deterministic for the calendar day, recorded in book.daily; draws the same stick as a normal shake.
  function beginDailyDraw() {
    const today = dateKey();
    const sign = dailyFortune(today);
    const rec = book.draws[sign.id];
    const meta = { isNew: !rec || rec.count === 0, count: rec ? rec.count + 1 : 1, date: dateLabel(), daily: today };
    return { sign, meta };
  }
  function openDailyCard() {
    const d = dailyState(); if (!d.id) return false;
    const sign = getFortune(d.id); if (!sign) return false;
    const rec = book.draws[sign.id] || { count: 1, last: d.today };
    cardSign = sign;
    cardMeta = { isNew: false, count: rec.count || 1, date: rec.last || d.today, readOnly: true, daily: d.today };
    if (!openState) { openState = true; root.classList.add('open'); root.setAttribute('aria-hidden', 'false'); }
    renderCard(sign, cardMeta);
    return true;
  }
  function presentDraw(sign, meta) {
    if (!sign) return;
    const d = new Date(), today = dateKey(d);
    const rec = book.draws[sign.id] || { count: 0, first: dateLabel(d), last: null };
    const isNew = rec.count === 0;
    rec.count += 1; rec.last = dateLabel(d);
    book.draws[sign.id] = rec; book.total += 1; book.last = sign.id;
    touchSeason(today);
    const daily = meta && meta.daily;
    if (daily) book.daily[daily] = sign.id;
    saveBook(book);
    cardSign = sign; cardMeta = { isNew, count: rec.count, date: dateLabel(d), daily: daily || null };
    if (!openState) { openState = true; root.classList.add('open'); root.setAttribute('aria-hidden', 'false'); }
    renderCard(sign, { isNew, count: rec.count, date: dateLabel(d), daily: daily || null });
    woodDrop(); chime(sign.tier); showFx(sign.tier);
    refreshDailyBtn();
    if (onReveal) onReveal(sign, { isNew, count: rec.count, daily: daily || null });
  }

  // ---- share poster painter (720 × 1180, same visual system as the card) ----
  function buildShareCanvas(sign, meta) {
    const W = 720, H = 1280;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const tier = TIERS[sign.tier], vis = TIER_VIS[sign.tier] || TIER_VIS.ping;
    const [acc, accInk] = TIER_HEX[sign.tier] || TIER_HEX.ping;
    const sun = '"SimSun","Songti SC","STSong",serif', hei = '"Microsoft YaHei","PingFang SC",sans-serif', geo = 'Georgia,"Times New Roman",serif';
    const when = meta.date || dateLabel();
    // charcoal ground + engineering grid
    const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#121923'); bg.addColorStop(.55, '#0b1017'); bg.addColorStop(1, '#080b10');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(217,178,115,.055)'; c.lineWidth = 1;
    for (let y = 0; y < H; y += 34) { c.beginPath(); c.moveTo(0, y + .5); c.lineTo(W, y + .5); c.stroke(); }
    for (let x = 0; x < W; x += 34) { c.beginPath(); c.moveTo(x + .5, 0); c.lineTo(x + .5, H); c.stroke(); }
    // top rail
    c.fillStyle = acc; c.fillRect(0, 0, 8, 100);
    c.fillStyle = '#f4ead6'; c.font = `bold 32px ${sun}`; c.textBaseline = 'alphabetic'; c.fillText('雪隐古寺', 48, 58);
    c.fillStyle = '#c99c5e'; c.font = `13px ${geo}`; c.fillText('S N O W V E I L   A R C H I V E   /   D I N G W E I   2 0 2 7', 48, 82);
    c.textAlign = 'right'; c.fillStyle = '#8f95a0'; c.font = `13px ${geo}`; c.fillText('FORTUNE RECORD', 672, 40);
    c.fillStyle = '#f0cf95'; c.font = `40px ${geo}`; c.fillText(`NO.${pad2(sign.id)}`, 672, 82); c.textAlign = 'left';
    c.fillStyle = '#b08c58'; c.fillRect(44, 96, 632, 2);
    // paper slip
    const PX = 42, PY = 116, PW = 636, PH = 1092, notch = 22;
    const paperPath = () => { c.beginPath(); c.moveTo(PX, PY); c.lineTo(PX + PW, PY); c.lineTo(PX + PW, PY + PH - notch); c.lineTo(PX + PW - notch, PY + PH); c.lineTo(PX, PY + PH); c.closePath(); };
    const pg = c.createLinearGradient(PX, PY, PX + PW, PY + PH); pg.addColorStop(0, '#f6efe1'); pg.addColorStop(.55, '#ece2d0'); pg.addColorStop(1, '#e2d6c0');
    c.fillStyle = pg; paperPath(); c.fill();
    c.save(); paperPath(); c.clip();
    c.strokeStyle = 'rgba(120,96,64,.045)'; c.lineWidth = 1;
    for (let y = PY; y < PY + PH; y += 4) { c.beginPath(); c.moveTo(PX, y + .5); c.lineTo(PX + PW, y + .5); c.stroke(); }
    // halftone corner
    c.fillStyle = 'rgba(56,40,24,.16)';
    for (let i = 0; i < 16; i++) for (let j = 0; j < 13; j++) { const x = PX + 12 + i * 7 + (j % 2 ? 3.5 : 0), y = PY + PH - 12 - j * 7; if (i + j < 21) { c.beginPath(); c.arc(x, y, 1.3, 0, 6.283); c.fill(); } }
    // accent top rule
    c.fillStyle = acc; c.fillRect(PX, PY, PW * 0.34, 7); c.fillStyle = '#b08c58'; c.fillRect(PX + PW * 0.34, PY + 2.5, PW * 0.66, 2);
    c.restore();
    // ghost numeral
    c.save(); c.fillStyle = 'rgba(29,23,17,.062)'; c.font = `bold 236px ${geo}`; c.textAlign = 'right'; c.fillText(pad2(sign.id), PX + PW - 14, PY + 252); c.restore();
    // registration crosses
    const reg = (x, y) => { c.strokeStyle = 'rgba(127,100,64,.65)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.moveTo(x, y - 7); c.lineTo(x, y + 7); c.stroke(); };
    reg(PX + 22, PY + 24); reg(PX + PW - 22, PY + 24); reg(PX + 22, PY + PH - 22); reg(PX + PW - 22, PY + PH - 22);
    // header row
    c.textBaseline = 'alphabetic'; c.fillStyle = '#7c6850'; c.font = `700 18px ${hei}`; c.fillText(sign.tier === 'sp' ? '丁 未 开 年 签  ·  隐 藏 特 签' : '丁 未 开 年 签  ·  签 文 档 案', PX + 46, PY + 52);
    c.textAlign = 'right'; c.fillStyle = '#9c3223'; c.font = `bold 22px ${sun}`; c.fillText(`第${sign.no}签`, PX + PW - 46, PY + 52); c.textAlign = 'left';
    // seal block
    const SX = PX + 44, SY = PY + 74, SW = 132, SH = 144, cut = 18;
    c.save();
    c.beginPath(); c.moveTo(SX, SY); c.lineTo(SX + SW, SY); c.lineTo(SX + SW, SY + SH - cut); c.lineTo(SX + SW - cut, SY + SH); c.lineTo(SX, SY + SH); c.closePath(); c.fillStyle = acc; c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,.28)'; for (let yy = SY + 4; yy < SY + SH; yy += 6) for (let xx = SX + 4 + ((yy - SY) / 6 % 2 ? 3 : 0); xx < SX + SW; xx += 6) { c.beginPath(); c.arc(xx, yy, 1.1, 0, 6.283); c.fill(); } c.restore();
    c.fillStyle = accInk; c.font = `10px ${geo}`; c.textAlign = 'left'; c.fillText(`RANK ${vis.rank} · ${vis.en}`, SX + 13, SY + 20);
    c.font = `bold ${tier.label.length > 1 ? 48 : 62}px ${sun}`; c.fillText(tier.label, SX + (tier.label.length > 1 ? 12 : 14), SY + (tier.label.length > 1 ? 86 : 92));
    c.font = `600 14px ${hei}`; c.fillText(tier.epithet.split('').join(' '), SX + 14, SY + 124);
    c.restore();
    // title block
    const TX = SX + SW + 22;
    c.fillStyle = '#7a674e'; c.font = `600 16px ${hei}`; c.fillText(`丁未 · 第${sign.no}签 · ${tier.name}`, TX, SY + 26);
    c.fillStyle = '#1c150e'; c.font = `bold 56px ${sun}`; c.fillText(sign.title, TX - 2, SY + 94);
    c.fillStyle = acc; c.fillRect(TX, SY + 114, 22, 3);
    c.fillStyle = '#4b3b29'; c.font = `17px ${hei}`; c.fillText(`签等 · ${tier.label}　｜　所求 ${when}`, TX + 30, SY + 121);
    // poem — four-line quatrain
    const poc = PX + 44, pow = PW - 88, pTop = PY + 240, pBot = PY + 478;
    c.strokeStyle = 'rgba(56,40,24,.30)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(poc, pTop); c.lineTo(poc + pow, pTop); c.moveTo(poc, pBot); c.lineTo(poc + pow, pBot); c.stroke();
    c.save(); c.translate(poc + pow / 2, pTop); c.rotate(Math.PI / 4); c.fillStyle = '#ece2d0'; c.fillRect(-5, -5, 10, 10); c.strokeStyle = 'rgba(56,40,24,.5)'; c.lineWidth = 1.2; c.strokeRect(-5, -5, 10, 10); c.restore();
    c.fillStyle = '#9a8467'; c.font = `12px ${geo}`; c.textAlign = 'center'; c.fillText('V E R S E', PX + PW / 2, pTop + 23);
    c.fillStyle = '#211910'; c.font = `38px ${sun}`;
    for (let i = 0; i < 4; i++) c.fillText(sign.poem[i] || '', PX + PW / 2, pTop + 66 + i * 49);
    c.textAlign = 'left';
    // dims
    const dims = [['心绪', sign.dims.xinxu], ['因缘', sign.dims.yinyuan], ['前程', sign.dims.qiancheng]];
    let y = PY + 500;
    dims.forEach(([label, txt], idx) => {
      const bx = poc, bw = pow, bh = 122;
      c.fillStyle = 'rgba(255,252,244,.5)'; c.fillRect(bx, y, bw, bh);
      c.strokeStyle = 'rgba(56,40,24,.18)'; c.lineWidth = 1.2; c.strokeRect(bx + .5, y + .5, bw - 1, bh - 1);
      c.fillStyle = '#9c815a'; c.font = `italic 16px ${geo}`; c.fillText(`0${idx + 1}`, bx + 14, y + 30);
      c.fillStyle = '#1b1610'; c.fillRect(bx + 40, y + 16, 44, 90);
      c.fillStyle = '#f2e7d3'; c.font = `17px ${sun}`; c.textAlign = 'center';
      c.fillText(label[0], bx + 62, y + 52); c.fillText(label[1], bx + 62, y + 86); c.textAlign = 'left';
      // fit body text in up to 2 lines (shrink font if needed)
      const tX = bx + 100, maxW = bw - 112; let fs = 23, lines = [];
      for (; fs >= 18; fs -= 1) {
        c.font = `${fs}px ${hei}`; lines = []; let line = '';
        for (const ch of txt) { if (c.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch; }
        if (line) lines.push(line);
        if (lines.length <= 2) break;
      }
      if (lines.length > 2) { lines = lines.slice(0, 2); lines[1] = lines[1].slice(0, -1) + '…'; }
      c.fillStyle = '#30261a'; lines.forEach((ln, i) => c.fillText(ln, tX, y + (lines.length === 1 ? 70 : (i === 0 ? 54 : 92))));
      y += bh + 9;
    });
    // 宜忌
    const yy = y + 34;
    c.font = `bold 21px ${sun}`; c.fillStyle = '#2c6a4f'; c.fillText('宜', poc, yy);
    c.font = `22px ${hei}`; c.fillStyle = '#3a2d20'; c.fillText(sign.yi.join(' · '), poc + 36, yy);
    c.font = `bold 21px ${sun}`; c.fillStyle = '#9c3527'; c.fillText('忌', poc + 330, yy);
    c.fillStyle = '#3a2d20'; c.font = `22px ${hei}`; c.fillText(sign.ji.join(' · '), poc + 366, yy);
    // footer inside slip
    c.strokeStyle = 'rgba(56,40,24,.32)'; c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(poc, PY + PH - 66); c.lineTo(poc + pow, PY + PH - 66); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#85725a'; c.font = `15px ${hei}`; c.fillText(`雪隐古寺 · 藏签册　｜　求得于 ${when}`, poc, PY + PH - 38);
    c.fillStyle = '#a4542c'; c.font = `13px ${geo}`; c.fillText('SNOWVEIL ARCHIVE · DINGWEI 2027', poc, PY + PH - 16);
    // red chop
    c.save(); c.translate(PX + PW - 76, PY + PH - 64); c.rotate(-0.16);
    c.strokeStyle = 'rgba(168,42,30,.86)'; c.lineWidth = 3.5; c.strokeRect(-27, -27, 54, 54);
    c.strokeStyle = 'rgba(168,42,30,.5)'; c.lineWidth = 1.2; c.strokeRect(-22, -22, 44, 44);
    c.fillStyle = 'rgba(168,42,30,.9)'; c.font = `bold 28px ${sun}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('藏', 0, 2);
    c.restore(); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    // bottom barcode strip
    const bx0 = 48, by0 = 1210; let seed = 20270101 + sign.id * 97;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    c.fillStyle = '#c8a066';
    for (let x = bx0; x < bx0 + 210;) { const w = 1 + Math.floor(rnd() * 3); c.fillRect(x, by0, w, 30); x += w + 1 + Math.floor(rnd() * 3); }
    c.fillStyle = '#8b93a0'; c.font = `12px ${geo}`; c.fillText(`SNV-${pad2(sign.id)}-${vis.rank}-2027`, bx0, by0 + 48);
    c.textAlign = 'right'; c.fillStyle = '#7f8794'; c.font = `15px ${hei}`; c.fillText('签文仅供娱乐 · 新岁顺遂', W - 46, by0 + 24); c.textAlign = 'left';
    return cv;
  }
  function openShare() {
    if (!cardSign) return;
    try {
      const cv = buildShareCanvas(cardSign, cardMeta || {});
      shareUrl = cv.toDataURL('image/png');
      shareImg.src = shareUrl;
    } catch (e) { shareImg.removeAttribute('src'); }
    shareEl.classList.add('on');
  }
  function saveShare() {
    if (!shareUrl || !cardSign) return;
    const a = document.createElement('a'); a.href = shareUrl; a.download = `雪隐灵签_第${cardSign.no}签_${cardSign.title}.png`;
    document.body.appendChild(a); a.click(); a.remove();
  }

  // ---- pointer / actions ---------------------------------------------------
  root.addEventListener('click', e => {
    const f = e.target.closest('[data-filter]');
    if (f) { const next = f.dataset.filter || 'all'; if (next !== bookFilter) { bookFilter = next; renderBook(); } return; }
    const t = e.target.closest('[data-ft], [data-book]');
    if (!t) return;
    if (t.dataset.book) {
      const id = Number(t.dataset.book); const sign = FORTUNES.find(s => s.id === id); const rec = book.draws[id];
      if (!sign || !rec) return;
      cardSign = sign; cardMeta = { isNew: false, count: rec.count, date: rec.last };
      renderCard(sign, { isNew: false, count: rec.count, date: rec.last, readOnly: true });
      return;
    }
    const act = t.dataset.ft;
    if (act === 'scrim' || act === 'close') close();
    else if (act === 'book') renderBook();
    else if (act === 'respond') close(false, true);
    else if (act === 'again') { close(true); if (opts.onAgain) opts.onAgain(); }
    else if (act === 'backBook') renderBook();
    else if (act === 'share') openShare();
    else if (act === 'closeShare') shareEl.classList.remove('on');
    else if (act === 'saveShare') saveShare();
  });
  root.addEventListener('wheel', e => e.stopPropagation(), { passive: true });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (shareEl.classList.contains('on')) { shareEl.classList.remove('on'); e.stopPropagation(); return; }
    if (openState) { close(); e.stopPropagation(); }
  }, true);

  function open(startView = 'card') {
    if (startView === 'book') renderBook();
    else if (cardSign) { renderCard(cardSign, cardMeta || { isNew: false, count: 1 }); }
    openState = true; root.classList.add('open'); root.setAttribute('aria-hidden', 'false');
  }
  function close(again = false, respond = false) {
    if (!openState) return;
    const sign = cardSign, meta = cardMeta || {};
    openState = false; root.classList.remove('open'); root.setAttribute('aria-hidden', 'true');
    shareEl.classList.remove('on'); clearTimers(); fxEl.innerHTML = '';
    if (onClose) onClose({ again: !!again, respond: !!respond, readOnly: !!(view === 'card' && meta.readOnly), sign, daily: !!meta.daily });
  }

  return {
    root, bar, open, close,
    setRitualBar, beginDraw, presentDraw,
    beginDailyDraw, openDailyCard, refreshDailyBtn,
    dailyInfo: dailyState,
    showBook: () => { open('book'); },
    get isOpen() { return openState; }, get view() { return view; }, get book() { return book; },
    debugDraw(id) {
      const sign = FORTUNES.find(f => f.id === Number(id)); if (!sign) return false;
      const rec = book.draws[sign.id];
      presentDraw(sign, { isNew: !rec || rec.count === 0, count: (rec ? rec.count : 0) + 1, date: dateLabel() });
      return true;
    },
    debugShare: openShare
  };
}
