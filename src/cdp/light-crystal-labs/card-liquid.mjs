/** ① A+C 合体：高折射水晶锐度 × 真·液态折射透镜 × 三棱镜焦散光学奇观 */
const P='html[data-gk-theme][data-gk-scheme="light"][data-gk-light-lab="liquid"]',I='!important',G='linear-gradient(',M='[data-selected="true"]',E='#0EA5E9',Q='#38BDF8',K='#0B1220',U='background:',X='box-shadow:',Z='transparent',N=':not([data-gk-wallpaper="on"])',H=':not([data-has-browser-hole="true"])',A='[id="antigravity.agentSidePanelInputBox"]',S='.surface-composer-card',B=`${A}>${S},${S}`;
/* 严格作用域前缀：仅在浅色液态卡 ① 且非壁纸、非专注、无 browser-hole 时生效 */
const P1=`${P}${N}:not([data-gk-focus="1"]):not([data-gk-has-browser-hole="1"])`;
const d=s=>s.split(' ').map(x=>`[data-testid="${x}"]`).join(','),tb=d('title-menu-bar'),nb=d('new-conversation-button'),sb=`${d('send-button')}:not(:disabled)`,sr=d('conversation-row-sidebar'),cf=d('changed-files-card'),ub=`${d('user-message-bubble')},.agy-user-bubble`,C5=d('worked-for-collapsible tool-group-collapsible thinking-collapsible-trigger'),C6=d('model-selector-trigger permissions-selector-trigger'),C7=d('automations-button settings-button'),C10=d('planner-response-text agent-response'),C11=`.gk-overview-host,.surface-glass,[role="menu"],div[role="dialog"]:not(.agy-overlay)`;
/* 右侧辅助面板安全选择器：由运行时 JS 预标 data-gk-side-panel-glass，零 :has() 回溯且严格排除 browser-hole/webview/iframe */
const SP=`[data-side-panel-body]${H}[data-gk-side-panel-glass="1"]`;
const R=`var(--gk-optical-rim-grad,${G}#0000 0 0)) border-box`;
/* 渐进增强：先声明标准高通透毛玻璃，再叠 SVG 凸面法线液态物理折射滤镜 */
const b=(n,s,k,u)=>`backdrop-filter:blur(${n}px) saturate(${s}%)${k?` brightness(${k})`:''}${I};${u?`backdrop-filter:url(#${u}) blur(${Math.max(7,n-12)}px) saturate(${s}%)${k?` brightness(${k})`:''}${I};`:''}`;
/* 锐利斜切镜面玻璃反光膜（融合当前主题预设 --card/--sidebar 色彩，告别单一冷白压死预设） */
const SPEC=`${G}126deg,color-mix(in srgb,var(--card,#fff) 78%,rgba(255,255,255,.82)) 0%,color-mix(in srgb,var(--card,#fff) 44%,rgba(255,255,255,.32)) 28%,color-mix(in srgb,var(--card,#fff) 64%,rgba(255,255,255,.60)) 31%,color-mix(in srgb,var(--card,#fff) 48%,rgba(255,255,255,.36)) 56%,color-mix(in srgb,var(--card,#fff) 72%,rgba(255,255,255,.64)) 100%)`;
const SBSPEC=`${G}126deg,color-mix(in srgb,var(--sidebar,#e2e8f0) 68%,rgba(255,255,255,.52)) 0%,color-mix(in srgb,var(--sidebar,#e2e8f0) 42%,rgba(255,255,255,.28)) 32%,color-mix(in srgb,var(--sidebar,#e2e8f0) 58%,rgba(255,255,255,.46)) 60%,color-mix(in srgb,var(--sidebar,#e2e8f0) 70%,rgba(255,255,255,.50)) 100%)`;
const v=(a,c)=>`${U}${G}165deg,${a},${c})${I}`;
/* 曜石黑高对比锚点渐变与投影（参照左下角蜂巢指挥官胶囊） */
const OB=`${G}155deg,#0B1020,#1E2540)`;
const OBH=`${G}155deg,#111831,#262F52)`;
const OBS=`inset 0 1px 0 rgba(255,255,255,.30),inset 1px 0 0 rgba(56,189,248,.36),inset -1px 0 0 rgba(168,85,247,.30),0 4px 12px -3px rgba(11,16,32,.40),0 6px 16px -8px rgba(99,102,241,.30)`;
const OBSH=`inset 0 1px 0 rgba(255,255,255,.42),inset 1px 0 0 rgba(56,189,248,.52),inset -1px 0 0 rgba(168,85,247,.44),0 6px 16px -4px rgba(11,16,32,.46),0 8px 22px -8px rgba(56,189,248,.34)`;
/* 浅色晶面卡片共用选择器（已移出开启新喵聊按钮，保持 3 处曜石黑锚点克制） */
const GL=`${B},${cf},${cf}+div>div,${d('user-message-bubble artifact-card bubble-artifact-card running-items-panel')},.agy-user-bubble,.artifact-card`,PL=`${d('entity-pill step-plan-chip')},.inline-pill`;
export const LIGHT_CRYSTAL_CARD_LIQUID={
id:'liquid',label:'① A+C 液态棱镜',subtitle:'高折射锐利水晶 × 真·液态边缘折射透镜 × 三棱镜焦散',
css:`${P}{--t:inset 0 1px 0 #FFF,inset 0 -1px 0 rgba(15,23,42,.05);--i:inset 0 1.5px 0 #FFF,inset 0 0 0 1px rgba(255,255,255,.82),inset 1.5px 0 0 rgba(56,189,248,.48),inset -1.5px 0 0 rgba(168,85,247,.42),inset 0 -1.5px 0 rgba(15,23,42,.07);--s:var(--i),0 2px 5px rgba(15,23,42,.06),0 12px 26px -12px rgba(14,165,233,.28),0 6px 16px -10px rgba(139,92,246,.22);--f:var(--i),0 3px 8px rgba(15,23,42,.07),0 22px 46px -14px rgba(14,165,233,.34),0 10px 24px -12px rgba(139,92,246,.26);--ca:-1px 0 0 rgba(255,60,120,.28),1px 0 0 rgba(40,170,255,.30);--cah:-1.5px 0 0 rgba(255,60,120,.40),1.5px 0 0 rgba(40,170,255,.42)}
${P}${N}{--gk-optical-canvas:${Z}${I};--gk-optical-sidebar:${Z}${I}}
${P}${N} :is(aside.bg-sidebar,div.h-full.bg-sidebar)${H}{position:relative${I};margin:6px${I};height:calc(100% - 12px)${I};border-radius:16px${I};overflow:hidden${I};${U}${SBSPEC}${I};${b(22,205,1.03,'gk-liquid-lens-soft')}border:1px solid rgba(15,23,42,.10)${I};${X}inset 0 2px 0 #FFF,inset 0 0 0 1.5px rgba(255,255,255,.86),inset 1.5px 0 0 rgba(56,189,248,.46),inset -1.5px 0 0 rgba(168,85,247,.40),inset 0 -1.5px 0 rgba(15,23,42,.06),0 3px 10px rgba(15,23,42,.06),0 16px 36px -14px rgba(14,165,233,.24),0 8px 20px -10px rgba(139,92,246,.18)${I}}
${P} ${tb}{${U}${G}90deg,color-mix(in srgb,var(--sidebar,#F4F6FA) 68%,#FFFFFF 32%),color-mix(in srgb,var(--card,#FFFFFF) 86%,#F8FAFC 14%))${I};color:${K}${I};backdrop-filter:none${I};-webkit-backdrop-filter:none${I};border-bottom:1px solid rgba(15,23,42,.08)${I};${X}inset 0 1px 0 #FFF,0 3px 10px -8px rgba(15,23,42,.08)${I}}
${P} ${d('pane-titlebar-toolbar')}{${v('rgba(255,255,255,.78)','rgba(250,252,255,.58)')};${b(20,190,1.02)}border-bottom:1px solid rgba(15,23,42,.08)${I};${X}inset 0 1px 0 #FFF,0 4px 14px -10px rgba(15,23,42,.08)${I}}
${P} ${tb}::before{opacity:.92${I};height:1.5px${I};${U}${G}90deg,${Z} 4%,${E}B8 24%,#FFF 50%,#A855F7A6 72%,#F59E0B7A 86%,${Z} 96%)${I}}
/* 右侧辅助面板半透晶面化 + 左侧 1px 菲涅尔折边（严禁波及 webview / browser-hole / 图片） */
${P1} ${SP}{${U}${G}168deg,rgba(255,255,255,.50),rgba(248,252,255,.32))${I};${b(20,190,1.02)}border-left:1px solid rgba(15,23,42,.09)${I};${X}inset 1px 0 0 rgba(255,255,255,.88),inset 2px 0 0 rgba(56,189,248,.34),inset 0 1px 0 rgba(255,255,255,.82)${I}}
${P1} ${SP} :is(.artifact-card,${d('artifact-card changed-files-card running-items-panel')},table,pre,blockquote){color:${K}${I};${U}${G}166deg,rgba(255,255,255,.76),rgba(248,252,255,.68))${I};${b(14,175)}border:1px solid rgba(15,23,42,.09)${I};${X}inset 0 1px 0 #FFF,0 4px 14px -8px rgba(15,23,42,.08)${I}}
/* 浅色晶面控件（焦点大面保留 SVG 液态物理折射，长列表消息气泡与代码块保持同质高透毛玻璃） */
${P} :is(${GL},${C11}){color:${K}${I};border:1px solid rgba(15,23,42,.11)${I};${U}${SPEC} padding-box,${R}${I};${b(18,155,1.03)}${X}var(--s)${I}}
${P} :is(${B},${C11}){${X}var(--f)${I};${b(22,215,1.04,'gk-liquid-lens')}}
${P1} :is(${GL},${C11}){background-size:150% 150%,100% 100%${I};background-position:0% 0%,0% 0%${I};transition:background-position 260ms cubic-bezier(.22,1,.36,1),box-shadow 240ms ease,border-color 240ms ease,transform 220ms ease${I}}
${P1} :is(${C5},${C6},${C7},${PL}){transition:background 220ms ease,box-shadow 220ms ease,border-color 220ms ease,transform 200ms ease${I}}
/* 折射色散边（chromatic aberration）：用户气泡与输入框外框 1px RGB 分离描边 */
${P1} :is(${ub}){${X}var(--s),var(--ca)${I}}
${P1} :is(${B}){${X}var(--f),var(--ca)${I}}
${P1} :is(${GL}):hover{background-position:88% 42%,0% 0%${I};border-color:rgba(14,165,233,.28)${I}}
${P1} :is(${ub}):hover{${X}var(--s),var(--cah)${I}}
${P1} :is(${B}):hover{${X}var(--f),var(--cah)${I}}
${P} :is(${A}:focus-within>${S},${S}:focus-within){border-color:rgba(14,165,233,.48)${I};${X}var(--f),0 0 0 1px rgba(14,165,233,.42),0 0 0 4px rgba(56,189,248,.16)${I}}
${P1} :is(${A}:focus-within>${S},${S}:focus-within){${X}var(--f),var(--ca),0 0 0 1px rgba(14,165,233,.42),0 0 0 4px rgba(56,189,248,.16)${I}}
/* 曜石黑高对比锚点（仅 3 处：发送键 / 开启新喵聊 / 选中会话左侧光针） */
${P1} ${sb},${P1} ${nb}{color:#F8FAFC${I};${U}${OB}${I};backdrop-filter:none${I};border:1px solid rgba(56,189,248,.26)${I};${X}${OBS}${I};transition:background 220ms ease,box-shadow 220ms ease,border-color 220ms ease,transform 200ms ease${I}}
${P1} ${sb} svg,${P1} ${nb} svg{color:#F8FAFC${I}}
${P1} ${nb}::before{color:#7DD3FC${I};filter:drop-shadow(0 0 5px rgba(56,189,248,.65))${I}}
${P1} ${sb}:hover,${P1} ${nb}:hover{color:#FFF${I};${U}${OBH}${I};border-color:rgba(56,189,248,.46)${I};transform:translateY(-1px)${I};${X}${OBSH}${I}}
${P} :is(${C5},${C6},${C7},${PL}){color:${K}${I};${v('rgba(255,255,255,.78)','rgba(248,251,255,.56)')};${b(16,190,1.02)}border:1px solid rgba(15,23,42,.10)${I};${X}var(--t),0 2px 6px rgba(15,23,42,.05),0 6px 14px -8px rgba(14,165,233,.24)${I}}
${P} :is(${C5}){border-radius:999px${I};padding:4px 12px${I}}
${P} :is(${C5},${C6},${C7}):hover,${P} :is(${sr},.agy-sidebar-row):hover:not(${M}):not(.gk-row-spinning){${v('rgba(255,255,255,.92)','rgba(240,249,255,.72)')};${b(16,195)}border:1px solid rgba(14,165,233,.42)${I};${X}inset 0 1px 0 #FFF,0 2px 6px rgba(15,23,42,.06),0 8px 18px -8px rgba(14,165,233,.32)${I}}
${P} :is(${C10},${d('artifact-view')}) :is(pre,table){color:${K}${I};${U}${G}166deg,rgba(252,254,255,.82),rgba(244,248,255,.70))${I};${b(18,155)}border:1px solid rgba(15,23,42,.10)${I};${X}inset 0 1.5px 0 #FFF,inset 0 2px 0 rgba(14,165,233,.28),0 6px 18px -10px rgba(15,23,42,.10)${I}}
/* 禁止对 planner-response-text / agent-response 启用 content-visibility:auto，避免隐式 contain:paint 裁切宽表格外溢区 */
${P} :is(${C10}) :not(pre)>code{${U}rgba(255,255,255,.84)${I};border:1px solid rgba(14,165,233,.28)${I};${X}var(--t)${I}}
${P} :is(${C10}) th{${v('rgba(240,249,255,.82)','rgba(245,243,255,.68)')}}
${P} #gemineko-conv-aurora::before,${P} #gemineko-conv-aurora::after{opacity:0${I}}
/* 减弱动态偏好：禁用 hover 动画与高光带平移 */
@media (prefers-reduced-motion:reduce){${P1} :is(${GL},${C11},${C5},${C6},${C7},${PL},${sb},${nb}){transition:none${I};transform:none${I}}${P1} :is(${GL}):hover{background-position:0% 0%,0% 0%${I}}${P1} ${sb}:hover,${P1} ${nb}:hover{transform:none${I}}}`,
renderFnCode:`(function(c,g,u){
if(!c||!(g=g||c.getContext('2d')))return()=>{};
c.style.pointerEvents='none';
var w=window,d=document,rF=requestAnimationFrame,cF=cancelAnimationFrame,K=0,rf=0,lt=0,sim=0,sd=0,W=1,H=1,D=1,M=Math,S=M.sin,C=M.cos,PI=M.PI,T=PI*2,V='visibilitychange',fc=d.hasFocus?d.hasFocus():true;
var mq=w.matchMedia?w.matchMedia('(prefers-reduced-motion: reduce)'):null,tx=0,ty=0,pxo=0,pyo=0,pb=0;
var silkPts=[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],silkLs=[[0,0,'',12,1],[-1.4,-1,'',1.1,1],[0,0,'',1.2,1],[1.6,1.1,'',1,1]];
var L=['14 165 233','56 189 248','99 102 241','168 85 247','236 72 153','245 158 11','255 255 255'];
var rc=(i,a)=>'rgb('+L[i]+'/'+a+')',gd=(q,s)=>{for(var z of s)q.addColorStop(z[0],z[2]!=null?rc(z[1],z[2]):z[1]);return q},ev=(a,b,f,o)=>a[(o?'add':'remove')+'EventListener'](b,f);
var red=()=>!!(mq&&mq.matches)||!!u?.getMotionOff?.();
var hid=()=>!!(d.hidden||u?.isHidden?.());
function pm(e){if(!W||!H)return;tx=M.max(-1,M.min(1,(e.clientX/W-.5)*2));ty=M.max(-1,M.min(1,(e.clientY/H-.5)*2))}
function bindPm(on){if(on&&!pb){w.addEventListener('pointermove',pm,{passive:true});pb=1}else if(!on&&pb){w.removeEventListener('pointermove',pm);pb=0;tx=ty=0}}
function rz(){var rd=Number(w.devicePixelRatio);D=M.min(Number.isFinite(rd)&&rd>0?M.max(1,rd):1,1.25);W=c.clientWidth||w.innerWidth||1;H=c.clientHeight||w.innerHeight||1;c.width=M.round(W*D);c.height=M.round(H*D);g.setTransform(D,0,0,D,0,0);sd=0;if(!K&&!hid()&&(red()||!fc)){dr(sim);sd=1}}
/* 锐利三棱镜切割光谱焦散带（窄幅高清彩虹色散 + 1px 锐利折射刃，饱和度克制收敛） */
function prismCut(cx,cy,len,bw,ang,al){
g.save();g.translate(cx,cy);g.rotate(ang);
var gr=gd(g.createLinearGradient(-bw*.5,0,bw*.5,0),[[0,0,0],[.18,0,.17*al],[.34,1,.24*al],[.46,6,.84*al],[.56,5,.19*al],[.70,4,.17*al],[.84,3,.13*al],[1,3,0]]);
var seg=14,sh=len/seg;
for(var k=0;k<seg;k++){var e=S(PI*(k+.5)/seg);e*=e;var y=-len*.5+k*sh;g.globalAlpha=e;g.fillStyle=gr;g.fillRect(-bw*.5,y,bw,sh+1);
g.fillStyle=rc(0,.34*al);g.fillRect(-bw*.16,y,1.1,sh+1);
g.fillStyle=rc(6,.90*al);g.fillRect(-bw*.04,y,1.6,sh+1);
g.fillStyle=rc(4,.25*al);g.fillRect(bw*.18,y,1,sh+1)}
g.restore();g.globalAlpha=1}
/* 纤毫毕现的水晶水波焦散细丝（0.9px 白锐核紧贴青/紫色散副线，复用预分配线段缓冲） */
function causticSilk(p,al){
g.lineCap=g.lineJoin='round';
silkLs[0][2]=rc(0,.08*al);silkLs[1][2]=rc(0,.36*al);silkLs[2][2]=rc(6,.88*al);silkLs[3][2]=rc(3,.28*al);
for(var o of silkLs){g.save();g.translate(o[0],o[1]);g.beginPath();g.moveTo(p[0][0],p[0][1]);for(var i=1,a,b;i<p.length-1;i++)a=p[i],b=p[i+1],g.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);g.lineTo(p[i][0],p[i][1]);g.strokeStyle=o[2];g.lineWidth=o[3];g.globalAlpha=o[4];g.stroke();g.restore()}
g.globalAlpha=1}
/* 针尖四芒镜面星芒（宝石切面点睛高光） */
function glint(x,y,r,al){
if(al<.03)return;
var rg=gd(g.createRadialGradient(x,y,0,x,y,r*1.8),[[0,6,.95*al],[.35,1,.30*al],[1,1,0]]);
g.fillStyle=rg;g.beginPath();g.arc(x,y,r*1.8,0,T);g.fill();
g.strokeStyle=rc(6,.92*al);g.lineWidth=1;g.beginPath();g.moveTo(x-r*2.4,y);g.lineTo(x+r*2.4,y);g.moveTo(x,y-r*2.4);g.lineTo(x,y+r*2.4);g.stroke()}
function dr(t){
var mx=M.max(W,H),i,k,rm=red();
/* 指针视差缓动（lerp=0.06，±12~16px；减弱动态时归零） */
if(rm){pxo=pyo=0}else{pxo+=(tx-pxo)*.06;pyo+=(ty-pyo)*.06}
var ox=pxo*16,oy=pyo*12;
/* 1. 透明底透出当前浅色主题预设真实 --body-background，仅叠一层极通透镜面高光薄纱 */
g.globalAlpha=1;g.clearRect(0,0,W,H);g.fillStyle=gd(g.createLinearGradient(0,0,0,H),[[0,'rgba(255,255,255,0.22)'],[.58,'rgba(255,255,255,0.05)'],[.84,'rgba(247,250,254,0.10)'],[1,'rgba(238,244,252,0.18)']]);g.fillRect(0,0,W,H);
/* 2. 底部交互区正后方：单一局部焦散反光池（克制聚光在输入框背后，随指针视差苏醒） */
var px=(.50+S(t*.20)*.04)*W+ox,py=H*1.02+oy;
var fg=gd(g.createRadialGradient(px,py,0,px,py,mx*.33),[[0,1,.20],[.38,3,.11],[.68,4,.055],[1,6,0]]);
g.fillStyle=fg;g.fillRect(0,H*.56,W,H*.44);
/* 3. 一束主光：底部横向三棱镜光谱焦散（已移除侵入左侧文字区的斜切光束，饱和度收敛） */
prismCut((.54+S(t*.16)*.045)*W+ox*.9,H*.91+oy*.85,W*.76,M.max(62,H*.105),1.42+S(t*.12)*.03,.78);
/* 4. 下半屏单道极纤细水晶焦散光丝，柔化过渡（零每帧数组分配） */
for(k=0;k<7;k++){var f=k/6;silkPts[k][0]=(.14+.80*f)*W+ox*.45;silkPts[k][1]=(.80-S(f*PI)*.048+S(t*.24+f*3.1)*.015)*H+oy*.35}causticSilk(silkPts,.56);
/* 5. 底部 3 颗针尖四芒镜面星芒闪点（完全避让上半屏 0~55%H 文字留白） */
var pts=[[W*.34,H*.86,4.8,1.6],[W*.64,H*.88,4.2,3.2],[W*.78,H*.77,3.4,4.8]];
for(i=0;i<pts.length;i++){var q=pts[i],b=.35+.65*M.pow(.5+.5*S(t*.9+q[3]),2);glint(q[0]+S(t*.25+q[3])*7+ox*.35,q[1]+C(t*.2+q[3])*4+oy*.3,q[2],b*.72)}}
function onF(){fc=true;sc()}
function onB(){fc=false;sc()}
function sc(){if(K)return;if(rf){cF(rf);rf=0}if(hid()){bindPm(0);g.clearRect(0,0,W,H);sd=0;return}if(red()||!fc){bindPm(0);if(!sd&&W>0&&H>0){dr(sim);sd=1}return}bindPm(1);sd=0;lt=0;rf=rF(tk)}
function tk(n){rf=0;if(K)return;if(hid()||red()||!fc)return sc();if(W>0&&H>0&&n-lt>=66){var dt=lt?M.min(0.05,M.max(0,(n-lt)*.001)):0.016;lt=n;sim+=dt;dr(sim)}rf=rF(tk)}
rz();ev(w,'resize',rz,1);ev(d,V,sc,1);ev(w,'focus',onF,1);ev(w,'blur',onB,1);if(mq&&mq.addEventListener)mq.addEventListener('change',sc);sc();
return()=>{K=1;if(rf){cF(rf);rf=0}bindPm(0);ev(w,'resize',rz);ev(d,V,sc);ev(w,'focus',onF);ev(w,'blur',onB);if(mq&&mq.removeEventListener)mq.removeEventListener('change',sc);try{g.clearRect(0,0,W,H)}catch{}}
})`
};
