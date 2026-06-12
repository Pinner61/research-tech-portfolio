/* ============================================================
   Tejas Sharma — showstopper engine
   Raw WebGL: fluid gradient shader + 1 particle system that
   morphs terrain → city → lattice → DNA helix with scroll.
   GSAP/ScrollTrigger enhance if present; vanilla fallbacks always work.
   ============================================================ */
(() => {
'use strict';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================= scroll state (smoothed) ================= */
const S = { raw: 0, smooth: 0, vel: 0 };
function readScroll(){
  const max = document.documentElement.scrollHeight - innerHeight;
  S.raw = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
}
readScroll();
addEventListener('scroll', readScroll, { passive: true });

/* mouse (normalized -0.5..0.5, smoothed) */
const M = { x: 0, y: 0, tx: 0, ty: 0, px: 0.5, py: 0.5 }; // px,py in 0..1 for shader
addEventListener('mousemove', e => {
  M.tx = e.clientX / innerWidth - 0.5;
  M.ty = e.clientY / innerHeight - 0.5;
}, { passive: true });

/* ================= WebGL setup ================= */
const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
let glOK = !!gl;

function compile(type, src){
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src); gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); return null; }
  return sh;
}
function program(vs, fs){
  const p = gl.createProgram();
  const v = compile(gl.VERTEX_SHADER, vs), f = compile(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return null; }
  return p;
}

/* ---------- fluid background quad ---------- */
const BG_VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }`;

const BG_FS = `
precision highp float;
varying vec2 vUv;
uniform float uTime, uStage, uAspect;
uniform vec2 uMouse;
/* hash & value noise & fbm */
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453123); }
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){
  float v=0., a=0.5;
  for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; }
  return v;
}
void main(){
  vec2 uv = vUv; uv.x *= uAspect;
  vec2 m = uMouse; m.x *= uAspect;
  float t = uTime*0.045;

  /* domain-warped flowing field */
  vec2 q = vec2(fbm(uv*1.4 + t), fbm(uv*1.4 - t*0.7));
  float md = length(uv - m);
  vec2 swirl = (uv - m) * 0.25 * exp(-md*2.6);          /* cursor bends the field */
  float n1 = fbm(uv*1.6 + q*1.6 - swirl + t);
  float n2 = fbm(uv*2.6 - q*1.2 + swirl - t*0.6);

  vec3 base = vec3(0.020,0.036,0.063);
  vec3 deep = vec3(0.010,0.020,0.038);
  vec3 teal = vec3(0.176,0.831,0.749);
  vec3 green= vec3(0.373,0.816,0.541);
  vec3 cyan = vec3(0.220,0.741,0.973);
  vec3 gold = vec3(0.847,0.725,0.408);

  vec3 col = mix(deep, base, vUv.y + n1*0.25);
  /* stage shifts the palette: 0 terrain(green) → 1 city(gold/cyan) → 2 lattice(teal) → 3 helix(cyan/green) */
  float s = uStage;
  vec3 accA = mix(green, gold,  clamp(s,0.,1.));
  accA      = mix(accA,  teal,  clamp(s-1.,0.,1.));
  accA      = mix(accA,  cyan,  clamp(s-2.,0.,1.));
  vec3 accB = mix(teal,  cyan,  clamp(s*0.5,0.,1.));

  col += accA * pow(n1,3.0) * 0.30;
  col += accB * pow(n2,3.5) * 0.22;
  col += teal * exp(-md*3.2) * 0.05;                     /* soft cursor glow */

  /* horizon band that fades with stage (city feel early) */
  float horizon = exp(-abs(vUv.y-0.22)*9.0) * (1.0 - clamp(s-1.,0.,1.)*0.7);
  col += mix(green,teal,0.4) * horizon * 0.10;

  /* vignette */
  float vig = smoothstep(1.25, 0.35, distance(vUv, vec2(0.5,0.45)));
  col *= mix(0.55, 1.0, vig);

  /* fine grain to kill banding */
  col += (hash(vUv*vec2(1920.,1080.)+uTime)-0.5)*0.012;
  gl_FragColor = vec4(col,1.0);
}`;

/* ---------- particle system ---------- */
const PT_VS = `
attribute vec3 pA, pB, pC, pD;
attribute vec2 aSeed;
uniform mat4 uProj, uView;
uniform vec4 uW;            /* stage weights */
uniform float uTime, uSize, uWobble;
uniform vec3 uMouse3;
varying float vMix;
varying float vSeed;
void main(){
  vec3 pos = pA*uW.x + pB*uW.y + pC*uW.z + pD*uW.w;
  /* organic wobble */
  float ph = aSeed.x*6.2831;
  pos.x += sin(uTime*0.7 + ph) * 0.08 * uWobble;
  pos.y += cos(uTime*0.6 + ph*1.3) * 0.08 * uWobble;
  pos.z += sin(uTime*0.5 + ph*0.7) * 0.08 * uWobble;
  /* cursor repulsion (world-space, gentle) */
  vec3 d = pos - uMouse3;
  float dist = length(d);
  pos += normalize(d + 0.0001) * 0.55 * exp(-dist*dist*0.55);
  vec4 mv = uView * vec4(pos,1.0);
  gl_Position = uProj * mv;
  float ps = uSize * (1.0 + aSeed.y*1.2) * (10.0 / max(1.0,-mv.z));
  gl_PointSize = clamp(ps, 1.0, 7.0);
  vMix = aSeed.y; vSeed = aSeed.x;
}`;

const PT_FS = `
precision highp float;
uniform vec4 uW;
varying float vMix, vSeed;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float alpha = smoothstep(0.5, 0.08, d);
  /* palette per stage, blended by the same weights */
  vec3 green=vec3(0.373,0.816,0.541), teal=vec3(0.176,0.831,0.749),
       cyan =vec3(0.220,0.741,0.973), gold=vec3(0.847,0.725,0.408),
       white=vec3(0.92,0.96,1.0);
  vec3 cTerrain = mix(green, teal,  vMix);
  vec3 cCity    = mix(cyan,  gold,  step(0.78, vSeed));   /* mostly cyan, some gold windows */
  vec3 cLattice = mix(teal,  green, vMix);
  vec3 cHelix   = mix(cyan,  green, step(0.5, vSeed));
  vec3 col = cTerrain*uW.x + cCity*uW.y + cLattice*uW.z + cHelix*uW.w;
  col = mix(col, white, pow(vMix,6.0)*0.5);
  gl_FragColor = vec4(col, alpha*0.85);
}`;

/* ---------- geometry targets ---------- */
const isMobile = innerWidth < 700;
const N = reduceMotion ? 2500 : (isMobile ? 3800 : 7000);
function rng(seed){ let s=seed; return ()=>{ s=(s*9301+49297)%233280; return s/233280; }; }

function targets(){
  const A=new Float32Array(N*3), B=new Float32Array(N*3), C=new Float32Array(N*3), D=new Float32Array(N*3);
  const seed=new Float32Array(N*2);
  const r=rng(42);

  /* A — terrain: undulating ground sheet */
  for(let i=0;i<N;i++){
    const x=(r()-0.5)*30, z=(r()-0.5)*16-2;
    const y=Math.sin(x*0.42)*Math.cos(z*0.5)*1.15+Math.sin(x*0.13+z*0.21)*0.9-2.4;
    A.set([x,y,z],i*3);
  }
  /* B — city: vertical building columns + ground */
  const r2=rng(7); const cols=[];
  for(let bx=-13;bx<=13;bx+=1.45){
    if(r2()<0.82) cols.push({x:bx+(r2()-0.5)*0.5, z:(r2()-0.5)*7-1, h:0.8+r2()*r2()*6.5, w:0.28+r2()*0.4});
  }
  for(let i=0;i<N;i++){
    if(i<N*0.85){
      const c=cols[(i*13)%cols.length];
      const t=r2();
      B.set([c.x+(r2()-0.5)*c.w, -3.4+t*c.h, c.z+(r2()-0.5)*c.w], i*3);
    }else{
      B.set([(r2()-0.5)*30, -3.5+(r2()-0.5)*0.15, (r2()-0.5)*14], i*3); /* street level */
    }
  }
  /* C — lattice: gaussian molecular clusters + linking strands */
  const r3=rng(99); const K=10; const centers=[];
  for(let k=0;k<K;k++){
    const a=k/K*6.2831, rad=3.4+r3()*2.2;
    centers.push([Math.cos(a)*rad,(r3()-0.5)*5,Math.sin(a)*rad*0.7]);
  }
  const g=()=> (r3()+r3()+r3()-1.5);
  for(let i=0;i<N;i++){
    if(i<N*0.8){
      const c=centers[(i*7)%K];
      C.set([c[0]+g()*0.9, c[1]+g()*0.9, c[2]+g()*0.9], i*3);
    }else{ /* bond strands between neighbor clusters */
      const k=(i*5)%K, c1=centers[k], c2=centers[(k+1)%K], t=r3();
      C.set([c1[0]+(c2[0]-c1[0])*t, c1[1]+(c2[1]-c1[1])*t, c1[2]+(c2[2]-c1[2])*t], i*3);
    }
  }
  /* D — DNA double helix + rungs + sparse halo */
  const r4=rng(5);
  for(let i=0;i<N;i++){
    const u=r4();
    if(i<N*0.62){ /* strands */
      const s=i%2===0?0:Math.PI;
      const y=(u-0.5)*15;
      const a=y*0.85+s;
      D.set([Math.cos(a)*3.1,y,Math.sin(a)*3.1],i*3);
    }else if(i<N*0.85){ /* base-pair rungs */
      const y=(Math.floor(u*26)/26-0.5)*15;
      const a=y*0.85;
      const t=r4();
      const x1=Math.cos(a)*3.1, z1=Math.sin(a)*3.1, x2=Math.cos(a+Math.PI)*3.1, z2=Math.sin(a+Math.PI)*3.1;
      D.set([x1+(x2-x1)*t, y, z1+(z2-z1)*t],i*3);
    }else{ /* ambient halo */
      D.set([(r4()-0.5)*22,(r4()-0.5)*16,(r4()-0.5)*12],i*3);
    }
  }
  for(let i=0;i<N;i++){ seed[i*2]=r(); seed[i*2+1]=r(); }
  return {A,B,C,D,seed};
}

/* ---------- minimal mat4 ---------- */
function perspective(fovy,aspect,near,far){
  const f=1/Math.tan(fovy/2), nf=1/(near-far);
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
}
function lookAt(ex,ey,ez, cx,cy,cz){
  let zx=ex-cx, zy=ey-cy, zz=ez-cz;
  let zl=Math.hypot(zx,zy,zz); zx/=zl; zy/=zl; zz/=zl;
  let xx=0*zz-1*zy ? 0 : 0; /* up = (0,1,0) */
  let ux=0,uy=1,uz=0;
  let sx=uy*zz-uz*zy, sy=uz*zx-ux*zz, sz=ux*zy-uy*zx;
  const sl=Math.hypot(sx,sy,sz); sx/=sl; sy/=sl; sz/=sl;
  const tx=zy*sz-zz*sy, ty=zz*sx-zx*sz, tz=zx*sy-zy*sx;
  return new Float32Array([
    sx,tx,zx,0,  sy,ty,zy,0,  sz,tz,zz,0,
    -(sx*ex+sy*ey+sz*ez), -(tx*ex+ty*ey+tz*ez), -(zx*ex+zy*ey+zz*ez), 1]);
}

/* ---------- build GL resources ---------- */
let bgProg, ptProg, quadBuf, bufs={}, uni={};
if (glOK){
  bgProg = program(BG_VS, BG_FS);
  ptProg = program(PT_VS, PT_FS);
  glOK = !!(bgProg && ptProg);
}
if (glOK){
  quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);

  const T = targets();
  for (const k of ['A','B','C','D']){
    bufs[k]=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,bufs[k]);
    gl.bufferData(gl.ARRAY_BUFFER,T[k],gl.STATIC_DRAW);
  }
  bufs.seed=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,bufs.seed);
  gl.bufferData(gl.ARRAY_BUFFER,T.seed,gl.STATIC_DRAW);

  uni.bg = { time:gl.getUniformLocation(bgProg,'uTime'), stage:gl.getUniformLocation(bgProg,'uStage'),
             aspect:gl.getUniformLocation(bgProg,'uAspect'), mouse:gl.getUniformLocation(bgProg,'uMouse'),
             aPos:gl.getAttribLocation(bgProg,'aPos') };
  uni.pt = { proj:gl.getUniformLocation(ptProg,'uProj'), view:gl.getUniformLocation(ptProg,'uView'),
             w:gl.getUniformLocation(ptProg,'uW'), time:gl.getUniformLocation(ptProg,'uTime'),
             size:gl.getUniformLocation(ptProg,'uSize'), wob:gl.getUniformLocation(ptProg,'uWobble'),
             m3:gl.getUniformLocation(ptProg,'uMouse3'),
             pA:gl.getAttribLocation(ptProg,'pA'), pB:gl.getAttribLocation(ptProg,'pB'),
             pC:gl.getAttribLocation(ptProg,'pC'), pD:gl.getAttribLocation(ptProg,'pD'),
             seed:gl.getAttribLocation(ptProg,'aSeed') };
}

let W,H,DPR;
function size(){
  DPR=Math.min(devicePixelRatio||1, 1.75);
  W=innerWidth; H=innerHeight;
  canvas.width=W*DPR; canvas.height=H*DPR;
  if(glOK) gl.viewport(0,0,canvas.width,canvas.height);
}
size(); addEventListener('resize', size);

/* stage weights from smoothed scroll: 0..1 → stage float 0..3 */
function weights(p){
  const s=p*3;
  const w=[0,0,0,0];
  for(let i=0;i<4;i++){
    const d=Math.abs(s-i);
    w[i]=Math.max(0,1-d);
    w[i]=w[i]*w[i]*(3-2*w[i]); /* smooth */
  }
  const sum=w[0]+w[1]+w[2]+w[3]||1;
  return [w[0]/sum,w[1]/sum,w[2]/sum,w[3]/sum];
}

/* ---------- render loop ---------- */
const stageNames=['terrain','city','lattice','helix'];
const stageLabel=document.getElementById('stageLabel');
const railFill=document.getElementById('railFill');
const railStages=[...document.querySelectorAll('.rail-stages span')];
let lastStage=-1;
let lastT=0, avgDt=16, drawCount=N;

function draw(tms){
  const t=tms*0.001;
  /* smooth state */
  const k = reduceMotion?1:0.06;
  S.vel = (S.raw - S.smooth);
  const gap=Math.abs(S.vel);
  S.smooth += S.vel * Math.min(1, k*1.6 + gap*0.18);
  M.x += (M.tx-M.x)*0.07; M.y += (M.ty-M.y)*0.07;

  const p=S.smooth, wgt=weights(p), sFloat=p*3;

  if(glOK){
    gl.disable(gl.DEPTH_TEST);
    /* fluid background */
    gl.useProgram(bgProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(uni.bg.aPos);
    gl.vertexAttribPointer(uni.bg.aPos,2,gl.FLOAT,false,0,0);
    gl.uniform1f(uni.bg.time,t);
    gl.uniform1f(uni.bg.stage,sFloat);
    gl.uniform1f(uni.bg.aspect,W/H);
    gl.uniform2f(uni.bg.mouse,(M.x+0.5)*(W/H),1-(M.y+0.5));
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);

    /* particles */
    gl.useProgram(ptProg);
    const bind=(loc,buf,size)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);};
    bind(uni.pt.pA,bufs.A,3); bind(uni.pt.pB,bufs.B,3); bind(uni.pt.pC,bufs.C,3); bind(uni.pt.pD,bufs.D,3);
    bind(uni.pt.seed,bufs.seed,2);

    const proj=perspective(0.9,W/H,0.1,100);
    const camA = t*0.05 + p*1.4 + M.x*0.5;          /* slow orbit, scroll advances it, mouse nudges */
    const camY = 1.2 - M.y*1.6 + Math.sin(p*Math.PI)*0.6;
    const camR = 17 - Math.sin(p*Math.PI)*1.5;
    const view=lookAt(Math.sin(camA)*camR, camY, Math.cos(camA)*camR, 0, -0.4, 0);
    gl.uniformMatrix4fv(uni.pt.proj,false,proj);
    gl.uniformMatrix4fv(uni.pt.view,false,view);
    gl.uniform4f(uni.pt.w,wgt[0],wgt[1],wgt[2],wgt[3]);
    gl.uniform1f(uni.pt.time,t);
    gl.uniform1f(uni.pt.size, DPR*2.1);
    gl.uniform1f(uni.pt.wob, reduceMotion?0:1);
    /* project the cursor loosely into world space on the camera plane */
    gl.uniform3f(uni.pt.m3, M.x*16, -M.y*10, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);             /* additive glow */
    gl.drawArrays(gl.POINTS,0,drawCount);
  }

  /* HUD */
  const stage=Math.min(3,Math.round(sFloat));
  if(stage!==lastStage){
    lastStage=stage;
    if(stageLabel) stageLabel.textContent='state · '+stageNames[stage];
    railStages.forEach((el,i)=>el.classList.toggle('on',i===stage));
  }
  if(railFill) railFill.style.height=(p*100).toFixed(1)+'%';

  /* keep reveals/spy alive even if scroll events are janky under load */
  if((uiTick=(uiTick+1)%12)===0) updateUI();

  /* adaptive quality: if frames run slow, draw fewer particles */
  const dt=tms-lastT; lastT=tms;
  if(dt>0&&dt<500){ avgDt=avgDt*0.95+dt*0.05;
    if(avgDt>46&&drawCount>1800) drawCount=Math.max(1800,(drawCount*0.85)|0);
    else if(avgDt<26&&drawCount<N) drawCount=Math.min(N,(drawCount*1.05)|0);
  }

  if(!reduceMotion) requestAnimationFrame(draw);
}
if (reduceMotion){ S.smooth=S.raw; draw(0); addEventListener('scroll',()=>{S.smooth=S.raw;draw(0)},{passive:true}); }
else requestAnimationFrame(draw);

/* ================= DOM interactions ================= */
/* navbar state + back-to-top */
const nav=document.getElementById('nav'), toTop=document.getElementById('toTop');
addEventListener('scroll',()=>{nav.classList.toggle('scrolled',scrollY>40);toTop.classList.toggle('show',scrollY>700)},{passive:true});
toTop.addEventListener('click',()=>scrollTo({top:0,behavior:reduceMotion?'auto':'smooth'}));

/* mobile menu */
const menuBtn=document.getElementById('menuBtn'), mobileNav=document.getElementById('mobileNav');
menuBtn.addEventListener('click',()=>{const open=mobileNav.classList.toggle('open');menuBtn.setAttribute('aria-expanded',open)});
mobileNav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{mobileNav.classList.remove('open');menuBtn.setAttribute('aria-expanded','false')}));

/* robust anchor navigation with navbar offset */
const NAV_OFFSET=72;
document.querySelectorAll('a[href^="#"]').forEach(a=>{
  a.addEventListener('click',e=>{
    const id=a.getAttribute('href').slice(1);
    const target=document.getElementById(id);
    if(!target) return;
    e.preventDefault();
    const y=id==='top'?0:target.getBoundingClientRect().top+window.scrollY-NAV_OFFSET;
    window.scrollTo({top:Math.max(0,y),behavior:reduceMotion?'auto':'smooth'});
    history.replaceState(null,'','#'+id);
  });
});

/* scroll-spy — computed geometrically (robust under heavy GPU load) */
const spyLinks=[...document.querySelectorAll('.navlinks a[href^="#"]')];
const spySections=spyLinks.map(l=>document.getElementById(l.getAttribute('href').slice(1))).filter(Boolean);
function updateSpy(){
  const mid=scrollY+innerHeight*0.45;
  let active=-1;
  spySections.forEach((s,i)=>{ if(s.offsetTop<=mid) active=i; });
  spyLinks.forEach((l,i)=>l.classList.toggle('active',i===active));
}

/* reveals — driven from the main loop, no IntersectionObserver
   (IO callbacks can starve under software-GL load; rect checks never do) */
let revealQueue=[...document.querySelectorAll('[data-reveal]')];
function updateReveals(){
  if(!revealQueue.length) return;
  const vh=innerHeight*0.92;
  revealQueue=revealQueue.filter(el=>{
    const r=el.getBoundingClientRect();
    if(r.top<vh && r.bottom>0){ el.classList.add('in'); return false; }
    return true;
  });
}
let uiTick=0;
function updateUI(){ updateSpy(); updateReveals(); }
updateUI();
addEventListener('scroll',()=>{ updateUI(); },{passive:true});
/* hero headline */
const display=document.getElementById('display');
requestAnimationFrame(()=>requestAnimationFrame(()=>display.classList.add('in')));

/* ================= GSAP enhancement (if CDN loaded) ================= */
addEventListener('load',()=>{
  if(reduceMotion || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  /* hero parallax out */
  gsap.to('.hero .wrap',{yPercent:-12,opacity:0.25,ease:'none',
    scrollTrigger:{trigger:'.hero',start:'top top',end:'bottom top',scrub:true}});

  /* section headers drift in with slight skew */
  document.querySelectorAll('h2.sec').forEach(h=>{
    gsap.fromTo(h,{y:46,skewY:2.5},{y:0,skewY:0,ease:'power3.out',duration:1.1,
      scrollTrigger:{trigger:h,start:'top 85%'}});
  });

  /* project cards: subtle stagger slide from alternating sides */
  document.querySelectorAll('.pcard').forEach((c,i)=>{
    gsap.from(c,{x:i%2?60:-60,ease:'power3.out',duration:1,
      scrollTrigger:{trigger:c,start:'top 88%'}});
  });

  /* mega mail underline shimmer */
  gsap.fromTo('.mega-mail .underline',{scaleX:0},{scaleX:.35,duration:1.2,ease:'power3.out',
    scrollTrigger:{trigger:'.mega-mail',start:'top 85%'}});
});

/* ================= magical cursor ================= */
const finePointer = matchMedia('(pointer:fine)').matches;
if (finePointer && !reduceMotion){
  document.body.classList.add('cursor-on');
  const cur=document.getElementById('cur'), curDot=document.getElementById('curDot'),
        curGlow=document.getElementById('curGlow');
  const fx=document.getElementById('fx'), fctx=fx.getContext('2d');
  let fw,fh; const sizeFx=()=>{fw=fx.width=innerWidth;fh=fx.height=innerHeight};
  sizeFx(); addEventListener('resize',sizeFx);

  let shown=false;
  function show(){ if(shown)return; shown=true;
    cur.style.opacity=1; curDot.style.opacity=1; curGlow.style.opacity=1; }

  const ring={x:innerWidth/2,y:innerHeight/2,vx:0,vy:0};
  const glow={x:innerWidth/2,y:innerHeight/2};
  let cx=innerWidth/2, cy=innerHeight/2, lx=cx, ly=cy, speed=0;
  addEventListener('mousemove',e=>{cx=e.clientX;cy=e.clientY;show()},{passive:true});

  const sparks=[]; const MAXS=110;
  const sparkCols=['45,212,191','95,208,138','56,189,248','234,241,246'];
  function emit(x,y,n,burst){
    for(let i=0;i<n;i++){
      if(sparks.length>=MAXS) sparks.shift();
      const a=Math.random()*6.2832, sp=burst?(1.4+Math.random()*3.0):(0.2+Math.random()*0.9);
      sparks.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-0.3,
        life:1,decay:0.016+Math.random()*0.02,
        r:burst?(1.6+Math.random()*2.6):(0.7+Math.random()*1.5),
        c:sparkCols[(Math.random()*sparkCols.length)|0]});
    }
  }
  const ripples=[];
  function ripple(x,y){ ripples.push({x,y,r:6,life:1}); }
  addEventListener('pointerdown',e=>{emit(e.clientX,e.clientY,22,true);ripple(e.clientX,e.clientY)});

  const HOV='a,button,.pcard,.arc-step,.skill-cat,.cert';
  document.addEventListener('mouseover',e=>{if(e.target.closest(HOV))cur.classList.add('hov')});
  document.addEventListener('mouseout', e=>{if(e.target.closest(HOV))cur.classList.remove('hov')});

  const magnets=[...document.querySelectorAll('.btn,.nav-cta,#toTop,.brand .mark')];
  magnets.forEach(el=>{
    el.classList.add('magnet');
    let tx=0,ty=0,xx=0,yy=0,raf=null,inside=false;
    const loop=()=>{
      xx+=(tx-xx)*0.18; yy+=(ty-yy)*0.18;
      el.style.transform=`translate(${xx.toFixed(2)}px,${yy.toFixed(2)}px)`;
      if(Math.abs(tx-xx)>0.1||Math.abs(ty-yy)>0.1||inside) raf=requestAnimationFrame(loop);
      else {el.style.transform='';raf=null;}
    };
    el.addEventListener('mousemove',e=>{
      inside=true;
      const r=el.getBoundingClientRect();
      tx=(e.clientX-(r.left+r.width/2))*0.22;
      ty=(e.clientY-(r.top +r.height/2))*0.22;
      if(!raf) raf=requestAnimationFrame(loop);
    });
    el.addEventListener('mouseleave',()=>{inside=false;tx=0;ty=0;if(!raf)raf=requestAnimationFrame(loop)});
  });

  (function fxLoop(){
    const k=0.16, damp=0.72;
    ring.vx=(ring.vx+(cx-ring.x)*k)*damp;
    ring.vy=(ring.vy+(cy-ring.y)*k)*damp;
    ring.x+=ring.vx; ring.y+=ring.vy;
    glow.x+=(cx-glow.x)*0.08; glow.y+=(cy-glow.y)*0.08;
    cur.style.transform=`translate(${ring.x}px,${ring.y}px) translate(-50%,-50%)`;
    curDot.style.transform=`translate(${cx}px,${cy}px) translate(-50%,-50%)`;
    curGlow.style.transform=`translate(${glow.x}px,${glow.y}px) translate(-50%,-50%)`;
    speed=Math.hypot(cx-lx,cy-ly); lx=cx; ly=cy;
    if(speed>2) emit(cx+(Math.random()-0.5)*6, cy+(Math.random()-0.5)*6, Math.min(3,(speed/14)|0)+1, false);
    fctx.clearRect(0,0,fw,fh);
    fctx.globalCompositeOperation='lighter';
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i];
      s.x+=s.vx; s.y+=s.vy; s.vy+=0.015; s.vx*=0.985; s.vy*=0.985;
      s.life-=s.decay;
      if(s.life<=0){sparks.splice(i,1);continue;}
      const a=s.life*s.life;
      const g=fctx.createRadialGradient(s.x,s.y,0,s.x,s.y,s.r*3.2);
      g.addColorStop(0,`rgba(${s.c},${0.85*a})`);
      g.addColorStop(1,`rgba(${s.c},0)`);
      fctx.fillStyle=g;
      fctx.beginPath(); fctx.arc(s.x,s.y,s.r*3.2,0,6.2832); fctx.fill();
    }
    for(let i=ripples.length-1;i>=0;i--){
      const r=ripples[i]; r.r+=4.6; r.life-=0.022;
      if(r.life<=0){ripples.splice(i,1);continue;}
      fctx.strokeStyle=`rgba(45,212,191,${r.life*0.7})`;
      fctx.lineWidth=1.5;
      fctx.beginPath(); fctx.arc(r.x,r.y,r.r,0,6.2832); fctx.stroke();
    }
    requestAnimationFrame(fxLoop);
  })();
}

/* ================= cityscape controller =================
   Opacity rises after the hero (terrain), peaks across the urban-
   sustainability sections (about → projects), then fades as the
   particle field morphs into lattice/helix. */
(function(){
  const cityEl = document.getElementById('cityscape');
  const podEl  = document.getElementById('pod');
  const windowsEl = document.getElementById('windows');
  if(!cityEl) return;

  if (windowsEl){
    const rects = [
      [60,640,80,160],[170,600,60,200],[270,560,100,240],[410,620,70,180],
      [510,580,90,220],[640,610,55,190],[730,540,120,260],[890,600,70,200],
      [990,560,100,240],[1120,620,65,180],[1210,580,90,220],[1330,610,60,190],
      [1420,570,110,230]
    ];
    let html='';
    rects.forEach(([x,y,w,h])=>{
      const cols = Math.max(2, (w/14)|0);
      const rows = Math.max(2, (h/20)|0);
      for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
        if(Math.random()<0.32){
          const xx=x+8+c*((w-16)/(cols-1||1));
          const yy=y+10+r*((h-16)/(rows-1||1));
          const delay=(Math.random()*4).toFixed(2);
          const fill=Math.random()<0.18?'rgba(56,189,248,.9)':'rgba(216,185,104,.9)';
          html += `<circle cx="${xx.toFixed(1)}" cy="${yy.toFixed(1)}" r="1.2" fill="${fill}" style="animation-delay:${delay}s"/>`;
        }
      }
    });
    windowsEl.innerHTML = html;
  }

  function tick(){
    const max=document.documentElement.scrollHeight-innerHeight;
    const p = max>0 ? Math.min(1,Math.max(0,scrollY/max)) : 0;
    /* envelope: 0 at top → peak ~0.5 → 0 by helix */
    const env = Math.sin(Math.min(1,Math.max(0,(p-0.04)/0.7))*Math.PI);
    cityEl.style.setProperty('--city-opacity', (Math.max(0,env)*0.92).toFixed(3));
    const sy = p * 80;
    cityEl.style.setProperty('--city-shift-far',  (sy*0.3).toFixed(1)+'px');
    cityEl.style.setProperty('--city-shift-mid',  (sy*0.55).toFixed(1)+'px');
    cityEl.style.setProperty('--city-shift-near', (sy*0.85).toFixed(1)+'px');
    /* transit pod glides along the track */
    const podT = ((performance.now()/9500) + p*0.4) % 1;
    const px = -40 + podT * 1680;
    const t = podT;
    const py = (1-t)*(1-t)*800 + 2*(1-t)*t*772 + t*t*790;
    if(podEl) podEl.setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
    requestAnimationFrame(tick);
  }
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){
    cityEl.style.setProperty('--city-opacity','0.45');
  } else {
    requestAnimationFrame(tick);
  }
})();
})();
