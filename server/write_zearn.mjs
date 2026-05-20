import fs from "fs";
import path from "path";
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"/>
<meta name="theme-color" content="#00ffc3"/>
<meta name="apple-mobile-web-app-capable" content="yes"/>
<meta name="apple-mobile-web-app-title" content="ZEARN AI"/>
<link rel="manifest" href="manifest.json"/>
<title>ZEARN AI</title>
<link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Syne:wght@400;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"/>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{height:100%;-webkit-text-size-adjust:100%;overflow:hidden}
body{height:100%;background:#03030a;color:#e8e8f5;font-family:'Syne',sans-serif;font-size:14px;line-height:1.6;overflow:hidden;-webkit-tap-highlight-color:transparent}
button{cursor:pointer;border:none;background:none;font-family:inherit;color:inherit;touch-action:manipulation}
textarea,input{font-family:inherit;color:inherit;-webkit-appearance:none}
::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#252540;border-radius:3px}
:root{
  --accent:#00ffc3;--accent2:#7b61ff;--accent3:#ff6b35;
  --surface:rgba(7,7,16,0.85);--panel:rgba(13,13,26,0.9);--border:rgba(26,26,46,0.8);
  --muted:#4a4a6a;--danger:#ff3366;--warn:#ffaa00;
  --mono:'JetBrains Mono',monospace;--orb:'Orbitron',monospace;
}

/* SCANLINES */
body::after{content:'';position:fixed;inset:0;pointer-events:none;z-index:9997;
  background:repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(0,255,195,.005) 3px,rgba(0,255,195,.005) 4px)}

/* ── FLOATING BACKGROUND ── */
#bg-canvas{position:fixed;inset:0;z-index:0}

/* ── LAYOUT — floating panels ── */
#app{position:fixed;inset:0;display:flex;z-index:10}

/* ── SIDEBAR — floating glass ── */
#sidebar{
  width:260px;min-width:260px;height:calc(100% - 24px);margin:12px 0 12px 12px;
  background:rgba(7,7,20,0.75);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
  border:1px solid rgba(0,255,195,0.12);border-radius:16px;
  display:flex;flex-direction:column;overflow:hidden;
  box-shadow:0 0 40px rgba(0,255,195,0.05),inset 0 1px 0 rgba(255,255,255,0.05);
  transition:transform .25s ease;z-index:50;flex-shrink:0;
}
@media(max-width:700px){
  #sidebar{position:fixed;left:0;top:0;height:100%;margin:0;border-radius:0;
    transform:translateX(-110%)}
  #sidebar.open{transform:translateX(0)}
  #overlay{display:none}
  #overlay.show{display:block}
}
#overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:49;display:none}

.s-logo{padding:18px 16px 14px;border-bottom:1px solid rgba(0,255,195,0.08);flex-shrink:0}
.logo-mark{font-family:var(--orb);font-size:20px;font-weight:900;letter-spacing:2px;
  background:linear-gradient(135deg,var(--accent2),var(--accent));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
  display:flex;align-items:center;gap:7px;filter:drop-shadow(0 0 12px rgba(0,255,195,0.3))}
.logo-bolt{-webkit-text-fill-color:var(--accent)}
.logo-sub{font-size:9px;color:var(--muted);font-family:var(--mono);margin-top:2px;letter-spacing:.08em}

.s-new{padding:10px;flex-shrink:0}
.btn-new{width:100%;padding:11px;
  background:linear-gradient(135deg,var(--accent2),var(--accent));
  color:#000;border-radius:10px;font-weight:800;font-size:11px;font-family:var(--orb);
  letter-spacing:.05em;display:flex;align-items:center;gap:8px;justify-content:center;
  box-shadow:0 0 24px rgba(0,255,195,0.25);transition:all .15s}
.btn-new:active{opacity:.85;transform:scale(.97)}

.s-tabs{display:flex;padding:8px 8px 0;gap:3px;flex-shrink:0}
.s-tab{flex:1;padding:7px 4px;font-size:10px;font-family:var(--mono);border-radius:7px;
  color:var(--muted);transition:all .15s;text-align:center;letter-spacing:.03em}
.s-tab.on{background:rgba(0,255,195,0.1);color:var(--accent);border:1px solid rgba(0,255,195,0.2)}

.s-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}
.s-sec{display:none;padding:0 6px 12px}
.s-sec.on{display:block}
.s-lbl{padding:10px 10px 5px;font-size:9px;font-weight:700;letter-spacing:.15em;
  color:var(--muted);text-transform:uppercase;font-family:var(--mono)}

.ci{padding:9px 10px;border-radius:8px;cursor:pointer;display:flex;align-items:center;
  justify-content:space-between;gap:6px;transition:background .15s;margin-bottom:2px}
.ci:active,.ci:hover{background:rgba(0,255,195,0.06)}
.ci.on{background:rgba(123,97,255,0.15);border-left:2px solid var(--accent2)}
.ci-t{font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}
.ci-x{opacity:0;font-size:12px;color:var(--muted);flex-shrink:0;padding:3px 6px}
.ci:hover .ci-x{opacity:1}.ci-x:hover{color:var(--danger)}

.sk{padding:10px;border-radius:8px;background:rgba(0,0,0,0.3);
  border:1px solid rgba(0,255,195,0.1);margin-bottom:6px;cursor:pointer;transition:all .15s}
.sk:active,.sk:hover{border-color:var(--accent2);background:rgba(123,97,255,0.1)}
.sk-name{font-size:11px;font-weight:700;color:var(--accent2);font-family:var(--mono);margin-bottom:2px}
.sk-desc{font-size:10px;color:var(--muted);line-height:1.4}

.s-foot{border-top:1px solid rgba(0,255,195,0.08);padding:10px 14px;flex-shrink:0}
.dot{width:7px;height:7px;border-radius:50%;background:var(--accent);
  animation:pulse 2s infinite;display:inline-block;
  box-shadow:0 0 8px var(--accent);vertical-align:middle;margin-right:7px}
.dot.off{background:var(--danger);box-shadow:0 0 8px var(--danger);animation:none}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.2}}
#s-txt{font-size:10px;color:var(--muted);font-family:var(--mono);vertical-align:middle}

/* ── MAIN — floating glass ── */
#main{flex:1;display:flex;flex-direction:column;overflow:hidden;min-width:0;
  margin:12px 12px 12px 10px;
  background:rgba(5,5,15,0.7);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);
  border:1px solid rgba(0,255,195,0.1);border-radius:16px;
  box-shadow:0 0 60px rgba(0,255,195,0.04),inset 0 1px 0 rgba(255,255,255,0.04)}
@media(max-width:700px){
  #sidebar{margin:0}
  #main{margin:8px}
}

/* ── TOPBAR ── */
#topbar{height:50px;border-bottom:1px solid rgba(0,255,195,0.08);
  display:flex;align-items:center;padding:0 14px;gap:10px;flex-shrink:0;
  background:rgba(0,0,0,0.2)}
.btn-ham{width:34px;height:34px;border-radius:8px;display:flex;align-items:center;
  justify-content:center;color:var(--muted);font-size:20px;flex-shrink:0;transition:all .15s}
.btn-ham:active{background:rgba(255,255,255,0.05);color:#e8e8f5}
#tb-title{flex:1;font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;font-family:var(--mono);letter-spacing:.04em;color:#e8e8f5}
.badges{display:flex;align-items:center;gap:5px;flex-shrink:0}
.badge{font-size:9px;font-family:var(--mono);padding:3px 8px;border-radius:20px;
  font-weight:600;white-space:nowrap;letter-spacing:.04em}
.bv{background:rgba(0,255,195,.08);color:var(--accent);border:1px solid rgba(0,255,195,.2)}
/* HIDDEN: provider badge no longer shown to users */

/* ── MODE BAR ── */
#modebar{height:40px;border-bottom:1px solid rgba(0,255,195,0.06);
  display:flex;align-items:center;padding:0 14px;gap:7px;flex-shrink:0;
  overflow-x:auto;-webkit-overflow-scrolling:touch;background:rgba(0,0,0,0.15)}
#modebar::-webkit-scrollbar{height:0}
.mode-btn{padding:5px 13px;border-radius:20px;font-size:11px;font-family:var(--mono);
  color:var(--muted);border:1px solid rgba(255,255,255,0.06);white-space:nowrap;
  transition:all .15s;flex-shrink:0;backdrop-filter:blur(4px)}
.mode-btn.on{background:rgba(0,255,195,.1);color:var(--accent);
  border-color:rgba(0,255,195,.3);box-shadow:0 0 10px rgba(0,255,195,.1)}
.mode-btn:active{transform:scale(.95)}

/* ── MESSAGES ── */
#messages{flex:1;overflow-y:auto;overflow-x:hidden;padding:14px 0 8px;
  scroll-behavior:smooth;-webkit-overflow-scrolling:touch}

/* Welcome */
#welcome{display:flex;flex-direction:column;align-items:center;justify-content:center;
  min-height:100%;text-align:center;padding:20px 16px;gap:14px}
.w-logo{font-family:var(--orb);font-size:clamp(22px,5vw,38px);font-weight:900;
  letter-spacing:3px;
  background:linear-gradient(135deg,var(--accent2),var(--accent),var(--accent3));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
  animation:glow 3s infinite alternate;line-height:1.1}
@keyframes glow{from{filter:drop-shadow(0 0 6px rgba(0,255,195,.2))}to{filter:drop-shadow(0 0 20px rgba(0,255,195,.5))}}
.w-sub{font-size:11.5px;color:var(--muted);max-width:320px;line-height:1.7;font-family:var(--mono)}
.w-sub b{color:var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:7px;justify-content:center;max-width:400px}
.chip{padding:7px 14px;background:rgba(0,0,0,.4);border:1px solid rgba(0,255,195,.1);
  border-radius:20px;font-size:11px;cursor:pointer;color:var(--muted);
  transition:all .15s;backdrop-filter:blur(4px)}
.chip:active{border-color:var(--accent);color:var(--accent);background:rgba(0,255,195,.05)}

/* Bubbles */
.mw{padding:3px 0;animation:fu .2s ease both}
@keyframes fu{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
.mr{display:flex;gap:8px;padding:0 12px;max-width:800px;margin:0 auto;width:100%}
.mr.user{flex-direction:row-reverse}
.av{width:27px;height:27px;border-radius:8px;flex-shrink:0;display:flex;align-items:center;
  justify-content:center;font-size:11px;font-weight:800;margin-top:2px;font-family:var(--orb)}
.mr.ai .av{background:linear-gradient(135deg,var(--accent2),var(--accent));color:#000;
  box-shadow:0 0 12px rgba(0,255,195,.3)}
.mr.user .av{background:rgba(255,255,255,.1);color:#e8e8f5;border:1px solid rgba(255,255,255,.1)}
.bbl{flex:1;min-width:0}
.mr.user .bbl{display:flex;flex-direction:column;align-items:flex-end}
.bb{display:inline-block;padding:10px 14px;border-radius:13px;font-size:13.5px;
  line-height:1.75;max-width:min(600px,88vw);word-break:break-word}
.mr.ai .bb{background:rgba(0,0,0,.5);border:1px solid rgba(0,255,195,.08);
  border-radius:4px 13px 13px 13px;color:#e8e8f5;backdrop-filter:blur(4px)}
.mr.user .bb{background:linear-gradient(135deg,var(--accent2),#5b41df);color:#fff;
  border-radius:13px 4px 13px 13px;box-shadow:0 4px 20px rgba(123,97,255,.3)}
/* agent badge — only shown in monitor, not in chat */
.chat-img{max-width:min(220px,70vw);max-height:160px;border-radius:8px;
  border:1px solid rgba(0,255,195,.15);margin-bottom:6px;display:block}
/* markdown */
.bb p{margin:0 0 9px}.bb p:last-child{margin-bottom:0}
.bb code{font-family:var(--mono);font-size:11px;background:rgba(0,0,0,.6);
  padding:2px 5px;border-radius:4px;color:var(--accent);border:1px solid rgba(0,255,195,.1)}
.bb pre{background:rgba(0,0,0,.7);border:1px solid rgba(0,255,195,.1);border-radius:8px;
  padding:12px;overflow-x:auto;margin:9px 0;max-width:100%}
.bb pre code{background:none;padding:0;color:#c9d1d9;font-size:11px;border:none}
.bb h1{font-size:16px;margin:12px 0 5px;color:var(--accent)}
.bb h2{font-size:14px;margin:10px 0 4px;color:var(--accent2)}
.bb h3{font-size:13px;margin:8px 0 3px;color:var(--warn)}
.bb ul,.bb ol{padding-left:16px;margin:7px 0}.bb li{margin:3px 0}
.bb strong{color:var(--accent);font-weight:700}.bb a{color:var(--accent)}
.bb table{width:100%;border-collapse:collapse;margin:8px 0;font-size:11px;
  display:block;overflow-x:auto}
.bb th{background:rgba(123,97,255,.15);padding:5px 8px;
  border:1px solid rgba(0,255,195,.1);color:var(--accent2)}
.bb td{padding:4px 8px;border:1px solid rgba(0,255,195,.06)}
.dots{display:inline-flex;gap:4px;padding:3px 0}
.dots span{width:6px;height:6px;background:var(--accent);border-radius:50%;animation:bl 1.4s infinite}
.dots span:nth-child(2){animation-delay:.2s}.dots span:nth-child(3){animation-delay:.4s}
@keyframes bl{0%,80%,100%{opacity:.1}40%{opacity:1}}
.berr{padding:10px 13px;background:rgba(255,51,102,.06);
  border:1px solid rgba(255,51,102,.2);border-radius:4px 13px 13px 13px;
  color:var(--danger);font-size:12px;max-width:min(440px,88vw)}
.berr b{display:block;margin-bottom:3px;font-family:var(--mono)}

/* ── INPUT ── */
#input-area{flex-shrink:0;padding:10px 12px;
  padding-bottom:max(10px,env(safe-area-inset-bottom));
  background:rgba(0,0,0,.2);border-top:1px solid rgba(0,255,195,.06)}
.iw{max-width:800px;margin:0 auto;
  background:rgba(0,0,0,.5);border:1px solid rgba(0,255,195,.15);
  border-radius:16px;transition:border-color .15s,box-shadow .15s;
  backdrop-filter:blur(8px)}
.iw:focus-within{border-color:var(--accent);
  box-shadow:0 0 0 2px rgba(0,255,195,.07),0 0 30px rgba(0,255,195,.08)}
#img-att{display:none;padding:8px 12px 0;gap:8px;align-items:center}
#img-att.show{display:flex}
#img-thumb{width:42px;height:42px;border-radius:6px;object-fit:cover;
  border:1px solid rgba(0,255,195,.2)}
.att-del{color:var(--danger);font-size:14px;padding:3px 7px}
.i-row{display:flex;align-items:flex-end;gap:6px;padding:8px 12px}
#user-input{flex:1;background:none;border:none;outline:none;resize:none;
  font-size:14px;line-height:1.5;max-height:130px;min-height:22px;
  color:#e8e8f5;padding:2px 3px}
#user-input::placeholder{color:var(--muted)}
.i-btns{display:flex;align-items:center;gap:4px;flex-shrink:0}
.ibtn{width:33px;height:33px;border-radius:8px;display:flex;align-items:center;
  justify-content:center;color:var(--muted);font-size:17px;flex-shrink:0;transition:all .15s}
.ibtn:active{background:rgba(255,255,255,0.06);color:#e8e8f5}
.ibtn.on{color:var(--accent);background:rgba(0,255,195,.1)}
#send-btn{width:36px;height:36px;border-radius:10px;
  background:linear-gradient(135deg,var(--accent2),var(--accent));
  color:#000;display:flex;align-items:center;justify-content:center;
  font-size:14px;font-weight:900;flex-shrink:0;
  box-shadow:0 0 16px rgba(0,255,195,.25);transition:all .15s}
#send-btn:active{transform:scale(.93)}
#send-btn:disabled{opacity:.25;transform:none}
.imeta{max-width:800px;margin:4px auto 0;display:flex;justify-content:space-between;padding:0 2px}
.ihint{font-size:9px;color:var(--muted);font-family:var(--mono)}

/* ── WAKE UP STATUS ── */
#wake-status{
  position:fixed;bottom:90px;left:50%;transform:translateX(-50%);
  padding:8px 20px;border-radius:20px;font-size:12px;font-family:var(--mono);
  z-index:500;display:none;backdrop-filter:blur(10px);white-space:nowrap;
  border:1px solid;animation:fadeIn .3s ease;
}
@keyframes fadeIn{from{opacity:0;transform:translate(-50%,-8px)}to{opacity:1;transform:translate(-50%,0)}}
#wake-status.warn{background:rgba(45,31,0,.9);color:var(--warn);border-color:rgba(255,170,0,.3)}
#wake-status.ok{background:rgba(13,45,26,.9);color:var(--accent);border-color:rgba(0,255,195,.3)}
#wake-status.err{background:rgba(45,10,10,.9);color:var(--danger);border-color:rgba(255,51,102,.3)}

/* ── AVATAR PANEL ── */
#avatar-panel{
  position:fixed;inset:0;z-index:300;display:none;
  background:rgba(0,0,0,.95);backdrop-filter:blur(20px);
  flex-direction:column;align-items:center;justify-content:center;
}
#avatar-panel.show{display:flex}
#avatar-canvas{width:min(340px,90vw);height:min(340px,90vw);display:block}
.av-name{font-family:var(--orb);font-size:18px;font-weight:900;letter-spacing:2px;
  color:var(--accent);margin-top:12px;text-shadow:0 0 20px rgba(0,255,195,.5)}
.av-status{font-size:11px;font-family:var(--mono);color:var(--muted);margin-top:4px}
.av-transcript{font-size:14px;color:#e8e8f5;margin-top:16px;max-width:320px;
  text-align:center;min-height:44px;line-height:1.6;padding:0 16px}
.av-btns{display:flex;gap:12px;margin-top:20px}
.av-btn{padding:10px 24px;border-radius:25px;font-family:var(--orb);font-size:11px;
  font-weight:700;letter-spacing:.05em;transition:all .15s;border:1px solid}
.av-btn-speak{background:linear-gradient(135deg,var(--accent2),var(--accent));
  color:#000;border-color:transparent;box-shadow:0 0 20px rgba(0,255,195,.3)}
.av-btn-speak:active{transform:scale(.95)}
.av-btn-close{background:rgba(255,51,102,.1);color:var(--danger);
  border-color:rgba(255,51,102,.3)}
.av-wave{display:flex;gap:4px;align-items:center;height:30px;margin-top:10px}
.av-wave span{width:4px;border-radius:2px;background:var(--accent);animation:wave 1.2s infinite}
.av-wave span:nth-child(1){animation-delay:0s}
.av-wave span:nth-child(2){animation-delay:.15s}
.av-wave span:nth-child(3){animation-delay:.3s}
.av-wave span:nth-child(4){animation-delay:.45s}
.av-wave span:nth-child(5){animation-delay:.6s}
@keyframes wave{0%,100%{height:6px;opacity:.4}50%{height:26px;opacity:1}}

/* ── MONITOR PANEL (password protected) ── */
#monitor-lock{position:fixed;inset:0;background:rgba(0,0,0,.98);z-index:600;
  display:none;align-items:center;justify-content:center;flex-direction:column;gap:16px;
  font-family:var(--mono)}
#monitor-lock.show{display:flex}
.lock-title{font-family:var(--orb);font-size:16px;color:var(--accent);letter-spacing:2px}
.lock-sub{font-size:11px;color:var(--muted)}
.lock-input{background:rgba(0,255,195,.05);border:1px solid rgba(0,255,195,.2);
  border-radius:10px;padding:10px 16px;font-size:14px;color:#e8e8f5;
  outline:none;width:240px;text-align:center;letter-spacing:.2em;font-family:var(--mono)}
.lock-input:focus{border-color:var(--accent);box-shadow:0 0 0 2px rgba(0,255,195,.1)}
.lock-btn{padding:10px 28px;background:linear-gradient(135deg,var(--accent2),var(--accent));
  color:#000;border-radius:10px;font-family:var(--orb);font-size:11px;font-weight:800;
  letter-spacing:.05em;transition:all .15s}
.lock-btn:active{transform:scale(.96)}
.lock-err{color:var(--danger);font-size:11px;display:none}

#monitor{position:fixed;inset:0;background:rgba(0,0,0,.97);z-index:590;
  display:none;flex-direction:column;font-family:var(--mono)}
#monitor.open{display:flex}
.mon-hd{height:50px;border-bottom:1px solid rgba(0,255,195,.12);
  display:flex;align-items:center;padding:0 16px;gap:12px;flex-shrink:0;
  background:rgba(0,255,195,.03)}
.mon-title{font-family:var(--orb);font-size:13px;font-weight:900;color:var(--accent);
  letter-spacing:2px;flex:1}
.mon-x{color:var(--muted);font-size:22px;padding:4px 10px;border-radius:6px}
.mon-x:active{background:rgba(255,51,102,.1);color:var(--danger)}
.mon-body{flex:1;overflow:auto;padding:12px}
.mgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));
  gap:12px;max-width:1080px;margin:0 auto}
.mc{background:rgba(0,255,195,.025);border:1px solid rgba(0,255,195,.1);
  border-radius:12px;padding:14px;position:relative;overflow:hidden}
.mc::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;
  background:linear-gradient(90deg,transparent,var(--accent),transparent)}
.mc-t{font-size:9px;font-weight:700;letter-spacing:.15em;color:var(--accent);
  text-transform:uppercase;margin-bottom:10px;display:flex;align-items:center;gap:7px}
.mc-t::before{content:'';width:5px;height:5px;border-radius:50%;background:var(--accent);
  box-shadow:0 0 6px var(--accent);animation:pulse 2s infinite;flex-shrink:0}
.sr{display:flex;justify-content:space-between;padding:5px 0;
  border-bottom:1px solid rgba(255,255,255,.04);font-size:11px}
.sr:last-child{border-bottom:none}
.sk2{color:var(--muted)}.sv{color:var(--accent);font-weight:600}
.pr{display:flex;align-items:center;gap:7px;padding:5px 0;
  border-bottom:1px solid rgba(255,255,255,.04);font-size:11px}
.pr:last-child{border-bottom:none}
.pn{color:var(--muted);width:14px;font-size:10px;flex-shrink:0}
.pn2{flex:1;color:#e8e8f5}.ps{font-size:9px;padding:2px 7px;border-radius:10px}
.ps-r{background:rgba(0,255,195,.1);color:var(--accent);border:1px solid rgba(0,255,195,.2)}
.ps-p{background:rgba(123,97,255,.15);color:var(--accent2);border:1px solid rgba(123,97,255,.3)}
.prog{margin-bottom:8px}
.ptop{display:flex;justify-content:space-between;font-size:10px;margin-bottom:3px}
.pk{color:var(--muted)}.pv{color:var(--accent)}
.pbar{height:3px;background:rgba(255,255,255,.06);border-radius:2px;overflow:hidden}
.pfill{height:100%;border-radius:2px;background:linear-gradient(90deg,var(--accent2),var(--accent));transition:width 1.5s ease}
.alog{max-height:180px;overflow-y:auto}
.ali{display:flex;gap:7px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.03);font-size:10px}
.ali:last-child{border-bottom:none}
.alt{color:rgba(74,74,106,.7);flex-shrink:0;font-size:9px}.alm{color:var(--muted)}
.alm.ok{color:var(--accent)}.alm.err{color:var(--danger)}.alm.warn{color:var(--warn)}
.mchat{display:flex;flex-direction:column;gap:6px;max-height:200px;overflow-y:auto;margin-bottom:8px}
.mi-wrap{display:flex;gap:8px}
.mi-wrap input{flex:1;background:rgba(0,255,195,.04);border:1px solid rgba(0,255,195,.12);
  border-radius:8px;padding:7px 10px;font-size:11px;color:#e8e8f5;outline:none}
.mi-wrap input:focus{border-color:var(--accent)}
.mi-wrap button{padding:7px 12px;background:var(--accent);color:#000;border-radius:8px;
  font-size:10px;font-weight:800;font-family:var(--orb)}
.lbtn{width:100%;padding:9px;background:rgba(123,97,255,.12);
  border:1px solid rgba(123,97,255,.25);border-radius:8px;color:var(--accent2);
  font-family:var(--orb);font-size:10px;letter-spacing:.04em;margin-bottom:6px;
  transition:all .15s}
.lbtn:active{background:rgba(123,97,255,.22)}
.lbtn:disabled{opacity:.4;cursor:not-allowed}
#bcanvas{position:absolute;inset:0;opacity:.1;pointer-events:none}

/* voice */
#vind{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
  background:rgba(0,0,0,.97);border:1px solid var(--accent);border-radius:14px;
  padding:18px 28px;text-align:center;z-index:600;display:none;backdrop-filter:blur(20px)}
#vind.show{display:block}
.vring{width:48px;height:48px;border-radius:50%;border:3px solid var(--accent);
  margin:0 auto 10px;animation:ring 1s infinite;box-shadow:0 0 20px rgba(0,255,195,.35)}
@keyframes ring{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}
.vtxt{font-family:var(--mono);font-size:11px;color:var(--accent)}

/* toast */
#toast{position:fixed;bottom:72px;left:50%;transform:translateX(-50%);
  background:rgba(7,7,20,.95);border:1px solid rgba(0,255,195,.2);
  border-radius:9px;padding:7px 16px;font-size:11px;display:none;z-index:999;
  white-space:nowrap;font-family:var(--mono);max-width:88vw;text-align:center;
  pointer-events:none;backdrop-filter:blur(10px)}
#toast.err{border-color:rgba(255,51,102,.4);color:var(--danger)}
#toast.ok{border-color:rgba(0,255,195,.3);color:var(--accent)}
#toast.warn{border-color:rgba(255,170,0,.3);color:var(--warn)}
</style>
</head>
<body>

<!-- FLOATING BG -->
<canvas id="bg-canvas"></canvas>

<!-- OVERLAY -->
<div id="overlay" onclick="closeSidebar()"></div>

<div id="app">
<!-- SIDEBAR -->
<nav id="sidebar">
  <div class="s-logo">
    <div class="logo-mark"><span class="logo-bolt">⚡</span>ZEARN AI</div>
    <div class="logo-sub">SUPERINTELLIGENT v3.0 · KAMPALA 🇺🇬</div>
  </div>
  <div class="s-new">
    <button class="btn-new" onclick="newChat();closeSidebar()">＋ NEW CONVERSATION</button>
  </div>
  <div class="s-tabs">
    <button class="s-tab on" onclick="stab('chats',this)">Chats</button>
    <button class="s-tab" onclick="stab('skills',this)">Skills</button>
    <button class="s-tab" onclick="stab('agents',this)">Agents</button>
  </div>
  <div class="s-body">
    <div class="s-sec on" id="t-chats">
      <div class="s-lbl">Your conversations</div>
      <div id="conv-list"></div>
    </div>
    <div class="s-sec" id="t-skills">
      <div class="s-lbl">Tap to activate</div>
      <div class="sk" onclick="skill('Debug this code — find every bug and show the complete fix:\\n\\n')"><div class="sk-name">🔍 Debug Code</div><div class="sk-desc">Paste code → finds every bug and fixes it</div></div>
      <div class="sk" onclick="skill('Write complete production-ready code for: ')"><div class="sk-name">💻 Write Code</div><div class="sk-desc">Any language, full implementation, no placeholders</div></div>
      <div class="sk" onclick="skill('Security audit this code — find all vulnerabilities:\\n\\n')"><div class="sk-name">🔒 Security Audit</div><div class="sk-desc">OWASP, SQL injection, XSS, auth flaws</div></div>
      <div class="sk" onclick="skill('Design complete system architecture for: ')"><div class="sk-name">🏗️ System Design</div><div class="sk-desc">Architecture, APIs, database, deployment</div></div>
      <div class="sk" onclick="skill('Help me with MTN MoMo Uganda API: ')"><div class="sk-name">🇺🇬 Uganda Tech</div><div class="sk-desc">MTN MoMo, AgriBridge, Africa\\'s Talking</div></div>
      <div class="sk" onclick="skill('Build a CrewAI multi-agent swarm for: ')"><div class="sk-name">🧬 Swarm AI</div><div class="sk-desc">CrewAI, AutoGen, LangGraph agent systems</div></div>
    </div>
    <div class="s-sec" id="t-agents">
      <div class="s-lbl">Specialist agents</div>
      <div class="sk" onclick="skill('Write complete production code for: ')"><div class="sk-name">🤖 Coder</div><div class="sk-desc">Generates complete runnable code</div></div>
      <div class="sk" onclick="skill('Security audit:\\n\\n')"><div class="sk-name">🛡️ Security</div><div class="sk-desc">Vulnerability analysis and fixes</div></div>
      <div class="sk" onclick="skill('Design system architecture for: ')"><div class="sk-name">🏛️ Architect</div><div class="sk-desc">Scalable system design</div></div>
      <div class="sk" onclick="skill('Research and explain in depth: ')"><div class="sk-name">🔬 Researcher</div><div class="sk-desc">Deep knowledge from ZEARN\\'s brain</div></div>
    </div>
  </div>
  <div class="s-foot">
    <span class="dot" id="dot"></span><span id="s-txt">connecting…</span>
  </div>
</nav>

<!-- MAIN -->
<div id="main">
  <div id="topbar">
    <button class="btn-ham" onclick="toggleSidebar()">☰</button>
    <div id="tb-title">ZEARN AI</div>
    <div class="badges">
      <button class="badge bv" onclick="openAvatar()" title="Talk to ZEARN">🤖 TALK</button>
      <span class="badge bv">v3.0</span>
    </div>
  </div>

  <div id="modebar">
    <button class="mode-btn on" id="m-chat" onclick="setMode('chat')">💬 Chat</button>
    <button class="mode-btn" id="m-code" onclick="setMode('code')">💻 Code</button>
    <button class="mode-btn" id="m-debug" onclick="setMode('debug')">🔍 Debug</button>
    <button class="mode-btn" id="m-security" onclick="setMode('security')">🔒 Security</button>
    <button class="mode-btn" id="m-web" onclick="setMode('web')">🌐 Web</button>
    <button class="mode-btn" id="m-monitor" onclick="openMonitorLock()" style="color:rgba(255,107,53,0.6)">⚙️</button>
  </div>

  <div id="messages">
    <div id="welcome">
      <div class="w-logo">ZEARN AI</div>
      <div class="w-sub">Ask me anything.<br/><b>Chat</b> to talk · <b>Code</b> to build · <b>🤖 TALK</b> to speak</div>
      <div class="chips">
        <div class="chip" onclick="useChip(this)">How are you?</div>
        <div class="chip" onclick="useChip(this)">Debug my code</div>
        <div class="chip" onclick="useChip(this)">Explain quantum computing</div>
        <div class="chip" onclick="useChip(this)">MTN MoMo API setup</div>
        <div class="chip" onclick="useChip(this)">Write Python for me</div>
        <div class="chip" onclick="useChip(this)">What is swarm AI?</div>
      </div>
    </div>
  </div>

  <div id="input-area">
    <div class="iw">
      <div id="img-att"><img id="img-thumb" src="" alt=""/><button class="att-del" onclick="clearImg()">✕</button><span style="font-size:10px;color:var(--muted);font-family:var(--mono)">Image ready</span></div>
      <div class="i-row">
        <textarea id="user-input" placeholder="Ask anything…" rows="1" onkeydown="onKey(event)" oninput="resize(this)"></textarea>
        <div class="i-btns">
          <button class="ibtn" onclick="document.getElementById('fimg').click()" title="Image">🖼️</button>
          <input type="file" id="fimg" accept="image/*" style="display:none" onchange="onImg(this)"/>
          <button class="ibtn" id="mic-btn" onclick="toggleVoice()" title="Voice">🎤</button>
          <button id="send-btn" onclick="send()">➤</button>
        </div>
      </div>
    </div>
    <div class="imeta">
      <span class="ihint">Enter · Shift+Enter new line · 🎤 voice · 🖼️ image</span>
    </div>
  </div>
</div>
</div>

<!-- WAKE STATUS -->
<div id="wake-status"></div>

<!-- AVATAR PANEL -->
<div id="avatar-panel">
  <canvas id="avatar-canvas" width="340" height="340"></canvas>
  <div class="av-name">ZEARN AI</div>
  <div class="av-status" id="av-status">Ready to listen</div>
  <div class="av-wave" id="av-wave" style="display:none">
    <span></span><span></span><span></span><span></span><span></span>
  </div>
  <div class="av-transcript" id="av-transcript">Tap the button below and speak to me</div>
  <div class="av-btns">
    <button class="av-btn av-btn-speak" id="av-speak-btn" onclick="toggleAvatarVoice()">🎤 SPEAK</button>
    <button class="av-btn av-btn-close" onclick="closeAvatar()">✕ CLOSE</button>
  </div>
</div>

<!-- MONITOR LOCK -->
<div id="monitor-lock">
  <div class="lock-title">⚡ CONTROL CENTER</div>
  <div class="lock-sub">Creator access only</div>
  <input class="lock-input" type="password" id="lock-pw" placeholder="••••••••" onkeydown="if(event.key==='Enter')checkLock()"/>
  <button class="lock-btn" onclick="checkLock()">ENTER</button>
  <div class="lock-err" id="lock-err">⚠ Access denied</div>
  <button onclick="closeMonitorLock()" style="font-size:11px;color:var(--muted);margin-top:8px;font-family:var(--mono)">Cancel</button>
</div>

<!-- MONITOR -->
<div id="monitor">
  <canvas id="bcanvas"></canvas>
  <div class="mon-hd">
    <div class="mon-title">⚡ ZEARN CONTROL CENTER</div>
    <button class="mon-x" onclick="closeMonitor()">✕</button>
  </div>
  <div class="mon-body">
    <div class="mgrid">
      <div class="mc">
        <div class="mc-t">System Status</div>
        <div class="sr"><span class="sk2">Status</span><span class="sv" id="m-status">Connecting…</span></div>
        <div class="sr"><span class="sk2">Facts in Brain</span><span class="sv" id="m-facts">—</span></div>
        <div class="sr"><span class="sk2">Conversations</span><span class="sv" id="m-convs">—</span></div>
        <div class="sr"><span class="sk2">Messages</span><span class="sv" id="m-msgs">—</span></div>
        <div class="sr"><span class="sk2">Agents</span><span class="sv">10 active</span></div>
        <div class="sr"><span class="sk2">Creator</span><span class="sv">Mugumya Zeal 🇺🇬</span></div>
        <div class="sr"><span class="sk2">Version</span><span class="sv">3.0.0</span></div>
      </div>
      <div class="mc">
        <div class="mc-t">AI Provider Chain</div>
        <div class="pr"><span class="pn">1</span><span class="pn2">Groq — LLaMA 3.3 70B</span><span class="ps ps-p">PRIMARY</span></div>
        <div class="pr"><span class="pn">2</span><span class="pn2">Gemini 2.0 Flash</span><span class="ps ps-r">ready</span></div>
        <div class="pr"><span class="pn">3</span><span class="pn2">Together AI (Llama)</span><span class="ps ps-r">ready</span></div>
        <div class="pr"><span class="pn">4</span><span class="pn2">Mistral Small</span><span class="ps ps-r">ready</span></div>
        <div class="pr"><span class="pn">5</span><span class="pn2">Cohere Command-R</span><span class="ps ps-r">ready</span></div>
        <div class="pr"><span class="pn">6</span><span class="pn2">OpenRouter (free)</span><span class="ps ps-r">ready</span></div>
        <div class="pr"><span class="pn">7</span><span class="pn2">OpenAI GPT-4o-mini</span><span class="ps ps-r">backup</span></div>
      </div>
      <div class="mc">
        <div class="mc-t">Knowledge Modules</div>
        <div class="prog"><div class="ptop"><span class="pk">Swarm AI</span><span class="pv">85%</span></div><div class="pbar"><div class="pfill" style="width:85%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">Neuromorphic</span><span class="pv">70%</span></div><div class="pbar"><div class="pfill" style="width:70%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">Quantum AI</span><span class="pv">55%</span></div><div class="pbar"><div class="pfill" style="width:55%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">BCI Technology</span><span class="pv">40%</span></div><div class="pbar"><div class="pfill" style="width:40%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">DNA Computing</span><span class="pv">20%</span></div><div class="pbar"><div class="pfill" style="width:20%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">Code Patterns</span><span class="pv">92%</span></div><div class="pbar"><div class="pfill" style="width:92%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">Uganda Tech</span><span class="pv" id="m-ug-pct">78%</span></div><div class="pbar"><div class="pfill" id="m-ug-bar" style="width:78%"></div></div></div>
      </div>
      <div class="mc">
        <div class="mc-t">Personal Interface</div>
        <div class="mchat" id="mchat"><div style="font-size:10px;color:var(--muted);padding:6px 0">Private channel to ZEARN brain</div></div>
        <div class="mi-wrap">
          <input type="text" id="minput" placeholder="Talk to ZEARN privately…" onkeydown="if(event.key==='Enter')monSend()"/>
          <button onclick="monSend()">SEND</button>
        </div>
      </div>
      <div class="mc">
        <div class="mc-t">Learning Engine</div>
        <button class="lbtn" id="lbtn" onclick="triggerLearn()">🧠 TRIGGER LEARNING CYCLE</button>
        <button class="lbtn" onclick="refreshMonitor()">🔄 REFRESH ALL STATS</button>
        <button class="lbtn" onclick="window.open('https://zearn-backend.onrender.com/health','_blank')">📡 HEALTH CHECK</button>
        <div style="font-size:10px;color:var(--muted);margin-top:6px;line-height:1.7">
          Auto-learn: every 2 hours<br/>JSON files: loaded on startup<br/>Sources: Wikipedia + DuckDuckGo
        </div>
      </div>
      <div class="mc">
        <div class="mc-t">Activity Log</div>
        <div class="alog" id="alog"><div class="ali"><span class="alt">—</span><span class="alm">Waiting…</span></div></div>
      </div>
    </div>
  </div>
</div>

<div id="vind"><div class="vring"></div><div class="vtxt">LISTENING…</div><div style="font-size:9px;color:var(--muted);margin-top:4px;font-family:var(--mono)">Tap mic to stop</div></div>
<div id="toast"></div>

<script>
// ── CONFIG ────────────────────────────────────────────────────
const API = 'https://zearn-backend.onrender.com';
const MONITOR_PASSWORD = 'ZeaL@Uganda#3.0';

// ── SESSION ───────────────────────────────────────────────────
function getSid(){let s=localStorage.getItem('z_sid');if(!s){s='s_'+Math.random().toString(36).slice(2)+'_'+Date.now().toString(36);localStorage.setItem('z_sid',s)}return s}
const SID=getSid();
function H(x={}){return{'Content-Type':'application/json','x-session-id':SID,...x}}

// ── STATE ─────────────────────────────────────────────────────
let convId=null,convs=[],busy=false,sidebarOpen=false;
let imgData=null,imgMime=null,recognition=null,listening=false;
let activeMode='chat',backendReady=false,wakingUp=false,pendingMsg=null;
let avatarCtx=null,avatarAnim=null,avatarListening=false,avatarSpeaking=false;
let avRecognition=null;

// ── BOOT ──────────────────────────────────────────────────────
addEventListener('DOMContentLoaded',()=>{
  startBgAnimation();
  startWakeUp();
  initVoice();
  initAvatarRecognition();
});

// ── WAKE-UP SYSTEM ────────────────────────────────────────────
function setWake(msg,type=''){
  const el=document.getElementById('wake-status');
  if(!msg){el.style.display='none';return}
  el.textContent=msg;el.className=type;el.style.display='block';
}
function setInputEnabled(on){
  document.getElementById('send-btn').disabled=!on;
  document.getElementById('user-input').placeholder=on?'Ask anything…':'Waiting for backend to wake up…';
}

async function pingBackend(){
  try{const r=await fetch(\`\${API}/health\`,{signal:AbortSignal.timeout(8000)});return r.ok}catch{return false}
}

async function startWakeUp(){
  if(wakingUp||backendReady) return;
  wakingUp=true;
  setWake('⏳ Connecting to ZEARN…','warn');
  setInputEnabled(false);
  let attempts=0;
  const check=setInterval(async()=>{
    attempts++;
    const alive=await pingBackend();
    if(alive){
      clearInterval(check);
      backendReady=true;wakingUp=false;
      // Load health data
      try{
        const r=await fetch(\`\${API}/health\`);
        const d=await r.json();
        document.getElementById('s-txt').textContent=\`online · \${d.facts??0} facts\`;
        document.getElementById('dot').className='dot';
        document.getElementById('m-status').textContent='🟢 ONLINE';
        document.getElementById('m-facts').textContent=d.facts??'—';
        document.getElementById('m-convs').textContent=d.conversations??'—';
        document.getElementById('m-msgs').textContent=d.messages??'—';
        const pct=Math.min(100,Math.round(((d.facts||0)/500)*100));
        document.getElementById('m-ug-pct').textContent=pct+'%';
        document.getElementById('m-ug-bar').style.width=pct+'%';
        log(\`Connected · \${d.facts??0} facts in brain\`,'ok');
      }catch{}
      setWake('✓ ZEARN AI connected','ok');
      setTimeout(()=>setWake(''),3000);
      setInputEnabled(true);
      loadConvs();
      if(pendingMsg){const m=pendingMsg;pendingMsg=null;await sendText(m);}
    } else {
      const s=(24-attempts)*5;
      setWake(\`⏳ Waking up ZEARN… (\${s}s)\`,'warn');
      if(attempts>=24){clearInterval(check);wakingUp=false;setWake('❌ Cannot reach backend — check Render','err');setInputEnabled(true);}
    }
  },5000);
}

// ── CONVERSATIONS ─────────────────────────────────────────────
async function loadConvs(){
  try{const r=await fetch(\`\${API}/api/conversations\`,{headers:H()});
    if(!r.ok)return;
    const d=await r.json();convs=Array.isArray(d)?d:d.conversations||[];renderConvs();
  }catch{}
}
function renderConvs(){
  const el=document.getElementById('conv-list');
  if(!convs.length){el.innerHTML='<div style="padding:10px;font-size:10px;color:var(--muted);font-family:var(--mono)">No conversations yet</div>';return}
  el.innerHTML=convs.map(c=>\`<div class="ci \${c.id===convId?'on':''}" onclick="openConv('\${c.id}','\${esc(c.title||'Untitled')}')">
    <span class="ci-t">\${esc(c.title||'Untitled')}</span>
    <button class="ci-x" onclick="event.stopPropagation();delConv('\${c.id}')">✕</button></div>\`).join('');
}
async function openConv(id,title){
  convId=id;document.getElementById('tb-title').textContent=title.slice(0,28).toUpperCase();
  renderConvs();closeSidebar();
  const el=document.getElementById('messages');
  el.innerHTML='<div style="padding:40px;text-align:center;color:var(--muted);font-family:var(--mono);font-size:10px">LOADING…</div>';
  try{const r=await fetch(\`\${API}/api/conversations/\${id}\`,{headers:H()});
    if(!r.ok)throw new Error();
    const d=await r.json();el.innerHTML='';
    (d.messages||d.conversation?.messages||[]).forEach(m=>addMsg(m.role==='user'?'user':'ai',m.content));
    el.scrollTop=el.scrollHeight;
  }catch{el.innerHTML='<div style="padding:40px;text-align:center;color:var(--danger);font-size:11px">Load failed</div>';}
}
async function delConv(id){
  try{await fetch(\`\${API}/api/conversations/\${id}\`,{method:'DELETE',headers:H()})}catch{}
  convs=convs.filter(c=>c.id!==id);if(convId===id)newChat();else renderConvs();
}
function newChat(){
  convId=null;document.getElementById('tb-title').textContent='ZEARN AI';
  document.getElementById('messages').innerHTML=\`<div id="welcome">
    <div class="w-logo">ZEARN AI</div>
    <div class="w-sub">Ask me anything<br/><b>Chat</b> to talk · <b>Code</b> to build</div>
    <div class="chips">
      <div class="chip" onclick="useChip(this)">How are you?</div>
      <div class="chip" onclick="useChip(this)">Debug my code</div>
      <div class="chip" onclick="useChip(this)">MTN MoMo API</div>
      <div class="chip" onclick="useChip(this)">Write Python for me</div>
    </div></div>\`;
  renderConvs();
}

// ── SEND ──────────────────────────────────────────────────────
async function send(){
  if(busy)return;
  const inp=document.getElementById('user-input');
  let text=inp.value.trim();
  if(!text&&!imgData)return;
  if(!text)text='Analyze this image in full detail.';
  if(!backendReady){pendingMsg=text;inp.value='';setWake('⏳ Message queued — sending when connected','warn');if(!wakingUp)startWakeUp();return}
  inp.value='';resize(inp);await sendText(text);
}

async function sendText(text){
  document.getElementById('welcome')?.remove();
  if(imgData){
    const w=document.createElement('div');w.className='mw';
    w.innerHTML=\`<div class="mr user"><div class="av">U</div><div class="bbl">
      <img src="data:\${imgMime};base64,\${imgData}" class="chat-img"/><div class="bb">\${escHtml(text)}</div></div></div>\`;
    document.getElementById('messages').appendChild(w);scrollBot();
  } else {addMsg('user',text);}
  const ci=imgData,cm=imgMime;clearImg();
  busy=true;setSend(true);

  if(!convId){
    try{const r=await fetch(\`\${API}/api/conversations\`,{method:'POST',headers:H(),body:JSON.stringify({title:text.slice(0,60),session_id:SID})});
      const d=await r.json();convId=d.id||d.conversation?.id;
      convs.unshift({id:convId,title:text.slice(0,60)});renderConvs();
      document.getElementById('tb-title').textContent=text.slice(0,28).toUpperCase();
    }catch(e){addErr('Connection failed: '+e.message);busy=false;setSend(false);return;}
  }

  const wrap=document.createElement('div');wrap.className='mw';
  wrap.innerHTML=\`<div class="mr ai"><div class="av">Z</div><div class="bbl">
    <div class="bb"><div class="dots"><span></span><span></span><span></span></div></div>
  </div></div>\`;
  document.getElementById('messages').appendChild(wrap);scrollBot();
  const bb=wrap.querySelector('.bb');
  log(\`"\${text.slice(0,40)}…"\`);

  try{
    if(ci){
      const r=await fetch(\`\${API}/api/vision/analyze\`,{method:'POST',headers:H(),body:JSON.stringify({image:ci,mimeType:cm,prompt:text})});
      const d=await r.json();
      const reply=d.description||d.analysis||d.response||'Vision analysis unavailable — ensure GEMINI_API_KEY is set.';
      bb.innerHTML=md(reply);busy=false;setSend(false);scrollBot();return;
    }

    let msgText=text;
    if(activeMode==='web'){
      try{const sr=await fetch(\`\${API}/api/search\`,{method:'POST',headers:H(),body:JSON.stringify({query:text})});
        const sd=await sr.json();
        if(sd.results?.length){const ctx=sd.results.slice(0,3).map(r=>\`- \${r.title||''}: \${r.snippet||''}\`).join('\\n');
          msgText=\`[Web results for "\${text}":\\n\${ctx}]\\n\\nAnswer: \${text}\`;}
      }catch{}
    }

    // Retry logic for cold-start failures
    let res,attempts=0;
    while(attempts<3){
      try{
        res=await fetch(\`\${API}/api/chat/\${convId}\`,{
          method:'POST',headers:H(),
          body:JSON.stringify({message:msgText,history:[],mode:activeMode}),
          signal:AbortSignal.timeout(60000)
        });
        break;
      }catch(e){
        attempts++;
        if(attempts>=3)throw e;
        setWake(\`Connection hiccup — retrying (\${attempts}/3)…\`,'warn');
        await new Promise(r=>setTimeout(r,2000*attempts));
      }
    }

    if(!res||!res.ok){
      const t=await res?.text().catch(()=>res?.statusText||'Unknown error');
      throw new Error(\`Server \${res?.status}: \${t.slice(0,100)}\`);
    }

    const ct=res.headers.get('content-type')||'';
    if(ct.includes('event-stream')||ct.includes('text/plain')){
      await readSSE(res,bb);
    } else {
      const d=await res.json();
      // Filter out raw provider errors from user-visible response
      const reply=d.response||d.text||d.message||d.content||'';
      bb.innerHTML=reply?md(reply):\`<span style="color:var(--muted);font-size:11px">No response received</span>\`;
    }
    backendReady=true;
    log('Response OK','ok');
  }catch(e){
    // Don't show raw error JSON to users
    const userMsg=e.message.includes('fetch')||e.message.includes('timeout')
      ?'Connection interrupted — please try again'
      :'Something went wrong — please try again';
    bb.outerHTML=\`<div class="berr"><b>⚠</b>\${userMsg}</div>\`;
    log(e.message,'err');
    if(e.message.includes('fetch')){backendReady=false;startWakeUp();}
  }
  busy=false;setSend(false);scrollBot();
}

// ── SSE ───────────────────────────────────────────────────────
async function readSSE(res,bb){
  const reader=res.body.getReader(),dec=new TextDecoder();
  let buf='',full='';
  bb.innerHTML='<div class="dots"><span></span><span></span><span></span></div>';
  while(true){
    const{value,done}=await reader.read();if(done)break;
    buf+=dec.decode(value,{stream:true});
    const blocks=buf.split('\\n\\n');buf=blocks.pop()??'';
    for(const block of blocks){
      for(const line of block.split('\\n')){
        if(!line.startsWith('data:'))continue;
        const raw=line.slice(5).trim();if(raw==='[DONE]')break;
        try{
          const p=JSON.parse(raw);
          // Skip raw provider errors — show friendly message instead
          if(p.error){full=p.error.includes('quota')||p.error.includes('429')
            ?'I\\'m switching to a backup system — please wait a moment and try again.'
            :p.error;break}
          const chunk=p.text??p.content??p.delta??p.choices?.[0]?.delta?.content??'';
          if(chunk){full+=chunk;bb.innerHTML=md(full);scrollBot()}
          if(p.done||p.finished)break;
        }catch{if(raw&&raw!=='[DONE]'){full+=raw;bb.innerHTML=md(full);scrollBot()}}
      }
    }
  }
  if(!full)bb.innerHTML=\`<span style="color:var(--muted);font-size:11px">No response — retrying providers automatically</span>\`;
  else bb.innerHTML=md(full);
}

// ── AVATAR ────────────────────────────────────────────────────
function openAvatar(){
  document.getElementById('avatar-panel').classList.add('show');
  startAvatarAnimation();
}
function closeAvatar(){
  document.getElementById('avatar-panel').classList.remove('show');
  if(avatarAnim){cancelAnimationFrame(avatarAnim);avatarAnim=null}
  if(avRecognition&&avatarListening){avRecognition.stop()}
}

function startAvatarAnimation(){
  const canvas=document.getElementById('avatar-canvas');
  const ctx=canvas.getContext('2d');
  avatarCtx=ctx;
  const W=canvas.width,H=canvas.height;
  const cx=W/2,cy=H/2;

  // Binary rain particles
  const cols=Math.floor(W/14);
  const drops=Array(cols).fill(0).map(()=>Math.random()*H/14|0);
  const chars='01';

  // Head shape points for the digital human silhouette
  let t=0;

  function frame(){
    avatarAnim=requestAnimationFrame(frame);
    ctx.clearRect(0,0,W,H);
    t+=0.02;

    // Background binary rain (green matrix)
    ctx.font='11px JetBrains Mono,monospace';
    for(let i=0;i<drops.length;i++){
      const brightness=avatarSpeaking?0.6:0.3;
      ctx.fillStyle=\`rgba(0,255,195,\${Math.random()*brightness})\`;
      ctx.fillText(chars[Math.random()<.5?0:1],i*14,drops[i]*14);
      if(drops[i]*14>H&&Math.random()>.97)drops[i]=0;
      else drops[i]++;
    }

    // Outer glow ring
    const ringR=avatarSpeaking||avatarListening?120+Math.sin(t*3)*8:115;
    const grd=ctx.createRadialGradient(cx,cy,ringR-20,cx,cy,ringR+20);
    grd.addColorStop(0,avatarListening?'rgba(123,97,255,0.4)':'rgba(0,255,195,0.2)');
    grd.addColorStop(1,'transparent');
    ctx.fillStyle=grd;
    ctx.beginPath();ctx.arc(cx,cy,ringR+20,0,Math.PI*2);ctx.fill();

    // Pulsing ring
    ctx.strokeStyle=avatarListening?'rgba(123,97,255,0.8)':'rgba(0,255,195,0.6)';
    ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(cx,cy,ringR+Math.sin(t*2)*5,0,Math.PI*2);ctx.stroke();

    // Digital human silhouette (head + body outline)
    ctx.save();
    ctx.strokeStyle='rgba(0,255,195,0.85)';
    ctx.lineWidth=1.5;
    ctx.shadowColor='rgba(0,255,195,0.5)';
    ctx.shadowBlur=8;

    // Head
    const hw=55,hh=68;
    ctx.beginPath();
    ctx.ellipse(cx,cy-35,hw,hh,0,0,Math.PI*2);
    ctx.stroke();

    // Neck
    ctx.beginPath();ctx.moveTo(cx-14,cy+30);ctx.lineTo(cx-18,cy+55);ctx.moveTo(cx+14,cy+30);ctx.lineTo(cx+18,cy+55);ctx.stroke();

    // Shoulders
    ctx.beginPath();ctx.moveTo(cx-18,cy+55);ctx.bezierCurveTo(cx-60,cy+60,cx-75,cy+75,cx-80,cy+110);
    ctx.moveTo(cx+18,cy+55);ctx.bezierCurveTo(cx+60,cy+60,cx+75,cy+75,cx+80,cy+110);ctx.stroke();

    // Chest
    ctx.beginPath();ctx.moveTo(cx-80,cy+110);ctx.lineTo(cx-55,cy+140);ctx.moveTo(cx+80,cy+110);ctx.lineTo(cx+55,cy+140);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx-55,cy+140);ctx.lineTo(cx+55,cy+140);ctx.stroke();

    ctx.restore();

    // Glowing EYES
    const eyeY=cy-42;
    const eyePulse=avatarSpeaking?0.9+Math.sin(t*8)*0.1:avatarListening?0.8+Math.sin(t*6)*0.2:0.7+Math.sin(t*2)*0.1;
    [-22,22].forEach(ox=>{
      const eg=ctx.createRadialGradient(cx+ox,eyeY,0,cx+ox,eyeY,12);
      eg.addColorStop(0,\`rgba(0,255,195,\${eyePulse})\`);
      eg.addColorStop(0.5,\`rgba(0,255,195,\${eyePulse*0.4})\`);
      eg.addColorStop(1,'transparent');
      ctx.fillStyle=eg;ctx.beginPath();ctx.arc(cx+ox,eyeY,12,0,Math.PI*2);ctx.fill();
      // Eye pupil
      ctx.fillStyle=\`rgba(0,255,195,\${eyePulse})\`;
      ctx.beginPath();ctx.arc(cx+ox,eyeY,4,0,Math.PI*2);ctx.fill();
    });

    // Laser eye effect when speaking
    if(avatarSpeaking){
      ctx.strokeStyle='rgba(0,255,195,0.9)';
      ctx.lineWidth=2;
      ctx.shadowColor='rgba(0,255,195,1)';
      ctx.shadowBlur=15;
      ctx.beginPath();ctx.moveTo(cx-22,eyeY);ctx.lineTo(cx+60+Math.random()*20,eyeY+Math.random()*4-2);ctx.stroke();
      ctx.shadowBlur=0;
    }

    // Sound waves when speaking
    if(avatarSpeaking||avatarListening){
      const wc=avatarListening?'123,97,255':'0,255,195';
      for(let i=1;i<=3;i++){
        const wr=100+i*18+Math.sin(t*4+i)*5;
        ctx.strokeStyle=\`rgba(\${wc},\${0.15/i})\`;
        ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(cx,cy,wr,0,Math.PI*2);ctx.stroke();
      }
    }

    // Binary overlay on face
    ctx.font='8px JetBrains Mono,monospace';
    ctx.fillStyle='rgba(0,255,195,0.15)';
    for(let row=0;row<8;row++){
      for(let col=0;col<8;col++){
        const fx=cx-hw+col*14,fy=cy-hh+row*18;
        const dx=fx-cx,dy=fy-(cy-35);
        if((dx*dx)/(hw*hw)+(dy*dy)/(hh*hh)<1){
          ctx.fillText(Math.random()<.5?'1':'0',fx,fy);
        }
      }
    }
  }
  frame();
}

function initAvatarRecognition(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR)return;
  avRecognition=new SR();
  avRecognition.continuous=false;avRecognition.interimResults=true;avRecognition.lang='en-UG';
  avRecognition.onresult=e=>{
    const t=Array.from(e.results).map(r=>r[0].transcript).join('');
    document.getElementById('av-transcript').textContent=t;
  };
  avRecognition.onend=async()=>{
    avatarListening=false;
    document.getElementById('av-speak-btn').textContent='🎤 SPEAK';
    document.getElementById('av-status').textContent='Processing…';
    document.getElementById('av-wave').style.display='none';
    const text=document.getElementById('av-transcript').textContent;
    if(text&&text!=='Tap the button below and speak to me'){
      // Send to chat
      document.getElementById('user-input').value=text;
      // Get response and speak it back
      avatarSpeaking=true;
      document.getElementById('av-status').textContent='Thinking…';
      // Also send to main chat
      if(!backendReady){await startWakeUp();}
      closeAvatar();
      await send();
      // Speak the last AI response
      setTimeout(()=>{
        const bubbles=document.querySelectorAll('.mr.ai .bb');
        if(bubbles.length){
          const lastReply=bubbles[bubbles.length-1].textContent.slice(0,400);
          speakText(lastReply);
        }
        avatarSpeaking=false;
      },1000);
    } else {
      document.getElementById('av-status').textContent='Ready to listen';
    }
  };
  avRecognition.onerror=()=>{
    avatarListening=false;
    document.getElementById('av-speak-btn').textContent='🎤 SPEAK';
    document.getElementById('av-status').textContent='Try again';
    document.getElementById('av-wave').style.display='none';
  };
}

function toggleAvatarVoice(){
  if(!avRecognition){
    document.getElementById('av-status').textContent='Voice not supported in this browser';
    return;
  }
  if(avatarListening){
    avRecognition.stop();
  } else {
    avatarListening=true;
    document.getElementById('av-speak-btn').textContent='⏹ STOP';
    document.getElementById('av-status').textContent='Listening…';
    document.getElementById('av-wave').style.display='flex';
    document.getElementById('av-transcript').textContent='';
    avRecognition.start();
  }
}

function speakText(text){
  if(!window.speechSynthesis)return;
  speechSynthesis.cancel();
  const clean=text.replace(/[#*\`_\\[\\]()>←→]/g,'').slice(0,500);
  const u=new SpeechSynthesisUtterance(clean);
  u.lang='en-UG';u.rate=0.95;u.pitch=1;
  u.onend=()=>{avatarSpeaking=false};
  speechSynthesis.speak(u);
}

// ── MONITOR (password protected) ──────────────────────────────
function openMonitorLock(){
  document.getElementById('monitor-lock').classList.add('show');
  document.getElementById('lock-pw').value='';
  document.getElementById('lock-err').style.display='none';
  setTimeout(()=>document.getElementById('lock-pw').focus(),100);
}
function closeMonitorLock(){document.getElementById('monitor-lock').classList.remove('show')}
function checkLock(){
  const pw=document.getElementById('lock-pw').value;
  if(pw===MONITOR_PASSWORD){
    closeMonitorLock();
    document.getElementById('monitor').classList.add('open');
    binaryRain();refreshMonitor();
  } else {
    document.getElementById('lock-err').style.display='block';
    document.getElementById('lock-pw').value='';
    document.getElementById('lock-pw').focus();
    setTimeout(()=>document.getElementById('lock-err').style.display='none',2000);
  }
}
function closeMonitor(){document.getElementById('monitor').classList.remove('open')}
async function refreshMonitor(){
  try{const r=await fetch(\`\${API}/health\`);const d=await r.json();
    document.getElementById('m-status').textContent='🟢 ONLINE';
    document.getElementById('m-facts').textContent=d.facts??'—';
    document.getElementById('m-convs').textContent=d.conversations??'—';
    document.getElementById('m-msgs').textContent=d.messages??'—';
    const pct=Math.min(100,Math.round(((d.facts||0)/500)*100));
    document.getElementById('m-ug-pct').textContent=pct+'%';
    document.getElementById('m-ug-bar').style.width=pct+'%';
    log('Stats refreshed','ok');
  }catch{document.getElementById('m-status').textContent='🔴 OFFLINE';log('Refresh failed','err');}
}
async function triggerLearn(){
  const btn=document.getElementById('lbtn');btn.disabled=true;btn.textContent='🔄 LEARNING…';
  try{const r=await fetch(\`\${API}/api/admin/learn\`,{method:'POST',headers:H(),body:JSON.stringify({key:'zealmugumya'})});
    const d=await r.json();log(\`Learned \${d.learned||0} new facts\`,'ok');toast('Learning complete!','ok');refreshMonitor();
  }catch(e){log('Learning failed','err');toast('Learning failed','err');}
  btn.disabled=false;btn.textContent='🧠 TRIGGER LEARNING CYCLE';
}
async function monSend(){
  const inp=document.getElementById('minput');const text=inp.value.trim();if(!text)return;
  inp.value='';
  const chat=document.getElementById('mchat');
  chat.innerHTML+=\`<div style="font-size:10px;color:#e8e8f5;text-align:right;padding:3px 0">You: \${escHtml(text)}</div>\`;
  const rid='mr'+Date.now();
  chat.innerHTML+=\`<div id="\${rid}" style="font-size:10px;color:var(--muted);padding:3px 0">ZEARN: …</div>\`;
  chat.scrollTop=chat.scrollHeight;
  try{
    if(!convId){const cr=await fetch(\`\${API}/api/conversations\`,{method:'POST',headers:H(),body:JSON.stringify({title:'Monitor',session_id:SID})});convId=(await cr.json()).id;}
    const res=await fetch(\`\${API}/api/chat/\${convId}\`,{method:'POST',headers:H(),body:JSON.stringify({message:text,history:[]})});
    const el=document.getElementById(rid);
    const ct=res.headers.get('content-type')||'';
    if(ct.includes('event-stream')||ct.includes('text/plain')){
      const reader=res.body.getReader(),dec=new TextDecoder();let buf='',full='';
      while(true){const{value,done}=await reader.read();if(done)break;
        buf+=dec.decode(value,{stream:true});const blocks=buf.split('\\n\\n');buf=blocks.pop()??'';
        for(const block of blocks){for(const line of block.split('\\n')){if(!line.startsWith('data:'))continue;
          const raw=line.slice(5).trim();if(raw==='[DONE]')break;
          try{const p=JSON.parse(raw);if(p.text){full+=p.text;if(el)el.innerHTML=\`ZEARN: \${md(full)}\`;chat.scrollTop=chat.scrollHeight}}catch{}}}}
      if(!full&&el)el.textContent='ZEARN: (no response)';
    } else {const d=await res.json();if(el)el.innerHTML=\`ZEARN: \${md(d.response||d.text||'')}\`;}
  }catch(e){const el=document.getElementById(rid);if(el)el.textContent='ZEARN: Error — '+e.message;}
}

function log(msg,type=''){
  const el=document.getElementById('alog');if(!el)return;
  const t=new Date().toLocaleTimeString('en-UG',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const item=document.createElement('div');item.className='ali';
  item.innerHTML=\`<span class="alt">\${t}</span><span class="alm \${type}">\${escHtml(msg)}</span>\`;
  el.insertBefore(item,el.firstChild);
  if(el.children.length>30)el.removeChild(el.lastChild);
}

function binaryRain(){
  const canvas=document.getElementById('bcanvas');if(!canvas)return;
  const ctx=canvas.getContext('2d');
  const fix=()=>{canvas.width=canvas.offsetWidth;canvas.height=canvas.offsetHeight};fix();
  window.addEventListener('resize',fix);
  const drops=Array(Math.floor(canvas.width/14)).fill(0);
  setInterval(()=>{
    ctx.fillStyle='rgba(0,0,0,0.05)';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#00ffc3';ctx.font='12px JetBrains Mono,monospace';
    drops.forEach((y,i)=>{ctx.fillText(Math.random()<.5?'1':'0',i*14,y*14);
      if(y*14>canvas.height&&Math.random()>.975)drops[i]=0;else drops[i]++;});
  },70);
}

// ── BG FLOATING PARTICLES ─────────────────────────────────────
function startBgAnimation(){
  const canvas=document.getElementById('bg-canvas');
  const ctx=canvas.getContext('2d');
  canvas.width=window.innerWidth;canvas.height=window.innerHeight;
  window.addEventListener('resize',()=>{canvas.width=window.innerWidth;canvas.height=window.innerHeight});
  const particles=Array.from({length:50},()=>({
    x:Math.random()*canvas.width,y:Math.random()*canvas.height,
    vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,
    r:Math.random()*2+1,o:Math.random()*.4+.1
  }));
  function frame(){
    requestAnimationFrame(frame);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    // Dark gradient bg
    const grd=ctx.createRadialGradient(canvas.width*.3,canvas.height*.3,0,canvas.width*.5,canvas.height*.5,canvas.width);
    grd.addColorStop(0,'rgba(20,10,40,0.95)');
    grd.addColorStop(0.5,'rgba(5,5,15,0.95)');
    grd.addColorStop(1,'rgba(0,0,5,0.98)');
    ctx.fillStyle=grd;ctx.fillRect(0,0,canvas.width,canvas.height);
    // Particles
    particles.forEach(p=>{
      p.x+=p.vx;p.y+=p.vy;
      if(p.x<0)p.x=canvas.width;if(p.x>canvas.width)p.x=0;
      if(p.y<0)p.y=canvas.height;if(p.y>canvas.height)p.y=0;
      ctx.fillStyle=\`rgba(0,255,195,\${p.o})\`;
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();
    });
  }
  frame();
}

// ── MODES ─────────────────────────────────────────────────────
const MODE_PFX={code:'Write complete production-ready code for: ',debug:'Debug this code — find all bugs:\\n\\n',security:'Security audit:\\n\\n'};
function setMode(m){
  activeMode=m;
  document.querySelectorAll('.mode-btn').forEach(b=>b.classList.remove('on'));
  document.getElementById('m-'+m)?.classList.add('on');
  if(MODE_PFX[m]){const inp=document.getElementById('user-input');if(!inp.value){inp.value=MODE_PFX[m];resize(inp);inp.focus();}}
  if(m==='web')toast('🌐 Web search ON','ok');
}

// ── SIDEBAR ───────────────────────────────────────────────────
function toggleSidebar(){sidebarOpen=!sidebarOpen;document.getElementById('sidebar').classList.toggle('open',sidebarOpen);document.getElementById('overlay').classList.toggle('show',sidebarOpen&&window.innerWidth<=700)}
function closeSidebar(){sidebarOpen=false;document.getElementById('sidebar').classList.remove('open');document.getElementById('overlay').classList.remove('show')}
function stab(name,el){document.querySelectorAll('.s-tab').forEach(t=>t.classList.remove('on'));document.querySelectorAll('.s-sec').forEach(s=>s.classList.remove('on'));el.classList.add('on');document.getElementById('t-'+name).classList.add('on')}
function skill(prefix){const inp=document.getElementById('user-input');inp.value=prefix;resize(inp);inp.focus();closeSidebar()}

// ── VOICE ─────────────────────────────────────────────────────
function initVoice(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
  recognition=new SR();recognition.continuous=false;recognition.interimResults=true;recognition.lang='en-UG';
  recognition.onresult=e=>{const t=Array.from(e.results).map(r=>r[0].transcript).join('');document.getElementById('user-input').value=t;resize(document.getElementById('user-input'))};
  recognition.onend=()=>{listening=false;document.getElementById('mic-btn').classList.remove('on');document.getElementById('vind').classList.remove('show');if(document.getElementById('user-input').value.trim())send()};
  recognition.onerror=()=>{listening=false;document.getElementById('mic-btn').classList.remove('on');document.getElementById('vind').classList.remove('show')};
}
function toggleVoice(){
  if(!recognition){toast('Voice not supported','warn');return}
  if(listening){recognition.stop()}else{listening=true;document.getElementById('mic-btn').classList.add('on');document.getElementById('vind').classList.add('show');recognition.start()}
}

// ── IMAGE ─────────────────────────────────────────────────────
function onImg(input){
  const file=input.files[0];if(!file)return;
  if(file.size>5*1024*1024){toast('Max 5MB','err');return}
  imgMime=file.type;
  const reader=new FileReader();
  reader.onload=e=>{imgData=e.target.result.split(',')[1];document.getElementById('img-thumb').src=e.target.result;document.getElementById('img-att').classList.add('show')};
  reader.readAsDataURL(file);input.value='';
}
function clearImg(){imgData=null;imgMime=null;document.getElementById('img-att').classList.remove('show');document.getElementById('img-thumb').src=''}

// ── HELPERS ───────────────────────────────────────────────────
function addMsg(role,content){
  document.getElementById('welcome')?.remove();
  const w=document.createElement('div');w.className='mw';
  w.innerHTML=\`<div class="mr \${role}"><div class="av">\${role==='user'?'U':'Z'}</div><div class="bbl"><div class="bb">\${role==='user'?escHtml(content):md(content)}</div></div></div>\`;
  document.getElementById('messages').appendChild(w);scrollBot();
}
function addErr(msg){
  const w=document.createElement('div');w.className='mw';
  w.innerHTML=\`<div class="mr ai"><div class="av">Z</div><div class="bbl"><div class="berr"><b>⚠</b>\${escHtml(msg)}</div></div></div>\`;
  document.getElementById('messages').appendChild(w);scrollBot();
}
function setSend(d){document.getElementById('send-btn').disabled=d}
function scrollBot(){const el=document.getElementById('messages');
el.scrollTo({top:el.scrollHeight,behavior:'smooth'})}
function onKey(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}
function resize(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,130)+'px'}
function useChip(el){document.getElementById('user-input').value=el.textContent;send()}
function toast(msg,type=''){const el=document.getElementById('toast');el.textContent=msg;el.className=type;el.style.display='block';clearTimeout(window._t);window._t=setTimeout(()=>el.style.display='none',3500)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function escHtml(s){return esc(s)}

// ── MARKDOWN ──────────────────────────────────────────────────
function md(s){
  if(!s)return '';s=String(s);
  if(s.trim().startsWith('[{')||s.trim().startsWith('{"error')||s.includes('"quotaMetric"')||s.includes('generativelanguage.googleapis.com')){
    return \`<em style="color:var(--warn);font-size:11px">\\u26a0 Switching providers — please try again</em>\`;}
  s=s.replace(/\`\`\`(\\w*)\\n?([\\s\\S]*?)\`\`\`/g,(_,l,c)=>\`<pre><code>\${esc(c.trim())}</code></pre>\`);
  s=s.replace(/^### (.+)$/gm,'<h3>$1</h3>');s=s.replace(/^## (.+)$/gm,'<h2>$1</h2>');s=s.replace(/^# (.+)$/gm,'<h1>$1</h1>');
  s=s.replace(/^[-*_]{3,}$/gm,'<hr>');s=s.replace(/^> (.+)$/gm,'<blockquote>$1</blockquote>');
  s=s.replace(/\\*\\*\\*(.+?)\\*\\*\\*/g,'<strong><em>$1</em></strong>');s=s.replace(/\\*\\*(.+?)\\*\\*/g,'<strong>$1</strong>');s=s.replace(/\\*(.+?)\\*/g,'<em>$1</em>');
  s=s.replace(/\`([^\`]+)\`/g,'<code>$1</code>');s=s.replace(/\\[(.+?)\\]\\((.+?)\\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  s=s.replace(/^[\\s]*[-*+] (.+)$/gm,'<li>$1</li>');s=s.replace(/(<li>[\\s\\S]+?<\\/li>)/g,'<ul>$1</ul>');s=s.replace(/^\\d+\\. (.+)$/gm,'<li>$1</li>');
  s=s.split(/\\n\\n+/).map(b=>{b=b.trim();if(!b)return '';if(/^<(h[1-3]|pre|ul|ol|hr|blockquote)/.test(b))return b;return \`<p>\${b.replace(/\\n/g,'<br>')}</p>\`;}).join('\\n');
  return s;
}
</script>
</body>
</html>`;
const outPath = path.join(process.cwd(), '..', 'client', 'index.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log('✅ Written:', outPath, '— size:', html.length, 'bytes');
