const $=i=>document.getElementById(i);
const view=$("view"),vx=view.getContext("2d"),loupe=$("loupe"),lx=loupe.getContext("2d");
const TOOLS=[["扁筆",14],["圓筆",9],["細筆",3],["刮刀",18]];
const RANKS=[[0,"","","#aaa"],[60,"D","打底中","#b9b4a8"],[160,"C","有點意思","#8fd0a0"],[300,"B","筆觸漸顯","#7fc4ff"],[460,"A","阿爾勒之風","#c9a0ff"],[640,"S","星夜級","#ffd451"],[820,"SS","向日葵盛放","#ff9b3d"],[1000,"SSS","梵谷附身！","#ff5340"]];
const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=src});
let S={lv:0,best:{}};
let L,base,layer,layx,PW,PH,P,rec,undo=[],target,theta,coh,strokes=[],tool=0,color="#d9a066",picking=false,Z=0,lc={x:0,y:0},stroke=null,gauge=0,combo=0,maxG=0,cover,lastColor="",ready=false;
const save=()=>{try{localStorage.setItem("ear-atelier-4",JSON.stringify(S))}catch(e){}};
const cnv=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hex=a=>"#"+a.map(v=>Math.max(0,Math.min(255,v|0)).toString(16).padStart(2,"0")).join("");
const noise=(x,y)=>{const s=Math.sin(x*12.9898+y*78.233)*43758.5453;return s-Math.floor(s)};
const inQ=(x,y)=>((x-L.cx)/L.rx)**2+((y-L.cy)/L.ry)**2;

async function open_(n){
  ready=false;S.lv=n;ai?.abort();save();L=LEVELS[n];
  const [img,t]=await Promise.all([load(L.img),load(L.t)]);
  base=cnv(L.W,L.H);const b=base.getContext("2d");b.drawImage(img,0,0);
  if(!L.band)lacuna(b);
  view.width=L.W;view.height=L.H;vx.drawImage(base,0,0);
  PW=L.W;PH=L.H;
  layer=cnv(PW,PH);layx=layer.getContext("2d");
  P={c:new Float32Array(PW*PH*3),a:new Float32Array(PW*PH),h:new Float32Array(PW*PH),b:b.getImageData(0,0,PW,PH).data};
  const tc=cnv(L.ts,L.ts),tx=tc.getContext("2d");tx.drawImage(t,0,0);target=tx.getImageData(0,0,L.ts,L.ts).data;
  field();
  undo=[];rec=null;strokes=[];gauge=maxG=combo=0;cover=new Set();setLoupe(0);picking=false;
  palette();tools();drawBoard();PK.reset();
  $("info").textContent=`第 ${n+1} / ${LEVELS.length} 關　${L.when}・${L.where}${L.band?"　在繃帶上畫出耳朵":""}`;
  
  [...$("dots").children].forEach((d,i)=>d.className=i==n?"on":"");
  const r=$("refc");r.width=r.height=L.ts;r.getContext("2d").drawImage(tc,0,0);
  $("refn").textContent=L.band?"參考：1889 年 9 月自畫像的耳朵":"修復檔案照：原本的耳朵";
  $("result").hidden=true;ready=true;composite(0,0,PW,PH);hud();
}
function lacuna(b){
  b.save();b.beginPath();
  for(let i=0;i<=60;i++){const a=i/60*Math.PI*2,k=1.06+noise(i%60,3)*.14;b[i?"lineTo":"moveTo"](L.cx+Math.cos(a)*L.rx*k,L.cy+Math.sin(a)*L.ry*k)}
  b.closePath();b.fillStyle="#cdbb94";b.fill();b.clip();
  for(let y=L.cy-L.ry*1.3;y<L.cy+L.ry*1.3;y+=3)for(let x=L.cx-L.rx*1.3;x<L.cx+L.rx*1.3;x+=3){b.fillStyle=noise(x,y)>.5?"#fff3":"#5a432022";b.fillRect(x,y,2,2)}
  b.restore();
}
// 由目標耳朵算出每一點的筆勢方向（結構張量）
function field(){
  const s=L.ts,g=new Float32Array(s*s);for(let i=0;i<s*s;i++)g[i]=.3*target[i*4]+.59*target[i*4+1]+.11*target[i*4+2];
  const st=4,m=Math.ceil(s/st);theta=new Float32Array(m*m);coh=new Float32Array(m*m);
  const R=Math.max(5,Math.round(L.ry*.1));
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){
    let xx=0,yy=0,xy=0;
    for(let y=Math.max(1,j*st-R);y<Math.min(s-1,j*st+R);y+=2)for(let x=Math.max(1,i*st-R);x<Math.min(s-1,i*st+R);x+=2){
      const gx=g[y*s+x+1]-g[y*s+x-1],gy=g[(y+1)*s+x]-g[(y-1)*s+x];xx+=gx*gx;yy+=gy*gy;xy+=gx*gy;
    }
    theta[j*m+i]=.5*Math.atan2(2*xy,xx-yy)+Math.PI/2;coh[j*m+i]=Math.hypot(xx-yy,2*xy)/(xx+yy+1e-6);
  }
}
const tAt=(x,y)=>{const i=Math.max(0,Math.min(L.ts-1,x-L.tx|0)),j=Math.max(0,Math.min(L.ts-1,y-L.ty|0));return [i,j,(j*L.ts+i)*4]};
function composite(x0,y0,x1,y1){
  x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(PW,Math.ceil(x1));y1=Math.min(PH,Math.ceil(y1));
  const w=x1-x0,h=y1-y0;if(w<=0||h<=0)return;
  const out=layx.createImageData(w,h),d=out.data,H=P.h;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=y*PW+x,o=((y-y0)*w+x-x0)*4,a=P.a[i];
    const dh=(x>0?H[i-1]:0)-(x<PW-1?H[i+1]:0)+(y>0?H[i-PW]:0)-(y<PH-1?H[i+PW]:0);
    const li=1+Math.max(-.35,Math.min(.35,-dh*.16)),sp=Math.max(0,-dh-1)*14;
    for(let k=0;k<3;k++)d[o+k]=P.b[i*4+k]*(1-a)+Math.min(255,P.c[i*3+k]*li+sp)*a;
    d[o+3]=255;
  }
  layx.putImageData(out,x0,y0);
  vx.drawImage(layer,x0,y0,w,h,x0,y0,w,h);
  lens();
}
// 復原只備份被畫到的小方塊，整張畫才不會吃光記憶體
const T=64;
function keep(x0,y0,x1,y1){
  if(!rec)return;
  for(let ty=Math.max(0,y0/T|0);ty<=Math.min(PH-1,y1)/T|0;ty++)for(let tx=Math.max(0,x0/T|0);tx<=Math.min(PW-1,x1)/T|0;tx++){
    const key=ty*1000+tx;if(rec.t.has(key))continue;
    const rows=[];for(let y=ty*T;y<Math.min(PH,ty*T+T);y++){const a=y*PW+tx*T,b=y*PW+Math.min(PW,tx*T+T);rows.push([a,P.c.slice(a*3,b*3),P.a.slice(a,b),P.h.slice(a,b)])}
    rec.t.set(key,rows);
  }
}
function record(){rec={t:new Map(),n:strokes.length};undo.push(rec);if(undo.length>30)undo.shift()}
function stamp(x,y,r,c,al,thick,scrape){
  keep(x-r,y-r,x+r+1,y+r+1);
  for(let j=Math.max(0,y-r|0);j<=Math.min(PH-1,y+r+1|0);j++)for(let i=Math.max(0,x-r|0);i<=Math.min(PW-1,x+r+1|0);i++){
    const f=Math.min(1,r+.5-Math.hypot(i-x,j-y));if(f<=0)continue;
    const p=j*PW+i;
    if(scrape){P.a[p]*=1-.35*f;P.h[p]*=1-.4*f;continue}
    const a=al*f,old=P.a[p],na=a+old*(1-a);
    for(let k=0;k<3;k++)P.c[p*3+k]=(c[k]*a+P.c[p*3+k]*old*(1-a))/na;
    P.a[p]=na;P.h[p]+=(thick-P.h[p])*a*.5;
  }
}
function paintTo(q){
  const s=stroke,p=s.last,dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d<.7)return;
  const ux=dx/d,uy=dy/d,w=s.w,nb=s.br.length,step=Math.max(.8,Math.min(w/14,Math.max(.6,w/nb*.68)*1.2));
  for(let t=0;t<d;t+=step){
    const x=p.x+ux*t,y=p.y+uy*t,load=Math.max(.12,1-(s.len+t)/(w*26));
    for(const b of s.br){
      const off=b.o*w,e=s.tool==3?0:b.e,bx=x-uy*off+ux*e+(Math.random()-.5),by=y+ux*off+uy*e+(Math.random()-.5),r=Math.max(.6,w/nb*.68);
      if(s.tool==3){stamp(bx,by,r,null,0,0,true);continue}
      if(noise(bx|0,by|0)>Math.min(.93,load*1.5))continue;
      const i=(by|0)*PW+(bx|0);
      if(P.a[i]>.5)for(let k=0;k<3;k++)b.c[k]+=(P.c[i*3+k]-b.c[k])*.012;
      stamp(bx,by,r,b.c,.75*load+.15,b.t*load*(s.tool==2?2:4),false);
    }
  }
  const pad=w/2+4;
  composite(Math.min(p.x,q.x)-pad,Math.min(p.y,q.y)-pad,Math.max(p.x,q.x)+pad,Math.max(p.y,q.y)+pad);
  s.len+=d;s.pts.push(q);s.last=q;
}
function begin(q,scale){
  const w=+$("size").value/scale,c=rgb(color),n=Math.max(3,Math.min(56,Math.round(w/(w>60?3:1.6))));
  record();
  const br=Array.from({length:n},(_,i)=>{let o=(i+.5)/n-.5;if(tool==1)o*=.8;const j=(Math.random()-.5)*34;return{o:o+(Math.random()-.5)/n,e:(Math.random()-.5)*w*.55,c:c.map(v=>v+j*1.3+(Math.random()-.5)*14),t:(tool==1?1-Math.abs(o):.2+Math.random()*1.1)}});
  stroke={br,w,tool,color,pts:[q],last:q,len:0};
}
function judge(){
  const s=stroke;stroke=null;if(!s||s.tool==3)return;
  if(s.pts.length<2){$("say").textContent="拖出一筆，不只點一下";return}
  $("say").textContent="";
  const tc=rgb(s.color),m=Math.ceil(L.ts/4);let col=0,dir=0,dw=0,n=0,fresh=0,inside=0;
  for(let i=1;i<s.pts.length;i++){
    const a=s.pts[i-1],b=s.pts[i],x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=Math.hypot(b.x-a.x,b.y-a.y);
    if(inQ(x,y)>1.25)continue;inside+=d;
    const [ti,tj,k]=tAt(x,y),g=(tj/4|0)*m+(ti/4|0),c=coh[g]+.05;
    col+=Math.max(0,1-Math.hypot(tc[0]-target[k],tc[1]-target[k+1],tc[2]-target[k+2])/160)*d;
    dir+=Math.abs(Math.cos(Math.atan2(b.y-a.y,b.x-a.x)-theta[g]))*c*d;dw+=c*d;n+=d;
    const key=(x/L.ry*7|0)+","+(y/L.ry*7|0);if(!cover.has(key)){cover.add(key);fresh++}
  }
  if(inside<s.len*.5)return;
  col/=n;dir/=dw;
  const rel=s.len/L.ry,len=rel<.12?rel/.12:rel<.9?1:Math.max(0,1-(rel-.9)/1.5);
  const q=.45*col+.33*dir+.22*len;s.dir=dir;strokes.push(s);
  if(q<.58){gauge=Math.max(0,gauge-70);combo=0}
  else{
    combo++;
    const variety=(s.color!=lastColor?1.35:1)*(fresh?1:.3);
    gauge=Math.min(1150,gauge+((q-.55)/.4)**2*(100+Math.min(combo,10)*8)*variety);
  }
  lastColor=s.color;maxG=Math.max(maxG,gauge);
}
const rankOf=g=>RANKS.reduce((r,x,i)=>g>=x[0]?i:r,0);
function hud(){} // 作畫中只在背後累計，交件時才公布
setInterval(()=>{if(ready&&!stroke&&gauge>0&&$("result").hidden){gauge=Math.max(0,gauge-(1+gauge/250));hud()}},150);

// 倍鏡
function lens(){
  if(!Z)return;const k=view.clientWidth/L.W,D=loupe.clientWidth,sw=D/(k*Z);
  lx.fillStyle="#111";lx.fillRect(0,0,loupe.width,loupe.height);lx.imageSmoothingQuality="high";
  lx.drawImage(view,lc.x-sw/2,lc.y-sw/2,sw,sw,0,0,loupe.width,loupe.height);
}
function place(){
  const k=view.clientWidth/L.W,D=Math.round(Math.min(view.clientWidth*.74,330)),r=D/2+8;
  const clamp=(v,max)=>Math.max(r*.6,Math.min(max-r*.6,v));
  const px=clamp(lc.x*k,view.clientWidth)+10,py=clamp(lc.y*k,view.clientHeight)+10;
  Object.assign(loupe.style,{width:D+16+"px",height:D+16+"px",left:px-r+"px",top:py-r+"px"});
  loupe.width=loupe.height=D*Math.min(2,devicePixelRatio||1);
  Object.assign($("grip").style,{left:px+r*.69+"px",top:py+r*.69-13+"px"});
  lens();
}
function setLoupe(z){
  Z=z;loupe.hidden=$("grip").hidden=!z;
  document.querySelectorAll("#rack button").forEach(b=>b.className=+b.dataset.z==z?"on":"");
  if(z){lc={x:L.cx,y:L.cy};place()}
}
document.querySelectorAll("#rack button").forEach(b=>b.onclick=()=>{if(ready)setLoupe(Z==+b.dataset.z?0:+b.dataset.z)});
let grab=null;
$("grip").onpointerdown=e=>{e.preventDefault();grab={x:e.clientX,y:e.clientY,c:{...lc}};$("grip").setPointerCapture(e.pointerId)};
$("grip").onpointermove=e=>{if(!grab)return;const k=view.clientWidth/L.W;lc={x:Math.max(0,Math.min(L.W,grab.c.x+(e.clientX-grab.x)/k)),y:Math.max(0,Math.min(L.H,grab.c.y+(e.clientY-grab.y)/k))};place()};
$("grip").onpointerup=$("grip").onpointercancel=()=>grab=null;
addEventListener("resize",()=>Z&&place());

// 下筆
function map(e,el){
  const r=el.getBoundingClientRect();
  if(el==view){const k=r.width/L.W;return{q:{x:(e.clientX-r.left)/k,y:(e.clientY-r.top)/k},scale:k}}
  const D=el.clientWidth,k=view.clientWidth/L.W*Z;
  return{q:{x:lc.x+(e.clientX-r.left-el.clientLeft-D/2)/k,y:lc.y+(e.clientY-r.top-el.clientTop-D/2)/k},scale:k};
}
for(const el of[view,loupe]){
  el.onpointerdown=e=>{
    if(!ready||e.button)return;e.preventDefault();el.setPointerCapture(e.pointerId);
    const {q,scale}=map(e,el);
    if(picking){takeColor(q);return}
    begin(q,scale);
  };
  el.onpointermove=e=>{if(stroke)for(const ev of(e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]))paintTo(map(ev,el).q)};
  el.onpointerup=el.onpointercancel=judge;
}
// 筆寬圈：筆寬以螢幕像素計，放大鏡裡畫出來自然更細
const ring=$("ring");
function ringAt(e){
  if(picking||!e){ring.hidden=true;return}
  const d=+$("size").value;ring.hidden=false;
  Object.assign(ring.style,{width:d+"px",height:d+"px",left:e.clientX-d/2+"px",top:e.clientY-d/2+"px"});
}
for(const el of[view,loupe]){
  el.addEventListener("pointermove",ringAt);el.addEventListener("pointerdown",ringAt);
  el.addEventListener("pointerleave",()=>ringAt());
  el.addEventListener("pointerup",e=>{if(e.pointerType!="mouse")ringAt()});
}
const sized=()=>$("sizen").textContent=$("size").value;
$("size").oninput=sized;
addEventListener("keydown",e=>{if(e.key=="["||e.key=="]"){$("size").value=+$("size").value+(e.key=="]"?3:-3);sized();ring.hidden=true}});
// 工具
function setColor(c){color=c;$("cur").style.background=c;drawBoard()}
// 調色盤：九格由玩家用滴管填，白與深色固定；混色用線性光的加權幾何平均，近似顏料的減色混合
const WELLS=[[11,52],[15,32],[27,18],[42,11],[58,11],[73,18],[85,32],[89,52],[81,73],[65,83],[49,86]];
const FIXED=["#f6f1e2","#1c2140"],board=$("board"),bx=board.getContext("2d"),BW=560,BH=386;
const mixC=document.createElement("canvas");mixC.width=BW;mixC.height=BH;const mx=mixC.getContext("2d"),mixD=mx.createImageData(BW,BH);
const LIN=Array.from({length:256},(_,v)=>(v/255)**2.2);
const blend=(a,b,t)=>255*Math.pow(Math.pow(Math.max(.004,LIN[a|0]),1-t)*Math.pow(Math.max(.004,LIN[b|0]),t),1/2.2);
let sel=0,smear=null;
const slots=()=>((S.slots||={})[S.lv]||=Array(9).fill(null));
const wellColor=i=>i<9?slots()[i]:FIXED[i-9];
const wellAt=p=>WELLS.findIndex(([x,y])=>Math.hypot(p.x-x*BW/100,p.y-y*BH/100)<34);
function drawBoard(){
  const c=bx;c.clearRect(0,0,BW,BH);
  const oval=(dy=0)=>{c.beginPath();c.ellipse(BW/2,BH/2-4+dy,272,182,0,0,7)};
  c.save();c.shadowColor="#000c";c.shadowBlur=10;c.shadowOffsetY=6;oval(5);c.fillStyle="#4d2d10";c.fill();c.restore();
  c.save();oval();c.clip();c.translate(BW/2,BH/2);c.rotate(1.45);c.drawImage(ART.pale,-200,-290,400,580);c.restore();
  const g=c.createLinearGradient(0,0,BW,BH);g.addColorStop(0,"#fff4");g.addColorStop(.45,"#fff0");g.addColorStop(1,"#0005");oval();c.fillStyle=g;c.fill();c.strokeStyle="#f3d9a6aa";c.lineWidth=3;c.stroke();
  c.drawImage(mixC,0,0);
  c.beginPath();c.ellipse(140,286,36,32,-.3,0,7);c.fillStyle="#1d1108";c.fill();c.strokeStyle="#e9c48a";c.lineWidth=3;c.beginPath();c.ellipse(140,286,37,33,-.3,.2,2.9);c.stroke();
  WELLS.forEach(([x,y],i)=>{
    const X=x*BW/100,Y=y*BH/100,v=wellColor(i);
    c.beginPath();for(let k=0;k<=12;k++){const a=k/12*Math.PI*2,q=27+noise(i,k%12)*7;c[k?"lineTo":"moveTo"](X+Math.cos(a)*q,Y+Math.sin(a)*q*.85)}c.closePath();
    c.setLineDash([]);
    if(v){
      c.save();c.shadowColor="#000b";c.shadowBlur=7;c.shadowOffsetX=3;c.shadowOffsetY=5;c.fillStyle=v;c.fill();c.restore();
      c.save();c.clip();const d=c.createRadialGradient(X-10,Y-10,2,X,Y,34);d.addColorStop(0,"#fff6");d.addColorStop(.45,"#fff0");d.addColorStop(1,"#0008");c.fillStyle=d;c.fillRect(X-40,Y-40,80,80);
      for(let k=0;k<4;k++){c.strokeStyle=k%2?"#fff3":"#0003";c.lineWidth=3;c.beginPath();c.arc(X+3,Y+4,6+k*5+noise(i,k)*3,2.6+noise(k,i),5.2+noise(i,k));c.stroke()}c.restore();
      c.fillStyle="#fffc";c.beginPath();c.ellipse(X-10,Y-10,6,3,-.6,0,7);c.fill();
    }
    else{c.fillStyle="#0003";c.fill();c.setLineDash([6,5]);c.strokeStyle="#fff1cf";c.lineWidth=2;c.stroke();c.setLineDash([]);c.fillStyle="#fff1cf";c.font="bold 22px serif";c.textAlign="center";c.textBaseline="middle";c.fillText(i+1,X,Y)}
    if(picking&&i==sel){c.strokeStyle="#fff";c.lineWidth=5;c.beginPath();c.arc(X,Y,39,0,7);c.stroke()}
  });
}
function knead(p){
  const R=24,d=mixD.data,load=smear.load,sum=[0,0,0];let n=0;
  const x0=Math.max(0,p.x-R|0),x1=Math.min(BW-1,p.x+R|0),y0=Math.max(0,p.y-R|0),y1=Math.min(BH-1,p.y+R|0);
  if(x1<x0||y1<y0)return;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const f=1-Math.hypot(x-p.x,y-p.y)/R;if(f<=0||((x-274)/264)**2+((y-193)/180)**2>1)continue;
    const i=(y*BW+x)*4,k=Math.min(1,f*1.6),streak=.75+noise(x>>1,y>>1)*.5;
    if(d[i+3]>20){for(let c=0;c<3;c++){sum[c]+=d[i+c];d[i+c]=blend(d[i+c],load[c],Math.min(1,.16*k*streak))}n++}
    else for(let c=0;c<3;c++)d[i+c]=load[c];
    d[i+3]=Math.min(255,d[i+3]+150*k*streak);
  }
  if(n>40)for(let c=0;c<3;c++)load[c]=blend(load[c],sum[c]/n,.12);
  mx.putImageData(mixD,0,0,x0,y0,x1-x0+1,y1-y0+1);
}
const bpos=e=>{const q=board.getBoundingClientRect();return{x:(e.clientX-q.left)*BW/q.width,y:(e.clientY-q.top)*BH/q.height}};
board.onpointerdown=e=>{
  if(!ready||e.button)return;e.preventDefault();board.setPointerCapture(e.pointerId);
  const p=bpos(e),w=wellAt(p);
  if(w>=0&&!wellColor(w)){sel=w;picking=true;cursor();drawBoard();$("say").textContent=`到畫上點一下，填入第 ${w+1} 格`;return}
  if(w>=0){if(w<9)sel=w;setColor(wellColor(w))}
  smear={start:p,last:p,moved:false,load:rgb(color)};
};
board.onpointermove=e=>{
  if(!smear)return;const p=bpos(e);
  if(!smear.moved&&Math.hypot(p.x-smear.start.x,p.y-smear.start.y)<10)return;
  smear.moved=true;
  const d=Math.hypot(p.x-smear.last.x,p.y-smear.last.y),n=Math.max(1,Math.ceil(d/7));
  for(let i=1;i<=n;i++)knead({x:smear.last.x+(p.x-smear.last.x)*i/n,y:smear.last.y+(p.y-smear.last.y)*i/n});
  smear.last=p;drawBoard();
};
board.onpointerup=board.onpointercancel=()=>{
  if(!smear)return;const s=smear;smear=null;
  if(s.moved){setColor(hex(s.load));$("say").textContent="點混好的地方，取你要的顏色";return}
  const i=((s.start.y|0)*BW+(s.start.x|0))*4;
  if(wellAt(s.start)<0&&mixD.data[i+3]>80)setColor(hex([mixD.data[i],mixD.data[i+1],mixD.data[i+2]]));
};
$("wipe").onclick=()=>{mixD.data.fill(0);mx.clearRect(0,0,BW,BH);drawBoard()};
function takeColor(q){
  const x=Math.max(1,Math.min(L.W-2,q.x|0)),y=Math.max(1,Math.min(L.H-2,q.y|0)),d=vx.getImageData(x-1,y-1,3,3).data,c=[0,1,2].map(k=>{let t=0;for(let i=0;i<9;i++)t+=d[i*4+k];return t/9});
  slots()[sel]=hex(c);save();
  const next=slots().findIndex(v=>!v);
  if(next<0){picking=false;$("say").textContent="九格都選好了，開始混色、下筆";}
  else{sel=next;$("say").textContent=`還有 ${slots().filter(v=>!v).length} 格，繼續在畫上取色`}
  cursor();setColor(hex(c));
}
function palette(){
  mixD.data.fill(0);mx.clearRect(0,0,BW,BH);
  const e=slots().findIndex(v=>!v);sel=Math.max(0,e);picking=e>=0;
  setColor(slots().find(v=>v)||FIXED[0]);
  if(picking)$("say").textContent="先用滴管在畫上取色，填滿調色盤";
}
// 游標：筆尖在左下角 (3,29)，筆桿往右上
const stem='<path d="M13 19L29 3" stroke="#000" stroke-width="6" stroke-linecap="round"/><path d="M13 19L29 3" stroke="#c0712f" stroke-width="3.5" stroke-linecap="round"/><path d="M11 21l5-5" stroke="#d8d8d8" stroke-width="7"/>';
const CURSORS=[
  stem+'<path d="M2 24L9 17l6 6-7 7z" fill="#3a2414" stroke="#fff" stroke-width="1.5"/>',
  stem+'<path d="M3 29C3 22 7 17 11 18l3 3c1 4-4 8-11 8z" fill="#3a2414" stroke="#fff" stroke-width="1.5"/>',
  '<path d="M9 23L29 3" stroke="#000" stroke-width="4" stroke-linecap="round"/><path d="M9 23L29 3" stroke="#c0712f" stroke-width="2"/><path d="M3 29l8-8" stroke="#fff" stroke-width="3"/><path d="M3 29l8-8" stroke="#2a180c" stroke-width="1.5"/>',
  '<path d="M19 13L29 3" stroke="#000" stroke-width="7" stroke-linecap="round"/><path d="M19 13L29 3" stroke="#8a4b22" stroke-width="4.5" stroke-linecap="round"/><path d="M20 12l-4 4" stroke="#000" stroke-width="3"/><path d="M3 29L8 17l9-3 1 4-4 6z" fill="#dfe6ea" stroke="#222" stroke-width="1.5"/>',
  '<path d="M3 29l3-8 12-12 5 5-12 12z" fill="#bfe6f2" stroke="#222" stroke-width="1.5"/><path d="M17 8l7 7" stroke="#222" stroke-width="4"/><circle cx="25" cy="7" r="5" fill="#222"/>'
];
function cursor(){
  const i=picking?4:tool,c=`url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">'+CURSORS[i]+'</svg>')}") 3 29, crosshair`;
  view.style.cursor=loupe.style.cursor=c;
  [...$("tools").children].forEach((b,k)=>b.className=k==i?"on":"");$("pick").className=picking?"on":"";
}
function tools(){cursor()}
TOOLS.forEach(([n,w],i)=>{const b=document.createElement("button");b.innerHTML=ART.brush(i)+`<span>${n}</span>`;b.onclick=()=>{tool=i;picking=false;$("size").value=w;sized();tools();drawBoard()};$("tools").append(b)});
$("pick").onclick=()=>{picking=!picking;cursor();drawBoard();if(picking)$("say").textContent=`在畫上點一下，填入第 ${sel+1} 格`};
$("undo").onclick=()=>{const u=undo.pop();if(!u)return;for(const rows of u.t.values())for(const [a,c,al,h] of rows){P.c.set(c,a*3);P.a.set(al,a);P.h.set(h,a)}rec=null;strokes.length=Math.min(strokes.length,u.n);gauge=Math.max(0,gauge-60);combo=0;composite(0,0,PW,PH);hud()};
$("clear").onclick=()=>{record();keep(0,0,PW,PH);P.c.fill(0);P.a.fill(0);P.h.fill(0);strokes=[];cover=new Set();gauge=maxG=combo=0;composite(0,0,PW,PH);hud()};
$("ref").onclick=()=>$("card").hidden=!$("card").hidden;
$("card").onclick=()=>$("card").hidden=true;

// 交件比對：原作 vs 玩家版本，再請 Claude 辨認畫了什麼
const sampleP=window.claude?.use?window.claude.use("sample").catch(()=>null):Promise.resolve(null);
let ai=null;
const copy=(el,src)=>{el.width=PW;el.height=PH;el.getContext("2d").drawImage(src,0,0)};
const wipe=()=>{const v=$("split").value;$("cmpMine").style.clipPath=`inset(0 ${100-v}% 0 0)`;$("bar2").style.left=v+"%"};
$("split").oninput=wipe;
// 只留下玩家的顏料，灰底
function marks(){
  const c=cnv(PW,PH),x=c.getContext("2d"),im=x.createImageData(PW,PH),d=im.data,m=vx.getImageData(0,0,PW,PH).data;
  let out=0;
  for(let i=0;i<PW*PH;i++){
    const on=P.a[i]>.3;if(on&&inQ(i%PW,i/PW|0)>1.3)out++;
    for(let k=0;k<3;k++)d[i*4+k]=on?m[i*4+k]:128;d[i*4+3]=255;
  }
  x.putImageData(im,0,0);return{c,out:out/(PW*PH)};
}
const jpg=c=>new Promise(r=>c.toBlob(r,"image/jpeg",.85));
async function compare(){
  ai?.abort();const ctl=ai=new AbortController(),lv=S.lv;
  const stale=()=>ctl.signal.aborted||lv!=S.lv;
  const mk=marks(),orig=await load(L.img);if(stale())return;
  copy($("cmpOrig"),orig);copy($("cmpMine"),view);copy($("cmpMarks"),mk.c);
  $("cmpMarks").hidden=true;$("only").textContent="只看我畫的";$("split").value=50;wipe();
  const out=$("seen"),line=$("seenSay"),again=$("retry");
  line.textContent="";again.hidden=true;$("dlnote").textContent="";
  const extra=mk.out<.001?"耳朵以外幾乎沒有加筆。":`耳朵以外另外塗了約 ${Math.max(1,Math.round(mk.out*100))}% 的畫面。`;
  out.textContent=extra+"梵谷正在端詳你畫了什麼…";
  const sample=await sampleP;if(stale())return;
  const caps=sample&&await sample.limits().catch(()=>null);if(stale())return;
  if(!caps?.images){out.textContent=extra+"（這個瀏覽環境無法使用 AI 辨識）";return}
  try{
    const imgs=[await jpg($("cmpOrig")),await jpg($("cmpMine")),await jpg(mk.c)].slice(0,caps.images.maxCount);
    const res=await sample.json(
      `這是一個修復梵谷自畫像的繪畫遊戲。第一張是原作，第二張是玩家加筆後的畫，第三張只有玩家畫上去的顏料（灰色代表沒畫）。玩家原本的任務是畫出耳朵，耳朵中心約在畫面左起 ${Math.round(L.cx/L.W*100)}%、上起 ${Math.round(L.cy/L.H*100)}%，遊戲裡該處一開始可能是空白或繃帶。
請辨認玩家畫了什麼（例如耳朵、鬍子、眼鏡、文字、愛心、塗鴉）。看不出具體形狀就直說是色塊或亂線，不要硬猜。不要提及受傷、自我傷害或精神狀況。
只回覆 JSON：{"items":[{"what":"畫了什麼，12字內","where":"位置，8字內"}],"say":"用梵谷的口吻針對這些內容說一句俏皮短評，40字內"}。最多 4 項，使用繁體中文。`,
      {images:imgs,signal:ctl.signal});
    if(stale())return;
    const items=(Array.isArray(res?.items)?res.items:[]).slice(0,4).map(i=>`${i.what}（${i.where}）`);
    out.textContent=extra+(items.length?"看出來的有："+items.join("、"):"看不出畫了什麼。");
    line.textContent=res?.say?`梵谷：「${res.say}」`:"";
  }catch(e){
    if(stale())return;
    out.textContent=extra+(e.code=="not_granted"?"（沒有允許使用 Claude，略過辨識）":e.code=="rate_limited"?"（使用量已達上限，稍後再試）":"（辨識失敗）");
    again.hidden=e.code=="not_granted";
  }
}
$("retry").onclick=compare;
$("only").onclick=()=>{const m=$("cmpMarks");m.hidden=!m.hidden;$("only").textContent=m.hidden?"只看我畫的":"回到比對"};

// 下載畫好的圖（原圖解析度的 PNG）
const dlP=window.claude?.use?window.claude.use("downloads").catch(()=>null):Promise.resolve(null);
async function download(){
  const note=t=>{$("dlnote").textContent=t};
  // 無法用按鈕下載時（例如分享給訪客）：整張換成玩家版本，讓右鍵存到的是自己的畫
  const byHand=()=>{$("cmpMarks").hidden=true;$("only").textContent="只看我畫的";$("split").value=100;wipe();note("請在圖上按右鍵另存圖片（手機請長按）");$("cmp").scrollIntoView({block:"center",behavior:"smooth"})};
  const name=`梵谷耳朵修復 第${S.lv+1}關.png`,blob=await new Promise(r=>view.toBlob(r,"image/png"));
  const dl=await dlP;
  if(!dl){
    if(window.claude){byHand();return}
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();return;
  }
  try{await dl.save({filename:name,data:blob});note("圖片已存檔")}
  catch(e){if(e.code=="declined")note("已取消下載");else if(e.code=="rate_limited")note("請先處理上一個下載視窗");else byHand()}
}
$("save2").onclick=()=>{if(ready)download()};

// 鑑定
$("done").onclick=()=>{
  if(!ready)return;
  let n=0,hit=0,col=0;
  const avg=(x,y,f)=>{const s=[0,0,0];for(let j=-4;j<=4;j+=4)for(let i=-4;i<=4;i+=4){const p=f(x+i,y+j);for(let k=0;k<3;k++)s[k]+=p[k]/9}return s};
  const mine=vx.getImageData(0,0,PW,PH).data;
  for(let y=Math.max(0,L.cy-L.ry|0);y<Math.min(PH,L.cy+L.ry);y+=3)for(let x=Math.max(0,L.cx-L.rx|0);x<Math.min(PW,L.cx+L.rx);x+=3){
    if(inQ(x,y)>1)continue;n++;if(P.a[y*PW+x]<=.5)continue;hit++;
    const A=avg(x,y,(u,v)=>{const i=(Math.max(0,Math.min(PH-1,v))*PW+Math.max(0,Math.min(PW-1,u)))*4;return [mine[i],mine[i+1],mine[i+2]]});
    const B=avg(x,y,(u,v)=>{const k=tAt(u,v)[2];return [target[k],target[k+1],target[k+2]]});
    col+=Math.max(0,1-Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])/150);
  }
  if(!P.a.some(a=>a>.3)){$("say").textContent="畫布還是空的";return}
  const cov=hit/n,c=hit?col/hit:0,dir=strokes.length?strokes.reduce((a,s)=>a+s.dir,0)/strokes.length:0;
  const style=Math.min(1,maxG/820);
  const score=Math.max(0,Math.round(35*cov+35*c*Math.min(1,cov*1.5)+20*dir*Math.min(1,cov*1.5)+10*style));
  S.best[S.lv]=Math.max(score,S.best[S.lv]||0);save();
  const g=score>=92?"SSS":score>=85?"SS":score>=78?"S":score>=68?"A":score>=55?"B":score>=40?"C":"D";
  $("big").textContent=g;
  const mad=g[0]=="S";
  $("say2").textContent=mad?"你是在挑釁我嗎？":{D:"你毫無繪畫天份。",C:"什麼爛畫技。",B:"庸俗。",A:"還不賴嘛。"}[g];
  load(LEVELS[1].img).then(i=>$("vgc").getContext("2d").drawImage(i,i.width*.33,i.height*.23,i.width*.43,i.width*.43,0,0,240,240));
  $("vg").classList.toggle("mad",mad);
  $("verdict").textContent=`${score} 分｜覆蓋 ${Math.round(cov*100)}%・色彩 ${Math.round(c*100)}%・筆勢 ${Math.round(dir*100)}%・最高連段 ${RANKS[rankOf(maxG)][1]||"無"}`;
  const s=L.ts,m=$("mine"),o=$("orig");m.width=m.height=o.width=o.height=s;
  m.getContext("2d").drawImage(view,L.tx,L.ty,s,s,0,0,s,s);o.getContext("2d").drawImage($("refc"),0,0);
  const all=Object.keys(S.best).length==LEVELS.length;
  $("vs").textContent="左：你的修復　右："+(L.band?"參考耳朵":"原作")+(all?`　｜三關最佳總分 ${Object.values(S.best).reduce((a,b)=>a+b)} / ${LEVELS.length*100}`:"");
  $("next").textContent=S.lv<LEVELS.length-1?"下一關":"回第一關";$("card").hidden=true;$("result").hidden=false;
  $("result").firstElementChild.nextElementSibling.scrollTop=0;
  PK.reveal(score,Math.round(maxG));
  compare();
};
$("again").onclick=()=>open_(S.lv);
$("back").onclick=()=>{ai?.abort();$("result").hidden=true};
$("next").onclick=()=>open_((S.lv+1)%LEVELS.length);
LEVELS.forEach((l,i)=>{const b=document.createElement("button");b.textContent=i+1;b.setAttribute("aria-label",`第 ${i+1} 關`);b.onclick=()=>open_(i);$("dots").append(b)});
function start(d){
  try{S=JSON.parse(localStorage.getItem("ear-atelier-4"))||S}catch(e){}
  if(d&&d.best&&d.lv<LEVELS.length)S=d;
  // 舊存檔可能停在已移除的第四關
  if(!LEVELS[S.lv])S.lv=0;for(const k in S.best)if(!LEVELS[k])delete S.best[k];
  open_(S.lv);
}
window.claude?.hot?.snapshot(()=>S);
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
