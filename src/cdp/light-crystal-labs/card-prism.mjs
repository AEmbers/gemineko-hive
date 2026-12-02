// ② prism v2：雪泉 × 凸面水晶
const P = 'html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab="prism"]';
const N = ':not([data-has-browser-hole="true"])';
const W = ':not([data-gk-wallpaper="on"])';
const t = (s) => s.split(',').map((x) => `[data-testid="${x}"]`).join(',');
const R = `:is(${t('planner-response-text,agent-response,artifact-view')})`;
const ROW = `:is(${t('conversation-row-sidebar')},.agy-sidebar-row)`;
const CARD = `${t('changed-files-card,artifact-card,bubble-artifact-card')},.artifact-card`;
const BIG = `:is(.surface-composer-card,.gk-overview-host,${CARD},${t('user-message-bubble,running-items-panel')},.agy-user-bubble,[data-testid="changed-files-card"]+div>div,.agy-overlay,.surface-glass,div[role="dialog"]:not(.agy-overlay),[role="menu"],${R} pre)`;
const SM = `:is(${t('worked-for-collapsible,tool-group-collapsible,thinking-collapsible-trigger,model-selector-trigger,permissions-selector-trigger,new-conversation-button,automations-button,settings-button,entity-pill,step-plan-chip')},.inline-pill)`;
const BLADE = 'linear-gradient(90deg,transparent 4%,#38BDF88C 26%,#FFF 50%,#A78BFA80 72%,#FBBF244D 86%,transparent 96%)';
const WH = (a) => `linear-gradient(color-mix(in srgb,var(--card,#fff) ${Math.round(Number(a)*100)}%,transparent),color-mix(in srgb,var(--card,#fff) ${Math.round(Number(a)*100)}%,transparent))`;

export const LIGHT_CRYSTAL_CARD_PRISM = {
  id: 'prism',
  label: '② 厚晶棱脊',
  subtitle: '整切光学玻璃侧栏 × 立体折射棱脊',
  css: `
${P}{--gk-optical-canvas:transparent!important;--gk-optical-sidebar:transparent!important;--pr-e:inset 1.5px 0 0 #38BDF870,inset -1.5px 0 0 #A78BFA6B,inset 0 -1.5px 0 #A78BFA59;--pr-e2:inset 1.5px 0 0 #38BDF8B8,inset -1.5px 0 0 #A78BFAB8,inset 0 -1.5px 0 #A78BFA99;--pr-d:radial-gradient(130% 70% at 50% -30%,#FFFFFFA3,#FFF7 80%,#FFF2 97%,transparent);--pr-b:radial-gradient(85% 45% at 50% 115%,rgba(125,211,252,.34),rgba(196,181,253,.20) 48%,transparent 75%);--pr-f:${WH('.56')};--pr-i:inset 0 1.5px 0 #FFF,inset 0 0 0 2px #FFF7,inset 0 -6px 12px -8px rgba(56,189,248,.38);--pr-s:0 12px 28px -10px rgba(14,165,233,.24),0 4px 12px -4px rgba(139,92,246,.18),0 2px 4px rgba(15,23,42,.06);--pr-ss:0 6px 14px -6px rgba(14,165,233,.24),0 2px 6px -2px rgba(139,92,246,.18),0 1px 2px rgba(15,23,42,.06);--pr-sh:0 18px 36px -12px rgba(14,165,233,.32),0 6px 16px -4px rgba(139,92,246,.24),0 2px 5px rgba(15,23,42,.07)}
${P}${W} :is(aside.bg-sidebar,div.h-full.bg-sidebar)${N}{background:linear-gradient(132deg,color-mix(in srgb,var(--sidebar,#fff) 66%,rgba(255,255,255,.52)) 0%,color-mix(in srgb,var(--sidebar,#e2e8f0) 46%,rgba(255,255,255,.26)) 34%,color-mix(in srgb,var(--sidebar,#e0f2fe) 56%,rgba(224,242,254,.36)) 54%,color-mix(in srgb,var(--sidebar,#fff) 62%,rgba(255,255,255,.48)) 78%,color-mix(in srgb,var(--sidebar,#f5f3ff) 54%,rgba(245,243,255,.32)) 100%)!important;backdrop-filter:blur(26px) saturate(215%) brightness(1.03)!important;border-right:1.5px solid rgba(255,255,255,.96)!important;box-shadow:inset 0 1.5px 0 #FFF,inset -2px 0 0 rgba(56,189,248,.48),inset -4px 0 12px -3px rgba(168,85,247,.34),2px 0 0 rgba(56,189,248,.32),10px 0 30px -8px rgba(14,165,233,.28),16px 0 38px -14px rgba(139,92,246,.20)!important}
${P} ${t('title-menu-bar')}{background:linear-gradient(90deg,color-mix(in srgb,var(--sidebar,#F4F6FA) 68%,#FFFFFF 32%),color-mix(in srgb,var(--card,#FFFFFF) 86%,#F8FAFC 14%))!important;color:var(--foreground,#0B1220)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border-bottom:1px solid #BAE6FD8C!important;box-shadow:inset 0 1px 0 #FFF,0 4px 12px -10px rgba(14,165,233,.22)!important}
${P} ${t('pane-titlebar-toolbar')}{background:linear-gradient(color-mix(in srgb,var(--sidebar,#fff) 64%,rgba(255,255,255,.72)),color-mix(in srgb,var(--card,#fafcff) 58%,rgba(250,252,255,.52)))!important;backdrop-filter:blur(18px) saturate(180%)!important;border-bottom:1px solid #BAE6FD8C!important;box-shadow:inset 0 1px 0 #FFF,0 6px 16px -12px rgba(14,165,233,.25)!important}
${P} [data-testid="title-menu-bar"]::before,${P} .surface-composer-card::before,${P} .gk-overview-host::before{height:1px!important;background:${BLADE}!important;opacity:.85!important;animation:none!important}
${P} ${BIG},${P} ${SM}{border:1.5px solid #FFFFFFD9!important;background:var(--pr-d),var(--pr-b),var(--pr-f)!important;backdrop-filter:blur(18px) saturate(155%)!important;box-shadow:var(--pr-e),var(--pr-i),var(--pr-s)!important;color:var(--foreground,#0B1220)!important;transition:transform .2s,box-shadow .2s!important}
${P} :is(.surface-composer-card,.gk-overview-host,.agy-overlay,.surface-glass,div[role="dialog"]:not(.agy-overlay),[role="menu"]){backdrop-filter:blur(20px) saturate(185%)!important}
/* 禁止对正文回复容器启用 content-visibility:auto，避免隐式 contain:paint 裁切宽表格 */
${P} ${SM}{--pr-s:var(--pr-ss)}
${P} ${R} pre{--pr-f:${WH('.7')}}
${P} ${SM}:hover,${P} :is(${CARD}):hover{transform:translateY(-1px)!important;--pr-e:var(--pr-e2);--pr-s:var(--pr-sh)}
${P} .surface-composer-card:focus-within{box-shadow:0 0 0 3px #7DD3FC38,var(--pr-e2),var(--pr-i),var(--pr-sh)!important}
${P} ${ROW}:hover:not([data-selected="true"]):not(.gk-row-spinning){background:${WH('.7')}!important;box-shadow:inset 0 1px 0 #FFF,var(--pr-ss)!important}
${P} ${R} :not(pre)>code{background:${WH('.8')}!important;border:1px solid #C7D2FE!important;box-shadow:inset 0 1px 0 #FFF,0 1px 3px rgba(14,165,233,.16)!important}
${P} ${R} table{border:1px solid #BAE6FD!important;box-shadow:var(--pr-ss)!important}
${P} ${R} th{background:linear-gradient(#FFF,#E0F2FE99)!important}
${P} #gemineko-conv-aurora::before,${P} #gemineko-conv-aurora::after{opacity:.08!important}
`,
  renderFnCode: `(function(canvas,g,env){
if(!canvas||!(g=g||canvas.getContext('2d')))return function(){};
canvas.style.pointerEvents='none';env=env||{};
var raf=0,last=0,sim=9e4,w=0,h=0,d=1,dead=0,st=0,fc=document.hasFocus?document.hasFocus():true,M=Math,S=M.sin,PI=3.1416;
var B=[[.11,.10,.78,0],[.54,.075,.52,2.1],[.86,.09,.48,4.3]],A=[[-.18,1.28,1.12,-1.25,.95,'14,165,233',0],[1.22,-.28,.96,1.8,1,'139,92,246',3]],
C=[[0,'56,189,248,0'],[.14,'56,189,248,.11'],[.34,'186,230,253,.09'],[.5,'255,255,255,.46'],[.68,'196,181,253,.10'],[.86,'251,191,36,.07'],[1,'251,191,36,0']];
function q(c){return 'rgba('+c+')';}
function hid(){return !!(document.hidden||(env.isHidden&&env.isHidden()));}
function motOff(){return !!(env.getMotionOff&&env.getMotionOff());}
function rs(){var r=Number(window.devicePixelRatio);d=M.min(Number.isFinite(r)&&r>0?M.max(1,r):1,1.25);w=innerWidth;h=innerHeight;canvas.width=w*d|0;canvas.height=h*d|0;last=0;st=0;if(!dead&&!hid()&&(motOff()||!fc)){draw(sim);st=1;}}
function beam(b,s,L){var p=b[3],bw=L*b[1]*(1+.1*S(s*1.3+p)),a=b[2]*(.8+.2*S(s*.9+p)),n=16,sg=2*L/n,y,e,k,gr=g.createLinearGradient(-bw/2,0,bw/2,0);
function ln(c,x){g.fillStyle=q(c);g.fillRect(x,y,1,sg+1);}
C.forEach(function(c){gr.addColorStop(c[0],q(c[1]));});
g.save();g.translate(w*b[0]+L*.06*S(s+p),h*.45);g.rotate(.5);
for(k=0;k<n;k++){e=S(PI*(k+.5)/n);e*=e*a;y=-L+k*sg;g.globalAlpha=e;
g.fillStyle=gr;g.fillRect(-bw/2,y,bw,sg+1);ln('14,165,233,.3',-bw*.38);ln('139,92,246,.26',bw*.3);ln('245,158,11,.2',bw*.3+2);}
g.restore();}
function arc(c,s,L){var p=c[6],cx=w*c[0]+L*.03*S(s*.7+p),cy=h*c[1],r=L*c[2],a0=c[3]+.06*S(s*.8+p),n=18,da=c[4]/n,a,e,k;
function sk(rr,col){g.strokeStyle=q(col);g.beginPath();g.arc(cx,cy,rr,a,a+da+.004);g.stroke();}
g.lineWidth=1;for(k=0;k<n;k++){e=S(PI*(k+.5)/n);e*=e*(.75+.25*S(s*1.2+p));a=a0+k*da;
g.globalAlpha=e;sk(r,c[5]+',.3');g.globalAlpha=e*.7;sk(r+3,'251,191,36,.2');}}
function draw(ts){if(!w||!h)return;g.setTransform(d,0,0,d,0,0);g.globalAlpha=1;g.clearRect(0,0,w,h);
var bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'rgba(255,255,255,0.20)');bg.addColorStop(.55,'rgba(255,255,255,0.04)');bg.addColorStop(1,'rgba(235,243,255,0.16)');g.fillStyle=bg;g.fillRect(0,0,w,h);
var L=M.hypot(w,h),s=ts*.00006,i,sp=g.createRadialGradient(w*.14,-h*.08,0,w*.14,-h*.08,L*.38);
sp.addColorStop(0,'rgba(224,242,254,.28)');sp.addColorStop(1,'rgba(224,242,254,0)');g.fillStyle=sp;g.fillRect(0,0,w,h);
var bp=g.createRadialGradient(w*(.52+.04*S(s*3)),h*1.02,0,w*(.52+.04*S(s*3)),h*1.02,L*.42);
bp.addColorStop(0,'rgba(56,189,248,.22)');bp.addColorStop(.45,'rgba(167,139,250,.13)');bp.addColorStop(.78,'rgba(244,114,182,.05)');bp.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=bp;g.fillRect(0,0,w,h);
for(i=0;i<3;i++)beam(B[i],s,L);for(i=0;i<2;i++)arc(A[i],s,L);}
function sync(){if(dead)return;if(raf){cancelAnimationFrame(raf);raf=0;}
if(hid()){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);st=0;return;}
if(motOff()||!fc){if(!st){draw(sim);st=1;}return;}
st=0;last=0;raf=requestAnimationFrame(loop);}
function onF(){fc=true;sync();}
function onB(){fc=false;sync();}
function loop(ts){raf=0;if(dead)return;
if(hid()||motOff()||!fc)return sync();
if(ts-last>=66){var dt=last?M.min(50,M.max(0,ts-last)):16;last=ts;sim+=dt;draw(sim);}raf=requestAnimationFrame(loop);}
rs();addEventListener('resize',rs);document.addEventListener('visibilitychange',sync);addEventListener('focus',onF);addEventListener('blur',onB);sync();
return function stop(){dead=1;if(raf){cancelAnimationFrame(raf);raf=0;}removeEventListener('resize',rs);document.removeEventListener('visibilitychange',sync);removeEventListener('focus',onF);removeEventListener('blur',onB);try{g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.clearRect(0,0,canvas.width,canvas.height);}catch{}};
})`,
};
