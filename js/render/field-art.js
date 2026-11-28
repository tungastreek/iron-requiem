// Kestrel field printing: the tactical chart and the battle paintings share ink values.
'use strict';
const FIELD_ART = (() => {
  const paper = {
    urban:['#c8bda6','#867b6d','#313744','#ab493a'],
    coast:['#bbbda8','#768980','#364a50','#b44f3d'],
    lab:['#c3ba9f','#8a8e77','#343a40','#b14434'],
    elevator:['#d9ceb8','#8c8582','#3c4553','#a64c38'],
    ice:['#d7d8ce','#849ba5','#364857','#9d493b'],
    hive:['#a79690','#8f615b','#403440','#b96349'],
    space:['#26323e','#435666','#141e2a','#b76a50'],
    colony:['#343c48','#6f7e84','#192432','#b46142'],
    vael:['#383745','#6e6379','#1e2033','#a27378'],
  };
  const tileCache = new Map(), N = 96;
  const tileName = {f:'WOOD',m:'RIDGE',c:'BLK',r:'BREACH',w:'DEEP',b:'SERVICE',a:'DEBRIS',h:'BIO',v:'LATTICE',x:'CLOSED'};
  function surface(w,h) {
    const canvas = document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    return canvas;
  }
  function drawPath(c,points,close=false) {
    c.beginPath();
    points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
    if (close) c.closePath();
  }
  function chartTile(theme,kind,worldX,worldY) {
    const index=((worldX*17+worldY*29)>>>0)%8;
    const tag=[theme,kind,index].join('/');
    if (tileCache.has(tag)) return tileCache.get(tag);
    const canvas=surface(N,N), c=canvas.getContext('2d');
    const [ground,middle,ink,copper]=paper[theme] || paper.urban;
    const orbit=['space','colony','vael'].includes(theme);
    const seed=i=>((index*3571+i*4357+19)%997)/997;
    c.fillStyle=ground;
    c.fillRect(0,0,N,N);
    c.fillStyle=index%2 ? '#ffffff0b' : '#111a2010';
    c.fillRect(0,0,N,N);
    for(let i=0;i<76;i++) {
      c.fillStyle=i%3 ? ink+'2a' : '#ffffff37';
      c.fillRect(seed(i)*N,seed(i+101)*N,i%5===0?2:1,1);
    }

    c.lineWidth=1.1;
    c.strokeStyle=ink+'86';
    const line = points => { drawPath(c,points); c.stroke(); };
    const shape = (points,fill,stroke=ink) => {
      drawPath(c,points,true); c.fillStyle=fill; c.fill(); c.strokeStyle=stroke; c.stroke();
    };
    switch(kind) {
      case 'f':
        shape([[7,13],[44,7],[81,23],[88,62],[76,84],[35,90],[10,67]],middle,ink+'58');
        c.strokeStyle=ink+'a3';
        for(let i=0;i<13;i++){
          const x=12+seed(i+80)*66, y=13+seed(i+130)*68;
          line([[x-5,y+6],[x,y-3],[x+5,y+6]]);
          line([[x,y+2],[x,y+11]]);
        }
        break;
      case 'm':
      case 'r': {
        const summit=31+index*4;
        shape([[5,74],[summit,10],[70,24],[91,76],[63,87],[36,79]],middle);
        shape([[summit,10],[70,24],[91,76],[59,64]],ink);
        shape([[10,75],[summit,10],[59,64],[37,57]],'#ddd1b9',ink+'94');
        c.strokeStyle=ink+'91';
        for(let i=0;i<7;i++) line([[12+i*6,75-i*3],[20+i*6,81-i*3]]);
        if (kind==='r') {
          c.strokeStyle=copper; c.lineWidth=3;
          line([[0,47],[21,51],[42,44],[56,62],[91,61]]);
        }
        break;
      }
      case 'c': {
        c.fillStyle=ink+'48'; c.fillRect(0,41,N,15); c.fillRect(42,0,13,N);
        c.strokeStyle='#eeead0b0'; c.setLineDash([6,5]); line([[0,48],[96,48]]); line([[48,0],[48,96]]); c.setLineDash([]);
        for(let y=0;y<2;y++) for(let x=0;x<2;x++){
          const left=8+x*53, top=9+y*52, span=18+seed(x+2*y)*9;
          c.fillStyle=ink+'88'; c.fillRect(left+4,top+5,span,22);
          c.fillStyle=(index+x+y)%3===0 ? copper : middle;
          c.fillRect(left,top,span,22);
          c.strokeStyle=ink+'b4'; c.strokeRect(left,top,span,22);
          c.strokeStyle='#ece6d585'; line([[left+2,top+6],[left+span-2,top+6]]);
          c.fillStyle=ink; c.fillRect(left+6,top+12,4,4);
        }
        break;
      }
      case 'b':
        c.fillStyle=ink; c.fillRect(0,0,N,N);
        c.fillStyle='#aab9aa'; c.fillRect(9,9,78,78);
        c.strokeStyle='#428c8c'; c.lineWidth=3;
        c.strokeRect(14,14,68,68);
        c.fillStyle='#e7e6cd'; c.fillRect(42,25,12,46); c.fillRect(25,42,46,12);
        c.fillStyle=copper; c.fillRect(8,4,14,4); c.fillRect(74,88,14,4);
        break;
      case 'w':
        c.fillStyle=middle; c.fillRect(0,0,N,N);
        c.strokeStyle='#ece9d480';
        for(let y=12;y<N;y+=19) {
          c.beginPath(); c.moveTo(0,y);
          c.bezierCurveTo(22,y-8,72,y+8,N,y); c.stroke();
        }
        break;
      case 'h':
        c.fillStyle=ink+'98'; c.fillRect(0,0,N,N);
        c.strokeStyle=copper; c.lineWidth=3;
        for(let i=0;i<4;i++) {
          const x=9+24*i;
          c.beginPath(); c.moveTo(x,0);
          c.bezierCurveTo(x+19,29,x-17,62,x+8,N); c.stroke();
        }
        break;
      case 's':
        c.strokeStyle='#dae8d131'; line([[20,50],[31,50]]); line([[25,45],[25,55]]);
        c.strokeStyle='#8faab42b'; c.strokeRect(2,2,92,92);
        break;
      case 'a':
        for(let i=0;i<7;i++){
          const x=seed(i+27)*77, y=seed(i+55)*73;
          shape([[x,y+9],[x+9,y],[x+19,y+8],[x+12,y+18]],i%2?middle:ink);
        }
        break;
      case 'v':
        c.fillStyle=middle; c.fillRect(0,0,N,N);
        for(let i=0;i<3;i++) {
          const span=40-i*10;
          shape([[48-span,48],[48,48-span],[48+span,48],[48,48+span]],i%2?middle:ink,'#e7aeb2');
        }
        break;
      case 'x':
        c.fillStyle=ink; c.fillRect(0,0,N,N);
        c.fillStyle=copper; c.fillRect(4,4,88,4); c.fillRect(4,88,88,4);
        c.strokeStyle=middle; c.lineWidth=5; line([[26,26],[70,70]]);line([[70,26],[26,70]]);
        break;
      default:
        c.strokeStyle=ink+'49';
        for(let i=0;i<3;i++){
          const y=36+12*i;
          c.beginPath(); c.moveTo(-4,y);
          c.bezierCurveTo(27,y+(index%2?9:-15),52,y-24,98,y-12);c.stroke();
        }
        c.strokeStyle=ink+'8e'; line([[13,13],[21,13]]); line([[17,9],[17,17]]);
    }
    c.lineWidth=1;
    c.strokeStyle=orbit ? '#c4cad338' : '#38332d4d';
    c.strokeRect(.5,.5,95,95);
    if (tileName[kind]) {
      c.font='700 8px ui-monospace, monospace'; c.textBaseline='bottom';
      const bright = orbit || ['b','x','h'].includes(kind);
      c.fillStyle=bright ? '#1a202c' : ground;
      c.fillRect(3,81,8+tileName[kind].length*5,12);
      c.fillStyle=bright ? '#e6ddd0' : ink;
      c.fillText(tileName[kind],6,92);
    }
    tileCache.set(tag,canvas);
    return canvas;
  }
  const inkRamps = {
    HEAVY:[[18,24,34],[147,75,58],[245,230,200]],
    LIGHT:[[17,25,37],[102,125,135],[246,233,207]],
    COAT:[[16,29,42],[80,127,122],[237,233,205]],
    BIO:[[26,20,29],[141,72,60],[236,209,166]],
    VOID:[[18,18,34],[111,81,123],[236,214,210]],
    HULL:[[18,23,32],[104,114,123],[236,226,205]],
    paper:[[16,23,36],[125,103,92],[239,222,193]],
    skin:[[20,28,43],[146,102,92],[248,224,189]],
  };
  function print(ctx,w,h,style,amount=.65) {
    const image = ctx.getImageData(0,0,w,h), data=image.data;
    const [shadow,mid,light] = inkRamps[style] || inkRamps.paper;
    for(let i=0;i<data.length;i+=4) {
      if(data[i+3]<9) continue;
      const value=(data[i]*.23+data[i+1]*.62+data[i+2]*.15)/255;
      const stepped=value*.74+Math.round(value*12)/12*.26;
      const lower=stepped<.50, t=lower?stepped*2:(stepped-.50)*2;
      const from=lower?shadow:mid, to=lower?mid:light;
      const x=(i/4)%w, y=Math.floor(i/(w*4));
      const hatch=(x+2*y)%9===0 && value>.18 && value<.72 ? 6 : 0;
      for(let c=0;c<3;c++) data[i+c]=data[i+c]*(1-amount)+(from[c]+(to[c]-from[c])*t)*amount-hatch;
    }
    ctx.putImageData(image,0,0);
  }
  function plate(img,style,limit=1600) {
    const scale=Math.min(1,limit/Math.max(img.width,img.height));
    const c=surface(Math.round(img.width*scale),Math.round(img.height*scale));
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(img,0,0,c.width,c.height);
    print(g,c.width,c.height,style,.76);
    return c;
  }
  return {chartTile,print,plate};
})();
