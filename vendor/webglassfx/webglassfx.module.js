var re=["light","dark","frosted","clear","liquid"],ie="wgfx",ve=e=>`${ie}--${e}`;function Ce(e){return typeof e=="string"&&re.includes(e)}function ot({width:e,height:t,radius:o,bezel:n}){let s=Math.max(1,Math.round(e)),a=Math.max(1,Math.round(t)),r=Math.min(Math.max(0,o),s/2,a/2),i=Math.max(1e-4,n),l=new Uint8ClampedArray(s*a*4),m=s/2-r,y=a/2-r;for(let x=0;x<a;x++){let T=x+.5-a/2,k=Math.abs(T)-y;for(let w=0;w<s;w++){let A=w+.5-s/2,O=Math.abs(A)-m,R,M,H;if(O>0&&k>0){let d=Math.hypot(O,k);R=d-r,M=O/d*Math.sign(A),H=k/d*Math.sign(T)}else O>k?(R=O-r,M=Math.sign(A)||1,H=0):(R=k-r,M=0,H=Math.sign(T)||1);let u=-R,v=0,C=0;if(u>0&&u<i){let d=1-u/i,h=d*d;v=-M*h,C=-H*h}let c=(x*s+w)*4;l[c]=128+v*127,l[c+1]=128+C*127,l[c+2]=128,l[c+3]=255}}return l}function Ge(e,t){let o=Math.max(1,Math.round(e.width)),n=Math.max(1,Math.round(e.height)),s=t.createElement("canvas");s.width=o,s.height=n;let a=null;try{a=s.getContext("2d")}catch{return null}return!a||typeof ImageData>"u"?null:(a.putImageData(new ImageData(ot({...e,width:o,height:n}),o,n),0,0),s.toDataURL("image/png"))}function it(e,t){let o=Math.max(2,Math.round(e)),n=new Uint8ClampedArray(o*o*4),s=o/2;for(let a=0;a<o;a++)for(let r=0;r<o;r++){let i=r+.5-s,l=a+.5-s,m=Math.hypot(i,l),y=m/s,x=(a*o+r)*4;if(y>=1)continue;let T=Math.max(-1,Math.min(1,t(y))),k=m?i/m:0,w=m?l/m:0;n[x]=128+k*T*127,n[x+1]=128+w*T*127,n[x+2]=128,n[x+3]=255}return n}var at=e=>-4*e*(1-e),lt=e=>Math.exp(-(((e-.82)/.09)**2)),ce=256,Pe=new WeakMap;function _e(e,t){let o=Pe.get(t);if(o||Pe.set(t,o=new Map),!o.has(e)){let n=t.createElement("canvas");n.width=n.height=ce;let s=null;try{let a=n.getContext("2d");if(a&&typeof ImageData<"u"){let r=it(ce,e==="lens"?at:lt);a.putImageData(new ImageData(r,ce,ce),0,0),s=n.toDataURL("image/png")}}catch{s=null}o.set(e,s)}return o.get(e)??null}var He="http://www.w3.org/2000/svg",we="webglassfx-filters",ct=512,Ie="data-wgfx-liquid",Re="--wgfx-liquid-filter",ue="--wgfx-liquid-blur",Be={refraction:.6,aberration:.25},ut=0,dt=Math.random().toString(36).slice(2,7),pt={lens:.2,ripple:.14};function ft(e){let t=e.getElementById(we);return t||(t=e.createElementNS(He,"svg"),t.id=we,t.setAttribute("aria-hidden","true"),t.setAttribute("width","0"),t.setAttribute("height","0"),t.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none",e.body.appendChild(t)),t}function F(e,t,o={},n=[]){let s=e.createElementNS(He,t);for(let[a,r]of Object.entries(o))s.setAttribute(a,String(r));return s.append(...n),s}function gt(e,t,o){let n=getComputedStyle(e).borderTopLeftRadius.split(" ")[0]??"0",s=parseFloat(n)||0,a=n.endsWith("%")?s/100*Math.min(t,o):s;return Math.min(a,t/2,o/2)}var ye=e=>Math.min(1,Math.max(0,e));function qe(e){let t=e.ownerDocument,o=`wgfx-liquid-${dt}-${++ut}`,n=F(t,"filter",{id:o,x:0,y:0,filterUnits:"userSpaceOnUse",primitiveUnits:"userSpaceOnUse","color-interpolation-filters":"sRGB"});ft(t).appendChild(n);let s={},a=!1,r=!1,i=1,l=0,m="",y=null,x=[],T=0,k=new Map,w=new Map;function A(){for(let u of x)u.el.setAttribute("scale",String(u.base*i))}function O(u){let v=k.get(u);if(!v)return;let C=w.get(u),c=C&&T>0?pt[u]*(C.size/2)/T:0,d=C?ye(C.strength)*Math.min(1,c):0;C&&(v.image.setAttribute("x",String(C.x-C.size/2)),v.image.setAttribute("y",String(C.y-C.size/2)),v.image.setAttribute("width",String(Math.max(1,C.size))),v.image.setAttribute("height",String(Math.max(1,C.size))));for(let h of v.funcs)h.setAttribute("slope",String(d)),h.setAttribute("intercept",String(.5-.5*d))}function R(){l=0;let u=e.offsetWidth,v=e.offsetHeight;if(!u||!v)return;if(n.setAttribute("width",String(u)),n.setAttribute("height",String(v)),r&&y){y.setAttribute("width",String(u)),y.setAttribute("height",String(v));return}let C=gt(e,u,v),c=s.bezel??Math.min(48,Math.max(12,Math.min(u,v)*.18)),d=ye(s.refraction??Be.refraction),h=ye(s.aberration??Be.aberration),S=[u,v,C,c,d,h,a].join();if(S===m)return;m=S;let z=Math.min(1,ct/Math.max(u,v)),K=Ge({width:u*z,height:v*z,radius:C*z,bezel:c*z},t);if(!K)return;y=F(t,"feImage",{href:K,x:0,y:0,width:u,height:v,preserveAspectRatio:"none",result:"rim"});let q=[y];k.clear();let Y="rim";if(a){q.push(F(t,"feFlood",{"flood-color":"rgb(128,128,128)",result:"neutral"}));for(let E of["lens","ripple"]){let G=_e(E,t);if(!G)continue;let _=F(t,"feImage",{href:G,x:0,y:0,width:1,height:1,preserveAspectRatio:"none",result:`${E}Raw`}),U=[F(t,"feFuncR",{type:"linear"}),F(t,"feFuncG",{type:"linear"})];q.push(_,F(t,"feComponentTransfer",{in:`${E}Raw`,result:`${E}Scaled`},U),F(t,"feMerge",{result:`${E}Full`},[F(t,"feMergeNode",{in:"neutral"}),F(t,"feMergeNode",{in:`${E}Scaled`})]),F(t,"feComposite",{in:Y,in2:`${E}Full`,operator:"arithmetic",k1:0,k2:1,k3:1,k4:-.5,result:`${E}Map`})),Y=`${E}Map`,k.set(E,{image:_,funcs:U})}}let f=3*c*d;T=f,x=[];let P=(E,G)=>{let _=F(t,"feDisplacementMap",{in:"SourceGraphic",in2:Y,xChannelSelector:"R",yChannelSelector:"G",result:G});return x.push({el:_,base:f*E}),_};if(h===0)q.push(P(1,"out"));else{let E=.5*h,G=_=>{let U=Array(20).fill(0);return U[_*5+_]=1,U[18]=1,U.join(" ")};q.push(P(1+E,"dr"),F(t,"feColorMatrix",{in:"dr",type:"matrix",values:G(0),result:"r"}),P(1,"dg"),F(t,"feColorMatrix",{in:"dg",type:"matrix",values:G(1),result:"g"}),P(1-E,"db"),F(t,"feColorMatrix",{in:"db",type:"matrix",values:G(2),result:"b"}),F(t,"feBlend",{in:"r",in2:"g",mode:"screen",result:"rg"}),F(t,"feBlend",{in:"rg",in2:"b",mode:"screen",result:"out"}))}n.replaceChildren(...q),A();for(let E of k.keys())O(E)}let M=()=>{l||(l=requestAnimationFrame(R))},H=typeof ResizeObserver<"u"?new ResizeObserver(M):null;return H?.observe(e),e.setAttribute(Ie,""),e.style.setProperty(Re,`url(#${o})`),{set(u){s=u,m="",M()},setOverlays(u){u!==a&&(a=u,M())},setOverlay(u,v){w.set(u,v),O(u)},setStrength(u){i=Math.max(0,u),A()},freeze(u){u!==r&&(r=u,u||(m="",M()))},destroy(){l&&cancelAnimationFrame(l),H?.disconnect(),n.remove();let u=t.getElementById(we);u&&!u.hasChildNodes()&&u.remove(),e.removeAttribute(Ie),e.style.removeProperty(Re),e.style.removeProperty(ue)}}}var W={default:{stiffness:170,damping:22,mass:1},follow:{stiffness:220,damping:26,mass:1},jelly:{stiffness:380,damping:11,mass:1},fade:{stiffness:60,damping:18,mass:1}},bt=1/30,mt=1/240,I=class{constructor(t,o=W.default,n=.001){this.config=o;this.precision=n;this.velocity=0;this.value=t,this.target=t}get resting(){return this.value===this.target&&this.velocity===0}jump(t){this.value=this.target=t,this.velocity=0}step(t){if(this.resting)return!1;let{stiffness:o,damping:n,mass:s}=this.config,a=Math.min(t,bt);for(;a>0;){let r=Math.min(a,mt),i=-o*(this.value-this.target)-n*this.velocity;this.velocity+=i/s*r,this.value+=this.velocity*r,a-=r}return Math.abs(this.velocity)<this.precision&&Math.abs(this.value-this.target)<this.precision?(this.jump(this.target),!1):!0}};var de=typeof window<"u"&&typeof document<"u";function Ee(e,t){return de&&typeof CSS<"u"&&typeof CSS.supports=="function"?CSS.supports(e,t):!1}function De(e){return de&&typeof window.matchMedia=="function"&&window.matchMedia(e).matches}var V={backdropFilter(){return Ee("backdrop-filter","blur(1px)")||Ee("-webkit-backdrop-filter","blur(1px)")},backdropSvgFilter(){return Ee("backdrop-filter","url(#a)")?!!navigator.userAgentData?.brands?.some(t=>/Chromium/i.test(t.brand)):!1},prefersReducedTransparency(){return De("(prefers-reduced-transparency: reduce)")},prefersReducedMotion(){return De("(prefers-reduced-motion: reduce)")}};var ae=new Set,fe=0,pe=0;function Ne(e){let t=pe?(e-pe)/1e3:.016666666666666666;pe=e;for(let o of Array.from(ae))o(t)||ae.delete(o);ae.size?fe=requestAnimationFrame(Ne):(fe=0,pe=0)}function Z(e){ae.add(e),fe||(fe=requestAnimationFrame(Ne))}function ee(e){ae.delete(e)}var ge="data-wgfx-motion",Q={mx:"--wgfx-mx",my:"--wgfx-my",glow:"--wgfx-glow",light:"--wgfx-light-angle-live",rx:"--wgfx-rx",ry:"--wgfx-ry",sx:"--wgfx-sx",sy:"--wgfx-sy",opacity:"--wgfx-opacity"};function $e(e){if(!e)return null;let t=e===!0?{}:e,o=e===!0,n=(s,a)=>s===void 0?o?a:0:s===!0?a:s===!1?0:s;return{highlight:t.highlight??o,tilt:n(t.tilt,6),press:n(t.press,.06),lens:t.lens??o,ripple:t.ripple??o}}var je=e=>{let t=e*Math.PI/180;return{x:-Math.sin(t),y:Math.cos(t)}},ht=(e,t)=>Math.atan2(-e,t)*180/Math.PI;function ze(e){let{element:t}=e,o=()=>V.prefersReducedMotion(),n=null,s=W.follow,a=je(e.lightAngle()),r={mx:new I(50,s,.01),my:new I(0,s,.01),glow:new I(0,W.default),lx:new I(a.x,s),ly:new I(a.y,s),rx:new I(0,s,.01),ry:new I(0,s,.01),sx:new I(1,W.jelly,5e-4),sy:new I(1,W.jelly,5e-4),opacity:new I(1,W.default),strength:new I(1,W.default),lensX:new I(0,s,.1),lensY:new I(0,s,.1),lensK:new I(0,W.default),rippleR:new I(0,W.fade,.5),rippleK:new I(0,W.fade),w:new I(0,W.default,.1),h:new I(0,W.default,.1)},i={x:0,y:0},l=null,m=null,y=!1;function x(){let c=t.style;c.setProperty(Q.mx,`${r.mx.value}%`),c.setProperty(Q.my,`${r.my.value}%`),c.setProperty(Q.glow,String(Math.max(0,r.glow.value))),n?.highlight||!r.lx.resting||!r.ly.resting?c.setProperty(Q.light,`${ht(r.lx.value,r.ly.value)}deg`):c.removeProperty(Q.light),c.setProperty(Q.rx,`${r.rx.value}deg`),c.setProperty(Q.ry,`${r.ry.value}deg`),c.setProperty(Q.sx,String(r.sx.value)),c.setProperty(Q.sy,String(r.sy.value)),c.setProperty(Q.opacity,String(Math.min(1,Math.max(0,r.opacity.value))));let d=e.liquid();if(d){d.setStrength(Math.max(0,r.strength.value));let h=Math.min(t.offsetWidth,t.offsetHeight)*.95;d.setOverlay("lens",{x:r.lensX.value,y:r.lensY.value,size:h,strength:r.lensK.value}),d.setOverlay("ripple",{x:i.x,y:i.y,size:r.rippleR.value*2,strength:r.rippleK.value})}l&&(c.width=`${r.w.value-l.extraW}px`,c.height=`${r.h.value-l.extraH}px`)}function T(c){let d=!1;for(let h of Object.values(r))h.step(c)&&(d=!0);if(x(),l&&r.w.resting&&r.h.resting&&C(),m&&m.springs.every(h=>h.resting)){let h=m.resolve;m=null,h()}return d}let k=()=>Z(T);function w(c){let d=t.getBoundingClientRect(),h=(c.clientX-d.left)/(d.width||1),S=(c.clientY-d.top)/(d.height||1);return{u:h,v:S,x:h*t.offsetWidth,y:S*t.offsetHeight}}function A(c){if(!n)return;let d=w(c);if(n.highlight){r.mx.target=d.u*100,r.my.target=d.v*100,r.glow.target=1;let h=d.u-.5,S=d.v-.5,z=Math.hypot(h,S)||1;r.lx.target=h/z,r.ly.target=S/z}n.tilt&&(r.rx.target=-(d.v-.5)*2*n.tilt,r.ry.target=(d.u-.5)*2*n.tilt),n.lens&&e.liquid()&&(r.lensK.target===0&&(r.lensX.jump(d.x),r.lensY.jump(d.y)),r.lensX.target=d.x,r.lensY.target=d.y,r.lensK.target=1),k()}function O(){y&&(y=!1,r.sx.target=1,r.sy.target=1,k())}function R(){let c=je(e.lightAngle());r.glow.target=0,r.lx.target=c.x,r.ly.target=c.y,r.rx.target=0,r.ry.target=0,r.lensK.target=0,O(),k()}function M(c){if(n){if(n.press&&(y=!0,r.sx.target=1+n.press*.6,r.sy.target=1-n.press),n.ripple){let d=w(c);e.liquid()?(i={x:d.x,y:d.y},r.rippleR.jump(0),r.rippleK.jump(1),r.rippleR.target=Math.hypot(t.offsetWidth,t.offsetHeight),r.rippleK.target=0):(r.mx.jump(d.u*100),r.my.jump(d.v*100),r.glow.velocity=12)}k()}}let H=!1;function u(c){if(c===H)return;H=c;let d=[["pointermove",A],["pointerenter",A],["pointerleave",R],["pointerdown",M],["pointerup",O],["pointercancel",O]];for(let[h,S]of d)c?t.addEventListener(h,S):t.removeEventListener(h,S)}function v(c,d){if(m?.resolve(),t.setAttribute(ge,""),o()){for(let[h,S]of c)h.jump(S);return x(),Promise.resolve()}for(let[h,S]of d??[])h.jump(S);for(let[h,S]of c)h.target=S;return new Promise(h=>{m={springs:c.map(([S])=>S),resolve:h},k()})}function C(){if(!l)return;let c=l;l=null,t.style.width=c.prevW,t.style.height=c.prevH,e.liquid()?.freeze(!1),c.resolve()}return{configure(c,d){n=c&&!o()?c:null,s={...W.follow,...d};for(let h of["mx","my","lx","ly","rx","ry","lensX","lensY"])r[h].config=s;n&&t.setAttribute(ge,""),e.liquid()?.setOverlays(!!n&&(n.lens||n.ripple)),u(!!n),n||R(),x()},enter(){return v([[r.opacity,1],[r.sx,1],[r.sy,1],[r.strength,1]],[[r.opacity,0],[r.sx,.9],[r.sy,.9],[r.strength,0]])},exit(){return v([[r.opacity,0],[r.sx,.92],[r.sy,.92],[r.strength,0]])},morph(c){C();let d=t.offsetWidth,h=t.offsetHeight;c();let S=t.offsetWidth,z=t.offsetHeight;if(o()||d===S&&h===z)return Promise.resolve();t.setAttribute(ge,"");let K=getComputedStyle(t),q=(...f)=>f.reduce((P,E)=>P+(parseFloat(K.getPropertyValue(E))||0),0),Y=K.boxSizing!=="border-box";return new Promise(f=>{l={resolve:f,extraW:Y?q("padding-left","padding-right","border-left-width","border-right-width"):0,extraH:Y?q("padding-top","padding-bottom","border-top-width","border-bottom-width"):0,prevW:t.style.width,prevH:t.style.height},e.liquid()?.freeze(!0),r.w.jump(d),r.h.jump(h),r.w.target=S,r.h.target=z,x(),k()})},destroy(){ee(T),u(!1),C(),m?.resolve(),m=null;for(let c of Object.values(Q))t.style.removeProperty(c);t.removeAttribute(ge)}}}var Se=`/*!
 * WebGlassFX v0.5 \u2014 glass effects for the web. MIT License.
 *
 * Every value is a CSS custom property with a default, so you can theme from
 * any ancestor (e.g. :root { --wgfx-blur: 10px }) or on the element itself.
 * Base rules use :where() (zero specificity) so your own styles always win.
 */

:where(.wgfx) {
  position: relative;
  isolation: isolate;
  border-radius: var(--wgfx-radius, 20px);
  background-color: var(--wgfx-tint, rgb(255 255 255 / 0.14));
  -webkit-backdrop-filter: blur(var(--wgfx-blur, 16px)) saturate(var(--wgfx-saturate, 160%));
  backdrop-filter: blur(var(--wgfx-blur, 16px)) saturate(var(--wgfx-saturate, 160%));
  box-shadow:
    inset 0 1px 0 0 var(--wgfx-highlight, rgb(255 255 255 / 0.55)),
    var(--wgfx-shadow, 0 10px 30px -8px rgb(0 0 0 / 0.25));
}

/* Gradient rim: bright on the lit edge, fading around the panel. */
:where(.wgfx)::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  padding: var(--wgfx-border-width, 1px);
  border-radius: inherit;
  background: linear-gradient(
    var(--wgfx-light-angle-live, var(--wgfx-light-angle, 135deg)),
    var(--wgfx-highlight, rgb(255 255 255 / 0.55)),
    var(--wgfx-border, rgb(255 255 255 / 0.28)) 30%,
    transparent 55%,
    var(--wgfx-border, rgb(255 255 255 / 0.28))
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}

/* Grain: breaks up banding and makes the glass feel physical. Off by default. */
:where(.wgfx)::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
  opacity: var(--wgfx-noise, 0);
  pointer-events: none;
}

/* ---------- Presets ---------- */

.wgfx--light {
  --wgfx-tint: rgb(255 255 255 / 0.14);
  --wgfx-fallback: rgb(255 255 255 / 0.72);
  --wgfx-border: rgb(255 255 255 / 0.28);
  --wgfx-highlight: rgb(255 255 255 / 0.55);
}

.wgfx--dark {
  --wgfx-tint: rgb(14 17 27 / 0.38);
  --wgfx-fallback: rgb(18 21 31 / 0.86);
  --wgfx-border: rgb(255 255 255 / 0.1);
  --wgfx-highlight: rgb(255 255 255 / 0.2);
  --wgfx-shadow: 0 12px 36px -10px rgb(0 0 0 / 0.55);
}

.wgfx--frosted {
  --wgfx-blur: 28px;
  --wgfx-saturate: 180%;
  --wgfx-tint: rgb(255 255 255 / 0.24);
  --wgfx-fallback: rgb(255 255 255 / 0.8);
  --wgfx-noise: 0.16;
}

.wgfx--clear {
  --wgfx-blur: 6px;
  --wgfx-saturate: 125%;
  --wgfx-tint: rgb(255 255 255 / 0.04);
  --wgfx-fallback: rgb(255 255 255 / 0.55);
  --wgfx-shadow: 0 6px 20px -8px rgb(0 0 0 / 0.18);
}

/* Liquid: near-clear glass with a bright rim. Without JS refraction
   (CSS only, or a non-Chromium browser) it falls back to frosted glass. */
.wgfx--liquid {
  --wgfx-blur: 14px;
  --wgfx-saturate: 150%;
  --wgfx-tint: rgb(255 255 255 / 0.08);
  --wgfx-fallback: rgb(255 255 255 / 0.62);
  --wgfx-border: rgb(255 255 255 / 0.32);
  --wgfx-highlight: rgb(255 255 255 / 0.7);
  --wgfx-radius: 28px;
}

/* ---------- Liquid refraction (set up by the JS core) ---------- */

:where(.wgfx[data-wgfx-liquid]) {
  -webkit-backdrop-filter:
    blur(var(--wgfx-liquid-blur, 1px)) saturate(var(--wgfx-saturate, 160%)) var(--wgfx-liquid-filter);
  backdrop-filter:
    blur(var(--wgfx-liquid-blur, 1px)) saturate(var(--wgfx-saturate, 160%)) var(--wgfx-liquid-filter);
  box-shadow:
    inset 0 1px 0 0 var(--wgfx-highlight, rgb(255 255 255 / 0.55)),
    inset 0 -1px 1px 0 rgb(255 255 255 / 0.12),
    inset 0 0 18px -6px var(--wgfx-highlight, rgb(255 255 255 / 0.55)),
    var(--wgfx-shadow, 0 10px 30px -8px rgb(0 0 0 / 0.25));
}

/* ---------- Motion (driven by the JS core's springs) ---------- */

:where(.wgfx[data-wgfx-motion]) {
  transform: perspective(var(--wgfx-perspective, 900px)) rotateX(var(--wgfx-rx, 0deg)) rotateY(var(--wgfx-ry, 0deg));
  scale: var(--wgfx-sx, 1) var(--wgfx-sy, 1);
  opacity: var(--wgfx-opacity, 1);
  /* Light that follows the pointer, drawn over the tint. */
  background-image: radial-gradient(
    circle at var(--wgfx-mx, 50%) var(--wgfx-my, 0%),
    rgb(255 255 255 / calc(var(--wgfx-glow, 0) * var(--wgfx-glow-strength, 0.32))),
    transparent 60%
  );
  touch-action: manipulation;
}

/* ---------- Components ---------- */

wgfx-glass,
wgfx-select,
wgfx-expand,
wgfx-bubbles {
  display: block;
}

/* Until <wgfx-expand> moves it into its panel, the content stays out of the card. */
wgfx-expand > [slot="content"] {
  display: none;
}

/* ---------- Bubbles (glassBubbles / <wgfx-bubbles>) ---------- */

/* The canvas sits behind the element's own content. */
:where(.wgfx-bubbles) {
  position: relative;
  isolation: isolate;
  overflow: hidden;
}

:where(.wgfx-bubbles__canvas) {
  position: absolute;
  inset: 0;
  z-index: -1;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}

/* ---------- Expand (glassExpand / <wgfx-expand>) ---------- */

:where(.wgfx-expand-trigger) {
  cursor: pointer;
}

:where(.wgfx-expand-trigger:focus-visible) {
  outline: 2px solid var(--wgfx-focus, rgb(255 255 255 / 0.9));
  outline-offset: 3px;
}

/* The panel is a modal <dialog> in the top layer. */
:where(dialog.wgfx-expand) {
  /* Author styles beat the browser's own dialog styles, so the base glass rule's
     position: relative would otherwise drop the panel into the page flow. */
  position: fixed;
  inset: 0;
  height: fit-content;
  box-sizing: border-box;
  width: min(var(--wgfx-expand-width, 560px), calc(100vw - 32px));
  max-width: none;
  max-height: calc(100dvh - 48px);
  margin: auto;
  padding: 0;
  border: 0;
  color: inherit;
  overflow: auto;
  overscroll-behavior: contain;
  transform-origin: 50% 50%;
  will-change: transform;
}

:where(dialog.wgfx-expand)::backdrop {
  background: var(--wgfx-expand-backdrop, rgb(5 6 12 / 0.45));
  -webkit-backdrop-filter: blur(var(--wgfx-expand-backdrop-blur, 6px));
  backdrop-filter: blur(var(--wgfx-expand-backdrop-blur, 6px));
  opacity: 0;
  transition: opacity 0.35s ease;
}

:where(dialog.wgfx-expand.is-shown)::backdrop {
  opacity: 1;
}

:where(.wgfx-expand__body) {
  padding: var(--wgfx-expand-padding, clamp(22px, 4vw, 36px));
}

:where(.wgfx-expand__close) {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  padding: 0;
  color: inherit;
  background: rgb(255 255 255 / 0.12);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.25);
  cursor: pointer;
  opacity: calc(var(--wgfx-expand-progress, 1) * 1.4 - 0.4);
}

:where(.wgfx-expand__close)::before,
:where(.wgfx-expand__close)::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 14px;
  height: 2px;
  border-radius: 1px;
  background: currentColor;
  translate: -50% -50%;
  rotate: 45deg;
}

:where(.wgfx-expand__close)::after {
  rotate: -45deg;
}

:where(.wgfx-expand__close:hover) {
  background: rgb(255 255 255 / 0.2);
}

:where(.wgfx-expand__close:focus-visible) {
  outline: 2px solid var(--wgfx-focus, rgb(255 255 255 / 0.9));
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  :where(dialog.wgfx-expand)::backdrop {
    transition: none;
  }
}

:where(.wgfx-select) {
  position: relative;
  display: inline-block;
  min-width: 10rem;
  color: inherit;
  font: inherit;
}

/* The real <select> stays for forms and validation, invisible and inert. */
:where(.wgfx-select__native) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
}

:where(.wgfx-select__button) {
  appearance: none;
  border: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75em;
  padding: 0.6em 0.9em;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

:where(.wgfx-select__button:focus-visible) {
  outline: 2px solid var(--wgfx-focus, rgb(255 255 255 / 0.9));
  outline-offset: 2px;
}

:where(.wgfx-select__button:disabled) {
  opacity: 0.5;
  cursor: not-allowed;
}

:where(.wgfx-select__chevron) {
  width: 0.55em;
  height: 0.55em;
  flex: none;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  transform: translateY(-25%) rotate(45deg);
  transition: transform 0.25s cubic-bezier(0.3, 1.5, 0.6, 1);
  opacity: 0.8;
}

:where(.wgfx-select.is-open .wgfx-select__chevron) {
  transform: translateY(25%) rotate(225deg);
}

:where(.wgfx-select__popup) {
  position: absolute;
  z-index: 50;
  left: 0;
  right: 0;
  top: calc(100% + 6px);
  max-height: 280px;
  overflow: auto;
  padding: 6px;
  transform-origin: 50% 0;
  overscroll-behavior: contain;
}

:where(.wgfx-select__popup.is-above) {
  top: auto;
  bottom: calc(100% + 6px);
  transform-origin: 50% 100%;
}

:where(.wgfx-select__option) {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5em 0.75em;
  border-radius: 10px;
  cursor: pointer;
  user-select: none;
}

:where(.wgfx-select__option[aria-selected="true"]) {
  font-weight: 600;
}

:where(.wgfx-select__option[aria-selected="true"])::after {
  content: "";
  width: 0.35em;
  height: 0.7em;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  transform: translateY(-15%) rotate(45deg);
}

:where(.wgfx-select__option[aria-disabled="true"]) {
  opacity: 0.4;
  cursor: not-allowed;
}

:where(.wgfx-select__group-label) {
  padding: 0.6em 0.75em 0.25em;
  font-size: 0.75em;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  opacity: 0.6;
}

/* The liquid pill that slides to the active option. */
:where(.wgfx-select__indicator) {
  position: absolute;
  z-index: 0;
  top: 0;
  left: 6px;
  right: 6px;
  border-radius: 10px;
  background: var(--wgfx-select-active, rgb(255 255 255 / 0.16));
  box-shadow:
    inset 0 1px 0 0 rgb(255 255 255 / 0.35),
    0 4px 14px -6px rgb(0 0 0 / 0.4);
  opacity: 0;
  pointer-events: none;
}

/* ---------- Fallbacks & accessibility ---------- */

@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  :where(.wgfx) {
    background-color: var(--wgfx-fallback, rgb(255 255 255 / 0.72));
  }
}

@media (prefers-reduced-transparency: reduce) {
  :where(.wgfx) {
    background-color: var(--wgfx-fallback, rgb(255 255 255 / 0.72));
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  :where(.wgfx[data-wgfx-motion]) {
    transform: none;
    scale: none;
  }
}

@media (forced-colors: active) {
  :where(.wgfx) {
    border: 1px solid CanvasText;
    background-color: Canvas;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
`;var Ue="webglassfx-styles",vt=Se;function Me(e=de?document:void 0){if(!e||e.getElementById(Ue)||yt(e))return;let t=e.createElement("style");t.id=Ue,t.textContent=Se,e.head.appendChild(t)}function yt(e){for(let t of Array.from(e.styleSheets))try{for(let o of Array.from(t.cssRules))if(o.selectorText===":where(.wgfx)")return!0}catch{}return!1}var We={injectStyles:!0};function wt(e){Object.assign(We,e)}var be=e=>typeof e=="number"?`${e}px`:e,Ke={blur:["--wgfx-blur",be],saturate:["--wgfx-saturate",e=>typeof e=="number"?`${e}%`:e],tint:["--wgfx-tint",String],fallback:["--wgfx-fallback",String],border:["--wgfx-border",String],borderWidth:["--wgfx-border-width",be],highlight:["--wgfx-highlight",String],lightAngle:["--wgfx-light-angle",e=>`${e}deg`],radius:["--wgfx-radius",be],shadow:["--wgfx-shadow",String],noise:["--wgfx-noise",e=>String(Math.min(1,Math.max(0,e)))]},Et=Object.keys(Ke);function St(e){let t=typeof e=="string"?document.querySelector(e):e;if(!t)throw new Error(`[webglassfx] No element matches "${String(e)}".`);return t}function J(e,t={}){let o=St(e);We.injectStyles&&Me(o.ownerDocument);let n=o.classList.contains(ie),s=new Set,a={},r=!1,i=null,l=null,m=!1;function y(){return l??(l=ze({element:o,liquid:()=>i,lightAngle:()=>a.lightAngle??135})),l}function x(){let w=$e(a.animate);if(!w&&!l)return;let A=typeof a.animate=="object"?a.animate:{};y().configure(w,A.spring),A.enter&&!m&&(m=!0,y().enter())}function T(){let w=a.liquid??a.preset==="liquid",A=V.backdropSvgFilter()&&!V.prefersReducedTransparency();if(!w||!A){i?.destroy(),i=null;return}let O=typeof a.liquid=="object"?a.liquid:{};i??(i=qe(o)),O.blur===void 0?o.style.removeProperty(ue):o.style.setProperty(ue,be(O.blur)),i.set(O)}function k(w){w.preset!==void 0&&!Ce(w.preset)&&(console.warn(`[webglassfx] Unknown preset "${String(w.preset)}". Use one of: ${re.join(", ")}.`),w={...w,preset:void 0}),a={...a,...w},o.classList.add(ie);for(let A of re)o.classList.toggle(ve(A),A===a.preset);for(let A of Et){let[O,R]=Ke[A],M=a[A];M==null?s.delete(O)&&o.style.removeProperty(O):(o.style.setProperty(O,R(M)),s.add(O))}T(),x()}return k(t),{element:o,get liquid(){return i!==null},enter(){return r?Promise.resolve():y().enter()},exit(){return r?Promise.resolve():y().exit()},morph(w){return r?(w(),Promise.resolve()):y().morph(w)},update(w){if(r)throw new Error("[webglassfx] This instance was destroyed.");k(w)},destroy(){if(!r){r=!0,l?.destroy(),l=null,i?.destroy(),i=null;for(let w of s)o.style.removeProperty(w);for(let w of re)o.classList.remove(ve(w));n||o.classList.remove(ie)}}}}function Mt(e,t={}){let o=typeof e=="string"?document.querySelectorAll(e):e;return Array.from(o,n=>J(n,t))}var kt=0;function Lt(e){if(!e)return null;let t=e.cloneNode(!0);for(let o of Array.from(t.querySelectorAll("select, input, textarea, button, output, .wgfx-select")))o.remove();return t.textContent?.replace(/\s+/g," ").trim()||null}function ke(e,t={}){let o=typeof e=="string"?document.querySelector(e):e;if(!o||o.tagName!=="SELECT")throw new Error(`[webglassfx] glassSelect needs a <select>, got "${String(e)}".`);let n=o;if(n.multiple)throw new Error("[webglassfx] glassSelect does not support <select multiple>.");let s=n.ownerDocument,a=`wgfx-select-${++kt}`,r=(p,b,L={})=>{let D=s.createElement(p);D.className=b;for(let[N,X]of Object.entries(L))D.setAttribute(N,X);return D},i=r("div","wgfx-select"),l=r("button","wgfx-select__button",{type:"button",role:"combobox","aria-haspopup":"listbox","aria-expanded":"false","aria-controls":`${a}-list`}),m=r("span","wgfx-select__value"),y=r("span","wgfx-select__chevron",{"aria-hidden":"true"});l.append(m,y);let x=r("div","wgfx-select__popup",{role:"listbox",id:`${a}-list`,tabindex:"-1"});x.hidden=!0;let T=r("div","wgfx-select__indicator",{"aria-hidden":"true"}),k=n.getAttribute("aria-labelledby"),w=n.getAttribute("aria-label")??Lt(n.labels?.[0]);k?l.setAttribute("aria-labelledby",k):w&&l.setAttribute("aria-label",w),x.setAttribute("aria-label",w??"Options");let A={tabIndex:n.tabIndex,ariaHidden:n.getAttribute("aria-hidden")};n.parentNode.insertBefore(i,n),i.append(n,l,x),n.classList.add("wgfx-select__native"),n.tabIndex=-1,n.setAttribute("aria-hidden","true");let O=p=>{p.preventDefault(),l.focus()},R=Array.from(n.labels??[]);for(let p of R)p.addEventListener("click",O);let M=J(l,{preset:"dark",radius:12,animate:{highlight:!0,press:.04},...t.button}),H=J(x,{preset:"dark",radius:14,animate:{highlight:!0},...t.popup}),u=[],v=-1;function C(){x.replaceChildren(T),u=[];let p=0,b=(L,D)=>{let N=r("div","wgfx-select__option",{role:"option",id:`${a}-opt-${p++}`});N.textContent=L.label||L.text,L.disabled&&N.setAttribute("aria-disabled","true");let X=u.length;N.addEventListener("pointerenter",()=>S(X)),N.addEventListener("click",()=>E(X)),D.append(N),u.push({el:N,option:L})};for(let L of Array.from(n.children))if(L instanceof HTMLOptGroupElement){let D=r("div","wgfx-select__group",{role:"group","aria-label":L.label}),N=r("div","wgfx-select__group-label",{"aria-hidden":"true"});N.textContent=L.label,D.append(N);for(let X of Array.from(L.children))X instanceof HTMLOptionElement&&b(X,D);x.append(D)}else L instanceof HTMLOptionElement&&b(L,x);c()}function c(){let p=n.selectedIndex>=0?n.options[n.selectedIndex]:null;m.textContent=p?p.label||p.text:"";for(let b of u)b.el.setAttribute("aria-selected",String(b.option===p));l.disabled=n.disabled}let d={y:new I(0,W.follow,.05),h:new I(0,W.follow,.05),o:new I(0,W.default)},h=p=>{let b=!1;for(let L of Object.values(d))L.step(p)&&(b=!0);return T.style.transform=`translateY(${d.y.value}px)`,T.style.height=`${Math.max(0,d.h.value)}px`,T.style.opacity=String(Math.min(1,Math.max(0,d.o.value))),b};function S(p,b=!1){let L=u[p];if(!L||L.option.disabled)return;v=p;for(let[X,te]of u.entries())te.el.classList.toggle("is-active",X===p);l.setAttribute("aria-activedescendant",L.el.id),L.el.scrollIntoView?.({block:"nearest"});let D=L.el.offsetTop,N=L.el.offsetHeight;b||V.prefersReducedMotion()?(d.y.jump(D),d.h.jump(N),d.o.jump(1)):(d.y.target=D,d.h.target=N,d.o.target=1),Z(h)}function z(p){if(!u.length)return;let b=v;for(let L=0;L<u.length;L++)if(b=(b+p+u.length)%u.length,!u[b].option.disabled)return S(b)}function K(p){let L=(p?[...u.keys()].reverse():[...u.keys()]).find(D=>!u[D].option.disabled);L!==void 0&&S(L)}let q=!1;function Y(){let p=l.getBoundingClientRect(),b=(s.defaultView?.innerHeight??0)-p.bottom,L=b<Math.min(x.scrollHeight,280)+12&&p.top>b;x.classList.toggle("is-above",L)}function f(){if(q||n.disabled)return;q=!0,x.hidden=!1,l.setAttribute("aria-expanded","true"),i.classList.add("is-open"),Y();let p=u.findIndex(b=>b.option.selected);S(p>=0?p:0,!0),H.enter(),s.addEventListener("pointerdown",G,!0)}function P(p=!1){q&&(q=!1,l.setAttribute("aria-expanded","false"),l.removeAttribute("aria-activedescendant"),i.classList.remove("is-open"),s.removeEventListener("pointerdown",G,!0),H.exit().then(()=>{q||(x.hidden=!0)}),p&&l.focus())}function E(p){let b=u[p];!b||b.option.disabled||(b.option.selected||(n.value=b.option.value,b.option.selected=!0,c(),n.dispatchEvent(new Event("input",{bubbles:!0})),n.dispatchEvent(new Event("change",{bubbles:!0}))),P(!0))}let G=p=>{i.contains(p.target)||P()},_="",U=0;function ne(p){let b=Date.now();_=b-U>600?p:_+p,U=b;let L=_.length===1?v+1:v;for(let D=0;D<u.length;D++){let N=(L+D)%u.length;if(!u[N].option.disabled&&u[N].el.textContent.toLowerCase().startsWith(_))return q||f(),S(N)}}let j=p=>{let{key:b}=p;if(!q){["ArrowDown","ArrowUp","Enter"," "].includes(b)?(p.preventDefault(),f(),b==="ArrowUp"&&z(-1)):b==="Home"||b==="End"?(p.preventDefault(),f(),K(b==="End")):b.length===1&&/\S/.test(b)&&ne(b.toLowerCase());return}switch(b){case"ArrowDown":p.preventDefault(),z(1);break;case"ArrowUp":p.preventDefault(),p.altKey?E(v):z(-1);break;case"Home":case"PageUp":p.preventDefault(),K(!1);break;case"End":case"PageDown":p.preventDefault(),K(!0);break;case"Enter":case" ":p.preventDefault(),E(v);break;case"Escape":p.preventDefault(),P(!0);break;case"Tab":E(v);break;default:b.length===1&&/\S/.test(b)&&ne(b.toLowerCase())}},g=()=>q?P():f(),B=()=>c();l.addEventListener("click",g),l.addEventListener("keydown",j),l.addEventListener("blur",()=>setTimeout(()=>{q&&!i.contains(s.activeElement)&&P()})),n.addEventListener("change",B),n.form?.addEventListener("reset",()=>setTimeout(c));let $=typeof MutationObserver<"u"?new MutationObserver(()=>C()):null;return $?.observe(n,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["disabled","label"]}),C(),{select:n,element:i,open:f,close:()=>P(),refresh:C,destroy(){$?.disconnect(),ee(h),s.removeEventListener("pointerdown",G,!0);for(let p of R)p.removeEventListener("click",O);n.removeEventListener("change",B),M.destroy(),H.destroy(),i.parentNode?.insertBefore(n,i),i.remove(),n.classList.remove("wgfx-select__native"),n.tabIndex=A.tabIndex,A.ariaHidden===null?n.removeAttribute("aria-hidden"):n.setAttribute("aria-hidden",A.ariaHidden)}}}var Fe={stiffness:230,damping:23,mass:1},At={stiffness:320,damping:32,mass:1},Le={stiffness:95,damping:9,mass:1},Tt={stiffness:320,damping:32,mass:1},Ot=0,Ye=(e,t,o)=>e+(t-e)*o,se=e=>Math.min(1,Math.max(0,e));function Ct(e,t){let o=typeof e=="string"?t.querySelector(e):e;if(!o)throw new Error(`[webglassfx] glassExpand: no content matches "${String(e)}".`);if(o instanceof HTMLTemplateElement){let n=t.createElement("div");return n.append(o.content.cloneNode(!0)),n}return o}function Ae(e,t){let o=typeof e=="string"?document.querySelector(e):e;if(!o)throw new Error(`[webglassfx] glassExpand: no element matches "${String(e)}".`);let n=o,s=n.ownerDocument,a=`wgfx-expand-${++Ot}`,r=t.tilt??18,i=s.createElement("dialog");i.className="wgfx-expand",i.id=a;let l=s.createElement("div");l.className="wgfx-expand__body";let m=Ct(t.content,s),y=m.parentNode?{parent:m.parentNode,next:m.nextSibling}:null,x=m.hidden;m.hidden=!1,l.append(m),i.append(l);let T=null;t.closeButton!==!1&&(T=s.createElement("button"),T.type="button",T.className="wgfx-expand__close",T.setAttribute("aria-label","Close"),T.setAttribute("data-wgfx-close",""),i.append(T)),s.body.append(i);let k=m.querySelector("h1, h2, h3, h4, h5, h6");k?(k.id||(k.id=`${a}-title`),i.setAttribute("aria-labelledby",k.id)):i.setAttribute("aria-label",t.label??(n.textContent?.trim().slice(0,80)||"Details"));let w=J(i,{preset:"dark",radius:28,...t.glass}),A={role:n.getAttribute("role"),tabindex:n.getAttribute("tabindex"),opacity:n.style.opacity},O=/^(BUTTON|A|SUMMARY)$/.test(n.tagName);O||(A.role||n.setAttribute("role","button"),A.tabindex===null&&(n.tabIndex=0)),n.setAttribute("aria-haspopup","dialog"),n.setAttribute("aria-expanded","false"),n.setAttribute("aria-controls",a),n.classList.add("wgfx-expand-trigger");let R=new I(0,Fe,.001),M=new I(0,Le,.01),H=new I(0,Le,.01),u={dx:0,dy:0,sx:1,sy:1},v={u:.5,v:.5},C={x:0,y:0},c=!1,d=null,h="",S=!1;function z(){let g=n.getBoundingClientRect(),B=i.offsetWidth,$=i.offsetHeight,p=(s.documentElement.clientWidth-B)/2,b=(s.documentElement.clientHeight-$)/2;u={dx:g.left+v.u*g.width-(p+v.u*B),dy:g.top+v.v*g.height-(b+v.v*$),sx:B?g.width/B:1,sy:$?g.height/$:1}}function K(){let g=R.value,B=u.dx*(1-g),$=u.dy*(1-g),p=Ye(u.sx,1,g),b=Ye(u.sy,1,g);i.style.transformOrigin=`${v.u*100}% ${v.v*100}%`,i.style.transform=`translate(${B}px, ${$}px) perspective(1100px) rotateX(${M.value}deg) rotateY(${H.value}deg) scale(${p}, ${b})`,l.style.opacity=String(se((g-.55)/.4)),i.style.opacity=String(se(g/.3)),n.style.opacity=String(1-se(g/.25)),i.style.setProperty("--wgfx-expand-progress",String(se(g)))}let q=!0;function Y(g){let B=R.step(g),$=[M.step(g),H.step(g)].some(Boolean);if(K(),!B&&(!q||!$)&&d){let b=d;d=null,b()}return B||q&&$}function f(g){return d?.(),q=g,new Promise(B=>{d=B,Z(Y)})}function P(){i.style.removeProperty("transform"),i.style.removeProperty("transform-origin"),i.style.removeProperty("opacity"),l.style.removeProperty("opacity")}async function E(g){if(c)return;c=!0,n.setAttribute("aria-expanded","true"),n.dispatchEvent(new CustomEvent("wgfx-open",{bubbles:!0})),S||(S=!0,h=s.documentElement.style.overflow,s.documentElement.style.overflow="hidden");let B=n.getBoundingClientRect();if(v={u:g&&B.width?se((g.x-B.left)/B.width):.5,v:g&&B.height?se((g.y-B.top)/B.height):.5},i.showModal(),i.classList.add("is-shown"),z(),V.prefersReducedMotion()){R.jump(1),K(),P(),n.style.opacity="0";return}let $=v.u*2-1;C={x:-(v.v*2-1)*r,y:$*r},R.config=Fe,R.jump(0),R.target=1,M.config=H.config=Le,M.jump(C.x),H.jump(C.y),M.target=0,H.target=0,K(),await f(!0),c&&P()}async function G(){c&&(c=!1,n.setAttribute("aria-expanded","false"),i.classList.remove("is-shown"),!(!V.prefersReducedMotion()&&(z(),R.config=At,R.target=0,M.config=H.config=Tt,M.target=0,H.target=0,K(),await f(!1),c))&&(i.close(),P(),R.jump(0),n.style.opacity=A.opacity,s.documentElement.style.overflow=h,S=!1,n.dispatchEvent(new CustomEvent("wgfx-close",{bubbles:!0})),n.focus({preventScroll:!0})))}let _=g=>{g.defaultPrevented||E(g.detail?{x:g.clientX,y:g.clientY}:void 0)},U=g=>{O||(g.key==="Enter"||g.key===" ")&&(g.preventDefault(),E())},ne=g=>{g.preventDefault(),G()},j=g=>{let B=g.target;if(B.closest("[data-wgfx-close]")){G();return}if(B===i){let $=i.getBoundingClientRect();(g.clientX<$.left||g.clientX>$.right||g.clientY<$.top||g.clientY>$.bottom)&&G()}};return n.addEventListener("click",_),n.addEventListener("keydown",U),i.addEventListener("cancel",ne),i.addEventListener("click",j),{trigger:n,panel:i,get isOpen(){return c},open:E,close:G,toggle:()=>c?G():E(),destroy(){ee(Y),d?.(),i.open&&i.close(),S&&(s.documentElement.style.overflow=h),S=!1,c=!1,n.removeEventListener("click",_),n.removeEventListener("keydown",U),w.destroy(),y&&y.parent.insertBefore(m,y.next),m.hidden=x,i.remove(),n.style.opacity=A.opacity,n.classList.remove("wgfx-expand-trigger");for(let g of["aria-haspopup","aria-expanded","aria-controls"])n.removeAttribute(g);O||(A.role===null&&n.removeAttribute("role"),A.tabindex===null&&n.removeAttribute("tabindex"))}}}var he={ios7:{background:["#0a1838","#2b0f4c"],colors:["#2fd3ff","#4f7bff","#a55cff","#ff6fb5","#ffae5c","#4dffd2"]},sunset:{background:["#2a0b33","#4d1022"],colors:["#ff5f7e","#ff9aa8","#ffc371","#ff7a45","#ffd86b"]},ocean:{background:["#021a2d","#063a52"],colors:["#00c6ff","#1f6bff","#5ef2d6","#9be7ff","#3aa0ff"]},aurora:{background:["#05121f","#0b2b2c"],colors:["#7cff9e","#45e3c0","#9b6bff","#38cfff","#d4ff7a"]},light:{background:["#eaf2ff","#fdeef7"],colors:["#8ec5ff","#c3a6ff","#ffb3d1","#ffd8a8","#9ff0dd"],light:!0}};function Pt(e){let t=e>>>0;return()=>{t=t+1831565813>>>0;let o=t;return o=Math.imul(o^o>>>15,o|1),o^=o+Math.imul(o^o>>>7,o|61),((o^o>>>14)>>>0)/4294967296}}function Ve(e,t,o,n=1){let s=Pt(o),a=[];for(let r=0;r<e;r++){let i=s()**1.6,l=s()*Math.PI*2,m=.004+i*.012;a.push({x:s(),y:s(),r:(.05+i*.17+s()*.05)*n,z:i,color:t[Math.floor(s()*t.length)]??"#ffffff",alpha:.18+s()*.22+i*.15,vx:Math.cos(l)*m,vy:Math.sin(l)*m-.003,phase:s()*Math.PI*2})}return a.sort((r,i)=>r.z-i.z)}function me(e,t){let o=Math.max(0,Math.min(1,t)),n=e.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);if(n){let s=n[1].length===3?n[1].replace(/./g,r=>r+r):n[1],a=parseInt(s,16);return`rgba(${a>>16&255}, ${a>>8&255}, ${a&255}, ${o})`}return`color-mix(in srgb, ${e} ${o*100}%, transparent)`}function Te(e,t={}){let o=typeof e=="string"?document.querySelector(e):e;if(!o)throw new Error(`[webglassfx] glassBubbles: no element matches "${String(e)}".`);let n=o,s=n.ownerDocument,a=s.defaultView??window,r=s.createElement("canvas");r.className="wgfx-bubbles__canvas",r.setAttribute("aria-hidden","true"),n.classList.add("wgfx-bubbles"),n.prepend(r);let i=null;try{i=r.getContext("2d")}catch{i=null}let l={},m,y=he.ios7,x=[],T=0,k=0,w=1,A=0,O=!0,R=!0,M={x:0,y:0,tx:0,ty:0};function H(){let f=l.palette??"ios7";y=typeof f=="string"?he[f]??he.ios7:f}function u(){let f=l.count??Math.round(Math.min(40,Math.max(16,T*k/22e3)));m=l.seed??m??Math.floor(Math.random()*1e9),x=Ve(f,y.colors,m,l.size??1)}function v(){let f=n.getBoundingClientRect();T=Math.max(1,f.width),k=Math.max(1,f.height),w=Math.min(a.devicePixelRatio||1,1.5),r.width=Math.round(T*w),r.height=Math.round(k*w),x.length||u(),C()}function C(){i&&c(i,T,k,w)}function c(f,P,E,G){f.setTransform(G,0,0,G,0,0);let _=f.createLinearGradient(0,0,P*.3,E);_.addColorStop(0,y.background[0]),_.addColorStop(1,y.background[1]),f.globalCompositeOperation="source-over",f.fillStyle=_,f.fillRect(0,0,P,E),f.globalCompositeOperation=y.light?"source-over":"lighter";let U=Math.min(P,E),ne=l.parallax??1;for(let j of x){let g=j.r*U,B=Math.sin(A*.35+j.phase)*.012,$=Math.cos(A*.28+j.phase)*.012,p=ne*(8+j.z*46),b=P+g*2,L=E+g*2,D=(((j.x+B)*P+M.x*p+g)%b+b)%b-g,N=(((j.y+$)*E+M.y*p+g)%L+L)%L-g,X=1-j.z,te=f.createRadialGradient(D-g*.25,N-g*.3,0,D,N,g);te.addColorStop(0,me(j.color,j.alpha*.75)),te.addColorStop(.55,me(j.color,j.alpha*.5)),te.addColorStop(Math.min(.97,.84+j.z*.1),me(j.color,j.alpha*(.55+j.z*.45))),te.addColorStop(1,me(j.color,X*j.alpha*.15)),f.fillStyle=te,f.beginPath(),f.arc(D,N,g,0,Math.PI*2),f.fill()}f.globalCompositeOperation="source-over"}function d(f){if(!O||!R)return!1;let P=l.speed??1;A+=f;for(let G of x)G.x+=G.vx*P*f,G.y+=G.vy*P*f;let E=1-Math.exp(-f*4);return M.x+=(M.tx-M.x)*E,M.y+=(M.ty-M.y)*E,C(),!0}let h=()=>!V.prefersReducedMotion(),S=()=>{h()&&O&&R&&Z(d)},z=f=>{(l.parallax??1)&&(M.tx=f.clientX/(a.innerWidth||1)*2-1,M.ty=f.clientY/(a.innerHeight||1)*2-1)},K=f=>{!(l.parallax??1)||f.gamma===null||f.beta===null||(M.tx=Math.max(-1,Math.min(1,f.gamma/30)),M.ty=Math.max(-1,Math.min(1,(f.beta-45)/30)))};h()&&(a.addEventListener("pointermove",z,{passive:!0}),a.addEventListener("deviceorientation",K));let q=typeof ResizeObserver<"u"?new ResizeObserver(()=>v()):null;q?.observe(n);let Y=typeof IntersectionObserver<"u"?new IntersectionObserver(([f])=>{R=f?.isIntersecting??!0,S()}):null;return Y?.observe(n),l={...t},H(),v(),S(),{canvas:r,container:n,get options(){return{...l,seed:m}},snapshot(f={}){let P=a.devicePixelRatio||1,E=Math.max(1,Math.round(f.width??T*P)),G=Math.max(1,Math.round(f.height??k*P)),_=s.createElement("canvas");_.width=E,_.height=G;let U=null;try{U=_.getContext("2d")}catch{U=null}return U?(c(U,E,G,1),_.toDataURL(f.type??"image/png",f.quality)):null},update(f){let P=_=>JSON.stringify([_.count,_.seed,_.size,_.palette]),E=P(l);l={...l,...f};let G=P(l)!==E;H(),G&&u(),C(),S()},pause(){O=!1},play(){O=!0,S()},destroy(){ee(d),q?.disconnect(),Y?.disconnect(),a.removeEventListener("pointermove",z),a.removeEventListener("deviceorientation",K),r.remove(),n.classList.remove("wgfx-bubbles")}}}var gn="0.5.0";var le=e=>/^-?\d*\.?\d+$/.test(e.trim())?Number(e):e,Xe=e=>Number(e),oe=e=>e,Je={preset:["preset",oe],blur:["blur",le],saturate:["saturate",le],tint:["tint",oe],fallback:["fallback",oe],border:["border",oe],"border-width":["borderWidth",le],highlight:["highlight",oe],"light-angle":["lightAngle",Xe],radius:["radius",le],shadow:["shadow",oe],noise:["noise",Xe]},Ze={refraction:"refraction",aberration:"aberration",bezel:"bezel","liquid-blur":"blur"},Gt=["highlight","tilt","press","lens","ripple","enter"],et=[...Object.keys(Je),"liquid",...Object.keys(Ze),"animate","tilt","press"],Qe=e=>e==="false"||e==="off";function xe(e){let t={};for(let[l,[m,y]]of Object.entries(Je)){let x=e.getAttribute(l);t[m]=x===null||x===""?void 0:y(x)}let o=e.getAttribute("liquid"),n={},s=!1;for(let[l,m]of Object.entries(Ze)){let y=e.getAttribute(l);y!==null&&y!==""&&(n[m]=m==="blur"?le(y):Number(y),s=!0)}t.liquid=Qe(o)?!1:s?n:o!==null?!0:void 0;let a=e.getAttribute("animate"),r=e.getAttribute("tilt"),i=e.getAttribute("press");if(Qe(a))t.animate=!1;else if(a===null&&r===null&&i===null)t.animate=void 0;else if((a===""||a==="true")&&r===null&&i===null)t.animate=!0;else{let l=new Set((a??"").split(/[\s,]+/).filter(Boolean)),m=a===""||a==="true",y={};for(let x of Gt)(m||l.has(x))&&(y[x]=!0);r!==null&&(y.tilt=r===""?!0:Number(r)),i!==null&&(y.press=i===""?!0:Number(i)),t.animate=y}return t}function tt(e="wgfx-glass"){if(typeof customElements>"u"||customElements.get(e))return;class t extends HTMLElement{constructor(){super(...arguments);this.instance=null;this.extra={}}get options(){return{...xe(this),...this.extra}}set options(s){let a=Object.fromEntries(Object.keys(this.extra).map(r=>[r,void 0]));this.extra={...s},this.instance?.update({...a,...this.options})}get glass(){return this.instance}get liquid(){return this.instance?.liquid??!1}connectedCallback(){this.instance??(this.instance=J(this,this.options))}disconnectedCallback(){this.instance?.destroy(),this.instance=null}attributeChangedCallback(){this.instance?.update(this.options)}enter(){return this.instance?.enter()??Promise.resolve()}exit(){return this.instance?.exit()??Promise.resolve()}morph(s){return this.instance?this.instance.morph(s):(s(),Promise.resolve())}}t.observedAttributes=et,customElements.define(e,t)}tt();function nt(e="wgfx-select"){if(typeof customElements>"u"||customElements.get(e))return;class t extends HTMLElement{constructor(){super(...arguments);this.instance=null}build(){this.instance?.destroy(),this.instance=null;let s=this.querySelector("select");if(!s)return;let a=this.getAttribute("preset")||void 0,r=l=>(this.getAttribute(l)||a)??void 0,i={};r("popup-preset")&&(i.popup={preset:r("popup-preset")}),r("button-preset")&&(i.button={preset:r("button-preset")}),this.instance=ke(s,i)}connectedCallback(){this.querySelector("select")?this.build():queueMicrotask(()=>this.isConnected&&!this.instance&&this.build())}disconnectedCallback(){this.instance?.destroy(),this.instance=null}attributeChangedCallback(){this.instance&&this.build()}}t.observedAttributes=["preset","popup-preset","button-preset"],customElements.define(e,t)}nt();function rt(e="wgfx-expand"){if(typeof customElements>"u"||customElements.get(e))return;class t extends HTMLElement{constructor(){super(...arguments);this.instance=null;this.card=null}get isOpen(){return this.instance?.isOpen??!1}build(){let s=this.querySelector(':scope > [slot="content"]');if(this.card=J(this,xe(this)),!s)return;let a=this.getAttribute("expand-tilt");this.instance=Ae(this,{content:s,glass:{preset:this.getAttribute("panel-preset")||"dark"},tilt:a===null?void 0:Number(a),closeButton:!this.hasAttribute("no-close-button")})}teardown(){this.instance?.destroy(),this.instance=null,this.card?.destroy(),this.card=null}connectedCallback(){this.querySelector(':scope > [slot="content"]')?this.build():queueMicrotask(()=>this.isConnected&&!this.card&&this.build())}disconnectedCallback(){this.teardown()}attributeChangedCallback(s){this.card&&(s==="panel-preset"||s==="expand-tilt"?(this.teardown(),this.build()):this.card.update(xe(this)))}open(){return this.instance?.open()??Promise.resolve()}close(){return this.instance?.close()??Promise.resolve()}toggle(){return this.instance?.toggle()??Promise.resolve()}}t.observedAttributes=[...et,"panel-preset","expand-tilt"],customElements.define(e,t)}rt();function Oe(e){let t=i=>{let l=e.getAttribute(i);return l===null||l===""?void 0:Number(l)},o=i=>(e.getAttribute(i)??"").split(",").map(l=>l.trim()).filter(Boolean),n=o("colors"),s=o("background"),a=e.getAttribute("palette")||void 0;return{palette:n.length||s.length?{colors:n.length?n:["#2fd3ff","#a55cff","#ff6fb5"],background:[s[0]??"#0a1838",s[1]??s[0]??"#2b0f4c"],light:e.hasAttribute("light")}:a,count:t("count"),speed:t("speed"),parallax:t("parallax"),size:t("size"),seed:t("seed")}}function st(e="wgfx-bubbles"){if(typeof customElements>"u"||customElements.get(e))return;class t extends HTMLElement{constructor(){super(...arguments);this.instance=null}connectedCallback(){this.instance??(this.instance=Te(this,Oe(this)))}disconnectedCallback(){this.instance?.destroy(),this.instance=null}attributeChangedCallback(){this.instance?.update(Oe(this))}}t.observedAttributes=["palette","colors","background","light","count","speed","parallax","size","seed"],customElements.define(e,t)}st();export{he as BUBBLE_PALETTES,re as PRESETS,Oe as bubblesFromAttributes,wt as configure,Ve as createBubbles,st as defineBubblesElement,rt as defineExpandElement,tt as defineGlassElement,nt as defineSelectElement,J as glass,Mt as glassAll,Te as glassBubbles,Ae as glassExpand,ke as glassSelect,Me as injectStyles,xe as optionsFromAttributes,vt as stylesheet,V as support,gn as version};
