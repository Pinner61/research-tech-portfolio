/* nav scroll state + back to top */
const nav=document.getElementById('nav'),toTop=document.getElementById('toTop');
addEventListener('scroll',()=>{const y=scrollY;nav.classList.toggle('scrolled',y>40);toTop.classList.toggle('show',y>700)},{passive:true});
toTop.addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));

/* mobile menu */
const menuBtn=document.getElementById('menuBtn'),mobileNav=document.getElementById('mobileNav');
menuBtn.addEventListener('click',()=>{const open=mobileNav.classList.toggle('open');menuBtn.setAttribute('aria-expanded',open)});
mobileNav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{mobileNav.classList.remove('open');menuBtn.setAttribute('aria-expanded','false')}));

/* robust in-page navigation: JS-driven smooth scroll with navbar offset */
const NAV_OFFSET=70;
const reduceMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
document.querySelectorAll('a[href^="#"]').forEach(a=>{
  a.addEventListener('click',e=>{
    const id=a.getAttribute('href').slice(1);
    const target=id?document.getElementById(id):null;
    if(!target&&id!=='top')return;            // let browser handle unknown
    e.preventDefault();
    const y=id==='top'?0:target.getBoundingClientRect().top+window.scrollY-NAV_OFFSET;
    window.scrollTo({top:Math.max(0,y),behavior:reduceMotion?'auto':'smooth'});
    history.replaceState(null,'','#'+id);
  });
});

/* scroll-spy: highlight the nav link of the section in view */
const spyLinks=[...document.querySelectorAll('.navlinks a[href^="#"]')];
const spyMap={};
spyLinks.forEach(l=>{const id=l.getAttribute('href').slice(1);const s=document.getElementById(id);if(s)spyMap[id]=l});
const spy=new IntersectionObserver(es=>{
  es.forEach(e=>{
    if(e.isIntersecting){
      spyLinks.forEach(l=>l.classList.remove('active'));
      const l=spyMap[e.target.id];if(l)l.classList.add('active');
    }
  });
},{rootMargin:'-40% 0px -55% 0px'});
Object.keys(spyMap).forEach(id=>spy.observe(document.getElementById(id)));

/* reveal */
const io=new IntersectionObserver((es)=>{es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));

/* cursor orb */
const orb=document.getElementById('orb');
let ox=innerWidth/2,oy=innerHeight/2,tx=ox,ty=oy;
addEventListener('mousemove',e=>{tx=e.clientX;ty=e.clientY});
document.querySelectorAll('a,button,.proj,.focus-card,.skill-cat,.cert').forEach(el=>{
  el.addEventListener('mouseenter',()=>{orb.style.width='44px';orb.style.height='44px'});
  el.addEventListener('mouseleave',()=>{orb.style.width='26px';orb.style.height='26px'});
});

/* ---- plate crossfade by scroll phase + parallax ---- */
const pHero=document.getElementById('plate-hero'),pRes=document.getElementById('plate-research'),pCon=document.getElementById('plate-contact');
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
let prog=0;
function updProg(){const max=document.body.scrollHeight-innerHeight;prog=max>0?Math.min(1,scrollY/max):0}
function plateOpacities(){
  // hero strong early, research mid, contact late
  const h=Math.max(0,1-prog/0.34);
  const r=Math.max(0,1-Math.abs(prog-0.5)/0.32);
  const c=Math.max(0,(prog-0.6)/0.4);
  pHero.style.opacity=(0.5*h).toFixed(3);
  pRes.style.opacity=(0.42*r).toFixed(3);
  pCon.style.opacity=(0.5*Math.min(1,c)).toFixed(3);
}
updProg();plateOpacities();
addEventListener('scroll',()=>{updProg();plateOpacities();},{passive:true});

/* ---- upgraded canvas: terrain -> lattice, glow pass, parallax ---- */
const cv=document.getElementById('bg'),ctx=cv.getContext('2d');
let W,H,DPR;
function size(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}
size();addEventListener('resize',size);
const C={teal:'45,212,191',green:'95,208,138',cyan:'56,189,248',gold:'216,185,104'};
let mx=0,my=0,mtx=0,mty=0;
addEventListener('mousemove',e=>{mtx=(e.clientX/innerWidth-.5);mty=(e.clientY/innerHeight-.5)});
const N=Math.min(42,Math.round(innerWidth/28));
const nodes=[];for(let i=0;i<N;i++)nodes.push({x:Math.random(),y:Math.random(),vx:(Math.random()-.5)*.00016,vy:(Math.random()-.5)*.00016,r:1.2+Math.random()*1.8,c:Math.random()<.5?C.teal:(Math.random()<.5?C.green:C.cyan)});
function ease(t){return t*t*(3-2*t)}
let tms=0;
function frame(ts){
  tms=ts*0.001;
  mx+=(mtx-mx)*.06;my+=(mty-my)*.06;
  ox+=(tx-ox)*.16;oy+=(ty-oy)*.16;orb.style.transform=`translate(${ox}px,${oy}px) translate(-50%,-50%)`;
  // parallax the plates subtly with the mouse
  const dpx=mx*22,dpy=my*22;
  pHero.style.transform=`translate(${dpx}px,${dpy}px)`;
  pRes.style.transform=`translate(${dpx*0.7}px,${dpy*0.7}px)`;
  pCon.style.transform=`translate(${dpx*1.2}px,${dpy*1.2}px)`;

  ctx.clearRect(0,0,W,H);
  ctx.globalCompositeOperation='lighter';
  const urban=1-ease(Math.min(1,Math.max(0,(prog-0.15)/0.45)));
  const molec=ease(Math.min(1,Math.max(0,(prog-0.35)/0.5)));
  const px=mx*30,py=my*30;

  ctx.lineWidth=1;
  for(let gy=0;gy<7;gy++){
    const yy=H*(0.2+gy*0.11)+py*0.4;
    ctx.beginPath();
    for(let x=0;x<=W;x+=14){const wv=Math.sin(x*0.006+gy*0.7+tms*0.22)*(9+gy*2)+Math.sin(x*0.013+tms*0.36)*5;const y=yy+wv;x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}
    ctx.strokeStyle=`rgba(${C.teal},${(0.04+0.06*urban)*(1-gy*0.07)})`;ctx.stroke();
  }
  // floating data points
  for(let i=0;i<26;i++){
    const x=((i*97+tms*9)%W),y=H*(0.18+(i%7)*0.09)+Math.sin(tms*0.6+i)*8+py;
    const a=(0.3+0.5*Math.abs(Math.sin(tms*0.8+i)))*0.5*urban;
    ctx.fillStyle=`rgba(${i%2?C.cyan:C.teal},${a})`;ctx.beginPath();ctx.arc(x,y,1.4,0,6.28);ctx.fill();
  }
  // molecular lattice
  if(molec>0.02){
    const pts=nodes.map(n=>{n.x+=n.vx;n.y+=n.vy;if(n.x<0||n.x>1)n.vx*=-1;if(n.y<0||n.y>1)n.vy*=-1;return{x:n.x*W+px*1.6,y:n.y*H+py*1.6,r:n.r,c:n.c}});
    for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const dx=pts[i].x-pts[j].x,dy=pts[i].y-pts[j].y,dd=Math.hypot(dx,dy);if(dd<150){ctx.strokeStyle=`rgba(${C.teal},${(1-dd/150)*0.3*molec})`;ctx.lineWidth=0.7;ctx.beginPath();ctx.moveTo(pts[i].x,pts[i].y);ctx.lineTo(pts[j].x,pts[j].y);ctx.stroke();}}
    pts.forEach(p=>{ctx.fillStyle=`rgba(${p.c},${0.8*molec})`;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.28);ctx.fill();ctx.fillStyle=`rgba(${p.c},${0.1*molec})`;ctx.beginPath();ctx.arc(p.x,p.y,p.r*3.4,0,6.28);ctx.fill();});
    const hx=W*0.86+px*2;ctx.lineWidth=1.2;
    for(let s=0;s<2;s++){ctx.strokeStyle=`rgba(${s?C.green:C.cyan},${0.26*molec})`;ctx.beginPath();for(let y=0;y<=H;y+=8){const x=hx+Math.sin(y*0.018+tms*0.7+s*Math.PI)*44;y===0?ctx.moveTo(x,y):ctx.lineTo(x,y);}ctx.stroke();}
    ctx.strokeStyle=`rgba(${C.teal},${0.16*molec})`;
    for(let y=0;y<=H;y+=26){const x1=hx+Math.sin(y*0.018+tms*0.7)*44,x2=hx+Math.sin(y*0.018+tms*0.7+Math.PI)*44;ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();}
  }
  ctx.globalCompositeOperation='source-over';
  const g=ctx.createRadialGradient(ox,oy,0,ox,oy,170);
  g.addColorStop(0,`rgba(${C.teal},0.045)`);g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  if(!reduce)requestAnimationFrame(frame);
}
if(reduce){prog=0.4;updProg();plateOpacities();frame(0);}else{requestAnimationFrame(frame);}
