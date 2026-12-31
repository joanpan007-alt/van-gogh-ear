// 寫實質感：全部用程式繪製（木紋、鎏金框、畫筆），不需外部圖片
const ART=(()=>{
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const mk=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
  function wood(w,h,base,dark,light){
    const c=mk(w,h),x=c.getContext("2d");x.fillStyle=base;x.fillRect(0,0,w,h);
    for(let i=0;i<w*.9;i++){ // 木紋：沿縱向的細長纖維，波形需能無縫接合
      const X=rnd()*w,amp=rnd()*5,ph=rnd()*6.28,f=1+(rnd()*2|0);
      x.strokeStyle=rnd()<.68?dark:light;x.globalAlpha=.05+rnd()*.22;x.lineWidth=.4+rnd()*rnd()*4;
      for(const off of[-w,0,w]){x.beginPath();for(let y=0;y<=h;y+=8){const q=X+off+Math.sin(y/h*6.283*f+ph)*amp;y?x.lineTo(q,y):x.moveTo(q,y)}x.stroke()}
    }
    for(let i=0;i<w*h/40;i++){x.globalAlpha=rnd()*.18;x.fillStyle=rnd()<.6?"#000":"#fff";x.fillRect(rnd()*w,rnd()*h,1,1+rnd()*2)}
    x.globalAlpha=1;return c;
  }
  function frame(){
    const S=240,B=60,c=mk(S,S),x=c.getContext("2d");
    // 線腳剖面：由外到內的明暗
    const prof=[[0,"#3b2708"],[5,"#c99b3f"],[11,"#f8e3a0"],[16,"#9a7020"],[20,"#5c3f0e"],[24,"#b58a32"],[36,"#e9c978"],[43,"#8a621b"],[46,"#f6dc92"],[50,"#a87d29"],[55,"#3a2607"],[60,"#1d1303"]];
    for(let d=0;d<B;d++){
      let k=0;while(prof[k+1][0]<d+1&&k<prof.length-2)k++;
      const[a,ca]=prof[k],[b,cb]=prof[k+1],t=Math.max(0,Math.min(1,(d-a)/(b-a))),m=i=>parseInt(ca.slice(i,i+2),16)*(1-t)+parseInt(cb.slice(i,i+2),16)*t;
      x.strokeStyle=`rgb(${m(1)},${m(3)},${m(5)})`;x.lineWidth=1.6;x.strokeRect(d+.5,d+.5,S-2*d-1,S-2*d-1);
    }
    const leaf=(X,Y,a)=>{x.save();x.translate(X,Y);x.rotate(a);for(const[r,l]of[[-.7,11],[0,14],[.7,11]]){x.save();x.rotate(r);const g=x.createLinearGradient(-4,-l,4,0);g.addColorStop(0,"#fff0bb");g.addColorStop(1,"#86601a");x.fillStyle=g;x.shadowColor="#0009";x.shadowOffsetX=x.shadowOffsetY=1.5;x.shadowBlur=2;x.beginPath();x.ellipse(0,-l/2,3.4,l/2,0,0,7);x.fill();x.restore()}x.restore()};
    for(let p=B+12;p<S-B;p+=24){leaf(p,38,0);leaf(p,S-38,Math.PI);leaf(38,p,-Math.PI/2);leaf(S-38,p,Math.PI/2)}
    for(const[X,Y,a]of[[34,34,-.785],[S-34,34,.785],[S-34,S-34,2.356],[34,S-34,-2.356]]){leaf(X,Y,a);leaf(X,Y,a+Math.PI)}
    for(let i=0;i<900;i++){x.globalAlpha=rnd()*.35;x.fillStyle=rnd()<.6?"#2a1a00":"#fff6cf";const e=rnd()*55,p=rnd()*S,s=rnd()*4|0;x.fillRect(s==0?p:s==1?p:s==2?e:S-e,s==0?e:s==1?S-e:p,1.3,1.3)}
    return c;
  }
  // 直立的畫筆：筆毛、金屬箍、上漆木桿
  function brush(i){
    const handle=(col,top)=>`<path d="M17 ${top}H23L24.5 92Q25 112 20 118Q15 112 15.500 92Z" fill="url(#h${i})"/>`;
    const fer=(y,h,w)=>`<rect x="${20-w/2}" y="${y}" width="${w}" height="${h}" fill="url(#m${i})"/><path d="M${20-w/2} ${y+h-4}h${w}M${20-w/2} ${y+h-8}h${w}" stroke="#0006" stroke-width="1"/>`;
    const hair=(d,n,x0,x1,y0,y1)=>`<path d="${d}" fill="url(#b${i})"/>`+Array.from({length:n},(_,k)=>{const a=x0+(x1-x0)*(k+.5)/n;return`<path d="M${a} ${y0}Q${a+(rnd()-.5)*3} ${(y0+y1)/2} ${20+(a-20)*.6} ${y1}" stroke="${k%3?"#0005":"#fff5"}" stroke-width=".5" fill="none"/>`}).join("");
    const body=[
      handle(0,56)+fer(32,26,16)+hair("M12 33L11 8Q20 4 29 8L28 33Z",16,12,28,33,7),
      handle(0,56)+fer(34,24,11)+hair("M14.500 35C11 24 15 14 20 4C25 14 29 24 25.500 35Z",12,15,25,35,7),
      handle(0,52)+fer(34,20,6)+hair("M17 35Q18 22 20 8Q22 22 23 35Z",6,17.500,22.500,35,10),
      `<path d="M17.500 62H22.500L25 100Q26 114 20 118Q14 114 15 100Z" fill="url(#h${i})"/>`+fer(56,9,8)+`<path d="M19 57V44L20 40L21 44V57Z" fill="url(#m${i})"/><path d="M20 42C27 34 29 20 24 6Q20 2 16 8C12 22 14 34 20 42Z" fill="url(#m${i})" stroke="#3c4348" stroke-width=".8"/><path d="M21 8Q24 22 20 38" stroke="#fff" stroke-width="1.2" fill="none" opacity=".8"/>`
    ][i];
    const wc=[["#3c0d08","#b8402a","#5a150c"],["#10202e","#3f6f93","#0c1822"],["#241505","#c08a3e","#4a2c0b"],["#3a2010","#a86a38","#3a2010"]][i];
    const g=(id,s)=>`<linearGradient id="${id}" x1="0" x2="1">${s.map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
    return`<svg viewBox="6 0 28 120" preserveAspectRatio="none" aria-hidden="true"><defs>${g("h"+i,[[0,wc[0]],[.35,wc[1]],[.45,"#f3d9b0"],[.55,wc[1]],[1,wc[2]]])}${g("m"+i,[[0,"#4d555b"],[.3,"#dfe6ea"],[.42,"#fff"],[.6,"#98a2a8"],[1,"#3c4348"]])}${g("b"+i,[[0,"#2b1709"],[.4,i==2?"#8a5a2e":"#b98952"],[1,"#3a200d"]])}</defs>${body}</svg>`;
  }
  const set=(k,c)=>document.documentElement.style.setProperty(k,`url(${c.toDataURL("image/png")})`);
  // 手撕紙片：毛邊、纖維、斑點（透明底，陰影由 CSS drop-shadow 沿毛邊產生）
  function paper(base){
    const w=240,h=120,c=mk(w,h),x=c.getContext("2d");
    const edge=(x0,y0,x1,y1)=>{const n=Math.hypot(x1-x0,y1-y0)/6|0;for(let k=0;k<n;k++){const t=k/n,j=()=>(rnd()-.5)*4.5;x.lineTo(x0+(x1-x0)*t+j(),y0+(y1-y0)*t+j())}};
    x.beginPath();x.moveTo(5,5);edge(5,5,w-5,5);edge(w-5,5,w-5,h-5);edge(w-5,h-5,5,h-5);edge(5,h-5,5,5);x.closePath();
    x.fillStyle=base;x.fill();x.strokeStyle="#fff9";x.lineWidth=2.5;x.stroke();x.clip();
    for(let i=0;i<1700;i++){const X=rnd()*w,Y=rnd()*h,a=rnd()*6.28,l=2+rnd()*7;x.strokeStyle=rnd()<.55?"#7a5a2a":"#fffdf2";x.globalAlpha=.08+rnd()*.2;x.lineWidth=.6;x.beginPath();x.moveTo(X,Y);x.quadraticCurveTo(X+Math.cos(a+1)*l/2,Y+Math.sin(a+1)*l/2,X+Math.cos(a)*l,Y+Math.sin(a)*l);x.stroke()}
    for(let i=0;i<260;i++){x.globalAlpha=rnd()*.25;x.fillStyle="#4a3010";x.fillRect(rnd()*w,rnd()*h,1.4,1.4)}
    x.globalAlpha=1;
    const g=x.createRadialGradient(w*.4,h*.35,10,w/2,h/2,w*.62);g.addColorStop(0,"#fff3");g.addColorStop(1,"#5a380f40");x.fillStyle=g;x.fillRect(0,0,w,h);
    return c;
  }
  set("--paper",paper("#efe4c6"));set("--paper-red",paper("#a3412c"));set("--paper-ink",paper("#4b3a28"));
  const oak=wood(320,480,"#6e4626","#2c1606","#c2915a"),pale=wood(400,400,"#b98449","#6d431c","#efc98d"),walnut=wood(320,480,"#2a1a0f","#0c0602","#6b4a30");
  set("--oak",oak);set("--walnut",walnut);set("--gilt",frame());
  return{brush,pale};
})();
