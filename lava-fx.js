// Volcano Village — procedural lava flow + ember fx (render-only, Canvas 2D).
// Classic script (no modules): defines window.LavaFX. Reads sim state through
// the api handed to init(); never writes sim state, never touches sim RNG.
// R10c: fixed typed-array pools, no gradients, no closures/arrays per frame.
(function(){
'use strict';
const CAP=256;                       // ember pool cap
const eT=new Float32Array(CAP).fill(-1e9), eX=new Float32Array(CAP), eY=new Float32Array(CAP);
const eVX=new Float32Array(CAP), eVY=new Float32Array(CAP), eL=new Float32Array(CAP), eR=new Float32Array(CAP);
let eNext=0, seed=7, lastTick=-1, lastErupt=-2, A=null;
const G=0.9;                         // px/tick² ember gravity
const EMB=['#FFF6C8','#FFD23F','#FF9A2E','#FF6A10','#C43E00','#7A2A00'];
const MOLT='#FF7A1A', MOLT_H='#FFD23F', MOLT_W='#FFF2B0', DEEP='#C43E00', CRUST='#3E2A22', CRUST2='#2A1D18';
const CRACK='#FF8A1E';
function rnd(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
function hash(n){ n=Math.imul(n^61^(n>>>16),9); n^=n>>>4; n=Math.imul(n,0x27d4eb2d); return ((n^(n>>>15))>>>0)/4294967296; }
function spawn(t,x,y,vx,vy,life,r){
  const j=eNext; eNext=(eNext+1)%CAP;
  eT[j]=t; eX[j]=x; eY[j]=y; eVX[j]=vx; eVY[j]=vy; eL[j]=life; eR[j]=r;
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
    const c=b.route[b.front-1]; if(A.heat[c]<0.5) continue;
    const dir=bi===0?1:-1;
    if(rnd()<0.6) spawn(t,A.colX(c)+A.COL_W/2+dir*8,A.groundY(c)-8,dir*(1+rnd()*3)+(rnd()-0.5)*2,-(3+rnd()*5),9+rnd()*7,1.2+rnd()*1.6);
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

// molten flow: scrolling bands moving away from the vent, crust with cracks
function drawLava(ctx,ft){
  const heat=A.heat, rocked=A.rocked, CW=A.COL_W, RH=A.ROCK_HEAT, sim=A.sim;
  for(let c=sim.minRock;c<=sim.maxRock;c++){
    if(!rocked[c]) continue;
    const h=heat[c]; if(h<=RH) continue;
    const x=A.colX(c), gy=A.groundY(c), dir=c>=A.VENT?1:-1;
    const ph=(((c-A.VENT)*dir*CW-ft*6)%30+30)%30;  // band phase, scrolls downslope
    if(h>0.55){
      ctx.fillStyle=DEEP; ctx.fillRect(x,gy-10,CW,12);
      ctx.fillStyle=MOLT; ctx.fillRect(x,gy-9,CW,9);
      ctx.fillStyle=MOLT_H;
      for(let k=-30;k<CW+30;k+=30){                // flowing bright bands
        let bx=dir>0?x+k+ph:x+CW-k-ph-8; let bw=8;
        if(bx<x){ bw-=x-bx; bx=x; } if(bx+bw>x+CW) bw=x+CW-bx;
        if(bw>0) ctx.fillRect(bx,gy-7+((k/30)&1)*2,bw,3);
      }
      if(h>0.85){ ctx.globalAlpha=0.5+0.5*Math.sin(ft*0.9+c); ctx.fillStyle=MOLT_W; ctx.fillRect(x+6,gy-8,4,2); ctx.globalAlpha=1; }
    }else{
      const k=(h-RH)/(0.55-RH);                     // 1 just crusted -> 0 rock
      ctx.fillStyle=k>0.5?CRUST:CRUST2; ctx.fillRect(x,gy-8,CW,10);
      ctx.globalAlpha=0.25+0.75*k; ctx.fillStyle=CRACK;
      const a=hash(c*7+1), b=hash(c*7+2);           // fixed per-cell crack layout
      ctx.fillRect(x+2+a*10,gy-8,2,10);
      ctx.fillRect(x,gy-4+b*3,4+a*8,2);
      ctx.fillRect(x+10+b*6,gy-6,CW-12-b*6,2);
      ctx.globalAlpha=1;
    }
    if(h>0.4){                                      // heat glow above surface
      ctx.globalAlpha=(h-0.4)*0.35; ctx.fillStyle=MOLT;
      ctx.fillRect(x-2,gy-16,CW+4,6); ctx.globalAlpha=1;
    }
  }
  // leading-edge tongue per branch
  const br=A.branches;
  for(let bi=0;bi<br.length;bi++){
    const b=br[bi]; if(!b.active||b.front<1) continue;
    const c=b.route[b.front-1]; if(heat[c]<0.5) continue;
    const dir=bi===0?1:-1, prog=b.timer/b.period;  // creeps toward the next column
    const gy=A.groundY(c), tx=A.colX(c)+A.COL_W/2+dir*(6+prog*12), ty=gy-4;
    const pulse=0.75+0.25*Math.sin(ft*1.3+bi);
    ctx.globalAlpha=0.35*pulse; ctx.fillStyle=MOLT_H;
    ctx.beginPath(); ctx.arc(tx,ty,20,0,7); ctx.fill();
    ctx.globalAlpha=1; ctx.fillStyle=MOLT;
    ctx.beginPath(); ctx.arc(tx,ty,9,0,7); ctx.fill();
    ctx.fillStyle=MOLT_W;
    ctx.beginPath(); ctx.arc(tx+dir*2,ty-1,5*pulse,0,7); ctx.fill();
  }
  // pooling glow against walls
  const ws=A.WALL_SLOTS;
  for(let i=0;i<ws.length;i++){
    const c=ws[i]; if(A.wpool[c]<=0) continue;
    const gy=A.groundY(c), p=0.7+0.3*Math.sin(ft*1.1+i);
    ctx.globalAlpha=0.45*p; ctx.fillStyle=MOLT_H;
    ctx.beginPath(); ctx.arc(A.colX(c)-4,gy-6,26,0,7); ctx.fill();
    ctx.globalAlpha=1; ctx.fillStyle=MOLT;
    ctx.fillRect(A.colX(c)-18,gy-10,18,10);
    ctx.fillStyle=MOLT_W; ctx.fillRect(A.colX(c)-14,gy-8,10,3);
  }
}
function drawEmbers(ctx,ft){
  for(let j=0;j<CAP;j++){
    const t=ft-eT[j], L=eL[j];
    if(t<0||t>=L) continue;
    const x=eX[j]+eVX[j]*t, y=eY[j]+eVY[j]*t+0.5*G*t*t, u=t/L, r=eR[j]*(1-u*0.5);
    ctx.globalAlpha=(1-u)*0.35; ctx.fillStyle=EMB[2];
    ctx.beginPath(); ctx.arc(x,y,r*2.4,0,7); ctx.fill();
    ctx.globalAlpha=1-u*0.6; ctx.fillStyle=EMB[(u*5)|0];
    ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill();
  }
  ctx.globalAlpha=1;
}
window.LavaFX={CAP,init,update,drawLava,drawEmbers,live,clear};
})();
