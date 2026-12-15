import * as THREE from 'three';

const { root, reduce, tune } = window.NW;

const giant = document.getElementById('giant');
function fitGiant(){
  const pad = parseFloat(getComputedStyle(root).getPropertyValue('--pad')) || 40;
  const avail = innerWidth - pad * 2;
  giant.style.fontSize = '100px';
  const w = giant.children[0].getBoundingClientRect().width;
  giant.style.fontSize = Math.max(48, Math.floor((100 * avail / w) / 8) * 8) + 'px';
}

const bottomRow = document.querySelector('.visual .bottom');
const smallGrid = matchMedia('(max-width:768px)');
function snapBottom(){
  if (!bottomRow) return;
  const H = bottomRow.parentElement.clientHeight, S = smallGrid.matches ? 48 : 96;
  let bottom = Math.round((H - 32) / S) * S;
  if (bottom > H - 12) bottom -= S;
  bottomRow.style.bottom = (H - bottom) + 'px';
}
snapBottom();
addEventListener('resize', snapBottom);

const grad3 = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
const perm = new Uint8Array(512); { const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i; let s = 7; for (let i = 255; i > 0; i--){ s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
function snoise(x, y, z){
  const F3 = 1/3, G3 = 1/6; const s = (x + y + z) * F3; const i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
  const t = (i + j + k) * G3; const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0){ if (y0 >= z0){ i1=1;j1=0;k1=0;i2=1;j2=1;k2=0; } else if (x0 >= z0){ i1=1;j1=0;k1=0;i2=1;j2=0;k2=1; } else { i1=0;j1=0;k1=1;i2=1;j2=0;k2=1; } }
  else { if (y0 < z0){ i1=0;j1=0;k1=1;i2=0;j2=1;k2=1; } else if (x0 < z0){ i1=0;j1=1;k1=0;i2=0;j2=1;k2=1; } else { i1=0;j1=1;k1=0;i2=1;j2=1;k2=0; } }
  const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3, x2 = x0 - i2 + 2*G3, y2 = y0 - j2 + 2*G3, z2 = z0 - k2 + 2*G3, x3 = x0 - 1 + 3*G3, y3 = y0 - 1 + 3*G3, z3 = z0 - 1 + 3*G3;
  const ii = i & 255, jj = j & 255, kk = k & 255;
  const c = (gx, gy, gz, g) => { let t = 0.6 - gx*gx - gy*gy - gz*gz; if (t < 0) return 0; t *= t; const G = grad3[g % 12]; return t * t * (G[0]*gx + G[1]*gy + G[2]*gz); };
  return 32 * (c(x0,y0,z0, perm[ii+perm[jj+perm[kk]]]) + c(x1,y1,z1, perm[ii+i1+perm[jj+j1+perm[kk+k1]]]) + c(x2,y2,z2, perm[ii+i2+perm[jj+j2+perm[kk+k2]]]) + c(x3,y3,z3, perm[ii+1+perm[jj+1+perm[kk+1]]]));
}

const TEXTURE = 0;
function texturize(geo, aroundX = false){
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++){
    v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
    const a = (aroundX ? uv.getX(i) : uv.getY(i)) * Math.PI * 2, S = (aroundX ? uv.getY(i) : uv.getX(i)) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a), cs = Math.cos(S), ss = Math.sin(S);
    const drift = snoise(cs * 1.3 + ca * 0.6, ss * 1.3, sa * 0.6) * 2.2;
    const streak = Math.pow(0.5 + 0.5 * Math.sin(a * 13 + drift), 3) * 0.03;
    const fine = snoise(cs * 8, ss * 8 + ca * 2.5, sa * 2.5) * 0.008;
    const lump = snoise(v.x * 0.6, v.y * 0.6, v.z * 0.6) * 0.05;
    const d = (streak + fine + lump) * TEXTURE;
    pos.setXYZ(i, v.x + n.x * d, v.y + n.y * d, v.z + n.z * d);
  }
  geo.computeVertexNormals();
  const shared = new Map(), sums = new Array(pos.count);
  for (let i = 0; i < pos.count; i++){
    const key = Math.round(pos.getX(i) * 1e4) + '|' + Math.round(pos.getY(i) * 1e4) + '|' + Math.round(pos.getZ(i) * 1e4);
    let sum = shared.get(key);
    if (!sum) shared.set(key, sum = new THREE.Vector3());
    sum.x += nor.getX(i); sum.y += nor.getY(i); sum.z += nor.getZ(i);
    sums[i] = sum;
  }
  for (let i = 0; i < pos.count; i++){
    n.copy(sums[i]).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}

let api = null;
const SOFT = (() => {
  try{
    const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
    if (!g) return true;
    const d = g.getExtension('WEBGL_debug_renderer_info');
    const name = String(d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER));
    const lose = g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return /swiftshader|basic render|llvmpipe|softpipe|software|warp/i.test(name);
  }catch(e){ return true; }
})();
const phys = o => {
  if (!SOFT) return new THREE.MeshPhysicalMaterial(o);
  const { clearcoat, clearcoatRoughness, ...rest } = o;
  return new THREE.MeshStandardMaterial(rest);
};

function init(){
  const lite = SOFT;
  const canvas = document.getElementById('gl');
  let renderer;
  try{ renderer = new THREE.WebGLRenderer({ canvas, antialias:!lite, alpha:true, powerPreference:'high-performance' }); }catch(e){ return null; }
  root.classList.add('gl-on');
  const DPR = lite ? 0.6 : Math.min(devicePixelRatio || 1, innerWidth < 768 ? 2.5 : 1.5);
  const Q = lite ? 0.4 : 1;
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const buildEnv = r => {
    const pmrem = new THREE.PMREMGenerator(r);
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x8f95a8);
    const lamp = (w, h, x, y, z, rx, ry, p) => { const m = new THREE.MeshBasicMaterial({ side:THREE.DoubleSide }); m.color.setRGB(p * 1.3, p * 1.3, p * 1.3); const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pl.position.set(x, y, z); pl.rotation.set(rx, ry, 0); env.add(pl); };
    lamp(10, 3, 0, 5, 0, Math.PI / 2, 0, 7); lamp(1.2, 8, -6, 0.5, 1, 0, Math.PI / 2, 5); lamp(1.2, 8, 6, 0.5, -1, 0, -Math.PI / 2, 4);
    lamp(6, 0.8, 0, 1.6, -6, 0, 0, 3); lamp(12, 6, 0, 0, 8, 0, Math.PI, 0.45); lamp(3, 3, 3.5, -3, 4, -0.6, -0.5, 2);
    const tex = pmrem.fromScene(env, 0.035).texture;
    pmrem.dispose();
    return tex;
  };
  scene.environment = buildEnv(renderer);
  scene.environmentIntensity = 1.6;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const skin = phys({ color:0x1e00ff, metalness:0, roughness:0.08, clearcoat:1, clearcoatRoughness:0.03, envMapIntensity:1.3 });

  const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
  function tubeShape(points, r, closed = false, seg = 420){
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(points.map(v3), closed, 'centripetal');
    g.add(new THREE.Mesh(texturize(new THREE.TubeGeometry(curve, Math.round(seg * Q), r, Math.round(72 * Q), closed)), skin));
    if (!closed) [0, 1].forEach(t => { const cap = new THREE.Mesh(texturize(new THREE.SphereGeometry(r * 1.02, Math.round(72 * Q), Math.round(48 * Q)), true), skin); cap.position.copy(curve.getPoint(t)); g.add(cap); });
    return g;
  }

  const foilHW = [];
  const sm3 = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const FOIL = { height:3.7, puff:0.75, relief:62 };
  const FINE = innerWidth < 768 ? { crimp:12, crimpAmt:0.006, crease:0.5 } : { crimp:30, crimpAmt:0.02, crease:1 };
  function foilLetter(ch, stretchX, seed){
    const PX = 320, SW = PX * 0.1, pad = Math.round(PX * 0.1);
    const font = `700 ${PX}px Pretendard, 'Noto Sans KR', sans-serif`;
    const c = document.createElement('canvas'); let x = c.getContext('2d');
    x.font = font;
    const mt = x.measureText(ch);
    const gw = (mt.actualBoundingBoxLeft + mt.actualBoundingBoxRight) * stretchX + SW, gh = mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent + SW;
    c.width = Math.ceil(gw + pad * 2); c.height = Math.ceil(gh + pad * 2);
    x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    x.translate(pad + SW / 2 + mt.actualBoundingBoxLeft * stretchX, pad + SW / 2 + mt.actualBoundingBoxAscent);
    x.scale(stretchX, 1);
    x.font = font; x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.lineWidth = SW / stretchX;
    x.fillText(ch, 0, 0); x.strokeText(ch, 0, 0);
    const w = c.width, h = c.height;
    const M = c.getContext('2d').getImageData(0, 0, w, h).data, mask = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = M[i * 4] / 255;
    const boxes = sigma => {
      const wl0 = Math.floor(Math.sqrt(4 * sigma * sigma + 1)), wl = wl0 % 2 ? wl0 : wl0 - 1;
      const m = Math.round((12 * sigma * sigma - 3 * wl * wl - 12 * wl - 9) / (-4 * wl - 4));
      return [0, 1, 2].map(k => (k < m ? wl : wl + 2));
    };
    const pass = (src, dst, r, horiz) => {
      const n = horiz ? w : h, lines = horiz ? h : w, step = horiz ? 1 : w, inv = 1 / (2 * r + 1);
      for (let l = 0; l < lines; l++){
        const base = horiz ? l * w : l;
        let sum = 0;
        for (let k = 0; k <= r && k < n; k++) sum += src[base + k * step];
        for (let k = 0; k < n; k++){
          dst[base + k * step] = sum * inv;
          const add = k + r + 1, sub = k - r;
          if (add < n) sum += src[base + add * step];
          if (sub >= 0) sum -= src[base + sub * step];
        }
      }
    };
    const blurOf = sigma => {
      let a = Float32Array.from(mask), b = new Float32Array(w * h);
      boxes(sigma).forEach(size => { const r = (size - 1) / 2; pass(a, b, r, true); pass(b, a, r, false); });
      return a;
    };
    const S = blurOf(PX * 0.03), B1 = blurOf(PX * 0.07), B2 = blurOf(PX * 0.28);
    const H = new Float32Array(w * h), A = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++){
      const i = y * w + x2, m = mask[i], s = S[i], b = B1[i] * 0.35 + B2[i] * 0.65;
      const nx = x2 / PX, ny = y / PX;
      const inside = sm3(0.7, 0.97, s), t = Math.min(1, b * 1.6), pillow = Math.sqrt(1 - (1 - t) * (1 - t));
      const crease = 0.7 * Math.pow(1 - Math.abs(snoise(nx * 3.2, ny * 3.2, seed)), 5) + 0.3 * Math.pow(1 - Math.abs(snoise(nx * 6.5, ny * 6.5, seed + 3)), 6);
      const dent = snoise(nx * 1.4, ny * 1.4, seed + 7);
      const fold = Math.pow(1 - pillow, 1.5) * crease * 1.6;
      const band = (1 - inside) * m;
      const crimp = Math.pow(1 - Math.abs(snoise(nx * FINE.crimp, ny * FINE.crimp, seed + 11)), 3);
      H[i] = inside * (pillow * 0.94 + dent * 0.02 - fold * 0.04 * FINE.crease) + band * (0.03 + crimp * FINE.crimpAmt);
      A[i] = m;
    }
    const dC = document.createElement('canvas');
    dC.width = w; dC.height = h;
    const dI = dC.getContext('2d').createImageData(w, h);
    for (let i = 0; i < w * h; i++){ const p = i * 4; dI.data[p + 1] = A[i] * 255; dI.data[p + 3] = 255; }
    dC.getContext('2d').putImageData(dI, 0, 0);
    const data = new THREE.CanvasTexture(dC);
    data.anisotropy = 4;

    const unit = FOIL.height / gh, PW = w * unit, PH = h * unit, puff = FOIL.puff;
    const heightAt = (u, v) => {
      const fx = u * (w - 1), fy = (1 - v) * (h - 1), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      const a = H[y0 * w + x0] * (1 - tx) + H[y0 * w + x1] * tx, b = H[y1 * w + x0] * (1 - tx) + H[y1 * w + x1] * tx;
      return Math.max(0, a * (1 - ty) + b * ty);
    };
    const SEG = Math.round(280 * Q);
    const front = new THREE.PlaneGeometry(PW, PH, SEG, Math.round(SEG * PH / PW));
    const pos = front.attributes.position, uvs = front.attributes.uv;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, heightAt(uvs.getX(i), uvs.getY(i)) * puff);
    front.computeVertexNormals();
    const back = front.clone();
    const bp = back.attributes.position;
    for (let i = 0; i < bp.count; i++) bp.setZ(i, -bp.getZ(i));
    const idx = back.index.array;
    for (let i = 0; i < idx.length; i += 3){ const s = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = s; }
    back.computeVertexNormals();

    const mat = phys({ color:0x1e00ff, metalness:0.4, roughness:0.22, clearcoat:0.6, clearcoatRoughness:0.06,
      alphaMap:data, alphaTest:0.5, side:THREE.DoubleSide });
    const depth = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, alphaMap:data, alphaTest:0.5, side:THREE.DoubleSide });
    const g = new THREE.Group();
    [front, back].forEach(geo => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.customDepthMaterial = depth;
      g.add(mesh);
    });
    foilHW.push(gw / 2 * unit);
    return [g];
  }
  const letterParts = [foilLetter('N', 1, 1.3), foilLetter('O', 1.25, 4.1), foilLetter('D', 1, 7.7), foilLetter('E', 1, 9.9)];
  const nodeInner = new THREE.Group(), nodeWord = new THREE.Group();
  nodeWord.add(nodeInner);
  const letters = letterParts.map((parts, i) => {
    const g = new THREE.Group();
    parts.forEach(p => g.add(p));
    nodeInner.add(g);
    return { g, hx:0, hy:0, p:new THREE.Vector3(), v:new THREE.Vector3(), r:new THREE.Vector3(), w:new THREE.Vector3(), seed:i * 7.3 + 1, placed:false, active:false };
  });

  const HALF_W = 1.4, HALF_H = 1.9, LETTER_HW = foilHW;
  letters.forEach((l, i) => { l.hw = LETTER_HW[i] + 0.03; l.hh = HALF_H; });
  const ROT_MAX = { x:0.55, y:0.6, z:0.38 };
  const bounds = { xMax:1, halfW:1, yTop:1, yBot:-1, dropY:10, ceil:1 };

  function layoutLetters(narrow, visW, visH, H){
    const HW = LETTER_HW;
    let spots;
    if (narrow){ const g = 0.04; spots = [[-(HW[0] + g), 2.1], [HW[1] + g, 2.1], [-(HW[2] + g), -2.1], [HW[3] + g, -2.1]]; }
    else { const ys = [0.18, -0.12, 0.12, -0.18]; let x = 0; spots = HW.map((hw, i) => { if (i) x += HW[i - 1] + 0.11 + hw; return [x, ys[i]]; }); }
    const ext = (i, axis) => axis ? 1.85 : HW[i];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    spots.forEach((p, i) => { x0 = Math.min(x0, p[0] - ext(i, 0)); x1 = Math.max(x1, p[0] + ext(i, 0)); y0 = Math.min(y0, p[1] - ext(i, 1)); y1 = Math.max(y1, p[1] + ext(i, 1)); });
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    spots.forEach(p => { p[0] -= cx; p[1] -= cy; });
    const wordW = x1 - x0, wordH = y1 - y0;
    const k = Math.min(visW * (narrow ? 0.98 : 0.97) / wordW, visH * (narrow ? 0.74 : 0.66) / wordH);
    nodeInner.scale.setScalar(k);
    const halfW = visW / 2 / k, halfH = visH / 2 / k;
    bounds.halfH = halfH;
    bounds.halfW = halfW;
    bounds.dropY = halfH + HALF_H + 1;
    const perPx = visH / k / H, homeY = Math.max(...spots.map(s => Math.abs(s[1])));
    bounds.xMax = Math.max(Math.abs(spots[0][0]) + 0.15, halfW - HALF_W);
    bounds.yTop = Math.max(homeY, halfH - HALF_H - 144 * perPx);
    bounds.ceil = halfH - HALF_H - 72 * perPx;
    bounds.yBot = -Math.max(homeY, halfH - HALF_H - 104 * perPx);
    letters.forEach((l, i) => {
      [l.hx, l.hy] = spots[i];
      if (!l.placed || reduce){ l.p.set(l.hx, l.hy, 0); l.placed = true; }
      l.g.position.copy(l.p);
    });
  }

  const poke = { x:0, y:0, on:false };
  function pokeLetters(){
    if (!poke.on) return;
    letters.forEach(l => {
      if (!l.active) return;
      const dx = l.p.x - poke.x, dy = l.p.y - poke.y;
      const inside = (dx / l.hw) ** 2 + (dy / l.hh) ** 2 < 1;
      if (inside && !l.poked){
        const len = Math.hypot(dx, dy) || 1, f = 2.6;
        l.v.x += dx / len * f; l.v.y += dy / len * f; l.v.z += 0.6;
        l.w.z += (dx / len) * -0.9; l.w.x += (dy / len) * 0.5; l.w.y += (dx / len) * -0.5;
      }
      l.poked = inside;
    });
  }
  function stepLetters(dt, t){
    pokeLetters();
    letters.forEach(l => {
      if (!l.active) return;
      const a = l.seed, T = t * 0.23;
      const ax = (l.hx - l.p.x) * 0.45 + snoise(T, a, 0) * 1.5;
      const ay = (l.hy - l.p.y) * 0.45 + snoise(a, T, 3) * 1.5;
      const az = -l.p.z * 1.2 + snoise(T, 5, a) * 0.8;
      l.w.x += ((-l.r.x * 2.4) + snoise(T * 1.4, a, 7) * 0.45) * dt;
      l.w.y += ((-l.r.y * 2.4) + snoise(a, T * 1.4, 9) * 0.6) * dt;
      l.w.z += ((-l.r.z * 2.6) + snoise(11, a, T * 1.4) * 0.3) * dt;

      if (Math.random() < dt * 0.18){
        const ang = Math.random() * Math.PI * 2, f = 0.6 + Math.random() * 1.1;
        l.v.x += Math.cos(ang) * f; l.v.y += Math.sin(ang) * f;
        l.w.z += (Math.random() - 0.5) * 0.8;
      }

      l.v.x += ax * dt; l.v.y += ay * dt; l.v.z += az * dt;
      l.v.multiplyScalar(Math.exp(-0.75 * dt));
      l.w.multiplyScalar(Math.exp(-1.1 * dt));
      l.v.clampLength(0, 11);
      l.p.addScaledVector(l.v, dt);
      l.r.addScaledVector(l.w, dt);
    });

    for (let i = 0; i < letters.length; i++) for (let j = i + 1; j < letters.length; j++){
      const A = letters[i], B = letters[j];
      if (!A.active || !B.active) continue;
      const dx = B.p.x - A.p.x, dy = B.p.y - A.p.y;
      const q = Math.hypot(dx / (A.hw + B.hw), dy / (A.hh + B.hh));
      if (q >= 1) continue;
      const len = Math.hypot(dx, dy) || 1, nx = dx / len, ny = dy / len;
      const push = (1 - q) * len * 0.5 + 0.001;
      A.p.x -= nx * push; A.p.y -= ny * push; B.p.x += nx * push; B.p.y += ny * push;
      const vn = (B.v.x - A.v.x) * nx + (B.v.y - A.v.y) * ny;
      if (vn < 0){
        const imp = -1.3 * vn / 2;
        A.v.x -= nx * imp; A.v.y -= ny * imp; B.v.x += nx * imp; B.v.y += ny * imp;
        A.w.z -= imp * 0.25; B.w.z += imp * 0.25;
      }
    }

    letters.forEach(l => {
      if (!l.active){
        l.g.position.copy(l.p);
        l.g.rotation.set(l.r.x - m.y * 0.22, l.r.y + m.x * 0.3, l.r.z);
        return;
      }
      const xm = Math.max(Math.abs(l.hx) + 0.15, bounds.halfW - l.hw);
      if (l.p.x > xm){ l.p.x = xm; l.v.x *= -0.8; l.w.z += l.v.y * 0.15; }
      if (l.p.x < -xm){ l.p.x = -xm; l.v.x *= -0.8; l.w.z -= l.v.y * 0.15; }
      if (l.p.y > bounds.yTop){ l.p.y = bounds.yTop; l.v.y *= -0.8; l.w.z -= l.v.x * 0.15; }
      if (l.p.y < bounds.yBot){ l.p.y = bounds.yBot; l.v.y *= -0.8; l.w.z += l.v.x * 0.15; }
      for (const c of ['x', 'y', 'z']) if (Math.abs(l.r[c]) > ROT_MAX[c]){ l.r[c] = Math.sign(l.r[c]) * ROT_MAX[c]; l.w[c] *= -0.4; }
      l.g.position.copy(l.p);
      l.g.rotation.set(l.r.x - m.y * 0.22, l.r.y + m.x * 0.3, l.r.z);
    });
  }

  const holder = new THREE.Group();
  scene.add(holder);
  holder.add(nodeWord);
  nodeWord.visible = false;
  scene.add(new THREE.AmbientLight(0xffffff, 0.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(1.6, 3.2, 8); scene.add(key);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left:-10, right:10, top:7, bottom:-7, near:1, far:24 });
  key.shadow.radius = 7;
  key.shadow.blurSamples = 12;
  nodeWord.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ color:0x1a2140, opacity:0.22, toneMapped:false }));
  wall.position.z = -1;
  wall.receiveShadow = true;
  scene.add(wall);

  const TITLE_Z = -1.01;
  const tCanvas = document.createElement('canvas'), tCtx = tCanvas.getContext('2d');
  const tTex = new THREE.CanvasTexture(tCanvas);
  tTex.colorSpace = THREE.SRGBColorSpace; tTex.minFilter = THREE.LinearFilter; tTex.generateMipmaps = false;
  const titleChars = [...giant.children[0].textContent].map(c => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map:tTex, transparent:true, opacity:0, depthWrite:false, toneMapped:false }));
    mesh.position.z = TITLE_Z;
    scene.add(mesh);
    return { c, mesh, v:0, u0:0, u1:1 };
  });
  let titleDirty = false;
  function drawTitle(W, H){
    const el = giant.children[0], cs = getComputedStyle(el), r = el.getBoundingClientRect(), hr = visual.getBoundingClientRect();
    const fontPx = parseFloat(cs.fontSize), font = `700 ${cs.fontSize} Pretendard, 'Noto Sans KR', sans-serif`, text = el.textContent;
    const setType = spacing => { tCtx.font = font; if ('letterSpacing' in tCtx) tCtx.letterSpacing = spacing; tCtx.textBaseline = 'alphabetic'; };
    setType(cs.letterSpacing);
    const mtx = tCtx.measureText(text), asc = mtx.actualBoundingBoxAscent, desc = mtx.actualBoundingBoxDescent;
    const x0 = r.left - hr.left, base = r.top - hr.top + r.height / 2 + (asc - desc) / 2;
    const padX = Math.ceil(fontPx * 0.08) + 2, padY = 8, bandTop = base - asc - padY, bandH = asc + desc + padY * 2;
    const lefts = titleChars.map((_, i) => x0 + tCtx.measureText(text.slice(0, i)).width);
    setType('0px');
    const cells = titleChars.map(t => Math.ceil(tCtx.measureText(t.c).width) + padX * 2);
    const atlasW = cells.reduce((a, b) => a + b, 0);
    const scale = Math.min(DPR, 4096 / atlasW);
    const cw = Math.round(atlasW * scale), ch = Math.round(bandH * scale);
    if (tCanvas.width !== cw || tCanvas.height !== ch){ tCanvas.width = cw; tCanvas.height = ch; tTex.dispose(); }
    tCtx.setTransform(scale, 0, 0, scale, 0, 0);
    tCtx.clearRect(0, 0, atlasW, bandH);
    setType('0px');
    tCtx.fillStyle = getComputedStyle(root).getPropertyValue('--t1').trim();
    const unit = 2 * (camera.position.z - TITLE_Z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / H;
    let ax = 0;
    titleChars.forEach((t, i) => {
      tCtx.fillText(t.c, ax + padX, padY + asc);
      t.u0 = ax / atlasW; t.u1 = (ax + cells[i]) / atlasW;
      t.mesh.scale.set(cells[i] * unit, bandH * unit, 1);
      t.mesh.position.x = (lefts[i] - padX + cells[i] / 2 - W / 2) * unit;
      t.mesh.position.y = (H / 2 - bandTop - bandH / 2) * unit;
      ax += cells[i];
    });
    tTex.needsUpdate = true;
    applyTitle();
  }
  function applyTitle(){
    titleDirty = false;
    titleChars.forEach(t => {
      const s = 1 - t.v, uv = t.mesh.geometry.attributes.uv;
      uv.setXY(0, t.u0, 1 + s); uv.setXY(1, t.u1, 1 + s); uv.setXY(2, t.u0, s); uv.setXY(3, t.u1, s);
      uv.needsUpdate = true;
      t.mesh.material.opacity = t.v;
    });
  }

  const visual = document.getElementById('visual');
  let visualOn = true;
  new IntersectionObserver(([e]) => { visualOn = e.isIntersecting; }).observe(visual);
  function layout(){
    const W = visual.clientWidth, H = visual.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    const visH = 2 * 10 * Math.tan(THREE.MathUtils.degToRad(15));
    layoutLetters(W < 768, visH * camera.aspect, visH, H);
    drawTitle(W, H);
  }
  layout();
  addEventListener('resize', () => { fitGiant(); layout(); });

  const m = new THREE.Vector2(), mt = new THREE.Vector2();
  addEventListener('pointermove', e => {
    mt.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const hr = visual.getBoundingClientRect();
    poke.on = e.clientY >= hr.top && e.clientY <= hr.bottom;
    poke.x = ((e.clientX - hr.left) / hr.width * 2 - 1) * bounds.halfW;
    poke.y = -((e.clientY - hr.top) / hr.height * 2 - 1) * bounds.halfH;
  });
  document.documentElement.addEventListener('pointerleave', () => { mt.set(0, 0); poke.on = false; });

  function showTitle(){
    if (reduce){ titleChars.forEach(c => { c.v = 1; }); applyTitle(); return; }
    gsap.to(titleChars, { v:1, duration:1, ease:'power3.out', stagger:0.06, onUpdate:() => { titleDirty = true; } });
  }
  function drop(){
    nodeWord.visible = true;
    if (reduce) return;
    const order = [1, 3, 0, 2];
    letters.forEach((l, i) => {
      const side = i % 2 ? -1 : 1, top = Math.max(l.hy, bounds.ceil);
      l.g.visible = false;
      if (visual.clientWidth < 768){
        l.p.set(l.hx, -(bounds.dropY - 0.9), 0.4);
        l.r.set(0.1, side * 0.15, side * 0.2);
        l.v.set(0, 0, 0); l.w.set(0, 0, 0);
        gsap.timeline({ delay:order[i] * 0.1, onStart:() => { l.g.visible = true; }, onComplete:() => { l.active = true; } })
          .to(l.p, { y:l.hy + 0.35, duration:1.1, ease:'power2.out' }, 0)
          .to(l.p, { y:l.hy, duration:0.9, ease:'sine.inOut' }, 1.1)
          .to(l.p, { z:0, duration:1.4, ease:'sine.out' }, 0)
          .to(l.r, { x:0, y:0, duration:1.3, ease:'sine.inOut' }, 0)
          .to(l.r, { z:-side * 0.08, duration:1.1, ease:'sine.inOut' }, 0)
          .to(l.r, { z:0, duration:0.9, ease:'sine.inOut' }, 1.1);
        return;
      }
      l.p.set(l.hx - side * 0.5, -(bounds.dropY - 0.9), 0.4);
      l.r.set(0.1, side * 0.2, side * 0.28);
      l.v.set(0, 0, 0); l.w.set(0, 0, 0);
      gsap.timeline({ delay:order[i] * 0.08, onStart:() => { l.g.visible = true; }, onComplete:() => { l.active = true; } })
        .to(l.p, { y:top, duration:1.1, ease:'power1.in' }, 0)
        .to(l.p, { y:top - 0.4, duration:0.3, ease:'sine.out' }, 1.1)
        .to(l.p, { y:top - 0.1, duration:0.3, ease:'sine.inOut' }, 1.4)
        .to(l.p, { y:l.hy, duration:1.2, ease:'sine.inOut' }, 1.7)
        .to(l.p, { x:l.hx, duration:1.6, ease:'sine.inOut' }, 0)
        .to(l.p, { z:0, duration:1.4, ease:'sine.out' }, 0)
        .to(l.r, { x:0, y:0, duration:1.3, ease:'sine.inOut' }, 0)
        .to(l.r, { z:-side * 0.1, duration:1.1, ease:'sine.inOut' }, 0)
        .to(l.r, { z:side * 0.14, duration:0.3, ease:'sine.out' }, 1.1)
        .to(l.r, { z:0, duration:1.2, ease:'sine.inOut' }, 1.4);
    });
  }

  nodeWord.visible = true;
  renderer.render(scene, camera);
  nodeWord.visible = false;
  renderer.render(scene, camera);

  let t = 0, last = performance.now();
  renderer.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visualOn) return;
    t += dt;
    m.lerp(mt, 0.05);
    if (nodeWord.visible && !reduce) stepLetters(dt, t);
    if (titleDirty) applyTitle();
    renderer.render(scene, camera);
  });
  return { showTitle, drop };
}

(function about(){
  const sec = document.getElementById('about'), parts = [...sec.querySelectorAll('.about-title, .about-copy')];
  const chars = [];
  const walk = node => [...node.childNodes].forEach(c => {
    if (c.nodeType === 3){
      const frag = document.createDocumentFragment();
      [...c.textContent].forEach(ch => {
        if (/\s/.test(ch)){ frag.append(ch); return; }
        const s = document.createElement('span');
        s.className = 'c'; s.textContent = ch;
        chars.push(s); frag.append(s);
      });
      c.replaceWith(frag);
    } else walk(c);
  });
  parts.forEach(walk);
  const marks = [...sec.querySelectorAll('.hl')].map(m => ({ m, cs:[...m.querySelectorAll('.c')] }));
  const sweep = () => marks.forEach(({ m, cs }) => m.style.setProperty('--hl', (cs.filter(c => c.classList.contains('on')).length / cs.length * 100) + '%'));
  if (reduce){ chars.forEach(c => c.classList.add('on')); sweep(); return; }

  let lit = 0, queued = false;
  const update = () => {
    queued = false;
    const vh = innerHeight, y = scrollY;
    const start = parts[0].getBoundingClientRect().top + y - vh * tune.fillStart / 100;
    const end = Math.min(parts[parts.length - 1].getBoundingClientRect().bottom + y - vh * tune.fillEnd / 100, document.documentElement.scrollHeight - vh);
    const p = end > start ? Math.min(1, Math.max(0, (y - start) / (end - start))) : (y >= start ? 1 : 0);
    const n = Math.round(p * chars.length);
    for (let i = Math.min(n, lit); i < Math.max(n, lit); i++) chars[i].classList.toggle('on', i < n);
    sweep();
    lit = n;
  };
  addEventListener('scroll', () => { if (!queued){ queued = true; requestAnimationFrame(update); } }, { passive:true });
  addEventListener('resize', update);
  update();
})();

(function aboutSlides(){
  const fig = document.querySelector('.about-figure');
  if (!fig || !fig.querySelector('#mvS1') || !window.gsap) return;
  const $ = id => document.getElementById(id), q = sel => [...fig.querySelectorAll(sel)];
  const title = $('mvTitle'), live = $('mvLive'), dots = [...$('mvDots').children];
  const slides = [$('mvS1'), $('mvS2'), $('mvS3'), $('mvS4')];
  const TITLES = ['작은 디테일이 완성도를 가릅니다', '컴포넌트 단위로 나눠 설계합니다', '같은 컴포넌트를 모든 페이지에', '버튼 하나, 여백과 글자 한 줄까지'];
  const ease = 'power3.inOut';
  const goodParts = () => [...q('.s1-good .c1-tit'), ...q('.s1-good .c1-txt'), ...q('.s1-good .c1-btn')];
  const unevenGaps = (root) => { gsap.set(q(root + ' .c1-tit'), { y:-16 }); gsap.set(q(root + ' .c1-txt'), { y:-2 }); gsap.set(q(root + ' .c1-btn'), { y:-16 }); };
  const bar = (x1, x2, y, color) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}" stroke-width="2"/><line x1="${x1}" y1="${y - 6}" x2="${x1}" y2="${y + 6}" stroke="${color}" stroke-width="2"/><line x1="${x2}" y1="${y - 6}" x2="${x2}" y2="${y + 6}" stroke="${color}" stroke-width="2"/>`;
  const padBars = (cls, cx, shift, color) => {
    const label = q(cls + ' text')[0], half = label.getComputedTextLength() * 1.8 / 2;
    if (!half) return;
    const l = cx - half + shift * 1.8, r = cx + half + shift * 1.8;
    q(cls + '-pad')[0].innerHTML = bar(cx - 126, l - 4, 382, color) + bar(r + 4, cx + 126, 382, color);
  };
  const ENTER = [
    () => [...q('.s1-bad'), ...q('#mvS1 .mv-arw'), ...q('.s1-good'), ...q('.s1-bad-bars'), ...q('.s1-bad-chip')],
    null, null,
    () => [...q('.s4-l'), ...q('#mvS4 .mv-arw'), ...q('.s4-r'), ...q('.s4-bad-pad'), ...q('.s4-bad-chip')]
  ];
  const hide = items => gsap.set(items, { opacity:0, y:20 });
  const enter = (tl, items) => tl.to(items, { opacity:1, y:0, duration:0.6, ease:'power3.out', stagger:0.1 });
  const starts = [
    () => { unevenGaps('.s1-bad'); unevenGaps('.s1-good'); gsap.set([...q('.s1-good-bars'), ...q('.s1-good-chip')], { opacity:0 }); hide(ENTER[0]()); },
    () => { gsap.set(q('.s2-tile'), { opacity:0, y:16 }); },
    () => { gsap.set(q('.mv-page'), { opacity:0, y:18 }); gsap.set([...q('.s3-src'), ...q('.s3-links'), ...q('.mv-pick')], { opacity:0 }); },
    () => { padBars('.s4-bad', 215, 10, '#f0466e'); padBars('.s4-good', 585, 0, '#1557f3'); gsap.set([...q('.s4-bad'), ...q('.s4-good')], { x:10, y:-6 }); gsap.set([...q('.s4-good-chip'), ...q('.s4-good-pad')], { opacity:0 }); hide(ENTER[3]()); }
  ];
  const build = [
    () => enter(gsap.timeline({ paused:true }), ENTER[0]()).to({}, { duration:0.4 })
      .to(goodParts(), { y:0, duration:0.8, ease, stagger:0.08 })
      .to([...q('.s1-good-bars'), ...q('.s1-good-chip')], { opacity:1, duration:0.4 }),
    () => gsap.timeline({ paused:true }).to({}, { duration:0.2 })
      .to(q('.s2-tile'), { opacity:1, y:0, duration:0.6, ease:'power3.out', stagger:0.08 }),
    () => gsap.timeline({ paused:true })
      .to(q('.mv-page'), { opacity:1, y:0, duration:0.6, stagger:0.15, ease:'power3.out' })
      .to(q('.s3-src'), { opacity:1, duration:0.4 }, '-=0.2')
      .to(q('.s3-links'), { opacity:1, duration:0.5 })
      .to(q('.mv-pick'), { opacity:1, duration:0.35, stagger:0.12 }, '-=0.2'),
    () => enter(gsap.timeline({ paused:true }), ENTER[3]()).to({}, { duration:0.4 })
      .to(q('.s4-good'), { x:0, y:0, duration:0.7, ease:'back.out(1.4)' })
      .to([...q('.s4-good-chip'), ...q('.s4-good-pad')], { opacity:1, duration:0.4 })
  ];
  const tls = starts.map((st, i) => { st(); return build[i](); });
  let cur = 0;
  const show = (n, play) => {
    cur = (n + slides.length) % slides.length;
    slides.forEach((s, i) => { s.style.display = i === cur ? '' : 'none'; });
    dots.forEach((d, i) => d.setAttribute('aria-current', String(i === cur)));
    title.textContent = TITLES[cur];
    live.textContent = (cur + 1) + ' / 4. ' + TITLES[cur];
    tls.forEach((t, i) => { if (i !== cur) t.pause(); });
    tls[cur].pause(0); starts[cur]();
    if (reduce){ gsap.set(title, { opacity:1, y:0 }); tls[cur].progress(1); }
    else if (play){ gsap.fromTo(title, { opacity:0, y:12 }, { opacity:1, y:0, duration:0.5, ease:'power3.out', overwrite:true }); tls[cur].play(0); }
    else gsap.set(title, { opacity:0 });
  };
  dots.forEach((d, i) => d.addEventListener('click', () => show(i, true)));
  let dragX = null;
  fig.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('.mv-nav')) return;
    dragX = e.clientX;
  });
  fig.addEventListener('pointerup', e => {
    if (dragX === null) return;
    const dx = e.clientX - dragX; dragX = null;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1), true);
  });
  fig.addEventListener('pointercancel', () => { dragX = null; });
  fig.addEventListener('dragstart', e => e.preventDefault());
  show(0, false);
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting){ io.disconnect(); if (cur === 0) show(0, true); } }, { threshold:0.4 });
  io.observe(fig);
})();

(() => {
  const sec = document.getElementById('services');
  const stage = sec && sec.querySelector('.ring-stage'), ring = sec && sec.querySelector('.ring');
  if (!stage || !ring) return;

  const originals = [...ring.children];
  if (originals.length < 8) originals.forEach((card, k) => {
    const copy = card.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.inert = true;
    copy.style.setProperty('--i', originals.length + k);
    copy.querySelectorAll('h3').forEach(h => { const p = document.createElement('p'); p.className = h.className; p.textContent = h.textContent; h.replaceWith(p); });
    ring.append(copy);
  });
  const N = ring.children.length, STEP = 360 / N;
  stage.style.setProperty('--step', STEP + 'deg');
  const TILT = -6 * Math.PI / 180, titleEl = sec.querySelector('.sec-title'), nextSec = sec.nextElementSibling,
    nextHead = nextSec && (nextSec.querySelector('.sec-head') || nextSec.firstElementChild);
  const size = () => {
    const card = ring.offsetWidth, R = card / (2 * Math.sin(Math.PI / N)), half = card * (0.5 - 0.033), W = stage.offsetWidth;
    const mo = matchMedia('(max-width: 768px)').matches, gap = mo ? 40 : 64, end = mo ? 120 : 240;
    let reach = W / 2;
    if (titleEl){ const rg = document.createRange(); rg.selectNodeContents(titleEl); reach = rg.getBoundingClientRect().right - stage.getBoundingClientRect().left + 24 - W / 2; }
    let lo = 0, hi = W / 2;
    if (nextHead){ const sr = stage.getBoundingClientRect().left + W / 2, rg = document.createRange(); rg.selectNodeContents(nextHead); const hr = rg.getBoundingClientRect(); lo = hr.left - sr; hi = hr.right - sr; }
    let top = Infinity, bottom = 0;
    for (let i = -89; i <= 89; i += 0.25){
      const a = i * Math.PI / 180, s = 2 / (1 + Math.cos(a)), x = R * Math.sin(a) * s;
      [-half * s, half * s].forEach(y => {
        const X = x * Math.cos(TILT) - y * Math.sin(TILT), Y = x * Math.sin(TILT) + y * Math.cos(TILT);
        if (Math.abs(X) > W / 2) return;
        if (X <= reach) top = Math.min(top, Y);
        if (X >= lo && X <= hi) bottom = Math.max(bottom, Y);
      });
    }
    if (!isFinite(top)) top = -half;
    const t = gap - card / 2 - top;
    stage.style.setProperty('--r', R.toFixed(1) + 'px');
    stage.style.setProperty('--ring-top', t.toFixed(1) + 'px');
stage.style.setProperty('--ring-h', (t + card / 2 + bottom + end).toFixed(1) + 'px');
  };
  size();
  addEventListener('resize', size);

  let turn = 180, target = 180;
  const setTurn = () => stage.style.setProperty('--turn', turn.toFixed(3) + 'deg');
  setTurn();

  const DEG_PER_PX = 0.1;
  let onScreen = false, lastY = scrollY;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; lastY = scrollY; }).observe(stage);
  const byHand = matchMedia('(max-width: 768px), (hover: none)');
  addEventListener('scroll', () => {
    const dy = scrollY - lastY;
    lastY = scrollY;
    if (!onScreen || byHand.matches) return;
    target += dy * DEG_PER_PX;
    if (reduce){ turn = target; setTurn(); }
  }, { passive:true });

  const PER_PX = () => STEP / Math.max(1, ring.offsetWidth);
  let drag = null, glide = 0;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !(e.target instanceof Element && e.target.closest('.ring-card'))) return;
    drag = { id:e.pointerId, x:e.clientX, t:performance.now(), v:0 };
    glide = 0;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('is-dragging');
  });
  stage.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now(), dx = e.clientX - drag.x, dt = Math.max(1, now - drag.t);
    drag.x = e.clientX; drag.t = now;
    const d = -dx * PER_PX();
    drag.v = drag.v * 0.6 + (d / Math.max(dt, 8)) * 0.4;
    target += d;
    if (reduce){ turn = target; setTurn(); }
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (byHand.matches){
      const flick = performance.now() - drag.t < 80 && Math.abs(drag.v) > 0.02 ? Math.sign(drag.v) * 0.5 : 0;
      target = 180 + Math.round((target - 180) / STEP + flick) * STEP;
      glide = 0;
    } else
    if (!reduce && performance.now() - drag.t < 80) glide = Math.max(-2.4, Math.min(2.4, drag.v * 16));
    drag = null;
    stage.classList.remove('is-dragging');
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  if (!reduce) gsap.ticker.add(() => {
    if (Math.abs(glide) > 0.01){ target += glide; glide *= 0.93; }
    if (Math.abs(target - turn) < 0.01) return;
    turn += (target - turn) * 0.15;
    setTurn();
  });
})();

(() => {
  const boxes = [...document.querySelectorAll('.fi[data-icon]')];
  if (!boxes.length) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias:!SOFT, alpha:true }); } catch (e) { return; }
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !SOFT;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  {
    const pmrem = new THREE.PMREMGenerator(renderer), env = new THREE.Scene();
    env.background = new THREE.Color(0x8f95a8);
    const lamp = (w, h, x, y, z, rx, ry, p) => { const m = new THREE.MeshBasicMaterial({ side:THREE.DoubleSide }); m.color.setRGB(p * 1.3, p * 1.3, p * 1.3); const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); pl.position.set(x, y, z); pl.rotation.set(rx, ry, 0); env.add(pl); };
    lamp(10, 3, 0, 5, 0, Math.PI / 2, 0, 7); lamp(1.2, 8, -6, 0.5, 1, 0, Math.PI / 2, 5); lamp(1.2, 8, 6, 0.5, -1, 0, -Math.PI / 2, 4);
    lamp(6, 0.8, 0, 1.6, -6, 0, 0, 3); lamp(12, 6, 0, 0, 8, 0, Math.PI, 0.45); lamp(3, 3, 3.5, -3, 4, -0.6, -0.5, 2);
    scene.environment = pmrem.fromScene(env, 0.035).texture;
    pmrem.dispose();
  }
  scene.environmentIntensity = 1.25;
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-2, 5, 3.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left:-4, right:4, top:4, bottom:-4, near:0.5, far:16 });
  key.shadow.radius = 12;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0004;
  scene.add(key);
  const FLOOR = -1.05;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ color:0x1a2140, opacity:0.13, toneMapped:false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 50);
  camera.position.set(0, 2.25, 6.5);
  camera.lookAt(0, -0.3, 0);

  const blue = phys({ color:0x0f4be8, roughness:0.12, clearcoat:1, clearcoatRoughness:0.05, envMapIntensity:1.2 });
  const white = phys({ color:0xf1f2f6, roughness:0.45, clearcoat:0.25, clearcoatRoughness:0.35 });
  const grey = phys({ color:0xd8dce7, roughness:0.5, clearcoat:0.2, clearcoatRoughness:0.4 });

  const shade = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const rrect = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const slab = (w, h, d, mat, r = Math.min(w, h) * 0.14, b = Math.min(0.05, d * 0.35)) => {
    const geo = new THREE.ExtrudeGeometry(rrect(w - 2 * b, h - 2 * b, Math.max(0.001, r - b)), { depth:Math.max(0.001, d - 2 * b), bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:6, curveSegments:24 });
    geo.center();
    return shade(new THREE.Mesh(geo, mat));
  };
  const plate = (w, h, d, mat, r, b) => { const m = slab(w, h, d, mat, r, b); m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m); return g; };
  const disc = (r, d, mat, b = 0.05) => {
    const s = new THREE.Shape(); s.absarc(0, 0, r - b, 0, Math.PI * 2, false);
    const geo = new THREE.ExtrudeGeometry(s, { depth:d - 2 * b, bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:6, curveSegments:64 });
    geo.center();
    const m = shade(new THREE.Mesh(geo, mat)); m.rotation.x = -Math.PI / 2;
    const g = new THREE.Group(); g.add(m); return g;
  };
  const halfCapsule = (r, len, mat) => {
    const pts = [];
    for (let i = 0; i <= 20; i++){ const a = -Math.PI / 2 + i / 20 * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.0001, r * Math.cos(a)), r * Math.sin(a))); }
    pts.push(new THREE.Vector2(r, len), new THREE.Vector2(0.0001, len));
    const m = shade(new THREE.Mesh(new THREE.LatheGeometry(pts, 64), mat));
    m.position.y = -len;
    const g = new THREE.Group(); g.add(m); return g;
  };
  const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

  const ICONS = {
    web(){
      const g = new THREE.Group(), screen = slab(2.0, 1.35, 0.12, white, 0.12); screen.position.set(-0.15, -0.15, -0.3); screen.rotation.y = 0.35; g.add(screen);
      const sh = new THREE.Shape(), P = [[0, 0], [0, -1.0], [0.24, -0.78], [0.42, -1.16], [0.58, -1.08], [0.4, -0.71], [0.72, -0.7]];
      sh.moveTo(P[0][0], P[0][1]); P.slice(1).forEach(([x, y]) => sh.lineTo(x, y)); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth:0.1, bevelEnabled:true, bevelThickness:0.05, bevelSize:0.04, bevelSegments:6 });
      geo.center();
      const arrow = shade(new THREE.Mesh(geo, blue)), hold = new THREE.Group(); hold.add(arrow); hold.rotation.set(-0.15, -0.3, 0.12); g.add(hold);
      return { g, update(t){ const c = (t * 0.45) % 1, tap = c > 0.82 ? Math.sin((c - 0.82) / 0.18 * Math.PI) : 0; hold.position.set(0.45 + Math.sin(t * 0.45 * Math.PI * 2) * 0.12, -0.05 + Math.cos(t * 0.45 * Math.PI) * 0.08, 0.55 - tap * 0.25); } };
    },
    care(){
      const g = new THREE.Group(), pill = new THREE.Group(), a = halfCapsule(0.38, 0.6, blue), b = halfCapsule(0.38, 0.6, white);
      b.rotation.z = Math.PI; pill.add(a, b); pill.rotation.z = Math.PI / 2 - 0.5;
      const hold = new THREE.Group(); hold.add(pill); g.add(hold);
      return { g, update(t){ hold.position.y = -0.05 + Math.sin(t * 1.1) * 0.1; hold.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.35; } };
    },
    shop(){
      const g = new THREE.Group(), sh = new THREE.Shape(), w = 0.62, h = 1.0, n = 0.42, r = 0.12;
      sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - n);
      sh.lineTo(0.08, h - 0.02); sh.quadraticCurveTo(0, h + 0.04, -0.08, h - 0.02); sh.lineTo(-w, h - n);
      sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
      const hole = new THREE.Path(); hole.absarc(0, h - 0.32, 0.12, 0, Math.PI * 2, true); sh.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(sh, { depth:0.1, bevelEnabled:true, bevelThickness:0.05, bevelSize:0.045, bevelSegments:6, curveSegments:32 });
      geo.translate(0, -(h - 0.32), -0.05);
      const tag = shade(new THREE.Mesh(geo, white));
      const stripe = slab(1.26, 0.2, 0.22, blue, 0.05, 0.03); stripe.position.set(0, -0.92, 0); tag.add(stripe);
      const ring = shade(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 24, 64), blue)); ring.rotation.y = Math.PI / 2;
      const swing = new THREE.Group(); swing.add(tag); swing.position.y = 0.95; g.add(swing, ring); ring.position.y = 0.95 + 0.08;
      return { g, update(t){ swing.rotation.z = Math.sin(t * 1.1) * 0.16; swing.rotation.y = 0.2 + Math.sin(t * 0.7) * 0.15; } };
    },
    resp(){
      const g = new THREE.Group();
      const pc = slab(2.0, 1.3, 0.11, white, 0.1); pc.position.set(-0.25, FLOOR + 0.85, -0.5);
      const tab = slab(0.95, 1.26, 0.11, grey, 0.1); tab.position.set(0.65, FLOOR + 0.63, 0.15);
      const ph = slab(0.52, 1.02, 0.11, blue, 0.1); ph.position.set(-0.7, FLOOR + 0.51, 0.6);
      g.add(pc, tab, ph);
      return { g, update(t){ ph.position.y = FLOOR + 0.51 + Math.max(0, Math.sin(t * 1.2)) * 0.12; tab.position.y = FLOOR + 0.63 + Math.max(0, Math.sin(t * 1.2 - 1.2)) * 0.1; } };
    },
    seo(){
      const g = new THREE.Group(), ball = shade(new THREE.Mesh(new THREE.SphereGeometry(0.62, 64, 48), blue)); g.add(ball);
      const ring = shade(new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.045, 24, 160), white)), tilt = new THREE.Group(); tilt.add(ring); g.add(tilt);
      return { g, update(t){ g.position.y = 0.05 + Math.sin(t * 1.0) * 0.07; ring.rotation.set(Math.PI / 2 - 0.35, 0, 0); tilt.rotation.set(0, t * 0.5, 0.35 + Math.sin(t * 0.6) * 0.1); } };
    },
    admin(){
      const g = new THREE.Group(), d = [white, white, blue].map(m => { const x = disc(0.9, 0.3, m, 0.07); g.add(x); return x; });
      return { g, update(t){ const s = 0.36 + Math.sin(t * 0.9) * 0.05; d.forEach((x, i) => { x.position.y = FLOOR + 0.17 + i * s; }); } };
    },
    ai(){
      const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
      const piece = (a0, a1, hgt, mat) => {
        const sh = new THREE.Shape(), R = 1.05, ri = 0.5, gap = 0.04;
        sh.absarc(0, 0, R, a0 + gap / R, a1 - gap / R, false); sh.absarc(0, 0, ri, a1 - gap / ri, a0 + gap / ri, true); sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth:hgt - 0.06, bevelEnabled:true, bevelThickness:0.03, bevelSize:0.03, bevelSegments:4, curveSegments:64 });
        const m = shade(new THREE.Mesh(geo, mat)); m.rotation.x = -Math.PI / 2;
        const p = new THREE.Group(); p.add(m); spin.add(p); return p;
      };
      const T = Math.PI * 2, blueP = piece(0, T * 0.42, 0.42, blue);
      piece(T * 0.42, T * 0.75, 0.26, white); piece(T * 0.75, T, 0.18, grey);
      return { g, update(t){ spin.position.y = FLOOR + 0.03; spin.rotation.y = t * 0.25; const k = Math.max(0, Math.sin(t * 1.0)); blueP.position.set(Math.cos(T * 0.21) * k * 0.08, k * k * 0.14, -Math.sin(T * 0.21) * k * 0.08); } };
    },
    corp(){
      const g = new THREE.Group(), cols = [[0.95, white, -0.72, 0.25], [1.4, white, 0, -0.1], [1.95, blue, 0.72, 0.2]].map(([h, m, x, z]) => {
        const c = slab(0.62, h, 0.62, m, 0.08); c.userData = { h, x, z }; g.add(c); return c;
      });
      return { g, update(t){ cols.forEach((c, i) => { const { h, x, z } = c.userData, k = 0.5 + 0.5 * Math.sin(t * 0.9 - i * 0.7); c.scale.y = 0.9 + k * 0.1; c.position.set(x, FLOOR + h * c.scale.y / 2, z); }); } };
    },
    press(){
      const g = new THREE.Group(), page = new THREE.Group();
      page.add(slab(1.35, 1.75, 0.1, white, 0.1));
      [[0.8, 0.5], [0.9, 0.28], [0.62, 0.06], [0.85, -0.22], [0.5, -0.44]].forEach(([w, y]) => { const l = slab(w, 0.09, 0.04, grey, 0.045, 0.015); l.position.set(-0.47 + w / 2, y, 0.07); page.add(l); });
      page.position.set(-0.2, -0.1, -0.2); page.rotation.y = 0.3; g.add(page);
      const pencil = new THREE.Group(), r = 0.11;
      const body = shade(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.15, 48), blue)); pencil.add(body);
      const wood = shade(new THREE.Mesh(new THREE.ConeGeometry(r, 0.3, 48), white)); wood.position.y = -0.725; wood.rotation.x = Math.PI; pencil.add(wood);
      const lead = shade(new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 32), blue)); lead.position.y = -0.83; lead.rotation.x = Math.PI; pencil.add(lead);
      const cap = shade(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 48), grey)); cap.position.y = 0.655; pencil.add(cap);
      const capEnd = shade(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), grey)); capEnd.position.y = 0.735; pencil.add(capEnd);
      const hold = new THREE.Group(); hold.add(pencil); pencil.position.y = 0.85; hold.rotation.set(0.25, 0, -0.62); g.add(hold);
      return { g, update(t){ hold.position.set(0.25 + Math.sin(t * 2.2) * 0.12, -0.35 + Math.abs(Math.sin(t * 2.2)) * 0.05, 0.45); hold.rotation.z = -0.62 + Math.sin(t * 2.2) * 0.06; } };
    },
    ui(){
      const g = new THREE.Group(), fan = new THREE.Group(); g.add(fan);
      const mats = [white, phys({ color:0xe6e9f1, roughness:0.45, clearcoat:0.25, clearcoatRoughness:0.35 }), grey,
        phys({ color:0xb9c6f5, roughness:0.35, clearcoat:0.5, clearcoatRoughness:0.2 }), blue];
      const cards = mats.map((m, i) => {
        const arm = new THREE.Group(), strip = slab(0.5, 1.75, 0.07, m, 0.1, 0.025); strip.position.y = 0.72; arm.add(strip);
        if (m !== white){ const band = slab(0.5, 0.36, 0.075, white, 0.08, 0.025); band.position.set(0, -0.02, 0.002); arm.add(band); }
        arm.position.z = i * 0.085; fan.add(arm); return arm;
      });
      const pin = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.6, 32), blue)); pin.rotation.x = Math.PI / 2; pin.position.z = 0.17; fan.add(pin);
      fan.position.set(-0.15, -0.75, 0); fan.rotation.x = -0.25;
      return { g, update(t){ const o = 0.55 + 0.45 * (0.5 - 0.5 * Math.cos(t * 0.8)); cards.forEach((c, i) => { c.rotation.z = 0.55 - i * 0.27 * o; }); } };
    },
  };

  const items = boxes.map((box, n) => {
    const make = ICONS[box.dataset.icon];
    if (!make) return null;
    const ic = make(), hold = new THREE.Group();
    hold.add(ic.g);
    hold.visible = false;
    scene.add(hold);
    const canvas = document.createElement('canvas');
    box.append(canvas);
    return { box, ic, hold, canvas, ctx:canvas.getContext('2d'), on:false, t:n * 1.3, phase:n * 0.9, fit:null };
  }).filter(Boolean);

  const M = 0.1, FILL = 0.64, v = new THREE.Vector3();
  const pose = (it, t) => { it.ic.update(t); it.hold.rotation.y = -0.45 + Math.sin(t * 0.35 + it.phase) * 0.22; it.hold.updateMatrixWorld(true); };
  camera.updateMatrixWorld();
  items.forEach(it => {
    let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
    for (let t = 0; t < 12; t += 0.5){
      pose(it, t);
      it.hold.traverse(o => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 1500));
        for (let i = 0; i < p.count; i += step){
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(camera);
          const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      });
    }
    it.fit = { x1, y1, k:FILL / Math.max(x1 - x0, y1 - y0) };
  });

  let px = 0;
  const size = () => {
    const w = items[0].box.clientWidth || 1;
    px = Math.round(w * (SOFT ? 0.75 : Math.min(devicePixelRatio || 1, 2)));
    items.forEach(it => {
      it.canvas.width = it.canvas.height = px;
      const face = it.box.closest('.ring-face'), pad = face ? parseFloat(getComputedStyle(face).paddingRight) || 0 : 0;
      it.box.style.right = it.box.style.bottom = (pad - w * M).toFixed(1) + 'px';
    });
    renderer.setSize(px, px, false);
  };
  size();
  addEventListener('resize', size);

  const stage = document.querySelector('.ring-stage');
  const cardEls = stage ? [...stage.querySelectorAll('.ring-card')] : [];
  const N = cardEls.length || 1, STEP = 360 / N;
  items.forEach(it => { it.idx = cardEls.indexOf(it.box.closest('.ring-card')); });
  let stageOn = false;
  if (stage) new IntersectionObserver(([e]) => { stageOn = e.isIntersecting; }).observe(stage);
  const inView = () => {
    const turn = parseFloat(stage ? stage.style.getPropertyValue('--turn') : 180) || 180;
    items.forEach(it => {
      let d = ((turn - 180 - it.idx * STEP) % 360 + 540) % 360 - 180;
      const on = stageOn && it.idx >= 0 && Math.abs(d) <= STEP * 2.5;
      if (on !== it.on){ it.on = on; it.box.classList.toggle('is-in', on); }
    });
  };

  const draw = it => {
    items.forEach(x => { x.hold.visible = x === it; });
    it.ic.update(it.t);
    it.hold.rotation.y = -0.45 + Math.sin(it.t * 0.35 + it.phase) * 0.22;
    const { x1, y1, k } = it.fit, F = px * k;
    camera.setViewOffset(F, F, x1 * F - px * (1 - M), y1 * F - px * (1 - M), px, px);
    renderer.render(scene, camera);
    it.ctx.clearRect(0, 0, px, px);
    it.ctx.drawImage(renderer.domElement, 0, 0);
  };
  if (reduce){ items.forEach(draw); return; }
  let last = 0, turnIdx = 0;
  const frame = now => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    inView();
    if (SOFT){
      const on = items.filter(it => it.on);
      on.forEach(it => { it.t += dt; });
      if (on.length){ turnIdx = (turnIdx + 1) % on.length; draw(on[turnIdx]); }
    } else items.forEach(it => { if (!it.on) return; it.t += dt; draw(it); });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();

(() => {
  const items = [...document.querySelectorAll('[data-reveal]')];
  if (!items.length) return;
  if (reduce || !('IntersectionObserver' in window)){ items.forEach(el => el.classList.add('is-in')); return; }
  gsap.set(items, { autoAlpha:0, y:32 });
  const io = new IntersectionObserver(entries => {
    const shown = entries.filter(e => e.isIntersecting).map(e => e.target);
    if (!shown.length) return;
    shown.forEach(el => { io.unobserve(el); el.classList.add('is-in'); });
    gsap.to(shown, { autoAlpha:1, y:0, duration:0.9, ease:'power3.out', stagger:0.08, clearProps:'transform' });
  }, { rootMargin:'0px 0px -10% 0px' });
  items.forEach(el => io.observe(el));
})();

(() => {
  const zones = [...document.querySelectorAll('[data-tint]')].filter(z => z.querySelector('.sec-tint'));
  if (!zones.length || !('IntersectionObserver' in window)) return;
  const set = (zone, on) => {
    if (zone.classList.contains('is-tinted') === on) return;
    zone.classList.toggle('is-tinted', on);
    gsap.to(zone.querySelector('.sec-tint'), { autoAlpha:on ? 1 : 0, duration:reduce ? 0 : 0.9, ease:'power2.inOut', overwrite:true });
  };
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => set(e.target, e.isIntersecting));
  }, { rootMargin:'-45% 0px -45% 0px' });
  zones.forEach(z => io.observe(z));
})();

(() => {
  const sec = document.querySelector('.process'), head = sec && sec.querySelector('.sec-head');
  if (!head) return;
  const set = () => {
    const cs = getComputedStyle(head);
    sec.style.setProperty('--pc-top', (parseFloat(cs.top) + head.offsetHeight + parseFloat(cs.marginBottom)) + 'px');
    const last = sec.querySelector('.pc-card:last-child');
    if (last) sec.style.setProperty('--pc-last', last.offsetHeight + 'px');
  };
  set();
  addEventListener('resize', set);
  if (document.fonts) document.fonts.ready.then(set);
})();

(() => {
  if (reduce || !('IntersectionObserver' in window)) return;
  const heads = [...document.querySelectorAll('[data-rise]')];
  heads.forEach(head => {
    const en = head.querySelector('.sec-en'), ko = head.querySelector('.sec-ko'), nav = head.querySelector('.faq-nav');
    const a = en ? splitChars(en).chars : [], b = ko ? splitChars(ko).chars : [];
    gsap.set([...a, ...b], { yPercent:110, opacity:0 });
    if (nav) gsap.set(nav, { autoAlpha:0, y:16 });
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const tl = gsap.timeline();
      tl.to(a, { yPercent:0, opacity:1, duration:0.8, ease:'power3.out', stagger:0.04 }, 0);
      tl.to(b, { yPercent:0, opacity:1, duration:0.7, ease:'power3.out', stagger:0.02 }, 0.25);
      if (nav) tl.to(nav, { autoAlpha:1, y:0, duration:0.7, ease:'power3.out', clearProps:'transform' }, 0.35);
    }, { rootMargin:'0px 0px -12% 0px' });
    io.observe(head);
  });

  const slider = document.querySelector('.faq-slider');
  if (slider){
    const cards = [...slider.querySelectorAll('.faq-card')];
    gsap.set(cards, { autoAlpha:0, y:64 });
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      gsap.to(cards, { autoAlpha:1, y:0, duration:0.9, ease:'power3.out', stagger:0.08, clearProps:'transform,visibility,opacity' });
    }, { rootMargin:'0px 0px -12% 0px' });
    io.observe(slider);
  }
})();

(() => {
  const box = document.querySelector('.faq-slider');
  if (!box) return;
  const track = box.querySelector('.faq-track'), cards = [...track.children];
  const prev = document.querySelector('.faq-prev'), next = document.querySelector('.faq-next'), count = document.querySelector('.faq-count b');
  let x = 0, idx = 0;
  const endGap = () => Math.max(0, -parseFloat(getComputedStyle(box).marginRight) || 0);
  const maxShift = () => Math.max(0, track.scrollWidth - box.clientWidth + endGap());
  const stops = () => cards.map(c => Math.min(c.offsetLeft, maxShift()));
  const lastIdx = () => { const st = stops(); return st.findIndex(v => v >= maxShift() - 1); };
  const set = v => { x = v; gsap.set(track, { x:-v }); };
  const ui = () => {
    if (count) count.textContent = String(idx + 1).padStart(2, '0');
    prev.disabled = idx <= 0;
    next.disabled = idx >= lastIdx();
  };
  const go = (i, quick) => {
    idx = Math.max(0, Math.min(lastIdx(), i));
    const to = stops()[idx];
    if (reduce || quick){ gsap.killTweensOf(track); set(to); }
    else gsap.to(track, { x:-to, duration:0.7, ease:'power3.out', overwrite:true, onUpdate:() => { x = -gsap.getProperty(track, 'x'); } });
    ui();
  };
  prev.addEventListener('click', () => go(idx - 1));
  next.addEventListener('click', () => go(idx + 1));

  let drag = null;
  box.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    gsap.killTweensOf(track);
    drag = { id:e.pointerId, sx:e.clientX, x0:x, t:performance.now(), moved:false };
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx;
    if (Math.abs(dx) > 4) drag.moved = true;
    let v = drag.x0 - dx;
    const m = maxShift();
    if (v < 0) v *= 0.35; else if (v > m) v = m + (v - m) * 0.35;
    set(v);
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.sx, dt = performance.now() - drag.t;
    drag = null;
    if (Math.abs(dx) > 40 && dt < 300) return go(idx + (dx < 0 ? 1 : -1));
    const st = stops();
    let best = 0;
    st.forEach((v, k) => { if (Math.abs(v - x) < Math.abs(st[best] - x)) best = k; });
    go(best);
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  addEventListener('resize', () => go(idx, true));
  ui();
})();

const fontsReady = document.fonts ? Promise.race([document.fonts.load('700 100px Pretendard').then(() => document.fonts.ready), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
function splitChars(el){
  const html = el.innerHTML, chars = [];
  const mask = child => { const o = document.createElement('span'); o.className = 'ch'; o.append(child); return o; };
  const walk = node => [...node.childNodes].forEach(c => {
    if (c.nodeType === 3){
      const frag = document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)){ frag.append(' '); return; }
        const word = document.createElement('span');
        word.className = 'word';
        [...part].forEach(ch => {
          const inner = document.createElement('span');
          inner.textContent = ch;
          chars.push(inner);
          word.append(mask(inner));
        });
        frag.append(word);
      });
      c.replaceWith(frag);
    } else if (c.nodeName === 'I'){
      const o = document.createElement('span');
      o.className = 'ch';
      c.replaceWith(o);
      o.append(c);
      chars.push(c);
    } else if (c.nodeName !== 'BR'){
      walk(c);
    }
  });
  walk(el);
  return { chars, restore:() => { el.innerHTML = html; } };
}

fontsReady.then(() => {
  fitGiant();
  api = init();
  if (!api) root.classList.remove('gl-on');
  if (reduce){
    root.classList.remove('intro');
    if (api){ api.showTitle(); api.drop(); }
    return;
  }
  const iv = document.querySelector('.iv'), logo = document.querySelector('.logo');
  const blocks = [];
  const tl = gsap.timeline({ paused:!!iv });
  const rise = (el, at, stagger = 0.03) => {
    const split = splitChars(el);
    blocks.push(split);
    gsap.set(el, { autoAlpha:1 });
    tl.fromTo(split.chars, { yPercent:110, opacity:0 }, { yPercent:0, opacity:1, duration:0.8, ease:'power3.out', stagger }, at);
  };
  if (iv) gsap.set(logo, { autoAlpha:0 });
  else rise(logo, 0);
  document.querySelectorAll('.nav a').forEach((a, i) => rise(a, 0.08 + i * 0.07));
  const menuBtn = document.querySelector('.menu-btn');
  if (menuBtn){
    gsap.set(menuBtn, { autoAlpha:1 });
    tl.fromTo(menuBtn.querySelectorAll('span'), { scaleX:0, transformOrigin:'right center' }, { scaleX:1, duration:0.8, ease:'power3.out', stagger:0.1, clearProps:'transform,transformOrigin' }, 0.15);
  }
  tl.add(() => api && api.showTitle(), 0.25);
  tl.fromTo('.scroll-down, .cta', { autoAlpha:0, y:16 }, { autoAlpha:1, y:0, duration:0.7, ease:'power3.out', stagger:0.08, clearProps:'transform' }, 0.65);
  rise(document.querySelector('.cta span'), 0.7);
  tl.add(() => blocks.forEach(b => b.restore()));
  tl.add(() => api && api.drop(), 0.6);
  root.classList.remove('intro');
  if (!iv) return;

  const lenis = window.NW && window.NW.lenis;
  if (lenis) lenis.stop();
  const light = iv.querySelector('.iv-light'), blue = iv.querySelector('.iv-blue');
  const lightLogo = light.querySelector('.iv-logo'), blueLogo = blue.querySelector('.iv-logo');
  const d = lightLogo.querySelector('i').getBoundingClientRect();
  const cx = d.left + d.width / 2, cy = d.top + d.height / 2;
  const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
  const a = lightLogo.getBoundingClientRect(), b = logo.getBoundingClientRect();
  const s = parseFloat(getComputedStyle(logo).fontSize) / parseFloat(getComputedStyle(lightLogo).fontSize);
  const pre = gsap.timeline({ onComplete:() => {
    gsap.set(logo, { autoAlpha:1 });
    root.classList.remove('iv-on');
    if (lenis) lenis.start();
  } });
  gsap.set(blueLogo, { autoAlpha:1 });
  gsap.set(blue, { clipPath:`circle(${far}px at ${cx}px ${cy}px)` });
  pre.fromTo(blueLogo, { opacity:0 }, { opacity:1, duration:0.4, ease:'power1.out' }, 0);
  pre.to(blueLogo.querySelector('.iv-fill'), { backgroundPosition:'0% 0', duration:1.1, ease:'power2.inOut' }, 0.15);
  const blueDot = blueLogo.querySelector('i');
  gsap.set(blueDot, { backgroundImage:'radial-gradient(circle, var(--accent) 68%, transparent 71%)', backgroundRepeat:'no-repeat', backgroundPosition:'50% 50%', backgroundSize:'0% 0%' });
  pre.fromTo(blueDot, { scale:0 }, { scale:1, duration:0.5, ease:'back.out(2.4)' }, 0.95);
  pre.set(lightLogo, { autoAlpha:1 }, 1.55);
  pre.to(blue, { clipPath:`circle(${d.width / 2}px at ${cx}px ${cy}px)`, duration:0.7, ease:'expo.in' }, 1.55);
  pre.to(blueDot, { backgroundSize:'150% 150%', duration:0.45, ease:'power2.in' }, 1.8);
  pre.set(blue, { autoAlpha:0 }, 2.3);
  pre.to(lightLogo, { x:b.left - a.left, y:b.top - a.top, scale:s, transformOrigin:'0 0', duration:0.9, ease:'power4.inOut' }, 2.4);
  pre.to(light, { backgroundColor:'rgba(249,249,249,0)', duration:0.5, ease:'power1.out' }, 2.85);
  pre.add(() => tl.play(), 2.95);
});
