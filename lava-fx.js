// Volcano Village — lava flow + ember fx (render-only, Canvas 2D, pixel art).
// Classic script (no modules): defines window.LavaFX. Reads sim state through
// the api handed to init(); never writes sim state, never touches sim RNG.
// Draws into the 320x180 back buffer: 1px palette rects + Bayer-4x4 halo only —
// no alpha, no arcs, no gradients (PLAN-PIXEL-ART.md).
// R10c: fixed typed-array pools, no closures/arrays/strings per frame.
(function(){
'use strict';
const CAP=256;                       // ember pool cap
const eT=new Float32Array(CAP).fill(-1e9), eX=new Float32Array(CAP), eY=new Float32Array(CAP);
const eVX=new Float32Array(CAP), eVY=new Float32Array(CAP), eL=new Float32Array(CAP), eR=new Float32Array(CAP);
let eNext=0, seed=7, lastTick=-1, lastErupt=-2, A=null;
const G=0.9;                         // world px/tick² ember gravity
const PX=4;                          // world px per back-buffer px
// palette (PLAN-PIXEL-ART): heat ramp h y M m C c, then cooled rock R r
const h='#fff6c8', y='#ffd23f', M='#ff8a1e', m='#e2481c', C='#a3201c', c='#5a0e14';
const R='#4a3a3c', r='#2b2228';
const EMB=[h,y,M,m,C,c];
const BAND_HOT=[h,y,M], BAND_WARM=[y,M,m];
const BAYER=new Uint8Array([0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]);
function bay(x,yy){ return BAYER[((yy&3)<<2)|(x&3)]; }
function rnd(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
function hash(n){ n=Math.imul(n^61^(n>>>16),9); n^=n>>>4; n=Math.imul(n,0x27d4eb2d); return ((n^(n>>>15))>>>0)/4294967296; }
function spawn(t,x,yy,vx,vy,life,rad){
  const j=eNext; eNext=(eNext+1)%CAP;
  eT[j]=t; eX[j]=x; eY[j]=yy; eVX[j]=vx; eVY[j]=vy; eL[j]=life; eR[j]=rad;
}
function clear(){ eT.fill(-1e9); eNext=0; seed=7; lastTick=-1; lastErupt=-2; }
function init(api){ A=api; clear(); }

// advance spawners one sim tick at a time (catch-up, capped) — tick-hashed
function spawnTick(t){
  const sim=A.sim, vx0=A.colX(A.VENT)+A.COL_W/2, vy0=A.groundY(A.VENT)-14;
  if(sim.lastErupt===t&&lastErupt!==t){            // fresh ERUPT press: burst
    lastErupt=t;
    for(let k=0;k<28;k++) spawn(t,vx0+(rnd()-0.5)*14,vy0,(rnd()-0.5)*16,-(9+rnd()*10),16+rnd()*10,2+rnd()*3);
  }
  if(sim.windowTicks>0){                          // steady fountain while erupting
    for(let k=0;k<3;k++) spawn(t,vx0+(rnd()-0.5)*16,vy0,(rnd()-0.5)*9,-(6+rnd()*7),12+rnd()*8,1.5+rnd()*2);
  }
  const br=A.branches;
  for(let bi=0;bi<br.length;bi++){                // spit from hot leading edges
    const b=br[bi]; if(!b.active||b.front<1) continue;
    const cc=b.route[b.front-1]; if(A.heat[cc]<0.5) continue;
    const dir=bi===0?1:-1;
    if(rnd()<0.6) spawn(t,A.colX(cc)+A.COL_W/2+dir*8,A.groundY(cc)-8,dir*(1+rnd()*3)+(rnd()-0.5)*2,-(3+rnd()*5),9+rnd()*7,1.2+rnd()*1.6);
  }
}
function update(){
  const tick=A.sim.tick;
  if(tick<lastTick) clear();                      // reset() happened
  if(lastTick<0) lastTick=tick-1;
  let from=lastTick+1; if(tick-from>30) from=tick-30;
  for(let t=from;t<=tick;t++) spawnTick(t);
  lastTick=tick;
}
function live(ft){
  if(ft===undefined) ft=A.sim.tick;
  let n=0; for(let j=0;j<CAP;j++){ const t=ft-eT[j]; if(t>=0&&t<eL[j]) n++; } return n;
}

function px(ctx,x,yy,col){ ctx.fillStyle=col; ctx.fillRect(x,yy,1,1); }
// dithered halo above a surface pixel: 4 px falloff, C near, c far
function halo(ctx,x,g,strength){
  for(let d=1;d<=4;d++){
    const yy=g-2-d, lim=(14-d*3)*strength;
    if(bay(x,yy)<lim) px(ctx,x,yy,d>2?c:C);
  }
}

// molten flow: per back-buffer column, follows the per-pixel ground line A.gy
function drawLava(ctx,ft){
  const heat=A.heat, rocked=A.rocked, RH=A.ROCK_HEAT, sim=A.sim, gy=A.gy, VX=A.VENT*5+2;
  const ph=((ft*0.75)|0)%3;                       // 3-frame molten cycle, ~7.5 fps
  // pass 1: halo behind the hot flow
  for(let cc=sim.minRock;cc<=sim.maxRock;cc++){
    if(!rocked[cc]) continue;
    const hv=heat[cc]; if(hv<=0.4) continue;
    const s=(hv-0.4)/0.6;
    for(let x=cc*5;x<cc*5+5;x++) halo(ctx,x,gy[x],s);
  }
  // pass 2: body
  for(let cc=sim.minRock;cc<=sim.maxRock;cc++){
    if(!rocked[cc]) continue;
    const hv=heat[cc]; if(hv<=RH) continue;
    for(let x=cc*5;x<cc*5+5;x++){
      const g=gy[x];
      if(hv>0.55){
        const k=x>=VX?x-VX:VX-x, b=(((k>>2)-ph)%3+3)%3;
        ctx.fillStyle=C; ctx.fillRect(x,g-2,1,4);
        ctx.fillStyle=m; ctx.fillRect(x,g-1,1,2);
        ctx.fillStyle=hv>0.85?BAND_HOT[b]:BAND_WARM[b]; ctx.fillRect(x,g-1,1,1);
        if(((k+(ft>>3))%7)===0) px(ctx,x,g-2,c);  // crust flecks drift on the edge
      }else{
        const k=(hv-RH)/(0.55-RH);                  // 1 just crusted -> 0 rock
        const body=k>0.66?C:k>0.33?c:r, crack=k>0.66?m:k>0.33?C:c;
        ctx.fillStyle=k>0.33?c:r; ctx.fillRect(x,g-2,1,1);
        ctx.fillStyle=body; ctx.fillRect(x,g-1,1,3);
        if(hash(x*7+1)<0.3) px(ctx,x,g-1+((hash(x*13)*2)|0),crack);
      }
    }
  }
  // leading-edge tongue per branch
  const br=A.branches;
  for(let bi=0;bi<br.length;bi++){
    const b=br[bi]; if(!b.active||b.front<1) continue;
    const cc=b.route[b.front-1]; if(heat[cc]<0.5) continue;
    const dir=bi===0?1:-1, ext=1+((b.timer/b.period)*4|0), hot=((ft*0.5)|0)&1;
    const x0=dir>0?cc*5+5:cc*5-1;
    for(let i=0;i<ext;i++){
      const x=x0+dir*i; if(x<0||x>=320) break;
      const g=gy[x];
      halo(ctx,x,g,1);
      ctx.fillStyle=i===ext-1?M:y; ctx.fillRect(x,g-2,1,3);
      if(i<ext-1) px(ctx,x,g-1,hot?h:y);
    }
  }
  // pooling against walls: grows with pool time, core pulses
  const ws=A.WALL_SLOTS;
  for(let i=0;i<ws.length;i++){
    const cc=ws[i], p=A.wpool[cc]; if(p<=0) continue;
    const len=3+((p>30?30:p)/30*9|0), xw=cc*5+2-A.WALL_HALF, hot=((ft*0.5)|0)&1;
    for(let j=1;j<=len;j++){
      const x=xw-j; if(x<0) break;
      const g=gy[x];
      halo(ctx,x,g,1);
      ctx.fillStyle=C; ctx.fillRect(x,g-3,1,5);
      ctx.fillStyle=M; ctx.fillRect(x,g-2,1,3);
      if(j<len-1) px(ctx,x,g-1,j<len*0.5?(hot?h:y):y);
    }
  }
}
function drawEmbers(ctx,ft){
  for(let j=0;j<CAP;j++){
    const t=ft-eT[j], L=eL[j];
    if(t<0||t>=L) continue;
    const u=t/L;
    const x=((eX[j]+eVX[j]*t)/PX)|0, yy=((eY[j]+eVY[j]*t+0.5*G*t*t)/PX)|0;
    if(x<0||x>=320||yy<0||yy>=180) continue;
    const s=u<0.4?2:1;
    ctx.fillStyle=EMB[(u*6)|0]; ctx.fillRect(x,yy,s,s);
  }
}
window.LavaFX={CAP,init,update,drawLava,drawEmbers,live,clear};
})();
