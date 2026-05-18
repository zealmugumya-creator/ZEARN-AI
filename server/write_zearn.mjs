import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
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
body{height:100%;background:#03030a;color:#e8e8f5;font-family:"Syne",sans-serif;font-size:14px;line-height:1.6;overflow:hidden;-webkit-tap-highlight-color:transparent}
button{cursor:pointer;border:none;background:none;font-family:inherit;color:inherit;touch-action:manipulation}
textarea,input{font-family:inherit;color:inherit;-webkit-appearance:none}
::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#252540;border-radius:3px}
:root{
  --accent:#00ffc3;--accent2:#7b61ff;--accent3:#ff6b35;
  --bg:rgba(5,5,15,0.85);--border:rgba(0,255,195,0.1);
  --muted:#4a4a6a;--danger:#ff3366;--warn:#ffaa00;
  --mono:"JetBrains Mono",monospace;--orb:"Orbitron",monospace;
}
body::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:9997;
  background:repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(0,255,195,.005) 3px,rgba(0,255,195,.005) 4px)}
#bg{position:fixed;inset:0;z-index:0}

/* ── AUTH SCREEN ── */
#auth-screen{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;
  background:rgba(0,0,0,0.95);backdrop-filter:blur(20px)}
#auth-screen.hide{display:none}
.auth-box{background:rgba(7,7,20,0.9);border:1px solid rgba(0,255,195,0.2);border-radius:20px;
  padding:36px 32px;width:min(400px,90vw);backdrop-filter:blur(20px);
  box-shadow:0 0 60px rgba(0,255,195,0.08)}
.auth-logo{font-family:var(--orb);font-size:24px;font-weight:900;letter-spacing:3px;
  background:linear-gradient(135deg,var(--accent2),var(--accent));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
  text-align:center;margin-bottom:6px;filter:drop-shadow(0 0 12px rgba(0,255,195,0.3))}
.auth-sub{font-size:11px;color:var(--muted);text-align:center;font-family:var(--mono);
  margin-bottom:28px;letter-spacing:.05em}
.auth-tabs{display:flex;gap:0;margin-bottom:24px;background:rgba(0,0,0,0.3);
  border-radius:10px;padding:3px}
.auth-tab{flex:1;padding:8px;text-align:center;border-radius:8px;font-size:12px;
  font-family:var(--mono);color:var(--muted);transition:all .15s;cursor:pointer}
.auth-tab.on{background:rgba(0,255,195,0.1);color:var(--accent);border:1px solid rgba(0,255,195,0.2)}
.auth-field{margin-bottom:14px}
.auth-field label{display:block;font-size:10px;font-family:var(--mono);color:var(--muted);
  margin-bottom:5px;letter-spacing:.08em;text-transform:uppercase}
.auth-field input{width:100%;background:rgba(0,0,0,0.4);border:1px solid rgba(0,255,195,0.15);
  border-radius:10px;padding:11px 14px;font-size:14px;color:#e8e8f5;outline:none;transition:all .15s}
.auth-field input:focus{border-color:var(--accent);box-shadow:0 0 0 2px rgba(0,255,195,0.08)}
.auth-btn{width:100%;padding:13px;background:linear-gradient(135deg,var(--accent2),var(--accent));
  color:#000;border-radius:10px;font-weight:800;font-size:13px;font-family:var(--orb);
  letter-spacing:.05em;margin-top:6px;box-shadow:0 0 24px rgba(0,255,195,0.2);transition:all .15s}
.auth-btn:active{transform:scale(.97);opacity:.9}
.auth-err{color:var(--danger);font-size:11px;font-family:var(--mono);text-align:center;
  margin-top:10px;display:none}
.auth-guest{text-align:center;margin-top:16px}
.auth-guest button{font-size:11px;color:var(--muted);font-family:var(--mono);text-decoration:underline}
.auth-guest button:hover{color:var(--accent)}

/* ── APP ── */
#app{position:fixed;inset:0;display:flex;z-index:10}
#sidebar{width:260px;min-width:260px;height:calc(100% - 24px);margin:12px 0 12px 12px;
  background:rgba(7,7,20,0.8);backdrop-filter:blur(20px);
  border:1px solid rgba(0,255,195,0.1);border-radius:16px;
  display:flex;flex-direction:column;overflow:hidden;
  box-shadow:0 0 40px rgba(0,255,195,0.04);transition:transform .25s ease;z-index:50;flex-shrink:0}
@media(max-width:700px){#sidebar{position:fixed;left:0;top:0;height:100%;margin:0;border-radius:0;transform:translateX(-110%)}
  #sidebar.open{transform:translateX(0)}#overlay{display:none}#overlay.show{display:block}}
#overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:49;display:none}

.s-logo{padding:16px 14px 12px;border-bottom:1px solid rgba(0,255,195,0.08);flex-shrink:0}
.logo-mark{font-family:var(--orb);font-size:19px;font-weight:900;letter-spacing:2px;
  background:linear-gradient(135deg,var(--accent2),var(--accent));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
  display:flex;align-items:center;gap:7px;filter:drop-shadow(0 0 10px rgba(0,255,195,0.25))}
.logo-sub{font-size:9px;color:var(--muted);font-family:var(--mono);margin-top:2px;letter-spacing:.08em}

/* User info in sidebar */
.s-user{padding:10px 14px;border-bottom:1px solid rgba(0,255,195,0.06);
  display:flex;align-items:center;gap:10px;flex-shrink:0}
.u-avatar{width:32px;height:32px;border-radius:10px;display:flex;align-items:center;
  justify-content:center;font-size:13px;font-weight:800;font-family:var(--orb);flex-shrink:0}
.u-name{flex:1;min-width:0}
.u-display{font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.u-handle{font-size:10px;color:var(--muted);font-family:var(--mono)}
.u-logout{font-size:11px;color:var(--muted);padding:3px 7px;border-radius:6px;transition:all .15s}
.u-logout:hover{color:var(--danger);background:rgba(255,51,102,0.1)}

.s-new{padding:10px;flex-shrink:0}
.btn-new{width:100%;padding:11px;background:linear-gradient(135deg,var(--accent2),var(--accent));
  color:#000;border-radius:10px;font-weight:800;font-size:11px;font-family:var(--orb);
  letter-spacing:.05em;display:flex;align-items:center;gap:8px;justify-content:center;
  box-shadow:0 0 20px rgba(0,255,195,0.18);transition:all .15s}
.btn-new:active{opacity:.85;transform:scale(.97)}

.s-tabs{display:flex;padding:8px 8px 0;gap:3px;flex-shrink:0}
.s-tab{flex:1;padding:7px 4px;font-size:10px;font-family:var(--mono);border-radius:7px;
  color:var(--muted);transition:all .15s;text-align:center;letter-spacing:.03em;cursor:pointer}
.s-tab.on{background:rgba(0,255,195,0.08);color:var(--accent);border:1px solid rgba(0,255,195,0.15)}
.s-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}
.s-sec{display:none;padding:0 6px 12px}.s-sec.on{display:block}
.s-lbl{padding:10px 10px 5px;font-size:9px;font-weight:700;letter-spacing:.15em;color:var(--muted);text-transform:uppercase;font-family:var(--mono)}
.ci{padding:9px 10px;border-radius:8px;cursor:pointer;display:flex;align-items:center;
  justify-content:space-between;gap:6px;transition:background .15s;margin-bottom:2px}
.ci:active,.ci:hover{background:rgba(0,255,195,0.05)}
.ci.on{background:rgba(123,97,255,0.12);border-left:2px solid var(--accent2)}
.ci-t{font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}
.ci-x{opacity:0;font-size:12px;color:var(--muted);flex-shrink:0;padding:3px 6px}
.ci:hover .ci-x{opacity:1}.ci-x:hover{color:var(--danger)}
.sk{padding:10px;border-radius:8px;background:rgba(0,0,0,0.25);border:1px solid rgba(0,255,195,0.08);
  margin-bottom:6px;cursor:pointer;transition:all .15s}
.sk:active,.sk:hover{border-color:var(--accent2);background:rgba(123,97,255,0.08)}
.sk-name{font-size:11px;font-weight:700;color:var(--accent2);font-family:var(--mono);margin-bottom:2px}
.sk-desc{font-size:10px;color:var(--muted);line-height:1.4}
.s-foot{border-top:1px solid rgba(0,255,195,0.06);padding:10px 14px;flex-shrink:0}
.dot{width:7px;height:7px;border-radius:50%;background:var(--accent);animation:pulse 2s infinite;
  display:inline-block;box-shadow:0 0 6px var(--accent);vertical-align:middle;margin-right:7px}
.dot.off{background:var(--danger);box-shadow:0 0 6px var(--danger);animation:none}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.2}}
#s-txt{font-size:10px;color:var(--muted);font-family:var(--mono);vertical-align:middle}

#main{flex:1;display:flex;flex-direction:column;overflow:hidden;min-width:0;
  margin:12px 12px 12px 10px;background:rgba(3,3,10,0.75);backdrop-filter:blur(20px);
  border:1px solid rgba(0,255,195,0.08);border-radius:16px;
  box-shadow:0 0 60px rgba(0,255,195,0.03)}
@media(max-width:700px){#main{margin:8px}}

#topbar{height:50px;border-bottom:1px solid rgba(0,255,195,0.06);
  display:flex;align-items:center;padding:0 14px;gap:10px;flex-shrink:0;background:rgba(0,0,0,0.15)}
.btn-ham{width:34px;height:34px;border-radius:8px;display:flex;align-items:center;
  justify-content:center;color:var(--muted);font-size:20px;flex-shrink:0;transition:all .15s}
.btn-ham:active{background:rgba(255,255,255,0.04);color:#e8e8f5}
#tb-title{flex:1;font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;font-family:var(--mono);letter-spacing:.04em}
.badges{display:flex;align-items:center;gap:5px;flex-shrink:0}
.badge{font-size:9px;font-family:var(--mono);padding:3px 8px;border-radius:20px;font-weight:600;white-space:nowrap;letter-spacing:.04em}
.bv{background:rgba(0,255,195,.07);color:var(--accent);border:1px solid rgba(0,255,195,.15)}
.btalk{background:rgba(123,97,255,.12);color:var(--accent2);border:1px solid rgba(123,97,255,.25);cursor:pointer}
.bmon{background:rgba(255,107,53,.08);color:var(--accent3);border:1px solid rgba(255,107,53,.2);cursor:pointer}

/* Features bar */
#featbar{height:40px;border-bottom:1px solid rgba(0,255,195,0.05);
  display:flex;align-items:center;padding:0 14px;gap:6px;flex-shrink:0;
  overflow-x:auto;-webkit-overflow-scrolling:touch;background:rgba(0,0,0,0.1)}
#featbar::-webkit-scrollbar{height:0}
.feat-btn{padding:5px 12px;border-radius:20px;font-size:11px;font-family:var(--mono);
  color:var(--muted);border:1px solid rgba(255,255,255,0.05);white-space:nowrap;
  transition:all .15s;flex-shrink:0;cursor:pointer}
.feat-btn.on{background:rgba(0,255,195,.08);color:var(--accent);border-color:rgba(0,255,195,.2)}
.feat-btn:active{transform:scale(.95)}

#messages{flex:1;overflow-y:auto;overflow-x:hidden;padding:14px 0 8px;
  scroll-behavior:smooth;-webkit-overflow-scrolling:touch}
#welcome{display:flex;flex-direction:column;align-items:center;justify-content:center;
  min-height:100%;text-align:center;padding:20px 16px;gap:14px}
.w-logo{font-family:var(--orb);font-size:clamp(22px,5vw,38px);font-weight:900;letter-spacing:3px;
  background:linear-gradient(135deg,var(--accent2),var(--accent),var(--accent3));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
  animation:glow 3s infinite alternate;line-height:1.1}
@keyframes glow{from{filter:drop-shadow(0 0 6px rgba(0,255,195,.2))}to{filter:drop-shadow(0 0 20px rgba(0,255,195,.5))}}
.w-greeting{font-size:16px;font-weight:700;color:#e8e8f5;margin-top:-4px}
.w-sub{font-size:11.5px;color:var(--muted);max-width:320px;line-height:1.7;font-family:var(--mono)}
.w-sub b{color:var(--accent)}
.chips{display:flex;flex-wrap:wrap;gap:7px;justify-content:center;max-width:420px}
.chip{padding:7px 14px;background:rgba(0,0,0,.35);border:1px solid rgba(0,255,195,.08);
  border-radius:20px;font-size:11px;cursor:pointer;color:var(--muted);transition:all .15s;backdrop-filter:blur(4px)}
.chip:active{border-color:var(--accent);color:var(--accent);background:rgba(0,255,195,.04)}

.mw{padding:3px 0;animation:fu .2s ease both}
@keyframes fu{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
.mr{display:flex;gap:8px;padding:0 12px;max-width:800px;margin:0 auto;width:100%}
.mr.user{flex-direction:row-reverse}
.av{width:27px;height:27px;border-radius:8px;flex-shrink:0;display:flex;align-items:center;
  justify-content:center;font-size:11px;font-weight:800;margin-top:2px;font-family:var(--orb)}
.mr.ai .av{background:linear-gradient(135deg,var(--accent2),var(--accent));color:#000;box-shadow:0 0 10px rgba(0,255,195,.25)}
.bbl{flex:1;min-width:0}
.mr.user .bbl{display:flex;flex-direction:column;align-items:flex-end}
.bb{display:inline-block;padding:10px 14px;border-radius:13px;font-size:13.5px;
  line-height:1.75;max-width:min(600px,88vw);word-break:break-word}
.mr.ai .bb{background:rgba(0,0,0,.45);border:1px solid rgba(0,255,195,.07);
  border-radius:4px 13px 13px 13px;color:#e8e8f5;backdrop-filter:blur(4px)}
.mr.user .bb{background:linear-gradient(135deg,var(--accent2),#5b41df);color:#fff;border-radius:13px 4px 13px 13px}
.chat-img{max-width:min(220px,70vw);max-height:160px;border-radius:8px;border:1px solid rgba(0,255,195,.15);margin-bottom:6px;display:block}
.bb p{margin:0 0 9px}.bb p:last-child{margin-bottom:0}
.bb code{font-family:var(--mono);font-size:11px;background:rgba(0,0,0,.55);padding:2px 5px;border-radius:4px;color:var(--accent);border:1px solid rgba(0,255,195,.1)}
.bb pre{background:rgba(0,0,0,.7);border:1px solid rgba(0,255,195,.08);border-radius:8px;padding:12px;overflow-x:auto;margin:9px 0;max-width:100%}
.bb pre code{background:none;padding:0;color:#c9d1d9;font-size:11px;border:none}
.bb h1{font-size:16px;margin:12px 0 5px;color:var(--accent)}
.bb h2{font-size:14px;margin:10px 0 4px;color:var(--accent2)}
.bb h3{font-size:13px;margin:8px 0 3px;color:var(--warn)}
.bb ul,.bb ol{padding-left:16px;margin:7px 0}.bb li{margin:3px 0}
.bb strong{color:var(--accent);font-weight:700}.bb a{color:var(--accent)}
.bb table{width:100%;border-collapse:collapse;margin:8px 0;font-size:11px;display:block;overflow-x:auto}
.bb th{background:rgba(123,97,255,.12);padding:5px 8px;border:1px solid rgba(0,255,195,.08);color:var(--accent2)}
.bb td{padding:4px 8px;border:1px solid rgba(0,255,195,.05)}
.dots{display:inline-flex;gap:4px;padding:3px 0}
.dots span{width:6px;height:6px;background:var(--accent);border-radius:50%;animation:bl 1.4s infinite}
.dots span:nth-child(2){animation-delay:.2s}.dots span:nth-child(3){animation-delay:.4s}
@keyframes bl{0%,80%,100%{opacity:.1}40%{opacity:1}}
.berr{padding:10px 13px;background:rgba(255,51,102,.05);border:1px solid rgba(255,51,102,.15);
  border-radius:4px 13px 13px 13px;color:var(--danger);font-size:12px;max-width:min(440px,88vw)}
.berr b{display:block;margin-bottom:3px;font-family:var(--mono)}
/* Thinking / deep research indicator */
.thinking{padding:8px 12px;font-size:11px;font-family:var(--mono);color:var(--muted);
  display:flex;align-items:center;gap:8px}
.think-dots{display:flex;gap:3px}
.think-dots span{width:5px;height:5px;border-radius:50%;background:var(--accent2);animation:bl 1.2s infinite}
.think-dots span:nth-child(2){animation-delay:.2s}.think-dots span:nth-child(3){animation-delay:.4s}

#input-area{flex-shrink:0;padding:8px 12px;padding-bottom:max(10px,env(safe-area-inset-bottom));
  background:rgba(0,0,0,.15);border-top:1px solid rgba(0,255,195,.05)}
.iw{max-width:800px;margin:0 auto;background:rgba(0,0,0,.45);border:1px solid rgba(0,255,195,.12);
  border-radius:16px;transition:border-color .15s,box-shadow .15s;backdrop-filter:blur(8px)}
.iw:focus-within{border-color:var(--accent);box-shadow:0 0 0 2px rgba(0,255,195,.05),0 0 24px rgba(0,255,195,.07)}
#img-att{display:none;padding:8px 12px 0;gap:8px;align-items:center}
#img-att.show{display:flex}
#img-thumb{width:42px;height:42px;border-radius:6px;object-fit:cover;border:1px solid rgba(0,255,195,.2)}
.att-del{color:var(--danger);font-size:14px;padding:3px 7px}
.i-row{display:flex;align-items:flex-end;gap:6px;padding:8px 12px}
#user-input{flex:1;background:none;border:none;outline:none;resize:none;font-size:14px;
  line-height:1.5;max-height:130px;min-height:22px;color:#e8e8f5;padding:2px 3px}
#user-input::placeholder{color:var(--muted)}
.i-btns{display:flex;align-items:center;gap:4px;flex-shrink:0}
.ibtn{width:33px;height:33px;border-radius:8px;display:flex;align-items:center;
  justify-content:center;color:var(--muted);font-size:17px;flex-shrink:0;transition:all .15s;cursor:pointer}
.ibtn:active{background:rgba(255,255,255,0.05);color:#e8e8f5}
.ibtn.on{color:var(--accent);background:rgba(0,255,195,.08)}
#send-btn{width:36px;height:36px;border-radius:10px;
  background:linear-gradient(135deg,var(--accent2),var(--accent));color:#000;
  display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:900;flex-shrink:0;
  box-shadow:0 0 14px rgba(0,255,195,.2);transition:all .15s;cursor:pointer}
#send-btn:active{transform:scale(.93)}
#send-btn:disabled{opacity:.25;transform:none}
.imeta{max-width:800px;margin:4px auto 0;display:flex;justify-content:space-between;padding:0 2px}
.ihint{font-size:9px;color:var(--muted);font-family:var(--mono)}

/* Wake status */
#wake-status{position:fixed;bottom:90px;left:50%;transform:translateX(-50%);
  padding:8px 20px;border-radius:20px;font-size:12px;font-family:var(--mono);
  z-index:500;display:none;backdrop-filter:blur(10px);white-space:nowrap;border:1px solid}
#wake-status.warn{background:rgba(45,31,0,.9);color:var(--warn);border-color:rgba(255,170,0,.3)}
#wake-status.ok{background:rgba(13,45,26,.9);color:var(--accent);border-color:rgba(0,255,195,.3)}
#wake-status.err{background:rgba(45,10,10,.9);color:var(--danger);border-color:rgba(255,51,102,.3)}

/* Avatar */
#avatar-panel{position:fixed;inset:0;z-index:300;display:none;
  background:rgba(0,0,0,.97);backdrop-filter:blur(20px);
  flex-direction:column;align-items:center;justify-content:center}
#avatar-panel.show{display:flex}
#avatar-canvas{width:min(300px,85vw);height:min(300px,85vw);display:block}
.av-name{font-family:var(--orb);font-size:16px;font-weight:900;letter-spacing:2px;color:var(--accent);margin-top:10px}
.av-status{font-size:10px;font-family:var(--mono);color:var(--muted);margin-top:3px}
.av-transcript{font-size:13px;color:#e8e8f5;margin-top:14px;max-width:300px;
  text-align:center;min-height:40px;line-height:1.6;padding:0 16px}
.av-wave{display:flex;gap:4px;align-items:center;height:28px;margin-top:8px}
.av-wave span{width:4px;border-radius:2px;background:var(--accent);animation:wv 1.2s infinite}
.av-wave span:nth-child(1){animation-delay:0s}.av-wave span:nth-child(2){animation-delay:.15s}
.av-wave span:nth-child(3){animation-delay:.3s}.av-wave span:nth-child(4){animation-delay:.45s}
.av-wave span:nth-child(5){animation-delay:.6s}
@keyframes wv{0%,100%{height:4px;opacity:.4}50%{height:24px;opacity:1}}
.av-btns{display:flex;gap:10px;margin-top:18px}
.av-btn{padding:9px 20px;border-radius:25px;font-family:var(--orb);font-size:10px;
  font-weight:700;letter-spacing:.05em;transition:all .15s;border:1px solid;cursor:pointer}
.av-speak{background:linear-gradient(135deg,var(--accent2),var(--accent));color:#000;border-color:transparent}
.av-close{background:rgba(255,51,102,.08);color:var(--danger);border-color:rgba(255,51,102,.25)}

/* Monitor lock */
#mon-lock{position:fixed;inset:0;background:rgba(0,0,0,.98);z-index:600;
  display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;font-family:var(--mono)}
#mon-lock.show{display:flex}
.lock-title{font-family:var(--orb);font-size:15px;color:var(--accent);letter-spacing:2px}
.lock-sub{font-size:10px;color:var(--muted)}
.lock-pw{background:rgba(0,255,195,.04);border:1px solid rgba(0,255,195,.2);border-radius:10px;
  padding:10px 16px;font-size:14px;color:#e8e8f5;outline:none;width:220px;text-align:center;
  letter-spacing:.2em;font-family:var(--mono)}
.lock-pw:focus{border-color:var(--accent)}
.lock-go{padding:10px 28px;background:linear-gradient(135deg,var(--accent2),var(--accent));
  color:#000;border-radius:10px;font-family:var(--orb);font-size:10px;font-weight:800;
  letter-spacing:.05em;cursor:pointer}
.lock-go:active{transform:scale(.96)}
.lock-err{color:var(--danger);font-size:10px;display:none}

/* Monitor */
#monitor{position:fixed;inset:0;background:rgba(0,0,0,.97);z-index:590;display:none;flex-direction:column;font-family:var(--mono)}
#monitor.open{display:flex}
.mon-hd{height:50px;border-bottom:1px solid rgba(0,255,195,.1);display:flex;align-items:center;
  padding:0 16px;gap:12px;flex-shrink:0;background:rgba(0,255,195,.02)}
.mon-title{font-family:var(--orb);font-size:12px;font-weight:900;color:var(--accent);letter-spacing:2px;flex:1}
.mon-x{color:var(--muted);font-size:20px;padding:4px 10px;border-radius:6px;cursor:pointer}
.mon-x:active{background:rgba(255,51,102,.08);color:var(--danger)}
.mon-body{flex:1;overflow:auto;padding:12px}
.mgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;max-width:1080px;margin:0 auto}
.mc{background:rgba(0,255,195,.02);border:1px solid rgba(0,255,195,.08);border-radius:12px;padding:14px;position:relative;overflow:hidden}
.mc::before{content:"";position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--accent),transparent)}
.mc-t{font-size:9px;font-weight:700;letter-spacing:.15em;color:var(--accent);text-transform:uppercase;margin-bottom:10px;display:flex;align-items:center;gap:7px}
.mc-t::before{content:"";width:5px;height:5px;border-radius:50%;background:var(--accent);box-shadow:0 0 6px var(--accent);animation:pulse 2s infinite;flex-shrink:0}
.sr{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.03);font-size:11px}
.sr:last-child{border-bottom:none}
.sk2{color:var(--muted)}.sv{color:var(--accent);font-weight:600}
.pr{display:flex;align-items:center;gap:7px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.03);font-size:11px}
.pr:last-child{border-bottom:none}
.pn{color:var(--muted);width:14px;font-size:10px;flex-shrink:0}
.pn2{flex:1;color:#e8e8f5}.ps{font-size:9px;padding:2px 7px;border-radius:10px}
.ps-r{background:rgba(0,255,195,.08);color:var(--accent);border:1px solid rgba(0,255,195,.15)}
.ps-p{background:rgba(123,97,255,.12);color:var(--accent2);border:1px solid rgba(123,97,255,.25)}
.prog{margin-bottom:8px}
.ptop{display:flex;justify-content:space-between;font-size:10px;margin-bottom:3px}
.pk{color:var(--muted)}.pv{color:var(--accent)}
.pbar{height:3px;background:rgba(255,255,255,.05);border-radius:2px;overflow:hidden}
.pfill{height:100%;border-radius:2px;background:linear-gradient(90deg,var(--accent2),var(--accent));transition:width 1.5s ease}
.alog{max-height:180px;overflow-y:auto}
.ali{display:flex;gap:7px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.02);font-size:10px}
.ali:last-child{border-bottom:none}
.alt{color:rgba(74,74,106,.6);flex-shrink:0;font-size:9px}.alm{color:var(--muted)}
.alm.ok{color:var(--accent)}.alm.err{color:var(--danger)}.alm.warn{color:var(--warn)}
.mchat{display:flex;flex-direction:column;gap:6px;max-height:200px;overflow-y:auto;margin-bottom:8px}
.mi-wrap{display:flex;gap:8px}
.mi-wrap input{flex:1;background:rgba(0,255,195,.03);border:1px solid rgba(0,255,195,.1);
  border-radius:8px;padding:7px 10px;font-size:11px;color:#e8e8f5;outline:none}
.mi-wrap input:focus{border-color:var(--accent)}
.mi-wrap button{padding:7px 12px;background:var(--accent);color:#000;border-radius:8px;font-size:10px;font-weight:800;font-family:var(--orb);cursor:pointer}
.lbtn{width:100%;padding:9px;background:rgba(123,97,255,.1);border:1px solid rgba(123,97,255,.2);
  border-radius:8px;color:var(--accent2);font-family:var(--orb);font-size:10px;letter-spacing:.04em;
  margin-bottom:6px;transition:all .15s;cursor:pointer}
.lbtn:active{background:rgba(123,97,255,.2)}.lbtn:disabled{opacity:.4;cursor:not-allowed}
#bcanvas{position:absolute;inset:0;opacity:.08;pointer-events:none}

/* Voice */
#vind{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
  background:rgba(0,0,0,.97);border:1px solid var(--accent);border-radius:14px;
  padding:18px 28px;text-align:center;z-index:600;display:none;backdrop-filter:blur(20px)}
#vind.show{display:block}
.vring{width:48px;height:48px;border-radius:50%;border:3px solid var(--accent);margin:0 auto 10px;
  animation:ring 1s infinite;box-shadow:0 0 16px rgba(0,255,195,.3)}
@keyframes ring{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}
.vtxt{font-family:var(--mono);font-size:11px;color:var(--accent)}

/* Toast */
#toast{position:fixed;bottom:72px;left:50%;transform:translateX(-50%);
  background:rgba(7,7,20,.95);border:1px solid rgba(0,255,195,.15);border-radius:9px;
  padding:7px 16px;font-size:11px;display:none;z-index:999;white-space:nowrap;
  font-family:var(--mono);max-width:88vw;text-align:center;pointer-events:none;backdrop-filter:blur(10px)}
#toast.err{border-color:rgba(255,51,102,.35);color:var(--danger)}
#toast.ok{border-color:rgba(0,255,195,.25);color:var(--accent)}
#toast.warn{border-color:rgba(255,170,0,.25);color:var(--warn)}

/* Deep research panel */
#research-panel{position:fixed;bottom:80px;right:16px;width:300px;
  background:rgba(7,7,20,.95);border:1px solid rgba(0,255,195,.15);border-radius:14px;
  padding:14px;z-index:200;display:none;backdrop-filter:blur(16px);font-family:var(--mono)}
#research-panel.show{display:block}
.rp-title{font-size:10px;font-weight:700;color:var(--accent);letter-spacing:.1em;text-transform:uppercase;margin-bottom:10px}
.rp-step{font-size:10px;color:var(--muted);padding:4px 0;display:flex;align-items:center;gap:7px}
.rp-step.done{color:var(--accent)}.rp-step.active{color:#e8e8f5}
</style>
</head>
<body>
<canvas id="bg"></canvas>

<!-- AUTH SCREEN -->
<div id="auth-screen">
  <div class="auth-box">
    <div class="auth-logo">ZEARN AI</div>
    <div class="auth-sub">SUPERINTELLIGENT v3.0 · KAMPALA 🇺🇬</div>
    <div class="auth-tabs">
      <div class="auth-tab on" onclick="showAuthTab('login',this)">Sign In</div>
      <div class="auth-tab" onclick="showAuthTab('register',this)">Create Account</div>
    </div>
    <!-- Login -->
    <div id="tab-login">
      <div class="auth-field"><label>Username or Email</label><input type="text" id="login-user" placeholder="your_username" autocomplete="username"/></div>
      <div class="auth-field"><label>Password</label><input type="password" id="login-pass" placeholder="••••••••" autocomplete="current-password" onkeydown="if(event.key==='Enter')doLogin()"/></div>
      <button class="auth-btn" onclick="doLogin()">SIGN IN</button>
    </div>
    <!-- Register -->
    <div id="tab-register" style="display:none">
      <div class="auth-field"><label>Username</label><input type="text" id="reg-user" placeholder="zearn_user" autocomplete="username"/></div>
      <div class="auth-field"><label>Email</label><input type="email" id="reg-email" placeholder="you@email.com" autocomplete="email"/></div>
      <div class="auth-field"><label>Display Name</label><input type="text" id="reg-name" placeholder="Your Name"/></div>
      <div class="auth-field"><label>Password</label><input type="password" id="reg-pass" placeholder="Min 6 characters" autocomplete="new-password" onkeydown="if(event.key==='Enter')doRegister()"/></div>
      <button class="auth-btn" onclick="doRegister()">CREATE ACCOUNT</button>
    </div>
    <div class="auth-err" id="auth-err"></div>
    <div class="auth-guest"><button onclick="guestMode()">Continue as guest (no history saved)</button></div>
  </div>
</div>

<!-- OVERLAY -->
<div id="overlay" onclick="closeSidebar()"></div>

<div id="app">
<!-- SIDEBAR -->
<nav id="sidebar">
  <div class="s-logo">
    <div class="logo-mark">⚡ ZEARN AI</div>
    <div class="logo-sub">SUPERINTELLIGENT v3.0 · KAMPALA 🇺🇬</div>
  </div>
  <!-- User info -->
  <div class="s-user" id="s-user" style="display:none">
    <div class="u-avatar" id="u-avatar">Z</div>
    <div class="u-name">
      <div class="u-display" id="u-display">Guest</div>
      <div class="u-handle" id="u-handle">@guest</div>
    </div>
    <button class="u-logout" onclick="logout()" title="Sign out">↩</button>
  </div>
  <div class="s-new"><button class="btn-new" onclick="newChat();closeSidebar()">＋ NEW CONVERSATION</button></div>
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
      <div class="sk" onclick="skill('Debug this code — find every bug and show complete fix:\\n\\n')"><div class="sk-name">🔍 Debug Code</div><div class="sk-desc">Find every bug and fix it completely</div></div>
      <div class="sk" onclick="skill('Write complete production-ready code for: ')"><div class="sk-name">💻 Write Code</div><div class="sk-desc">Any language, full implementation</div></div>
      <div class="sk" onclick="skill('Security audit this code:\\n\\n')"><div class="sk-name">🔒 Security Audit</div><div class="sk-desc">OWASP, SQL injection, XSS, auth flaws</div></div>
      <div class="sk" onclick="skill('Design complete system architecture for: ')"><div class="sk-name">🏗️ System Design</div><div class="sk-desc">Architecture, APIs, database, deployment</div></div>
      <div class="sk" onclick="skill('Explain in simple terms: ')"><div class="sk-name">📖 Explain Simply</div><div class="sk-desc">Any concept, no jargon</div></div>
      <div class="sk" onclick="skill('Help me with MTN MoMo Uganda API: ')"><div class="sk-name">🇺🇬 Uganda Tech</div><div class="sk-desc">MTN MoMo, AgriBridge, Africa's Talking</div></div>
      <div class="sk" onclick="skill('Build a CrewAI swarm for: ')"><div class="sk-name">🧬 Swarm AI</div><div class="sk-desc">Multi-agent systems</div></div>
      <div class="sk" onclick="skill('Analyse this data and explain the insights: \\n\\n')"><div class="sk-name">📊 Data Analysis</div><div class="sk-desc">ML, statistics, patterns</div></div>
    </div>
    <div class="s-sec" id="t-agents">
      <div class="s-lbl">10 specialist agents</div>
      <div class="sk" onclick="skill('Write complete production code for: ')"><div class="sk-name">🤖 Coder</div><div class="sk-desc">Complete, runnable code</div></div>
      <div class="sk" onclick="skill('Security audit:\\n\\n')"><div class="sk-name">🛡️ Security</div><div class="sk-desc">Vulnerability analysis</div></div>
      <div class="sk" onclick="skill('Design system architecture for: ')"><div class="sk-name">🏛️ Architect</div><div class="sk-desc">Scalable system design</div></div>
      <div class="sk" onclick="skill('Research deeply: ')"><div class="sk-name">🔬 Researcher</div><div class="sk-desc">Deep knowledge retrieval</div></div>
      <div class="sk" onclick="skill('Write this content: ')"><div class="sk-name">✍️ Writer</div><div class="sk-desc">Articles, emails, posts</div></div>
      <div class="sk" onclick="skill('Run this system command / write this script: ')"><div class="sk-name">⚙️ Systems</div><div class="sk-desc">Shell, DevOps, deployment</div></div>
      <div class="sk" onclick="skill('Analyse this data: \\n\\n')"><div class="sk-name">📈 Analyst</div><div class="sk-desc">Data science, ML algorithms</div></div>
      <div class="sk" onclick="skill('MTN MoMo / AgriBridge / Uganda: ')"><div class="sk-name">🇺🇬 Uganda</div><div class="sk-desc">Uganda tech ecosystem</div></div>
    </div>
  </div>
  <div class="s-foot"><span class="dot" id="dot"></span><span id="s-txt">connecting…</span></div>
</nav>

<!-- MAIN -->
<div id="main">
  <div id="topbar">
    <button class="btn-ham" onclick="toggleSidebar()">☰</button>
    <div id="tb-title">ZEARN AI</div>
    <div class="badges">
      <button class="badge btalk" onclick="openAvatar()">🤖 TALK</button>
      <button class="badge bmon" onclick="openMonitorLock()">⚙️</button>
      <span class="badge bv">v3.0</span>
    </div>
  </div>

  <!-- Features bar -->
  <div id="featbar">
    <button class="feat-btn on" id="f-chat" onclick="setFeat('chat')">💬 Chat</button>
    <button class="feat-btn" id="f-code" onclick="setFeat('code')">💻 Code</button>
    <button class="feat-btn" id="f-debug" onclick="setFeat('debug')">🔍 Debug</button>
    <button class="feat-btn" id="f-security" onclick="setFeat('security')">🔒 Security</button>
    <button class="feat-btn" id="f-research" onclick="setFeat('research')">🧠 Deep Research</button>
    <button class="feat-btn" id="f-web" onclick="setFeat('web')">🌐 Web Search</button>
    <button class="feat-btn" id="f-image" onclick="setFeat('image')">🖼️ Vision</button>
  </div>

  <div id="messages">
    <div id="welcome">
      <div class="w-logo">ZEARN AI</div>
      <div class="w-greeting" id="w-greeting">Hello! I'm ready to help.</div>
      <div class="w-sub">Ask me anything · <b>Chat</b> to talk · <b>Code</b> to build · <b>🤖 TALK</b> to speak</div>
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
    <div class="imeta"><span class="ihint">Enter · Shift+Enter new line · 🎤 voice · 🖼️ image</span></div>
  </div>
</div>
</div>

<!-- WAKE STATUS -->
<div id="wake-status"></div>

<!-- AVATAR PANEL -->
<div id="avatar-panel">
  <canvas id="avatar-canvas" width="300" height="300"></canvas>
  <div class="av-name">ZEARN AI</div>
  <div class="av-status" id="av-status">Ready to listen</div>
  <div class="av-wave" id="av-wave" style="display:none"><span></span><span></span><span></span><span></span><span></span></div>
  <div class="av-transcript" id="av-transcript">Tap the button and speak to me</div>
  <div class="av-btns">
    <button class="av-btn av-speak" id="av-btn" onclick="toggleAvatarVoice()">🎤 SPEAK</button>
    <button class="av-btn av-close" onclick="closeAvatar()">✕ CLOSE</button>
  </div>
</div>

<!-- MONITOR LOCK -->
<div id="mon-lock">
  <div class="lock-title">⚡ CONTROL CENTER</div>
  <div class="lock-sub">Creator access only</div>
  <input class="lock-pw" type="password" id="lock-pw" placeholder="••••••••" onkeydown="if(event.key==='Enter')checkLock()"/>
  <button class="lock-go" onclick="checkLock()">ENTER</button>
  <div class="lock-err" id="lock-err">⚠ Access denied</div>
  <button onclick="closeMonitorLock()" style="font-size:10px;color:var(--muted);margin-top:8px;font-family:var(--mono);cursor:pointer">Cancel</button>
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
        <div class="sr"><span class="sk2">Status</span><span class="sv" id="m-status">—</span></div>
        <div class="sr"><span class="sk2">Facts in Brain</span><span class="sv" id="m-facts">—</span></div>
        <div class="sr"><span class="sk2">Conversations</span><span class="sv" id="m-convs">—</span></div>
        <div class="sr"><span class="sk2">Messages</span><span class="sv" id="m-msgs">—</span></div>
        <div class="sr"><span class="sk2">Agents</span><span class="sv">10 active</span></div>
        <div class="sr"><span class="sk2">Users</span><span class="sv" id="m-users">—</span></div>
        <div class="sr"><span class="sk2">Creator</span><span class="sv">Mugumya Zeal 🇺🇬</span></div>
      </div>
      <div class="mc">
        <div class="mc-t">AI Provider Chain</div>
        <div class="pr"><span class="pn">1</span><span class="pn2">Groq — LLaMA 3.3 70B</span><span class="ps ps-p">PRIMARY</span></div>
        <div class="pr"><span class="pn">2</span><span class="pn2">Gemini 2.0 Flash</span><span class="ps ps-r">ready</span></div>
        <div class="pr"><span class="pn">3</span><span class="pn2">Together AI</span><span class="ps ps-r">ready</span></div>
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
        <div class="prog"><div class="ptop"><span class="pk">Code Patterns</span><span class="pv">92%</span></div><div class="pbar"><div class="pfill" style="width:92%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">Uganda Tech</span><span class="pv">78%</span></div><div class="pbar"><div class="pfill" style="width:78%"></div></div></div>
        <div class="prog"><div class="ptop"><span class="pk">Cybersecurity</span><span class="pv">88%</span></div><div class="pbar"><div class="pfill" style="width:88%"></div></div></div>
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
          Auto-learn: every 2 hours<br/>Sources: Wikipedia + DuckDuckGo + Skill files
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
const API = 'https://zearn-backend.onrender.com';
const MON_PW = 'ZeaL@Uganda#3.0';

// ── AUTH STATE ────────────────────────────────────────────────
let authToken = localStorage.getItem('z_token') || '';
let currentUser = JSON.parse(localStorage.getItem('z_user') || 'null');
let isGuest = !authToken && !currentUser;

// ── SESSION (for guests) ──────────────────────────────────────
function getSid(){
  let s = localStorage.getItem('z_sid');
  if(!s){s='g_'+Math.random().toString(36).slice(2)+'_'+Date.now().toString(36);localStorage.setItem('z_sid',s)}
  return s;
}
const GUEST_SID = getSid();

function H(extra={}){
  const h = {'Content-Type':'application/json','x-session-id': currentUser ? currentUser.id : GUEST_SID};
  if(authToken) h['Authorization'] = 'Bearer ' + authToken;
  return {...h, ...extra};
}

// ── STATE ─────────────────────────────────────────────────────
let convId=null,convs=[],busy=false,sidebarOpen=false;
let imgData=null,imgMime=null,recognition=null,listening=false;
let activeFeat='chat',backendReady=false,wakingUp=false,pendingMsg=null;
let avatarCtx=null,avatarAnim=null,avatarListening=false,avatarSpeaking=false;
let avRecognition=null;

// ── BOOT ──────────────────────────────────────────────────────
addEventListener('DOMContentLoaded',()=>{
  startBg();
  checkExistingAuth();
  initVoice();
  initAvatarRec();
});

// ── AUTH ──────────────────────────────────────────────────────
function checkExistingAuth(){
  if(authToken && currentUser){
    // Validate token is still good
    fetch(\`\${API}/api/me\`,{headers:H()}).then(r=>{
      if(r.ok) enterApp();
      else { authToken=''; currentUser=null; localStorage.removeItem('z_token'); localStorage.removeItem('z_user'); }
    }).catch(()=>enterApp()); // offline — still enter
  }
  // else show auth screen
}

function showAuthTab(tab, el){
  document.querySelectorAll('.auth-tab').forEach(t=>t.classList.remove('on'));
  el.classList.add('on');
  document.getElementById('tab-login').style.display = tab==='login'?'block':'none';
  document.getElementById('tab-register').style.display = tab==='register'?'block':'none';
  document.getElementById('auth-err').style.display='none';
}

async function doLogin(){
  const user = document.getElementById('login-user').value.trim();
  const pass = document.getElementById('login-pass').value;
  if(!user||!pass) return showAuthErr('Please fill in all fields');
  try{
    const r = await fetch(\`\${API}/api/auth/login\`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:user,password:pass})});
    const d = await r.json();
    if(!r.ok) return showAuthErr(d.error||'Login failed');
    saveAuth(d.token, d.user);
    enterApp();
  }catch(e){ showAuthErr('Connection failed — try again'); }
}

async function doRegister(){
  const username = document.getElementById('reg-user').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const name = document.getElementById('reg-name').value.trim();
  const pass = document.getElementById('reg-pass').value;
  if(!username||!email||!pass) return showAuthErr('Please fill in all fields');
  try{
    const r = await fetch(\`\${API}/api/auth/register\`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,email,password:pass,displayName:name})});
    const d = await r.json();
    if(!r.ok) return showAuthErr(d.error||'Registration failed');
    saveAuth(d.token, d.user);
    enterApp();
  }catch(e){ showAuthErr('Connection failed — try again'); }
}

function guestMode(){
  isGuest=true;
  authToken='';currentUser=null;
  enterApp();
}

function saveAuth(token, user){
  authToken=token;currentUser=user;isGuest=false;
  localStorage.setItem('z_token',token);
  localStorage.setItem('z_user',JSON.stringify(user));
}

function showAuthErr(msg){
  const el=document.getElementById('auth-err');
  el.textContent=msg;el.style.display='block';
  setTimeout(()=>el.style.display='none',4000);
}

function enterApp(){
  document.getElementById('auth-screen').classList.add('hide');
  // Show user info
  if(currentUser){
    document.getElementById('s-user').style.display='flex';
    document.getElementById('u-display').textContent=currentUser.displayName||currentUser.username;
    document.getElementById('u-handle').textContent='@'+currentUser.username;
    const av=document.getElementById('u-avatar');
    av.textContent=(currentUser.displayName||currentUser.username).slice(0,1).toUpperCase();
    av.style.background=currentUser.avatarColor||'var(--accent2)';
    av.style.color='#000';
    document.getElementById('w-greeting').textContent=\`Hello, \${currentUser.displayName||currentUser.username}! I'm ready.\`;
  }
  startWakeUp();
  loadConvs();
}

function logout(){
  authToken='';currentUser=null;isGuest=false;
  localStorage.removeItem('z_token');localStorage.removeItem('z_user');
  location.reload();
}

// ── WAKE-UP ───────────────────────────────────────────────────
function setWake(msg,type=''){
  const el=document.getElementById('wake-status');
  if(!msg){el.style.display='none';return}
  el.textContent=msg;el.className=type;el.style.display='block';
}
function setInputEnabled(on){
  document.getElementById('send-btn').disabled=!on;
  document.getElementById('user-input').placeholder=on?'Ask anything…':'Connecting to ZEARN…';
}
async function pingBackend(){try{const r=await fetch(\`\${API}/health\`,{signal:AbortSignal.timeout(8000)});return r.ok}catch{return false}}
async function startWakeUp(){
  if(wakingUp||backendReady)return;
  wakingUp=true;setWake('⏳ Connecting to ZEARN…','warn');setInputEnabled(false);
  let attempts=0;
  const check=setInterval(async()=>{
    attempts++;
    if(await pingBackend()){
      clearInterval(check);backendReady=true;wakingUp=false;
      try{const r=await fetch(\`\${API}/health\`);const d=await r.json();
        document.getElementById('s-txt').textContent=\`online · \${d.facts??0} facts\`;
        document.getElementById('dot').className='dot';
        log(\`Connected · \${d.facts??0} facts\`,'ok');
      }catch{}
      setWake('✓ ZEARN connected','ok');setTimeout(()=>setWake(''),3000);setInputEnabled(true);
      if(pendingMsg){const m=pendingMsg;pendingMsg=null;sendText(m);}
    } else {
      setWake(\`⏳ Waking ZEARN… (\${(24-attempts)*5}s)\`,'warn');
      if(attempts>=24){clearInterval(check);wakingUp=false;setWake('❌ Cannot reach backend','err');setInputEnabled(true);}
    }
  },5000);
}

// ── CONVERSATIONS ─────────────────────────────────────────────
async function loadConvs(){
  if(isGuest)return;
  try{const r=await fetch(\`\${API}/api/conversations\`,{headers:H()});
    if(!r.ok)return;const d=await r.json();
    convs=Array.isArray(d)?d:d.conversations||[];renderConvs();
  }catch{}
}
function renderConvs(){
  const el=document.getElementById('conv-list');
  if(!convs.length){el.innerHTML='<div style="padding:10px;font-size:10px;color:var(--muted);font-family:var(--mono)">'+(isGuest?'Sign in to save chats':'No conversations yet')+'</div>';return}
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
    if(!r.ok)throw new Error();const d=await r.json();el.innerHTML='';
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
    <div class="w-greeting">\${currentUser?'Hello, '+currentUser.displayName+'!':'Hello! Ready to help.'}</div>
    <div class="w-sub">Ask me anything · <b>Chat</b> to talk · <b>Code</b> to build</div>
    <div class="chips">
      <div class="chip" onclick="useChip(this)">How are you?</div>
      <div class="chip" onclick="useChip(this)">Debug my code</div>
      <div class="chip" onclick="useChip(this)">MTN MoMo API</div>
      <div class="chip" onclick="useChip(this)">Write Python for me</div>
    </div></div>\`;
  renderConvs();
}

// ── FEATURES ──────────────────────────────────────────────────
const FEAT_PFX={code:'Write complete production-ready code for: ',debug:'Debug this code — find all bugs:\\n\\n',security:'Security audit this code:\\n\\n'};
function setFeat(f){
  activeFeat=f;
  document.querySelectorAll('.feat-btn').forEach(b=>b.classList.remove('on'));
  document.getElementById('f-'+f)?.classList.add('on');
  if(FEAT_PFX[f]){const inp=document.getElementById('user-input');if(!inp.value){inp.value=FEAT_PFX[f];resize(inp);inp.focus();}}
  if(f==='web')toast('🌐 Web search ON','ok');
  if(f==='research')toast('🧠 Deep Research ON — I will think step by step','ok');
  if(f==='image'){document.getElementById('fimg').click();}
}

// ── SEND ──────────────────────────────────────────────────────
async function send(){
  if(busy)return;
  const inp=document.getElementById('user-input');
  let text=inp.value.trim();
  if(!text&&!imgData)return;
  if(!text)text='Analyze this image in full detail.';
  if(!backendReady){pendingMsg=text;inp.value='';if(!wakingUp)startWakeUp();return}
  inp.value='';resize(inp);await sendText(text);
}

async function sendText(text){
  document.getElementById('welcome')?.remove();
  if(imgData){
    const w=document.createElement('div');w.className='mw';
    w.innerHTML=\`<div class="mr user"><div class="av" style="background:\${currentUser?.avatarColor||'#7b61ff'};color:#000">\${(currentUser?.displayName||'U').slice(0,1)}</div><div class="bbl">
      <img src="data:\${imgMime};base64,\${imgData}" class="chat-img"/><div class="bb">\${escHtml(text)}</div></div></div>\`;
    document.getElementById('messages').appendChild(w);scrollBot();
  } else {addMsg('user',text);}
  const ci=imgData,cm=imgMime;clearImg();
  busy=true;setSend(true);

  if(!convId&&!isGuest){
    try{const r=await fetch(\`\${API}/api/conversations\`,{method:'POST',headers:H(),body:JSON.stringify({title:text.slice(0,60)})});
      const d=await r.json();convId=d.id||d.conversation?.id;
      convs.unshift({id:convId,title:text.slice(0,60)});renderConvs();
      document.getElementById('tb-title').textContent=text.slice(0,28).toUpperCase();
    }catch(e){addErr('Connection failed: '+e.message);busy=false;setSend(false);return;}
  } else if(!convId&&isGuest){
    convId='guest_'+Date.now();
  }

  // Show thinking for deep research
  const wrap=document.createElement('div');wrap.className='mw';
  if(activeFeat==='research'){
    wrap.innerHTML=\`<div class="mr ai"><div class="av">Z</div><div class="bbl">
      <div class="thinking"><div class="think-dots"><span></span><span></span><span></span></div>Thinking deeply…</div>
      <div class="bb" id="res-bb"></div></div></div>\`;
  } else {
    wrap.innerHTML=\`<div class="mr ai"><div class="av">Z</div><div class="bbl">
      <div class="bb"><div class="dots"><span></span><span></span><span></span></div></div></div></div>\`;
  }
  document.getElementById('messages').appendChild(wrap);scrollBot();
  const bb=activeFeat==='research'?wrap.querySelector('#res-bb'):wrap.querySelector('.bb');
  log(\`"\${text.slice(0,40)}…"\`);

  try{
    if(ci){
      const r=await fetch(\`\${API}/api/vision/analyze\`,{method:'POST',headers:H(),body:JSON.stringify({image:ci,mimeType:cm,prompt:text})});
      const d=await r.json();
      bb.innerHTML=md(d.description||d.analysis||d.response||'Vision unavailable — ensure GEMINI_API_KEY is set.');
      busy=false;setSend(false);scrollBot();return;
    }

    let msgText=text;
    if(activeFeat==='web'||activeFeat==='research'){
      try{const sr=await fetch(\`\${API}/api/search\`,{method:'POST',headers:H(),body:JSON.stringify({query:text})});
        const sd=await sr.json();
        if(sd.results?.length){const ctx=sd.results.slice(0,5).map(r=>\`- \${r.title||''}: \${r.snippet||''}\`).join('\\n');
          msgText=(activeFeat==='research'?'[Deep research mode - think step by step]\\n':'')+'[Web results for "'+text+'":\\n'+ctx+']\\n\\nAnswer: '+text;}
      }catch{}
    }
    if(activeFeat==='research') msgText='[Deep Research - reason thoroughly step by step]\\n\\n'+msgText;

    let res,retries=0;
    while(retries<3){
      try{res=await fetch(\`\${API}/api/chat/\${convId}\`,{method:'POST',headers:H(),body:JSON.stringify({message:msgText,history:[],mode:activeFeat}),signal:AbortSignal.timeout(90000)});break;}
      catch(e){retries++;if(retries>=3)throw e;setWake(\`Retrying (\${retries}/3)…\`,'warn');await new Promise(r=>setTimeout(r,2000*retries));}
    }

    if(!res||!res.ok){throw new Error(\`Server \${res?.status||'error'}\`);}

    // Remove thinking indicator
    wrap.querySelector('.thinking')?.remove();

    const ct=res.headers.get('content-type')||'';
    if(ct.includes('event-stream')||ct.includes('text/plain')){await readSSE(res,bb);}
    else{const d=await res.json();const rep=d.response||d.text||d.message||d.content||'';
      bb.innerHTML=rep?md(rep):'<span style="color:var(--muted);font-size:11px">No response</span>';}
    backendReady=true;log('Response OK','ok');
  }catch(e){
    wrap.querySelector('.thinking')?.remove();
    const userMsg=e.message.includes('fetch')||e.message.includes('timeout')||e.message.includes('abort')
      ?'Connection interrupted — please try again':'Something went wrong — please try again';
    bb.outerHTML=\`<div class="berr"><b>⚠</b>\${userMsg}</div>\`;
    log(e.message,'err');
    if(e.message.includes('fetch')){backendReady=false;startWakeUp();}
  }
  busy=false;setSend(false);scrollBot();
}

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
        try{const p=JSON.parse(raw);
          if(p.error){full=p.error.includes('quota')||p.error.includes('429')?'Switching to backup AI — please wait a moment.':p.error;break}
          const chunk=p.text??p.content??p.delta??p.choices?.[0]?.delta?.content??'';
          if(chunk){full+=chunk;bb.innerHTML=md(full);scrollBot()}
          if(p.done||p.finished)break;
        }catch{if(raw&&raw!=='[DONE]'){full+=raw;bb.innerHTML=md(full);scrollBot()}}
      }
    }
  }
  if(!full)bb.innerHTML='<span style="color:var(--muted);font-size:11px">No response — check API keys on Render</span>';
  else bb.innerHTML=md(full);
}

// ── AVATAR ────────────────────────────────────────────────────
function openAvatar(){document.getElementById('avatar-panel').classList.add('show');startAvatarAnim();}
function closeAvatar(){document.getElementById('avatar-panel').classList.remove('show');if(avatarAnim){cancelAnimationFrame(avatarAnim);avatarAnim=null}if(avRecognition&&avatarListening)avRecognition.stop();}
function startAvatarAnim(){
  const canvas=document.getElementById('avatar-canvas');
  const ctx=canvas.getContext('2d');
  const W=canvas.width,H=canvas.height,cx=W/2,cy=H/2;
  const cols=Math.floor(W/12);const drops=Array(cols).fill(0).map(()=>Math.random()*H/12|0);
  let t=0;
  function frame(){
    avatarAnim=requestAnimationFrame(frame);t+=0.02;
    ctx.clearRect(0,0,W,H);
    ctx.font='10px JetBrains Mono,monospace';
    for(let i=0;i<drops.length;i++){
      ctx.fillStyle=\`rgba(0,255,195,\${Math.random()*(avatarSpeaking?.5:.25)})\`;
      ctx.fillText(Math.random()<.5?'1':'0',i*12,drops[i]*12);
      if(drops[i]*12>H&&Math.random()>.97)drops[i]=0;else drops[i]++;
    }
    const rr=avatarSpeaking?100+Math.sin(t*3)*6:95;
    const g=ctx.createRadialGradient(cx,cy,rr-15,cx,cy,rr+15);
    g.addColorStop(0,avatarListening?'rgba(123,97,255,0.35)':'rgba(0,255,195,0.18)');
    g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,rr+15,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=avatarListening?'rgba(123,97,255,0.8)':'rgba(0,255,195,0.6)';
    ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(cx,cy,rr+Math.sin(t*2)*4,0,Math.PI*2);ctx.stroke();
    ctx.save();ctx.strokeStyle='rgba(0,255,195,0.8)';ctx.lineWidth=1.5;
    ctx.shadowColor='rgba(0,255,195,0.4)';ctx.shadowBlur=6;
    ctx.beginPath();ctx.ellipse(cx,cy-28,44,55,0,0,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx-11,cy+24);ctx.lineTo(cx-14,cy+44);ctx.moveTo(cx+11,cy+24);ctx.lineTo(cx+14,cy+44);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx-14,cy+44);ctx.bezierCurveTo(cx-48,cy+50,cx-60,cy+62,cx-64,cy+88);
    ctx.moveTo(cx+14,cy+44);ctx.bezierCurveTo(cx+48,cy+50,cx+60,cy+62,cx+64,cy+88);ctx.stroke();
    ctx.restore();
    const ep=avatarSpeaking?.9+Math.sin(t*8)*.1:avatarListening?.8+Math.sin(t*6)*.2:.65+Math.sin(t*2)*.1;
    [-18,18].forEach(ox=>{
      const eg=ctx.createRadialGradient(cx+ox,cy-35,0,cx+ox,cy-35,10);
      eg.addColorStop(0,\`rgba(0,255,195,\${ep})\`);eg.addColorStop(1,'transparent');
      ctx.fillStyle=eg;ctx.beginPath();ctx.arc(cx+ox,cy-35,10,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=\`rgba(0,255,195,\${ep})\`;ctx.beginPath();ctx.arc(cx+ox,cy-35,3,0,Math.PI*2);ctx.fill();
    });
    if(avatarSpeaking){ctx.strokeStyle='rgba(0,255,195,0.8)';ctx.lineWidth=1.5;ctx.shadowColor='rgba(0,255,195,0.8)';ctx.shadowBlur=12;ctx.beginPath();ctx.moveTo(cx-18,cy-35);ctx.lineTo(cx+50+Math.random()*15,cy-35+Math.random()*3-1.5);ctx.stroke();ctx.shadowBlur=0;}
    if(avatarSpeaking||avatarListening){const wc=avatarListening?'123,97,255':'0,255,195';for(let i=1;i<=3;i++){ctx.strokeStyle=\`rgba(\${wc},\${.12/i})\`;ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,80+i*15+Math.sin(t*4+i)*4,0,Math.PI*2);ctx.stroke();}}
  }
  frame();
}
function initAvatarRec(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
  avRecognition=new SR();avRecognition.continuous=false;avRecognition.interimResults=true;avRecognition.lang='en-UG';
  avRecognition.onresult=e=>{const t=Array.from(e.results).map(r=>r[0].transcript).join('');document.getElementById('av-transcript').textContent=t;};
  avRecognition.onend=async()=>{
    avatarListening=false;document.getElementById('av-btn').textContent='🎤 SPEAK';
    document.getElementById('av-status').textContent='Processing…';document.getElementById('av-wave').style.display='none';
    const text=document.getElementById('av-transcript').textContent;
    if(text&&text!=='Tap the button and speak to me'){
      avatarSpeaking=true;document.getElementById('av-status').textContent='Thinking…';
      closeAvatar();document.getElementById('user-input').value=text;
      await send();
      setTimeout(()=>{
        const bubbles=document.querySelectorAll('.mr.ai .bb');
        if(bubbles.length){speakText(bubbles[bubbles.length-1].textContent.slice(0,400));}
        avatarSpeaking=false;
      },1200);
    } else {document.getElementById('av-status').textContent='Ready to listen';}
  };
  avRecognition.onerror=()=>{avatarListening=false;document.getElementById('av-btn').textContent='🎤 SPEAK';document.getElementById('av-status').textContent='Try again';document.getElementById('av-wave').style.display='none';};
}
function toggleAvatarVoice(){
  if(!avRecognition){document.getElementById('av-status').textContent='Voice not supported in this browser';return}
  if(avatarListening){avRecognition.stop();}
  else{avatarListening=true;document.getElementById('av-btn').textContent='⏹ STOP';document.getElementById('av-status').textContent='Listening…';document.getElementById('av-wave').style.display='flex';document.getElementById('av-transcript').textContent='';avRecognition.start();}
}
function speakText(text){
  if(!window.speechSynthesis)return;speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text.replace(/[#*\`_\\[\\]()>]/g,''));
  u.lang='en-UG';u.rate=0.95;u.pitch=1;u.onend=()=>{avatarSpeaking=false};speechSynthesis.speak(u);
}

// ── MONITOR ───────────────────────────────────────────────────
function openMonitorLock(){document.getElementById('mon-lock').classList.add('show');document.getElementById('lock-pw').value='';setTimeout(()=>document.getElementById('lock-pw').focus(),100);}
function closeMonitorLock(){document.getElementById('mon-lock').classList.remove('show')}
function checkLock(){
  if(document.getElementById('lock-pw').value===MON_PW){closeMonitorLock();document.getElementById('monitor').classList.add('open');binaryRain();refreshMonitor();}
  else{document.getElementById('lock-err').style.display='block';document.getElementById('lock-pw').value='';setTimeout(()=>document.getElementById('lock-err').style.display='none',2000);}
}
function closeMonitor(){document.getElementById('monitor').classList.remove('open')}
async function refreshMonitor(){
  try{const r=await fetch(\`\${API}/health\`);const d=await r.json();
    document.getElementById('m-status').textContent='🟢 ONLINE';
    document.getElementById('m-facts').textContent=d.facts??'—';
    document.getElementById('m-convs').textContent=d.conversations??'—';
    document.getElementById('m-msgs').textContent=d.messages??'—';
    log('Stats refreshed','ok');
  }catch{document.getElementById('m-status').textContent='🔴 OFFLINE';log('Refresh failed','err');}
  // Try to get user count (admin only)
  try{const r=await fetch(\`\${API}/api/admin/stats\`,{headers:H()});if(r.ok){const d=await r.json();document.getElementById('m-users').textContent=d.users??'—';}}catch{}
}
async function triggerLearn(){
  const btn=document.getElementById('lbtn');btn.disabled=true;btn.textContent='🔄 LEARNING…';
  try{const r=await fetch(\`\${API}/api/admin/learn\`,{method:'POST',headers:H(),body:JSON.stringify({key:'zealmugumya'})});
    const d=await r.json();log(\`Learned \${d.learned||0} new facts\`,'ok');toast('Learning complete!','ok');refreshMonitor();
  }catch(e){log('Learning failed','err');}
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
    if(!convId){const cr=await fetch(\`\${API}/api/conversations\`,{method:'POST',headers:H(),body:JSON.stringify({title:'Monitor'})});convId=(await cr.json()).id;}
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
    } else {const d=await res.json();if(el)el.innerHTML=\`ZEARN: \${md(d.response||d.text||'')}\`;}
  }catch(e){const el=document.getElementById(rid);if(el)el.textContent='ZEARN: Error — '+e.message;}
}

function log(msg,type=''){
  const el=document.getElementById('alog');if(!el)return;
  const t=new Date().toLocaleTimeString('en-UG',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const item=document.createElement('div');item.className='ali';
  item.innerHTML=\`<span class="alt">\${t}</span><span class="alm \${type}">\${escHtml(msg)}</span>\`;
  el.insertBefore(item,el.firstChild);if(el.children.length>30)el.removeChild(el.lastChild);
}

function binaryRain(){
  const canvas=document.getElementById('bcanvas');if(!canvas)return;
  const ctx=canvas.getContext('2d');
  const fix=()=>{canvas.width=canvas.offsetWidth;canvas.height=canvas.offsetHeight};fix();
  window.addEventListener('resize',fix);
  const drops=Array(Math.floor(canvas.width/12)).fill(0);
  setInterval(()=>{ctx.fillStyle='rgba(0,0,0,0.05)';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#00ffc3';ctx.font='11px JetBrains Mono,monospace';
    drops.forEach((y,i)=>{ctx.fillText(Math.random()<.5?'1':'0',i*12,y*12);
      if(y*12>canvas.height&&Math.random()>.975)drops[i]=0;else drops[i]++;});},70);
}

// ── BG ────────────────────────────────────────────────────────
function startBg(){
  const canvas=document.getElementById('bg');const ctx=canvas.getContext('2d');
  const resize=()=>{canvas.width=innerWidth;canvas.height=innerHeight};resize();
  window.addEventListener('resize',resize);
  const pts=Array.from({length:45},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,r:Math.random()*2+.5,o:Math.random()*.3+.08}));
  function frame(){
    requestAnimationFrame(frame);ctx.clearRect(0,0,canvas.width,canvas.height);
    const g=ctx.createRadialGradient(canvas.width*.3,canvas.height*.3,0,canvas.width*.5,canvas.height*.5,canvas.width);
    g.addColorStop(0,'rgba(18,8,35,0.97)');g.addColorStop(.5,'rgba(5,5,15,0.97)');g.addColorStop(1,'rgba(0,0,5,0.99)');
    ctx.fillStyle=g;ctx.fillRect(0,0,canvas.width,canvas.height);
    pts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<0)p.x=canvas.width;if(p.x>canvas.width)p.x=0;if(p.y<0)p.y=canvas.height;if(p.y>canvas.height)p.y=0;ctx.fillStyle=\`rgba(0,255,195,\${p.o})\`;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();});
  }
  frame();
}

// ── SIDEBAR ───────────────────────────────────────────────────
function toggleSidebar(){sidebarOpen=!sidebarOpen;document.getElementById('sidebar').classList.toggle('open',sidebarOpen);document.getElementById('overlay').classList.toggle('show',sidebarOpen&&innerWidth<=700)}
function closeSidebar(){sidebarOpen=false;document.getElementById('sidebar').classList.remove('open');document.getElementById('overlay').classList.remove('show')}
function stab(n,el){document.querySelectorAll('.s-tab').forEach(t=>t.classList.remove('on'));document.querySelectorAll('.s-sec').forEach(s=>s.classList.remove('on'));el.classList.add('on');document.getElementById('t-'+n).classList.add('on')}
function skill(p){const inp=document.getElementById('user-input');inp.value=p;resize(inp);inp.focus();closeSidebar()}

// ── VOICE ─────────────────────────────────────────────────────
function initVoice(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
  recognition=new SR();recognition.continuous=false;recognition.interimResults=true;recognition.lang='en-UG';
  recognition.onresult=e=>{const t=Array.from(e.results).map(r=>r[0].transcript).join('');document.getElementById('user-input').value=t;resize(document.getElementById('user-input'))};
  recognition.onend=()=>{listening=false;document.getElementById('mic-btn').classList.remove('on');document.getElementById('vind').classList.remove('show');if(document.getElementById('user-input').value.trim())send()};
  recognition.onerror=()=>{listening=false;document.getElementById('mic-btn').classList.remove('on');document.getElementById('vind').classList.remove('show')};}
function toggleVoice(){if(!recognition){toast('Voice not supported','warn');return}if(listening){recognition.stop()}else{listening=true;document.getElementById('mic-btn').classList.add('on');document.getElementById('vind').classList.add('show');recognition.start()}}

// ── IMAGE ─────────────────────────────────────────────────────
function onImg(input){const file=input.files[0];if(!file)return;if(file.size>5*1024*1024){toast('Max 5MB','err');return}
  imgMime=file.type;const reader=new FileReader();
  reader.onload=e=>{imgData=e.target.result.split(',')[1];document.getElementById('img-thumb').src=e.target.result;document.getElementById('img-att').classList.add('show')};
  reader.readAsDataURL(file);input.value='';}
function clearImg(){imgData=null;imgMime=null;document.getElementById('img-att').classList.remove('show');document.getElementById('img-thumb').src=''}

// ── HELPERS ───────────────────────────────────────────────────
function addMsg(role,content){
  document.getElementById('welcome')?.remove();
  const w=document.createElement('div');w.className='mw';
  const avStyle=role==='user'?\`style="background:\${currentUser?.avatarColor||'rgba(255,255,255,0.1)'};color:\${currentUser?.avatarColor?'#000':'#e8e8f5'}"\`:'';
  const avLetter=role==='user'?(currentUser?.displayName||'U').slice(0,1):'Z';
  w.innerHTML=\`<div class="mr \${role}"><div class="av" \${avStyle}>\${avLetter}</div><div class="bbl"><div class="bb">\${role==='user'?escHtml(content):md(content)}</div></div></div>\`;
  document.getElementById('messages').appendChild(w);scrollBot();
}
function addErr(msg){const w=document.createElement('div');w.className='mw';w.innerHTML=\`<div class="mr ai"><div class="av">Z</div><div class="bbl"><div class="berr"><b>⚠</b>\${escHtml(msg)}</div></div></div>\`;document.getElementById('messages').appendChild(w);scrollBot();}
function setSend(d){document.getElementById('send-btn').disabled=d}
function scrollBot(){const el=document.getElementById('messages');el.scrollTo({top:el.scrollHeight,behavior:'smooth'})}
function onKey(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}
function resize(el){el.style.height='auto';el.style.height=Math.min(el.scrollHeight,130)+'px'}
function useChip(el){document.getElementById('user-input').value=el.textContent;send()}
function toast(msg,type=''){const el=document.getElementById('toast');el.textContent=msg;el.className=type;el.style.display='block';clearTimeout(window._t);window._t=setTimeout(()=>el.style.display='none',3500)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function escHtml(s){return esc(s)}
function md(s){
  if(!s)return'';s=String(s);
  if(s.trim().startsWith('[{')||s.includes('"quotaMetric"')||s.includes('generativelanguage.googleapis.com'))return'<em style="color:var(--warn);font-size:11px">⚠ Switching AI providers automatically…</em>';
  s=s.replace(/\`\`\`(\\w*)\\n?([\\s\\S]*?)\`\`\`/g,(_,l,c)=>\`<pre><code>\${esc(c.trim())}</code></pre>\`);
  s=s.replace(/^### (.+)$/gm,'<h3>$1</h3>');s=s.replace(/^## (.+)$/gm,'<h2>$1</h2>');s=s.replace(/^# (.+)$/gm,'<h1>$1</h1>');
  s=s.replace(/^[-*_]{3,}$/gm,'<hr>');s=s.replace(/^> (.+)$/gm,'<blockquote>$1</blockquote>');
  s=s.replace(/\\*\\*\\*(.+?)\\*\\*\\*/g,'<strong><em>$1</em></strong>');s=s.replace(/\\*\\*(.+?)\\*\\*/g,'<strong>$1</strong>');s=s.replace(/\\*(.+?)\\*/g,'<em>$1</em>');
  s=s.replace(/\`([^\`]+)\`/g,'<code>$1</code>');s=s.replace(/\\[(.+?)\\]\\((.+?)\\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  s=s.replace(/^[\\s]*[-*+] (.+)$/gm,'<li>$1</li>');s=s.replace(/(<li>[\\s\\S]+?<\\/li>)/g,'<ul>$1</ul>');s=s.replace(/^\\d+\\. (.+)$/gm,'<li>$1</li>');
  s=s.split(/\\n\\n+/).map(b=>{b=b.trim();if(!b)return'';if(/^<(h[1-3]|pre|ul|ol|hr|blockquote)/.test(b))return b;return\`<p>\${b.replace(/\\n/g,'<br>')}</p>\`;}).join('\\n');
  return s;
}
</script>
</body>
</html>`;
const outPath = path.join(__dirname, '..', 'client', 'index.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log('Written:', outPath, '— size:', html.length, 'bytes');
