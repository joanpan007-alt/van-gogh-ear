// 小鋼珠機台：只是評分的演出，分數仍由畫作決定
const PK=(()=>{
  const $=i=>document.getElementById(i),calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const W=200,H=190,R=4.5,cv=$("pk"),x=cv.getContext("2d");cv.width=W*2;cv.height=H*2;x.scale(2,2);
  const pins=[];for(let r=0;r<7;r++)for(let c=0;c<=9-(r%2);c++){const px=10+c*20+(r%2)*10,py=30+r*20;if(!(Math.abs(px-100)<26&&Math.abs(py-95)<22))pins.push([px,py])}
  let balls=[],queue=0,raf=0,lit=0,tick=0,timers=[];
  function ball(c,b){const g=c.createRadialGradient(b.x-1.5,b.y-1.5,.5,b.x,b.y,b.r||R);g.addColorStop(0,"#fff");g.addColorStop(.35,"#cfd6da");g.addColorStop(.75,"#6d777d");g.addColorStop(1,"#2e3438");c.fillStyle=g;c.beginPath();c.arc(b.x,b.y,b.r||R,0,7);c.fill()}
  function draw(){
    const bg=x.createRadialGradient(100,80,10,100,95,150);bg.addColorStop(0,lit?"#c2401f":"#1f5a63");bg.addColorStop(1,"#0a1d22");x.fillStyle=bg;x.fillRect(0,0,W,H);
    x.fillStyle=lit?"#ffd45155":"#e9b93a22";for(let i=0;i<18;i++){const a=i/18*6.283+(lit?tick/20:0);x.beginPath();x.moveTo(100,95);x.arc(100,95,140,a,a+.13);x.fill()}
    x.fillStyle=lit&&tick%10<5?"#ff5340":"#e9b93a";x.beginPath();x.arc(100,95,19,0,7);x.fill();x.strokeStyle="#5a3a08";x.lineWidth=3;x.stroke();
    x.fillStyle="#2a1a02";x.font="900 17px serif";x.textAlign="center";x.textBaseline="middle";x.fillText(lit?"大當":"向日葵",100,96,32);
    for(const[px,py]of pins){const g=x.createRadialGradient(px-1,py-1,0,px,py,3);g.addColorStop(0,"#fff6c8");g.addColorStop(1,"#8a621b");x.fillStyle=g;x.beginPath();x.arc(px,py,2.6,0,7);x.fill()}
    x.fillStyle="#000a";x.fillRect(0,H-13,W,13);x.fillStyle="#e2bd6a";for(let i=1;i<5;i++)x.fillRect(i*40-1.5,H-22,3,22);
    balls.forEach(b=>ball(x,b));
  }
  function step(){
    tick++;if(lit)lit--;
    if(queue&&tick%4==0){queue--;balls.push({x:W-10,y:8,vx:-1-Math.random()*4.2,vy:0})}
    for(const b of balls){
      b.vy+=.16;b.x+=b.vx;b.y+=b.vy;
      if(b.x<R||b.x>W-R){b.x=Math.max(R,Math.min(W-R,b.x));b.vx*=-.6}
      for(const[px,py]of pins){const dx=b.x-px,dy=b.y-py,d=Math.hypot(dx,dy),m=R+2.6;if(d<m&&d>0){const nx=dx/d,ny=dy/d,v=b.vx*nx+b.vy*ny;b.x=px+nx*m;b.y=py+ny*m;if(v<0){b.vx-=1.55*v*nx;b.vy-=1.55*v*ny;b.vx+=(Math.random()-.5)*.6}}}
      if(Math.hypot(b.x-100,b.y-95)<19+R){b.dead=true;lit=Math.max(lit,24)}
      if(b.y>H-R)b.dead=true;
    }
    balls=balls.filter(b=>!b.dead);draw();
    raf=balls.length||queue||lit?requestAnimationFrame(step):0;
  }
  const run=()=>{if(!raf)raf=requestAnimationFrame(step)};
  // 開獎：三個轉輪依序停在分數上，再落下鋼珠
  function reveal(score,count){
    balls=[];queue=Math.min(40,Math.round(score/3)+4);lit=score>=78?160:0;
    $("balls").textContent=String(count).padStart(4,"0");
    if(calm){queue=0;draw()}else run();
    const box=$("result"),reels=[...$("reels").querySelectorAll("i")],txt=String(score).padStart(3,"0");
    timers.forEach(clearInterval);timers=[];
    if(calm){reels.forEach((r,i)=>r.textContent=txt[i]);return}
    box.classList.add("rolling");
    reels.forEach((r,i)=>{r.className="spin";let n=i*3;const t=setInterval(()=>r.textContent=n++%10,55);timers.push(t);
      timers.push(setTimeout(()=>{clearInterval(t);r.textContent=txt[i];r.className="";if(i==2){box.classList.remove("rolling");rain(Math.max(8,score))}},600+i*450))});
  }
  function rain(n){
    const c=$("rain"),g=c.getContext("2d");c.width=innerWidth;c.height=innerHeight;
    const b=Array.from({length:Math.round(n*1.4)},()=>({x:Math.random()*c.width,y:-Math.random()*c.height,vy:2+Math.random()*3,r:5+Math.random()*4,n:0}));
    let f=0;const go=()=>{g.clearRect(0,0,c.width,c.height);for(const p of b){p.vy+=.3;p.y+=p.vy;if(p.y>c.height-p.r&&p.n<2){p.y=c.height-p.r;p.vy*=-.45;p.n++}ball(g,p)}
      if(++f<150&&!$("result").hidden)requestAnimationFrame(go);else g.clearRect(0,0,c.width,c.height)};go();
  }
  draw();
  return{
    reset(){balls=[];queue=lit=0;draw()},reveal
  };
})();
