// Оживление одной фотографии: сетка по точкам лица, WebGL, без серверов.
const W = 896, H = 1120;
const RU = [246,161,160,159,158,157,173], RL = [33,7,163,144,145,153,154,155,133];
const LU = [466,388,387,386,385,384,398], LL = [263,249,390,373,374,380,381,382,362];
const RS = [247,30,29,27,28,56,190], LS = [467,260,259,257,258,286,414];
const IN_UP = [78,191,80,81,82,13,312,311,310,415,308], IN_LO = [78,95,88,178,87,14,317,402,318,324,308];
const OUT_LO = [146,91,181,84,17,314,405,321,375];
const LIP_LO = [...IN_LO.slice(1,-1), ...OUT_LO, 77,90,180,85,16,315,404,320,307, 96,89,179,86,15,316,403,319,325];
const LIP_UP = [...IN_UP, 61,185,40,39,37,0,267,269,270,409,291, 76,184,74,73,72,11,302,303,304,408,306, 62,183,42,41,38,12,268,271,272,407,292];
const OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const ss = (a,b,x) => { const t = Math.min(1, Math.max(0, (x-a)/(b-a))); return t*t*(3-2*t); };
const gs = (x,y,cx,cy,s) => Math.exp(-((x-cx)**2+(y-cy)**2)/(2*s*s));

function inside(poly, x, y) {
  let c = false;
  for (let i=0, j=poly.length-1; i<poly.length; j=i++) {
    const [xi,yi] = poly[i], [xj,yj] = poly[j];
    if ((yi>y)!==(yj>y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) c = !c;
  }
  return c;
}
function lineY(pts, x) {
  if (x<=pts[0][0]) return pts[0][1];
  for (let i=1;i<pts.length;i++) if (x<=pts[i][0]) {
    const a=pts[i-1], b=pts[i]; return a[1]+(b[1]-a[1])*(x-a[0])/((b[0]-a[0])||1);
  }
  return pts[pts.length-1][1];
}

export function createAvatar(canvas, img, lm) {
  const gl = canvas.getContext('webgl', {antialias:true, alpha:false, preserveDrawingBuffer:true});
  if (!gl) throw new Error('webgl');
  const P = lm.map(p => [p[0]*W, p[1]*H, -p[2]*W]);          // z вперёд, в пикселях
  const oval = OVAL.map(i => P[i]);
  const cx = (P[234][0]+P[454][0])/2, cy = (P[10][1]+P[152][1])/2 - 40, chin = P[152][1];
  const mx = (P[61][0]+P[291][0])/2, my = (P[13][1]+P[14][1])/2, mh = (P[291][0]-P[61][0])/2;
  // глубина от линии ушей: по краю лица почти ноль, у носа максимум
  const zE = (P[234][2]+P[454][2])/2;
  P.length = 468;                                            // точки радужки не нужны
  P.forEach(p => { p[2] = Math.max(0, p[2]-zE); });
  P.forEach(p => { p[2] *= .25+.75*ss(0, 85, Math.min(...oval.map(o => Math.hypot(o[0]-p[0], o[1]-p[1])))); });
  for (let n=0;n<6;n++) { const z=oval.map(o=>o[2]), m=z.length; oval.forEach((o,i) => { o[2]=(z[(i+m-1)%m]+2*z[i]+z[(i+1)%m])/4; }); }
  const nLm = P.length;
  // три кольца вокруг лица: край не рвётся при повороте
  const ocy = (P[10][1]+chin)/2;
  for (const [k,q] of [[1.07,.92],[1.16,.66],[1.28,.34]])
    oval.forEach(o => P.push([cx+(o[0]-cx)*k, ocy+(o[1]-ocy)*k, o[2]*q]));
  const outer = oval.map(o => [cx+(o[0]-cx)*1.36, ocy+(o[1]-ocy)*1.36]);
  for (let y=-280; y<=H+1; y+=56) for (let x=-336; x<=W+336; x+=56) {
    if (inside(outer, x, y)) continue;
    P.push([x, y, 0]);
  }
  const lo = new Set(LIP_LO), up = new Set(LIP_UP);
  const eyeR = RL.map(i=>P[i]).sort((a,b)=>a[0]-b[0]), eyeL = LL.map(i=>P[i]).sort((a,b)=>a[0]-b[0]);
  const V = P.map(([x,y,z], i) => {
    const v = {x,y,z};
    const d = Math.hypot((x-cx)/270, (y-cy)/(y<cy?390:400));
    v.head = i<nLm ? 1 : 1-ss(1.02, 1.6, d);
    if (y>chin && i>=nLm) v.head *= 1-ss(chin, chin+200, y)*0.6;
    // челюсть
    const skin = Math.exp(-(((x-mx)/150)**2)) * ss(my-4, my+42, y) * (1-ss(chin+8, chin+170, y));
    const arc = Math.sqrt(Math.max(0, 1-((x-mx)/mh)**2));
    v.jaw = lo.has(i) ? Math.max(arc*0.96, skin*arc) : up.has(i) ? -0.10*arc : skin;
    // улыбка
    const a = gs(x,y,P[61][0],P[61][1],46), b = gs(x,y,P[291][0],P[291][1],46);
    const ca = gs(x,y,P[50][0],P[50][1],62), cb = gs(x,y,P[280][0],P[280][1],62);
    v.sx = -17*a + 17*b - 3*ca + 3*cb;
    const e = Math.min(1.25, Math.abs(x-mx)/mh), arcUp = e*e*Math.exp(-(((y-my)/52)**2)) * (e>1 ? Math.exp(-(((e-1)*mh/40)**2)) : 1);
    v.sy = -18*arcUp - 9*ca - 9*cb;
    // брови
    v.brow = -(gs(x,y,P[105][0],P[105][1],46)+gs(x,y,P[334][0],P[334][1],46)
      + .7*gs(x,y,P[107][0],P[107][1],34)+.7*gs(x,y,P[336][0],P[336][1],34)) * 15;
    // веки
    v.lid = 0; v.low = 0;
    const R = RU.includes(i), L = LU.includes(i);
    if (R||L) v.lid = lineY(R?eyeR:eyeL, x)-y;
    else if (RS.includes(i)) v.lid = (lineY(eyeR,x)-y)*0.32;
    else if (LS.includes(i)) v.lid = (lineY(eyeL,x)-y)*0.32;
    const li = IN_LO.indexOf(i); v.shut = li>0 && li<IN_LO.length-1 ? P[IN_UP[li]][1]-y : 0; v.shutX = v.shut ? P[IN_UP[li]][0]-x : 0;
    if ([144,145,153,163,373,374,380,390].includes(i)) v.low = 1;
    return v;
  });
  // сетку строим на приоткрытом рту, чтобы губы не срослись
  const T = V.map(v => [v.x, v.y + v.jaw*60]);
  const tri = Delaunator.from(T).triangles;
  const hole = [...IN_UP, ...IN_LO.slice(1,-1).reverse()].map(i => T[i]);
  const idx = [], lips = new Set([...IN_UP, ...IN_LO]);
  for (let i=0;i<tri.length;i+=3) {
    const [a,b,c] = [tri[i],tri[i+1],tri[i+2]];
    if (lips.has(a) && lips.has(b) && lips.has(c) && inside(hole, (T[a][0]+T[b][0]+T[c][0])/3, (T[a][1]+T[b][1]+T[c][1])/3)) continue;
    idx.push(a,b,c);
  }
  // --- WebGL
  const sh = (t,s) => { const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o);
    if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p,t;varying vec2 u;uniform vec4 m;void main(){u=t;gl_Position=vec4(p*m.xy+m.zw,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 u;uniform sampler2D s;void main(){gl_FragColor=texture2D(s,u);}'));
  gl.linkProgram(pr); gl.useProgram(pr);
  const aP=gl.getAttribLocation(pr,'p'), aT=gl.getAttribLocation(pr,'t'), uM=gl.getUniformLocation(pr,'m');
  gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aT);
  const tex = src => { const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,src);
    for (const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
    return t; };
  const face = tex(img), mouth = tex(mouthTexture());
  const buf = (d,t=gl.ARRAY_BUFFER,u=gl.STATIC_DRAW) => { const b=gl.createBuffer(); gl.bindBuffer(t,b); gl.bufferData(t,d,u); return b; };
  const uv = buf(new Float32Array(P.flatMap(p => [p[0]/W, p[1]/H])));
  const ib = buf(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER);
  const pos = new Float32Array(V.length*2), pb = buf(pos, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  const mP = buf(new Float32Array(44), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), mT = buf(new Float32Array(44), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  const st = {smile:0, jaw:0, blink:0, brow:0, yaw:0, pitch:0, roll:0};

  function draw() {
    const k = Math.min(2, window.devicePixelRatio||1);
    const w = Math.round(canvas.clientWidth*k), h = Math.round(canvas.clientHeight*k);
    if (canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
    const jawPx = 58*st.jaw, shut = Math.max(0, 1-st.jaw*7), cy_=Math.cos(st.yaw), sy=Math.sin(st.yaw), cp=Math.cos(st.pitch), sp=Math.sin(st.pitch);
    const blink = Math.min(1, st.blink + st.smile*0.12), cr=Math.cos(st.roll), sr=Math.sin(st.roll), py=chin+90;
    V.forEach((v,i) => {
      let x = v.x + v.sx*st.smile*(1-st.jaw*.3) + v.shutX*shut;
      let y = v.y + v.sy*st.smile + v.jaw*jawPx + v.shut*shut + v.brow*st.brow + v.lid*blink*.97 - v.low*(st.smile*3+st.blink*2);
      const X=x-cx, Y=y-cy;
      let nx = cx + X*cy_ + v.z*sy, ny = cy + Y*cp + v.z*sp;
      const dx=nx-cx, dy=ny-py;
      nx = cx + dx*cr - dy*sr; ny = py + dx*sr + dy*cr;
      pos[i*2] = x+(nx-x)*v.head; pos[i*2+1] = y+(ny-y)*v.head;
    });
    // кадр: лицо целиком в любом окне
    const area = h-(st.panel||0)*k, s = Math.max(w/1500, area/960), ox=(w-W*s)/2, oy=-14*s;
    gl.viewport(0,0,w,h); gl.clearColor(.6,.66,.69,1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(uM, 2*s/w, -2*s/h, 2*ox/w-1, 1-2*oy/h);
    // рот изнутри
    const a=[], b=[];
    for (let i=0;i<IN_UP.length;i++) {
      const u=IN_UP[i], l=IN_LO[i], ux=pos[u*2], uy=pos[u*2+1], lx=pos[l*2], ly=pos[l*2+1], c=i/(IN_UP.length-1);
      a.push(ux,uy-(i%10?3:0),lx,ly+(i%10?3:0)); b.push(c,0.02, c,Math.min(.98,.02+Math.max(0,ly-uy)/62));
    }
    const bind = (B,A) => { gl.bindBuffer(gl.ARRAY_BUFFER,B); gl.vertexAttribPointer(A,2,gl.FLOAT,false,0,0); };
    bind(mP,aP); gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(a));
    bind(mT,aT); gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(b));
    const bx=[], q=i=>pos[i], x0=q(156)-8, x1=q(616)+8, y0=Math.min(q(157),q(617)), y1=Math.max(q(29),q(157))+4;
    gl.bindTexture(gl.TEXTURE_2D,mouth);
    bx.push(x0,y0-2,x0,y0+Math.min(25,Math.max(0,y1-y0)),x1,y0-2,x1,y0+Math.min(25,Math.max(0,y1-y0)));
      bind(mP,aP); gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(bx));
      bind(mT,aT); gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array([0,.4,0,.5,.01,.4,.01,.5])); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      bind(mP,aP); gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(a));
      bind(mT,aT); gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(b));
    gl.drawArrays(gl.TRIANGLE_STRIP,0,IN_UP.length*2);
    bind(pb,aP); gl.bufferSubData(gl.ARRAY_BUFFER,0,pos); bind(uv,aT);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bindTexture(gl.TEXTURE_2D,face);
    gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
  }
  return {st, draw};
}

function mouthTexture() {
  const c = document.createElement('canvas'); c.width=256; c.height=128;
  const g = c.getContext('2d');
  let f = g.createLinearGradient(0,0,0,128); f.addColorStop(0,'#2a1210'); f.addColorStop(.6,'#3d1a18'); f.addColorStop(1,'#7a3b38');
  g.fillStyle=f; g.fillRect(0,0,256,128);
  const w=[13,15,16,17,20,23,23,20,17,16,15,13], total=w.reduce((a,b)=>a+b,0); let x=128-total/2;
  w.forEach((t,i) => {                                   // верхние зубы
    const e=Math.abs(i-5.5)/5.5, h=36-10*e*e, l=Math.round(222-95*e*e);
    const q=g.createLinearGradient(0,0,0,h); q.addColorStop(0,`rgb(${l-34},${l-46},${l-54})`); q.addColorStop(.5,`rgb(${l},${l-6},${l-18})`); q.addColorStop(1,`rgb(${l-14},${l-20},${l-30})`);
    g.fillStyle=q; g.beginPath(); g.roundRect(x+.1,-6,t-.2,h+6,[0,0,4,4]); g.fill(); x+=t;
  });
  f = g.createLinearGradient(0,0,256,0); f.addColorStop(0,'rgba(20,6,6,.9)'); f.addColorStop(.25,'rgba(20,6,6,0)'); f.addColorStop(.75,'rgba(20,6,6,0)'); f.addColorStop(1,'rgba(20,6,6,.9)');
  g.fillStyle=f; g.fillRect(0,0,256,128);
  return c;
}
