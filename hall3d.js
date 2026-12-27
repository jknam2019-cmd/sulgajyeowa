// ───────── 술장 3D 엔진 (WebGL2, 외부 라이브러리 없음) ─────────
// 단위는 미터. 바닥 y=0, 술장 앞면 z=0, 안쪽이 -z. 카메라는 +z 쪽에서 바라본다.
const H3 = (() => {
  "use strict";
  let gl, cv, prog, U = {}, W = 1, H = 1, dpr = 1, ready = false, dirty = true, raf = 0, onFrame = null;
  const MOB = () => Math.min(innerWidth, innerHeight) < 700 || matchMedia("(pointer:coarse)").matches;
  // ── 수학 ──
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };
  const M = {
    persp(f, a, n, fa) { const t = 1 / Math.tan(f / 2), r = 1 / (n - fa); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (n + fa) * r, -1, 0, 0, 2 * n * fa * r, 0]; },
    look(e, c, up) { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(up, z)), y = V.cross(z, x); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]; },
    mul(a, b) { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
    trY(tx, ty, tz, ang) { const c = Math.cos(ang), s = Math.sin(ang); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, tx, ty, tz, 1]; },
    T(x, y, z, s) { const k = s == null ? 1 : s; return [k, 0, 0, 0, 0, 1, 0, 0, 0, 0, k, 0, x, y, z, 1]; },
    I: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    xf(m, p) { const x = p[0], y = p[1], z = p[2], w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w]; },
  };
  // ── 셰이더: 하나로 모든 재질을 그린다 ──
  const VS = `#version 300 es
  in vec3 aP; in vec3 aN; in vec2 aT; in vec4 aC;
  uniform mat4 uVP, uM; out vec3 vP; out vec3 vN; out vec2 vT; out vec4 vC;
  void main(){ vec4 w = uM * vec4(aP,1.); vP = w.xyz; vN = mat3(uM) * aN; vT = aT; vC = aC; gl_Position = uVP * w; }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vP; in vec3 vN; in vec2 vT; in vec4 vC; out vec4 o;
  uniform sampler2D uTex; uniform int uUseTex; uniform int uMode; uniform float uOp; uniform vec3 uEye; uniform float uEmit; uniform float uFresnel;
  uniform float uMetal; uniform float uEnv; uniform float uBump;
  uniform vec3 uCMin[6]; uniform vec3 uCMax[6]; uniform vec3 uCLed[6]; uniform vec2 uCPitch[6]; uniform int uNC; uniform float uSpotI[6];
  // 어두운 방의 주변 반사: 천장 스포트 줄, 앞쪽의 은은한 빛판, 왼쪽 세로 빛
  vec3 env(vec3 r, float g){
    vec3 c = mix(vec3(.018,.016,.015), vec3(.07,.062,.055), smoothstep(-.3,.5,r.y));
    vec3 sh = c;
    sh += vec3(1.,.82,.6) * smoothstep(.86,.97,r.y) * (.65 + .35*sin(r.x*9.)) * 1.3;
    sh += vec3(.75,.78,.82) * smoothstep(.70,.93, dot(r, normalize(vec3(.25,.32,1.)))) * .55;
    sh += vec3(.9,.85,.78) * smoothstep(.94,.995, dot(r, normalize(vec3(-.8,.25,.55)))) * .9;
    vec3 blur = c + vec3(.09,.08,.07) * smoothstep(-.1,.9,r.y) + vec3(.05) * max(r.z,0.);
    return mix(blur, sh, g*g);
  }
  void main(){
    vec4 tx = uUseTex==1 ? texture(uTex, vT) : vec4(1.);
    if (uMode==1 && tx.a < .35) discard;
    if (uMode==4) { o = vec4(0.,0.,0., tx.a * uOp); return; }
    if (uMode==5) { o = vec4(tx.rgb * uEmit, tx.a * uOp); return; }
    // 병: 사진 색을 그대로 살린다(조명·톤 보정을 거치지 않음). 둥근 옆면만 살짝 어둡게, 위 LED 반짝임과 유리 반사만 더한다
    if (uMode==1) { vec3 n1 = normalize(vN); if (!gl_FrontFacing) n1 = -n1; vec3 v1 = normalize(uEye - vP); float nv = max(dot(n1, v1), 0.), lit = clamp(uFresnel, 0., 1.);
      vec3 c = tx.rgb * mix(.8, 1.03, pow(nv, .6)) * mix(.52, 1., lit);
      vec3 hh = normalize(normalize(vec3(0., .85, .55)) + v1); c += vec3(1., .96, .9) * pow(max(dot(n1, hh), 0.), 70.) * .35 * lit;
      c += env(reflect(-v1, n1), 1.) * pow(1. - nv, 4.) * .5;
      o = vec4(c, 1.); return; }
    vec3 base = vC.rgb * tx.rgb;
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    // 무늬 밝기를 높이로 써서 결·홈의 요철을 살린다
    if (uBump > 0. && uUseTex==1) { float h = dot(tx.rgb, vec3(.3,.59,.11));
      vec3 dpx = dFdx(vP), dpy = dFdy(vP); float hx = dFdx(h), hy = dFdy(h);
      vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
      vec3 gr = sign(det) * (hx * r1 + hy * r2); n = normalize(abs(det) * n - uBump * gr); }
    vec3 v = normalize(uEye - vP);
    float gl0 = vC.a, shin = mix(6., 120., gl0);
    vec3 dl = mix(vec3(.035,.035,.04), vec3(.11,.10,.095), n.y*.5+.5);
    vec3 kd = normalize(vec3(-.35,.55,.75)); dl += .16 * max(dot(n,kd),0.);
    float spec = 0.;
    for (int i=0;i<6;i++){ if(i>=uNC) break;
      vec3 a = uCMin[i], b = uCMax[i];
      vec3 sp = vec3((a.x+b.x)*.5, b.y+1.1, 1.0);
      vec3 l = sp - vP; float d = length(l); l /= d;
      vec3 sd = normalize(vec3((a.x+b.x)*.5, b.y*.45, -.25) - sp);
      float cone = smoothstep(.80,.93, dot(-l, sd));
      float att = uSpotI[i] * cone * 2.2 / (1. + .18*d*d);
      dl += vec3(1.,.86,.68) * att * max(dot(n,l),0.);
      spec += att * pow(max(dot(n, normalize(l+v)),0.), shin) * .35;
      if (vP.x>a.x-.01 && vP.x<b.x+.01 && vP.y>a.y && vP.y<b.y && vP.z>a.z-.02 && vP.z<b.z+.06){
        float rel = (vP.y - uCPitch[i].x) / uCPitch[i].y; float fy = (1.-fract(rel)) * uCPitch[i].y;
        if (rel < 0. || rel > uCLed[i].y) fy = 1.;
        vec3 lp = vec3(vP.x, vP.y + fy - .015, b.z - .05);
        vec3 ll = normalize(lp - vP);
        float fall = exp(-fy*4.2)*1.25 + .18;
        float dz = clamp((vP.z - a.z)/(b.z-a.z), 0., 1.);
        float I = uCLed[i].x * fall * (.55 + .45*dz);
        dl += vec3(1.,.82,.6) * I * (.45 + .75*max(dot(n,ll),0.));
        spec += uCLed[i].x * fall * pow(max(dot(n, normalize(ll+v)),0.), shin) * .6;
      }
    }
    float ao = 1.;
    if (n.y > .9 && vP.y < .02) { for (int i=0;i<6;i++){ if(i>=uNC) break; vec3 a=uCMin[i], b=uCMax[i];
      float dx = max(max(a.x - vP.x - .03, vP.x - b.x - .03), 0.), dz = max(max(a.z - vP.z, vP.z - b.z - .04), 0.);
      ao = min(ao, mix(.22, 1., smoothstep(0., .6, length(vec2(dx, dz))))); } }
    float ndv = max(dot(n,v),0.);
    vec3 F0 = mix(vec3(.04), base, uMetal);
    vec3 F = F0 + (1.-F0) * pow(1.-ndv, 5.) * gl0;
    vec3 col = base * dl * (1. - uMetal*.85);
    col += mix(vec3(1.,.97,.92), base*1.4, uMetal) * spec;
    col += env(reflect(-v, n), gl0) * F * uEnv;
    col *= ao;
    col += base * uEmit;
    float al = tx.a * uOp;
    if (uMode==2) { float fr = pow(1. - ndv, 3.); al = clamp(uOp + fr*uFresnel, 0., 1.); col += env(reflect(-v,n), 1.) * (.06 + fr*uFresnel*.9) + vec3(.9,.92,1.)*fr*uFresnel*.2 + spec*.6; }
    col = col / (col + vec3(.62)) * 1.55;
    col = pow(col, vec3(1./1.15));
    o = vec4(col, uMode==2 ? al : (uMode==3 ? al : 1.));
  }`;
  function sh(t, s) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }
  // ── 지오메트리 버퍼 ──
  class Geo {
    constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
    v(p, n, t, c) { this.p.push(...p); this.n.push(...n); this.t.push(...t); this.c.push(...c); return this.p.length / 3 - 1; }
    quad(a, b, c2, d, n, col, uv) { const u = uv || [[0, 1], [1, 1], [1, 0], [0, 0]]; const s = this.p.length / 3;
      [a, b, c2, d].forEach((p, k) => this.v(p, n, u[k], col)); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
    box(x0, y0, z0, x1, y1, z1, col, faces, uvf) { const f = faces || "lrbtfk", U = uvf || {};
      if (f.includes("f")) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, U.f);
      if (f.includes("k")) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col, U.k);
      if (f.includes("l")) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col, U.l);
      if (f.includes("r")) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col, U.r);
      if (f.includes("t")) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col, U.t);
      if (f.includes("b")) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col, U.b); }
    // 모서리를 깎은 상자: 모서리마다 빛이 맺혀 덩어리가 아니라 가구처럼 보인다
    // uv = { s: 1m당 반복, g: 결 방향 축(0 x · 1 y · 2 z), o: 무늬 어긋남 }
    bbox(x0, y0, z0, x1, y1, z1, col, e, uv) {
      e = Math.max(0, Math.min(e, (x1 - x0) / 2.02, (y1 - y0) / 2.02, (z1 - z0) / 2.02));
      const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
      const P = (s, a) => [0, 1, 2].map(i => c[i] + s[i] * (i === a ? h[i] : h[i] - e));
      const uvf = (p, n) => { if (!uv) return [.5, .5]; let ax = 0; const an = n.map(Math.abs); if (an[1] > an[ax] + 1e-6) ax = 1; if (an[2] > an[ax] + 1e-6) ax = 2;
        const g = uv.g == null ? 1 : uv.g, vA = g !== ax ? g : (ax === 2 ? 1 : 2), uA = [0, 1, 2].find(i => i !== ax && i !== vA), o = uv.o || 0;
        return [p[uA] * uv.s + o, p[vA] * uv.s + o * .37]; };
      const poly = (pts, n) => { const nn = V.norm(n), cr = V.cross(V.sub(pts[1], pts[0]), V.sub(pts[2], pts[0])); if (V.dot(cr, nn) < 0) pts = pts.slice().reverse();
        const s = this.p.length / 3; pts.forEach(p => this.v(p, nn, uvf(p, nn), col)); for (let i = 1; i < pts.length - 1; i++) this.i.push(s, s + i, s + i + 1); };
      const sg = [-1, 1];
      for (let a = 0; a < 3; a++) for (const sa of sg) { const b = (a + 1) % 3, d = (a + 2) % 3;
        poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => { const s = [0, 0, 0]; s[a] = sa; s[b] = u; s[d] = w; return P(s, a); }), [a === 0 ? sa : 0, a === 1 ? sa : 0, a === 2 ? sa : 0]); }
      if (e <= 0) return;
      for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3;
        for (const sa of sg) for (const sb of sg) { const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[a] = s1[a] = sa; s0[b] = s1[b] = sb; s0[d] = -1; s1[d] = 1;
          const n = [0, 0, 0]; n[a] = sa; n[b] = sb; poly([P(s0, a), P(s1, a), P(s1, b), P(s0, b)], n); } }
      for (const sx of sg) for (const sy of sg) for (const sz of sg) { const s = [sx, sy, sz]; poly([P(s, 0), P(s, 1), P(s, 2)], s); }
    }
    lathe(cx, cz, prof, seg, col, uvf) { const s = this.p.length / 3, rows = prof.length;
      for (let i = 0; i < rows; i++) { const [y, r] = prof[i], y0 = prof[Math.max(0, i - 1)], y1 = prof[Math.min(rows - 1, i + 1)];
        const dr = (y1[1] - y0[1]), dy = (y1[0] - y0[0]) || 1e-4;
        for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, sx = Math.sin(a), cz2 = Math.cos(a);
          const nn = V.norm([sx * dy, -dr, cz2 * dy]);
          this.v([cx + r * sx, y, cz + r * cz2], nn, uvf ? uvf(r * sx, y) : [k / seg, i / (rows - 1)], col); } }
      for (let i = 0; i < rows - 1; i++) for (let k = 0; k < seg; k++) { const a = s + i * (seg + 1) + k, b = a + seg + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
      const top = prof[rows - 1], bot = prof[0];
      const ct = this.v([cx, top[0], cz], [0, 1, 0], uvf ? uvf(0, top[0]) : [.5, 1], col), cb = this.v([cx, bot[0], cz], [0, -1, 0], uvf ? uvf(0, bot[0]) : [.5, 0], col);
      for (let k = 0; k < seg; k++) { this.i.push(ct, s + (rows - 1) * (seg + 1) + k, s + (rows - 1) * (seg + 1) + k + 1); this.i.push(cb, s + k + 1, s + k); } }
    // z축(앞쪽)으로 도는 회전체: prof=[[dz, r], ...] (뒤→앞)
    latheZ(cx, cy, z0, prof, seg, col) { const s = this.p.length / 3, rows = prof.length;
      for (let i = 0; i < rows; i++) { const [z, r] = prof[i], a0 = prof[Math.max(0, i - 1)], a1 = prof[Math.min(rows - 1, i + 1)], dr = a1[1] - a0[1], dz = (a1[0] - a0[0]) || 1e-4;
        for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, sx = Math.sin(a), sy = Math.cos(a);
          this.v([cx + r * sx, cy + r * sy, z0 + z], V.norm([sx * dz, sy * dz, -dr]), [k / seg, i / (rows - 1)], col); } }
      for (let i = 0; i < rows - 1; i++) for (let k = 0; k < seg; k++) { const a = s + i * (seg + 1) + k, b = a + seg + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); } }
    // 굵기 있는 관(고리·반달 손잡이). path는 xy평면 위 점들
    tube(path, r, seg, col) { const s = this.p.length / 3, n = path.length;
      for (let i = 0; i < n; i++) { const t = V.norm(V.sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])), u = V.norm(V.cross(t, [0, 0, 1])), w = V.cross(u, t);
        for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, d = V.add(V.mul(u, Math.cos(a)), V.mul(w, Math.sin(a)));
          this.v(V.add(path[i], V.mul(d, r)), d, [k / seg, i / (n - 1)], col); } }
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = s + i * (seg + 1) + k, b = a + seg + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); } }
    upload() { if (!this.i.length) return null; const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const put = (arr, loc, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); return b; };
      const bufs = [put(this.p, 0, 3), put(this.n, 1, 3), put(this.t, 2, 2), put(this.c, 3, 4)];
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.i), gl.STATIC_DRAW);
      gl.bindVertexArray(null); return { vao, n: this.i.length, bufs: [...bufs, ib] }; }
  }
  // ── 텍스처 ──
  const TX = {};
  function texFrom(src, rep) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    const ext = gl.getExtension("EXT_texture_filter_anisotropic"); if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, MOB() ? 4 : 8); return t; }
  const loadImg = src => new Promise(res => { const im = new Image(); im.decoding = "async"; im.crossOrigin = "anonymous"; im.onload = () => {
    if (im.naturalWidth && im.naturalHeight && !/^data:image\/svg/.test(src)) return res(im);
    const c = document.createElement("canvas"); c.width = 208; c.height = 430; try { c.getContext("2d").drawImage(im, 0, 0, 208, 430); } catch {} c.naturalWidth = 208; c.naturalHeight = 430; res(c); };
    im.onerror = () => res(null); im.src = (window.HB && HB.cors ? HB.cors(src) : src); });
  function canvasTex(w, h, draw, rep) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return texFrom(c, rep); }
  const plain = col => canvasTex(4, 4, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); }, true);
  async function loadTex(root) {
    const names = ["walnut.jpg", "flutes.jpg", "floor.jpg", "plaster.jpg", "brushed.png", "lacquer.jpg", "t2.png"];
    const [wal, flu, flo, pla, bru, lac, hanji] = await Promise.all(names.map(s => loadImg(root + "img/tex/" + s)));
    TX.walnut = wal ? texFrom(wal, true) : plain("#5a3c26"); TX.flutes = flu ? texFrom(flu, true) : plain("#4a3220");
    TX.floor = flo ? texFrom(flo, true) : plain("#5c4a3c"); TX.plaster = pla ? texFrom(pla, true) : plain("#55524f");
    TX.brushed = bru ? texFrom(bru, true) : plain("#999"); TX.lacq = lac ? texFrom(lac, true) : plain("#7a1e10");
    // 서랍·아래 문짝 앞판: 옻칠 판 + 놋쇠 손잡이
    const knob = (x, X, Y, r) => { const g = x.createRadialGradient(X - r * .3, Y - r * .3, 1, X, Y, r); g.addColorStop(0, "#fff0c0"); g.addColorStop(.45, "#d6b56a"); g.addColorStop(1, "#6a4a1a"); x.fillStyle = g; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
    const panel = (x, w, h, cols, rr) => { if (lac) x.drawImage(lac, 0, 0, w, w); x.fillStyle = "rgba(60,8,4,.18)"; x.fillRect(0, 0, w, h);
      for (let i = 0; i < cols; i++) { const X0 = i * w / cols; x.strokeStyle = "rgba(20,4,2,.85)"; x.lineWidth = 5; x.strokeRect(X0 + 5, 5, w / cols - 10, h - 10);
        x.strokeStyle = "rgba(255,190,150,.16)"; x.lineWidth = 2; x.strokeRect(X0 + 9, 9, w / cols - 18, h - 18); rr(x, X0, w / cols); } };
    TX.drawers = canvasTex(512, 128, (x, w, h) => panel(x, w, h, 4, () => {}));
    TX.lowdoors = canvasTex(512, 256, (x, w, h) => { panel(x, w, h, 2, () => {}); x.fillStyle = "rgba(20,4,2,.9)"; x.fillRect(w / 2 - 3, 0, 6, h); });
    TX.lattice = canvasTex(256, 512, (x, w, h) => { if (hanji) x.drawImage(hanji, 0, 0, w, h); x.fillStyle = "rgba(240,228,205,.82)"; x.fillRect(0, 0, w, h);
      const b = 18; x.fillStyle = "#6e1c10"; x.fillRect(0, 0, w, b); x.fillRect(0, h - b, w, b); x.fillRect(0, 0, b, h); x.fillRect(w - b, 0, b, h);
      x.fillStyle = "#5a160b"; for (let X = b; X < w - b; X += 46) x.fillRect(X, 0, 6, h); for (let Y = b; Y < h - b; Y += 46) x.fillRect(0, Y, w, 6);
    });
    TX.beam = canvasTex(64, 8, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "rgba(255,200,150,0)"); g.addColorStop(.5, "rgba(255,214,170,1)"); g.addColorStop(1, "rgba(255,200,150,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    TX.blob = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(.45, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  }
  // ── 재질 ──
  const MAT = {
    wood: { tex: "walnut", env: .55, bump: .0022 }, flute: { tex: "flutes", env: .3, bump: .004 }, bronze: { tex: "brushed", metal: 1, env: 1.1, bump: .0004 },
    brass: { tex: "brushed", metal: 1, env: 1.2, bump: .0004 }, black: { env: .25 }, lacq: { tex: "lacq", env: .9, bump: .0012 }, plain: { env: .3 },
    floor: { tex: "floor", env: .45, bump: .0016 }, wall: { tex: "plaster", env: .05, bump: .003 },
  };
  // ── 장면 ──
  let S = null;
  const CFG = { fov: 38 * Math.PI / 180, BH: .30, SLOT: .118, D: .46, GAP: .55, MAXPER: 12 };
  const cam = { p: [0, 1.3, 6], t: [0, 1.2, 0], tw: null };
  const C = (r, g, b, s) => [r, g, b, s == null ? .3 : s];
  const rnd = () => Math.random() * 4;
  // 선반 칸 안에서 k번째 병의 가운데 x
  function slotX(cab, bi, k, n) { const [a, b] = cab.inner[bi] || cab.inner[0], slots = Math.max(cab.per, n, 1), sw = (b - a - .06) / slots; return a + .03 + (slots - n) * sw / 2 + sw * (k + .5); }
  // ── 네온 간판 ──
  // 글꼴에 기대지 않는다: 굵은 글씨를 그린 뒤 가운데 뼈대만 남기고(세선화), 그 뼈대를 따라 일정한 굵기의 유리관을 구부려 그린다
  const SF = `"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Noto Sans CJK KR", "Noto Sans CJK JP", sans-serif`;
  const SK = 640, SFS = .17 * SK; // 1m = 640px, 글자 높이 17cm
  // Zhang-Suen 세선화: 1px 굵기 가운데 선
  function thin(m, w, h) { const P = (x, y) => m[y * w + x]; let ch = true; const del = [];
    while (ch) { ch = false;
      for (let it = 0; it < 2; it++) { del.length = 0;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (!m[y * w + x]) continue;
          const p2 = P(x, y - 1), p3 = P(x + 1, y - 1), p4 = P(x + 1, y), p5 = P(x + 1, y + 1), p6 = P(x, y + 1), p7 = P(x - 1, y + 1), p8 = P(x - 1, y), p9 = P(x - 1, y - 1);
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
          const A = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2); if (A !== 1) continue;
          if (it === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue; del.push(y * w + x); }
        if (del.length) { ch = true; for (const i of del) m[i] = 0; } } }
    return m; }
  // 글씨 한 조각 → 유리관 뼈대 캔버스(흰색 1px 선)
  function skeleton(text, fs) { const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }); x.font = `700 ${fs}px ${SF}`;
    const w = Math.ceil(x.measureText(text).width + fs * .4), h = Math.ceil(fs * 1.5); c.width = w; c.height = h;
    x.font = `700 ${fs}px ${SF}`; x.textBaseline = "alphabetic"; x.fillStyle = "#fff"; x.fillText(text, fs * .2, fs * 1.12);
    const d = x.getImageData(0, 0, w, h), m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d.data[i * 4 + 3] > 110 ? 1 : 0;
    const orig = m.slice(); thin(m, w, h);
    // 가운데점(·)처럼 작은 덩어리는 세선화로 사라질 수 있어 가운데 한 점을 되살린다
    const seen = new Uint8Array(w * h), q = [];
    for (let i0 = 0; i0 < m.length; i0++) { if (!orig[i0] || seen[i0]) continue; let sx = 0, sy = 0, n = 0, keep = false; q.length = 0; q.push(i0); seen[i0] = 1;
      while (q.length) { const i = q.pop(), px = i % w, py = (i - px) / w; sx += px; sy += py; n++; if (m[i]) keep = true;
        for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < m.length && orig[j] && !seen[j]) { seen[j] = 1; q.push(j); } }
      if (!keep) m[Math.round(sy / n) * w + Math.round(sx / n)] = 1; }
    for (let i = 0; i < m.length; i++) { const v = m[i] ? 255 : 0; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255; d.data[i * 4 + 3] = v; }
    x.clearRect(0, 0, w, h); x.putImageData(d, 0, 0); return { c, w, h, base: fs * 1.12, lead: fs * .2 }; }
  // 뼈대를 둥근 붓으로 굵히기(관 두께)
  function stamp(dst, src, X, Y, r) { const n = Math.max(8, Math.round(r * 3)); dst.drawImage(src, X, Y);
    for (let rr = r; rr > 0; rr -= Math.max(1, r / 3)) for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; dst.drawImage(src, X + Math.cos(a) * rr, Y + Math.sin(a) * rr); } }
  function makeSign(cab) { const g = cab.sign; if (!g) return;
    const fs = SFS, cs = fs * .46, ss = fs * .4, gap = fs * .3, pad = Math.round(fs * 1.6);
    const parts = [{ t: g.name, f: fs }, { t: g.n + "병", f: cs }], sub = g.sub ? { t: g.sub, f: ss } : null;
    [...parts, ...(sub ? [sub] : [])].forEach(p => p.sk = skeleton(p.t, p.f));
    const ink = p => p.sk.w - p.f * .4, l1 = ink(parts[0]) + gap + ink(parts[1]), tw = Math.max(l1, sub ? ink(sub) : 0);
    const LH = fs * .3 + ss * .85, lh = sub ? LH : 0, cw = Math.min(2048, Math.ceil(tw + pad * 2)), ch = Math.ceil(fs + lh + pad * 2);
    // 관 모양(마스크)과 심지
    const mk = () => { const c = document.createElement("canvas"); c.width = cw; c.height = ch; return [c, c.getContext("2d")]; };
    const [tm, tx] = mk(), [cm, cx] = mk(), by = pad + fs * .9;
    const place = (p, X, Y) => { const r = Math.max(2.2, p.f * .05); stamp(tx, p.sk.c, X - p.sk.lead, Y - p.sk.base, r); stamp(cx, p.sk.c, X - p.sk.lead, Y - p.sk.base, r * .38); };
    let X = (cw - l1) / 2; place(parts[0], X, by); place(parts[1], X + ink(parts[0]) + gap, by);
    if (sub) place(sub, (cw - ink(sub)) / 2, by + lh);
    const tint = (c, col) => { const [o, ox] = mk(); ox.drawImage(c, 0, 0); ox.globalCompositeOperation = "source-in"; ox.fillStyle = col; ox.fillRect(0, 0, cw, ch); return o; };
    const tube = tint(tm, g.neon), core = tint(cm, "rgba(255,255,255,.9)");
    const [out, x] = mk();
    // 벽에 비친 빛
    const rg = x.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, cw / 2); rg.addColorStop(0, g.neon); rg.addColorStop(1, "rgba(0,0,0,0)");
    x.save(); x.globalAlpha = .22; x.translate(cw / 2, ch / 2); x.scale(1, ch / cw); x.translate(-cw / 2, -ch / 2); x.fillStyle = rg; x.fillRect(0, 0, cw, cw); x.restore();
    x.shadowColor = g.neon; for (const [b, a] of [[fs * .8, .55], [fs * .32, .8], [fs * .1, 1]]) { x.shadowBlur = b; x.globalAlpha = a; x.drawImage(tube, 0, 0); }
    x.shadowBlur = fs * .04; x.shadowColor = "#fff"; x.globalAlpha = 1; x.drawImage(core, 0, 0); x.shadowBlur = 0;
    // 가장자리를 부드럽게 0으로 (잘린 네모 테두리 방지)
    x.globalCompositeOperation = "destination-in"; const e = pad * .85;
    const fx = x.createLinearGradient(0, 0, cw, 0); fx.addColorStop(0, "rgba(0,0,0,0)"); fx.addColorStop(e / cw, "#000"); fx.addColorStop(1 - e / cw, "#000"); fx.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = fx; x.fillRect(0, 0, cw, ch);
    const fy = x.createLinearGradient(0, 0, 0, ch); fy.addColorStop(0, "rgba(0,0,0,0)"); fy.addColorStop(Math.min(.45, e / ch), "#000"); fy.addColorStop(Math.max(.55, 1 - e / ch), "#000"); fy.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = fy; x.fillRect(0, 0, cw, ch);
    x.globalCompositeOperation = "source-over";
    // 붙일 판: 글씨 아래 끝이 술장 위 10cm 근처
    // 모든 간판의 큰 글씨 높이를 같게: 작은 줄이 들어갈 자리를 늘 비워 두고 그 위에 큰 글씨를 놓는다
    const yt = g.y + (LH + ss * .3) / SK, w = cw / SK, h = ch / SK, y0 = yt - (ch - by) / SK, geo = new Geo();
    geo.quad([g.cx - w / 2, y0, g.z], [g.cx + w / 2, y0, g.z], [g.cx + w / 2, y0 + h, g.z], [g.cx - w / 2, y0 + h, g.z], [0, 0, 1], C(1, 1, 1, 0));
    const old = S.signs.find(o => o.key === cab.key); if (old) { old.geo && (old.geo.bufs.forEach(b => gl.deleteBuffer(b)), gl.deleteVertexArray(old.geo.vao)); gl.deleteTexture(old.tex); S.signs.splice(S.signs.indexOf(old), 1); }
    S.signs.push({ geo: geo.upload(), tex: texFrom(out, false), key: cab.key }); kick(); }
  const fontsReady = () => document.fonts && document.fonts.load ? Promise.race([Promise.all(["700"].map(wt => document.fonts.load(`${wt} 64px "Pretendard Variable"`, "위스키병진보드카"))).catch(() => {}), new Promise(r => setTimeout(r, 1800))]) : Promise.resolve();
  let GEN = 0;
  async function build(desc, texRoot) {
    if (!gl) return; const mob = MOB(), gen = ++GEN;
    // 새로 짓기 시작하면 이전 짓기는 그 자리에서 멈춘다(늦게 끝난 이전 병이 새 장면에 섞이지 않게)
    if (!TX.walnut) { await Promise.all([loadTex(texRoot), fontsReady()]); if (gen !== GEN) return false; }
    if (S) dispose();
    S = { opaque: [], glass: [], add: [], leds: [], signs: [], cabs: {}, keys: [], bottles: {}, hide: new Set(), led: {}, ledT: {}, drag: null };
    const R = desc.R, BH = CFG.BH, D = CFG.D, pitch = .44, base = .12, topH = .12;
    const Hm = base + R * pitch + topH;
    let X = 0;
    const wood = C(.92, .88, .84, .55), woodD = C(.62, .58, .55, .45), bronze = C(.34, .27, .2, .78), brass = C(1.5, 1.12, .58, .82), blk = C(.02, .02, .022, .3);
    const lq = C(1, 1, 1, .85), lqD = C(.55, .5, .5, .7), ledc = C(1, .9, .74, 0);
    // 놋쇠 장석 + 손잡이: 둥근 판, 고리걸이, 반달 손잡이 또는 둥근 고리 (진짜 입체)
    const hs = mob ? 14 : 24, ts = mob ? 6 : 9;
    const pull = (g, cx, cy, z, pr, ring) => {
      g.latheZ(cx, cy, z, [[0, 0], [0, pr], [.002, pr * 1.02], [.0042, pr * .9], [.0055, pr * .55], [.0062, 0]], hs, brass);
      const lug = (x, y) => g.latheZ(x, y, z + .005, [[0, .0055], [.004, .0055], [.0075, .0045], [.009, 0]], 10, brass);
      const R = pr * .78, zc = z + .0105, rt = Math.max(.0026, pr * .08), pts = [];
      if (ring) { const cy0 = cy + pr * .5, c = cy0 - R; lug(cx, cy0);
        for (let k = 0; k <= 40; k++) { const a = Math.PI / 2 + k / 40 * Math.PI * 2; pts.push([cx + R * Math.cos(a), c + R * Math.sin(a), zc]); } g.tube(pts, rt, ts, brass); }
      else { for (let k = 0; k <= 24; k++) { const a = Math.PI * (1.06 + .88 * k / 24); pts.push([cx + R * Math.cos(a), cy + R * .95 * Math.sin(a), zc]); }
        g.tube(pts, rt, ts, brass); lug(pts[0][0], pts[0][1]); lug(pts[24][0], pts[24][1]); } };
    for (const cd of desc.cabs) {
      const twoBay = !!cd.twoBay, per = Math.max(4, ...cd.rows.map(r => Math.max(r.a.length, (r.b || []).length))), bayIn = per * CFG.SLOT + .08;
      const kor = cd.style === "korean";
      const G = { wood: new Geo(), flute: new Geo(), brass: new Geo(), black: new Geo(), lacq: new Geo(), plain: new Geo() }, led = new Geo(), fronts = { drawers: new Geo(), lowdoors: new Geo() };
      let w, inner, mid0, mid1, rowBase, rp; const cab = { key: cd.key, x0: X, name: cd.name, rows: [], doors: [], per, lay: [] };
      if (!kor) {
        const t = .045, div = .03; w = t * 2 + (twoBay ? bayIn * 2 + div : bayIn);
        const x0 = X, x1 = X + w; inner = [[x0 + t, x0 + t + bayIn]]; if (twoBay) inner.push([x0 + t + bayIn + div, x1 - t]);
        mid0 = base; mid1 = base + R * pitch; rowBase = base; rp = pitch;
        const wv = () => ({ s: 1 / .75, g: 1, o: rnd() }), wh = () => ({ s: 1 / .75, g: 0, o: rnd() });
        // 몸통: 옆판·위 상판·위아래 가로대, 발치는 안으로 들인 검은 걸레받이와 놋쇠 띠
        G.wood.bbox(x0, 0, -D - .03, x0 + t, Hm - .04, 0, wood, .006, wv()); G.wood.bbox(x1 - t, 0, -D - .03, x1, Hm - .04, 0, wood, .006, wv());
        G.wood.bbox(x0 - .014, Hm - .04, -D - .05, x1 + .014, Hm, .02, wood, .008, wh());
        G.wood.bbox(x0 + t - .002, mid1, -D - .03, x1 - t + .002, Hm - .04, -.004, wood, .004, wh());
        G.wood.bbox(x0 + t - .002, base - .036, -D - .03, x1 - t + .002, base, -.004, wood, .004, wh());
        G.black.box(x0 + t, 0, -D - .02, x1 - t, base - .036, -.05, blk, "ft");
        G.brass.bbox(x0 + t, .018, -.056, x1 - t, .026, -.046, brass, .002, { s: 3, g: 0 });
        if (twoBay) G.wood.bbox(inner[0][1] - .001, base, -D - .02, inner[1][0] + .001, mid1, -.004, wood, .004, wv());
        for (const [a, b] of inner) {
          G.flute.quad([a, base, -D], [b, base, -D], [b, mid1, -D], [a, mid1, -D], [0, 0, 1], C(.6, .56, .53, .35), [[a / .42, mid1 / .9], [b / .42, mid1 / .9], [b / .42, base / .9], [a / .42, base / .9]]);
          for (let r = 1; r <= R; r++) { const y = base + r * pitch;
            if (r < R) { G.wood.bbox(a, y - .024, -D, b, y, -.016, woodD, .003, wh()); G.brass.bbox(a + .001, y - .024, -.017, b - .001, y, -.011, brass, .0015, { s: 3, g: 0 }); }
            const ly = r < R ? y - .024 : mid1; led.box(a + .012, ly - .007, -.08, b - .012, ly, -.062, ledc, "bfk"); }
        }
        cab.led = [x0 + t, mid0, -D, x1 - t, mid1, 0];
      } else {
        const col = .2, t = .03; inner = [[X + t + col, X + t + col + Math.max(bayIn, .86)]]; w = (inner[0][1] - X) + col + t;
        const x0 = X, x1 = X + w, cap = .07, dr = .2, dd = .42, bs = .14; mid0 = bs + dd; mid1 = Hm - cap - dr; rowBase = mid0; rp = (mid1 - mid0) / R;
        const lu = () => ({ s: 1 / .6, g: 1, o: rnd() });
        G.lacq.bbox(x0 - .03, Hm - cap, -D - .06, x1 + .03, Hm, .03, lq, .012, lu());
        G.lacq.bbox(x0, Hm - cap - dr, -D - .03, x1, Hm - cap, 0, lq, .006, lu()); fronts.drawers.quad([x0 + .006, Hm - cap - dr + .006, .0015], [x1 - .006, Hm - cap - dr + .006, .0015], [x1 - .006, Hm - cap - .006, .0015], [x0 + .006, Hm - cap - .006, .0015], [0, 0, 1], C(1, 1, 1, .8));
        G.lacq.bbox(x0, bs, -D - .03, x1, bs + dd, 0, lq, .006, lu()); fronts.lowdoors.quad([x0 + .006, bs + .006, .0015], [x1 - .006, bs + .006, .0015], [x1 - .006, bs + dd - .006, .0015], [x0 + .006, bs + dd - .006, .0015], [0, 0, 1], C(1, 1, 1, .8));
        for (let i = 0; i < 4; i++) pull(G.brass, x0 + .006 + (i + .5) * (w - .012) / 4, Hm - cap - dr / 2, .0015, .032, false);
        for (const sx of [-1, 1]) pull(G.brass, x0 + w / 2 + sx * .075, bs + dd / 2 + .02, .0015, .042, true);
        // 다리: 네 귀퉁이에 낮은 발
        for (const fx of [x0 + .01, x1 - .07]) for (const fz of [-D - .02, -.07]) G.lacq.bbox(fx, 0, fz, fx + .06, bs, fz + .06, lqD, .008, lu());
        G.black.box(x0 + .07, .03, -D, x1 - .07, bs, -.08, blk, "f");
        G.lacq.bbox(x0, mid0, -D - .03, x0 + col + t, mid1, 0, lq, .006, lu());
        G.lacq.bbox(x1 - col - t, mid0, -D - .03, x1, mid1, 0, lq, .006, lu());
        const [a, b] = inner[0];
        G.lacq.quad([a, mid0, -D], [b, mid0, -D], [b, mid1, -D], [a, mid1, -D], [0, 0, 1], C(.5, .42, .4, .5), [[a * 1.6, mid1 * 1.6], [b * 1.6, mid1 * 1.6], [b * 1.6, mid0 * 1.6], [a * 1.6, mid0 * 1.6]]);
        G.lacq.bbox(a, mid1 - .016, -D, b, mid1, 0, lqD, .003, lu());
        for (let r = 0; r < R; r++) { const y = mid0 + r * rp; G.lacq.bbox(a, y, -D, b, y + .022, 0, lqD, .004, { s: 1.6, g: 0, o: rnd() });
          const ly = r < R - 1 ? mid0 + (r + 1) * rp : mid1 - .016; led.box(a + .02, ly - .006, -.09, b - .02, ly, -.075, ledc, "bfk"); }
        // 놋쇠 모서리 장석
        for (const [cx, cy] of [[x0, Hm - cap - dr], [x1, Hm - cap - dr], [x0, mid0], [x1, mid0], [x0, bs], [x1, bs]]) G.brass.bbox(cx - .035, cy - .035, -.004, cx + .035, cy + .035, .007, brass, .003, { s: 3, g: 0 });
        cab.led = [a, mid0, -D, b, mid1, 0];
      }
      cab.x1 = X + w; cab.w = w; cab.h = Hm; cab.inner = inner; cab.rowBase = rowBase; cab.pitch = rp; cab.R = R; cab.kor = kor;
      // 네온 간판(글자 크기는 모든 술장이 같다. 길면 두 줄로)
      cab.sign = { name: (cd.sign && cd.sign[0]) || cd.name, sub: cd.sign && cd.sign[1], n: cd.n, neon: cd.neon || "#ffd08a", cx: X + w / 2, y: Hm + .17, z: -D - .38 + .012, maxW: w + .3 }; makeSign(cab);
      // 문: 경첩 기준 로컬 좌표로 만들고 회전으로 연다
      if (!kor) { const spans = twoBay ? [[inner[0][0], inner[0][1], -1], [inner[1][0], inner[1][1], 1]] : [[inner[0][0], (inner[0][0] + inner[0][1]) / 2, -1], [(inner[0][0] + inner[0][1]) / 2, inner[0][1], 1]];
        for (const [a, b, side] of spans) { const dw = b - a + .008, fg = new Geo(), hg = new Geo(), gg = new Geo(), fr = .022, y0 = base - .03, y1 = mid1 + .008, s = side < 0 ? 1 : -1;
          const bx = (u0, u1, v0, v1, g) => fg.bbox(Math.min(u0 * s, u1 * s), v0, .002, Math.max(u0 * s, u1 * s), v1, .024, bronze, .0035, { s: 4, g });
          bx(0, fr, y0, y1, 1); bx(dw - fr, dw, y0, y1, 1); bx(fr - .001, dw - fr + .001, y0, y0 + fr, 0); bx(fr - .001, dw - fr + .001, y1 - fr, y1, 0);
          // 길쭉한 놋쇠 손잡이 + 받침
          const hx = (dw - .045) * s, hy = (y0 + y1) / 2, hb = (u0, u1, v0, v1, z0, z1) => hg.bbox(Math.min(u0, u1), v0, z0, Math.max(u0, u1), v1, z1, brass, .003, { s: 4, g: 1 });
          hb(hx, hx + .012 * s, hy - .2, hy + .2, .036, .048); hb(hx + .002 * s, hx + .01 * s, hy - .17, hy - .15, .022, .037); hb(hx + .002 * s, hx + .01 * s, hy + .15, hy + .17, .022, .037);
          const g0 = Math.min(fr * s, (dw - fr) * s), g1 = Math.max(fr * s, (dw - fr) * s);
          gg.quad([g0, y0 + fr, .013], [g1, y0 + fr, .013], [g1, y1 - fr, .013], [g0, y1 - fr, .013], [0, 0, 1], C(.45, .5, .55, .95));
          cab.doors.push({ hinge: [side < 0 ? a - .004 : b + .004, 0, 0], sign: side, frame: fg.upload(), hw: hg.upload(), glass: gg.upload(), ang: 0 }); } }
      else { const [a, b] = inner[0], m = (a + b) / 2, y0 = mid0 - .005, y1 = mid1 + .005;
        for (const [h0, h1, side] of [[a - .01, m, -1], [m, b + .01, 1]]) { const dw = h1 - h0, s = side < 0 ? 1 : -1, fg = new Geo(), rim = new Geo();
          const u = side < 0 ? [[0, 1], [1, 1], [1, 0], [0, 0]] : [[1, 1], [0, 1], [0, 0], [1, 0]];
          fg.quad([Math.min(0, dw * s), y0, .02], [Math.max(0, dw * s), y0, .02], [Math.max(0, dw * s), y1, .02], [Math.min(0, dw * s), y1, .02], [0, 0, 1], C(1, 1, 1, .4), u);
          fg.quad([Math.max(0, dw * s), y0, .005], [Math.min(0, dw * s), y0, .005], [Math.min(0, dw * s), y1, .005], [Math.max(0, dw * s), y1, .005], [0, 0, -1], C(1, 1, 1, .4), u.map(([p, q]) => [1 - p, q]));
          // 문틀 두께: 옻칠한 테
          const e0 = Math.min(0, dw * s), e1 = Math.max(0, dw * s);
          rim.bbox(e0, y0, .004, e1, y0 + .02, .022, lqD, .003, { s: 1.6, g: 0 }); rim.bbox(e0, y1 - .02, .004, e1, y1, .022, lqD, .003, { s: 1.6, g: 0 });
          rim.bbox(e0, y0, .004, e0 + .02, y1, .022, lqD, .003, { s: 1.6, g: 1 }); rim.bbox(e1 - .02, y0, .004, e1, y1, .022, lqD, .003, { s: 1.6, g: 1 });
          const hg = new Geo(); pull(hg, s * (dw - .045), (y0 + y1) / 2, .022, .026, true);
          cab.doors.push({ hinge: [side < 0 ? h0 : h1, 0, 0], sign: side, frame: fg.upload(), rim: rim.upload(), hw: hg.upload(), tex: "lattice", ang: 0, kor: true }); } }
      for (const k in G) { const geo = G[k].upload(); if (geo) S.opaque.push({ geo, mat: MAT[k] }); }
      if (kor) { S.opaque.push({ geo: fronts.drawers.upload(), tex: TX.drawers, mat: { env: .8 } }, { geo: fronts.lowdoors.upload(), tex: TX.lowdoors, mat: { env: .8 } }); }
      S.leds.push({ geo: led.upload(), key: cd.key });
      for (let r = 0; r < R; r++) { const y = rowBase + r * rp + (kor ? .022 : 0); cab.rows.push({ y0: y, y1: y + rp - .024 }); }
      // 병 자리 (index 0 = 맨 위 선반)
      cd.rows.forEach((row, ri) => { const lay = [[], []]; [row.a, row.b].forEach((list, bi) => { if (!list) return; const bb = inner[bi] ? bi : 0; list.forEach(it => lay[bb].push(it)); });
        cab.lay[ri] = lay.map(l => l.map(it => it.id));
        lay.forEach((list, bi) => list.forEach((it, k) => { it.home = [slotX(cab, bi, k, list.length), cab.rows[R - 1 - ri].y0, -D * .45]; it.ri = ri; it.bi = bi; })); });
      cab.items = cd.rows.flatMap(r => [...r.a, ...(r.b || [])]);
      S.cabs[cd.key] = cab; S.keys.push(cd.key); S.led[cd.key] = 0; S.ledT[cd.key] = 0;
      X += w + CFG.GAP;
    }
    S.x0 = -1.2; S.x1 = X - CFG.GAP + 1.2; S.Hm = Hm;
    // 방: 미장 벽·걸레받이·오크 바닥·빛줄기
    const wx0 = S.x0 - 12, wx1 = S.x1 + 12, wz = -D - .38;
    const wallG = new Geo(); wallG.quad([wx0, 0, wz], [wx1, 0, wz], [wx1, 6, wz], [wx0, 6, wz], [0, 0, 1], C(.62, .6, .6, .1), [[0, 6 / 1.8], [(wx1 - wx0) / 1.8, 6 / 1.8], [(wx1 - wx0) / 1.8, 0], [0, 0]]);
    const floorG = new Geo(); floorG.quad([wx0, 0, 9], [wx1, 0, 9], [wx1, 0, wz], [wx0, 0, wz], [0, 1, 0], C(.8, .76, .72, .5), [[wx0 / 1.2, 9 / 2.4], [wx1 / 1.2, 9 / 2.4], [wx1 / 1.2, wz / 2.4], [wx0 / 1.2, wz / 2.4]]);
    const room = new Geo(); room.bbox(wx0, 0, wz, wx1, .09, wz + .018, C(.05, .045, .04, .4), .003);
    S.opaque.push({ geo: wallG.upload(), tex: TX.plaster, mat: MAT.wall }, { geo: floorG.upload(), tex: TX.floor, mat: MAT.floor }, { geo: room.upload(), mat: MAT.black });
    const bm = new Geo(); for (let i = 0; i < Math.ceil((S.x1 - S.x0) / 3.2) + 1; i++) { const bx = S.x0 + i * 3.2 + .6, h0 = .0, h1 = 5, sl = 2.6, ww = .55;
      bm.quad([bx, h1, wz + .03], [bx + ww, h1, wz + .03], [bx + ww + sl, h0, wz + .03], [bx + sl, h0, wz + .03], [0, 0, 1], C(.11, .08, .06, 0), [[0, .5], [1, .5], [1, .5], [0, .5]]); }
    S.add.push({ geo: bm.upload(), tex: TX.beam });
    const blob = new Geo(); blob.quad([-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5], [0, 1, 0], C(1, 1, 1, 0)); S.blob = blob.upload();
    // 병: 사진의 실루엣으로 회전체를 만든다. 원점(바닥 가운데) 기준으로 만들어 두고 위치는 행렬로 옮긴다
    const seg = mob ? 14 : 22;
    await Promise.all(S.keys.flatMap(k => S.cabs[k].items.map(async it => {
      const im = await loadImg(await it.src); if (!im || !S || gen !== GEN) return;
      // 사진 높이를 모두 같게 맞추면 넓적한 병(코냑 디캔터 등)이 지나치게 커진다 → 가장 넓은 지름이 15cm를 넘지 않게 전체를 줄인다
      const prof = profile(im), ar = im.naturalWidth / im.naturalHeight, d0 = 2 * prof.rmax * BH * ar, h = BH * Math.min(1, .15 / Math.max(d0, 1e-3)), wpx = h * ar;
      const g = new Geo(), rows = prof.rows.map(([v, rr]) => [(1 - v) * h, Math.max(.002, rr * wpx)]);
      rows.sort((p, q) => p[0] - q[0]);
      g.lathe(0, 0, rows, seg, C(1, 1, 1, .8), (x, y) => [prof.cx + x / wpx, 1 - y / h]);
      const geo = g.upload(); if (!geo) return;
      const rad = prof.rmax * wpx;
      S.bottles[it.id] = { geo, tex: texFrom(im, false), ext: [-rad, 0, -rad, rad, h * prof.top, rad], rad, cab: k, ri: it.ri, bi: it.bi, pos: it.home.slice(), tgt: it.home.slice(), lift: 0 };
      dirty = true; kick(); })));
    if (gen !== GEN) return false;
    dirty = true; ready = true; kick(); return true;
  }
  function profile(im) { const w = 64, h = 96, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data; let L = w, Rr = 0, T = h; for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) if (d[(y * w + X) * 4 + 3] > 90) { L = Math.min(L, X); Rr = Math.max(Rr, X); T = Math.min(T, y); }
    const cx = (L + Rr + 1) / 2 / w, rows = []; let rmax = 0;
    for (let y = 0; y < h; y += 2) { let r = 0; for (let X = 0; X < w; X++) if (d[(y * w + X) * 4 + 3] > 90) r = Math.max(r, Math.abs((X + .5) / w - cx)); rows.push([y / (h - 1), r]); rmax = Math.max(rmax, r); }
    rows.push([1, rows[rows.length - 1][1]]);
    return { rows: rows.filter(([v, r], i) => r > 0 || (rows[i + 1] && rows[i + 1][1] > 0)), cx, rmax, top: 1 - T / h }; }
  function dispose() { if (!S) return; const del = g => g && (g.bufs.forEach(b => gl.deleteBuffer(b)), gl.deleteVertexArray(g.vao));
    [...S.opaque, ...S.glass, ...S.add, ...S.leds].forEach(o => del(o.geo)); S.signs.forEach(o => { del(o.geo); gl.deleteTexture(o.tex); }); Object.values(S.bottles).forEach(b => { del(b.geo); gl.deleteTexture(b.tex); }); del(S.blob);
    S.keys.forEach(k => S.cabs[k].doors.forEach(d => { del(d.frame); del(d.glass); del(d.hw); del(d.rim); })); S = null; }
  // ── 그리기 ──
  function draw(o, m, tex, mode, op, emit, fres, mat) {
    if (!o) return; gl.uniformMatrix4fv(U.uM, false, m || M.I);
    if (tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uUseTex, 1); } else gl.uniform1i(U.uUseTex, 0);
    gl.uniform1i(U.uMode, mode || 0); gl.uniform1f(U.uOp, op == null ? 1 : op); gl.uniform1f(U.uEmit, emit || 0); gl.uniform1f(U.uFresnel, fres || 0);
    const t = mat || {}; gl.uniform1f(U.uMetal, t.metal || 0); gl.uniform1f(U.uEnv, t.env == null ? .3 : t.env); gl.uniform1f(U.uBump, tex ? (t.bump || 0) : 0);
    gl.bindVertexArray(o.vao); gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_INT, 0); }
  const matTex = m => (m && m.tex ? TX[m.tex] : null);
  let VP = M.I, VIEW = M.I, PROJ = M.I;
  const BMAT = { env: .65 };
  function render(now) {
    raf = 0; if (!gl || !S || !ready) return;
    let more = false;
    if (cam.tw) { const t = cam.tw, p = Math.min(1, (now - t.t0) / t.d), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      for (let i = 0; i < 3; i++) { cam.p[i] = t.a.p[i] + (t.b.p[i] - t.a.p[i]) * e; cam.t[i] = t.a.t[i] + (t.b.t[i] - t.a.t[i]) * e; }
      if (p >= 1) { cam.tw = null; t.done && t.done(); } else more = true; }
    for (const k of S.keys) { const c = S.cabs[k], target = c.open ? (c.kor ? 1.75 : 1.8) : 0;
      for (const d of c.doors) { const v = d.ang + (target - d.ang) * .085; d.ang = Math.abs(target - v) < .002 ? target : v; if (d.ang !== target) more = true; }
      const lt = S.ledT[k], lv = S.led[k] + (lt - S.led[k]) * .12; S.led[k] = Math.abs(lt - lv) < .005 ? lt : lv; if (S.led[k] !== lt) more = true; }
    // 병 옮기기: 목표 자리로 미끄러지듯
    const dt = Math.min(.1, (now - (S.lastT || now)) / 1000) || .016; S.lastT = now;
    for (const id in S.bottles) { const b = S.bottles[id], f = 1 - Math.exp(-dt * (S.drag === id ? 40 : 13)); let mv = false;
      for (let i = 0; i < 3; i++) { const d = b.tgt[i] - b.pos[i]; if (Math.abs(d) > .0005) { b.pos[i] += d * f; mv = true; } else b.pos[i] = b.tgt[i]; }
      const lt = S.drag === id ? 1 : 0; if (Math.abs(lt - b.lift) > .01) { b.lift += (lt - b.lift) * Math.min(1, f * 1.3); mv = true; } else b.lift = lt;
      if (mv) more = true; }
    if (onFrame) onFrame();
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.035, .033, .032, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    PROJ = M.persp(CFG.fov, W / H, .05, 60); VIEW = M.look(cam.p, cam.t, [0, 1, 0]); VP = M.mul(PROJ, VIEW);
    gl.useProgram(prog); gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uEye, cam.p);
    const mins = [], maxs = [], leds = [], pit = [], spots = [];
    S.keys.forEach(k => { const c = S.cabs[k], l = c.led; mins.push(l[0], l[1], l[2]); maxs.push(l[3], l[4], l[5]); leds.push(S.led[k] * (c.kor ? .42 : 1.0), c.R, 0); pit.push(c.rowBase, c.pitch); spots.push(.35 + .65 * (c.open ? 1 : 0)); });
    gl.uniform3fv(U["uCMin[0]"], mins); gl.uniform3fv(U["uCMax[0]"], maxs); gl.uniform3fv(U["uCLed[0]"], leds); gl.uniform2fv(U["uCPitch[0]"], pit); gl.uniform1fv(U["uSpotI[0]"], spots); gl.uniform1i(U.uNC, S.keys.length);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    for (const o of S.opaque) draw(o.geo, null, o.tex || matTex(o.mat), 0, 1, 0, 0, o.mat);
    for (const l of S.leds) draw(l.geo, null, null, 0, 1, .25 + S.led[l.key] * 1.9, 0, { env: 0 });
    // 병 밑 접지 그림자
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
    for (const id in S.bottles) { if (S.hide.has(id)) continue; const b = S.bottles[id], fl = 1 - b.lift; if (fl < .05) continue;
      draw(S.blob, M.T(b.pos[0], b.tgt[1] + .0012, b.tgt[2], b.rad * 3.1), TX.blob, 4, .62 * fl * Math.max(.35, S.led[b.cab])); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    for (const id in S.bottles) { if (S.hide.has(id)) continue; const b = S.bottles[id]; draw(b.geo, M.T(b.pos[0], b.pos[1], b.pos[2] + b.lift * .1), b.tex, 1, 1, 0, Math.min(1, (S.led[b.cab] || 0) + b.lift * .3), BMAT); }
    for (const k of S.keys) for (const d of S.cabs[k].doors) { d.m = M.trY(d.hinge[0], 0, 0, d.sign < 0 ? -d.ang : d.ang);
      if (d.kor) { draw(d.frame, d.m, TX.lattice, 0, 1, 0, 0, { env: .15 }); draw(d.rim, d.m, TX.lacq, 0, 1, 0, 0, MAT.lacq); draw(d.hw, d.m, TX.brushed, 0, 1, 0, 0, MAT.brass); }
      else { draw(d.frame, d.m, TX.brushed, 0, 1, 0, 0, MAT.bronze); draw(d.hw, d.m, TX.brushed, 0, 1, 0, 0, MAT.brass); } }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const k of S.keys) for (const d of S.cabs[k].doors) if (d.glass) draw(d.glass, d.m, null, 2, .1 + .26 * (1 - Math.min(1, d.ang / 1.2)), 0, .55, { env: 1 });
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); for (const o of S.add) draw(o.geo, null, o.tex, 3, .9, 1.0);
    for (const o of S.signs) { const l = S.led[o.key] || 0; draw(o.geo, null, o.tex, 5, 1, 1 + .55 * l); }
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (!more) S.lastT = 0;
    if (more || dirty) { dirty = false; if (more) kick(); }
  }
  function kick() { if (!raf) raf = requestAnimationFrame(render); }
  // ── 카메라 ──
  function setCam(p, t, dur, done) { if (!dur) { cam.p = p.slice(); cam.t = t.slice(); cam.tw = null; kick(); done && done(); return; }
    cam.tw = { a: { p: cam.p.slice(), t: cam.t.slice() }, b: { p: p.slice(), t: t.slice() }, t0: performance.now(), d: dur, done }; kick(); }
  function fit(rect, zf, area, extra) { const { top, bot, left, right } = area, aw = W - left - right, ah = H - top - bot;
    const t = Math.tan(CFG.fov / 2), rw = rect[2] - rect[0], rh = rect[3] - rect[1];
    const dh = (rh / 2) / t * (H / ah), dw = (rw / 2) / (t * W / H) * (W / aw), d = Math.max(dh, dw) * (extra || 1);
    const wpp = 2 * d * t / H, ox = ((left - right) / 2) * wpp, oy = ((bot - top) / 2) * wpp;
    const cx = (rect[0] + rect[2]) / 2 - ox, cy = (rect[1] + rect[3]) / 2 - oy, ey = cy + d * .1;
    return { p: [cx, ey, zf + d], t: [cx, cy, zf] }; }
  // ── 고르기(레이캐스트) ──
  function ray(cx, cy) { const r = cv.getBoundingClientRect(), nx = ((cx - r.left) / r.width) * 2 - 1, ny = -(((cy - r.top) / r.height) * 2 - 1);
    const t = Math.tan(CFG.fov / 2), f = V.norm(V.sub(cam.t, cam.p)), rt = V.norm(V.cross(f, [0, 1, 0])), up = V.cross(rt, f);
    return { o: cam.p.slice(), d: V.norm(V.add(f, V.add(V.mul(rt, nx * t * W / H), V.mul(up, ny * t)))) }; }
  function hitBox(r, b) { let t0 = 0, t1 = 1e9; for (let i = 0; i < 3; i++) { const inv = 1 / (r.d[i] || 1e-9); let a = (b[i] - r.o[i]) * inv, c = (b[i + 3] - r.o[i]) * inv; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t1 < t0) return -1; } return t0; }
  const bbox = b => { const p = b.pos, e = b.ext, z = p[2] + b.lift * .1; return [p[0] + e[0], p[1] + e[1], z + e[2], p[0] + e[3], p[1] + e[4], z + e[5]]; };
  function pick(cx, cy) { if (!S) return null; const r = ray(cx, cy); let best = null, bt = 1e9;
    for (const id in S.bottles) { if (id === S.drag) continue; const b = S.bottles[id], t = hitBox(r, bbox(b)); if (t >= 0 && t < bt) { bt = t; best = { type: "bottle", id, cab: b.cab }; } }
    for (const k of S.keys) { const c = S.cabs[k], t = hitBox(r, [c.x0, 0, -CFG.D - .05, c.x1, c.h, .05]); if (t >= 0 && t < bt - .3) {
      const y = r.o[1] + r.d[1] * (t + .05); let ri = -1; c.rows.forEach((rw, i) => { if (y >= rw.y0 - .01 && y <= rw.y1 + .02) ri = i; });
      bt = t; best = { type: "cab", cab: k, ri: ri >= 0 ? c.R - 1 - ri : -1 }; } }
    return best; }
  function rect(id) { const b = S && S.bottles[id]; if (!b) return null; const cr = cv.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const bx = bbox(b);
    for (const x of [bx[0], bx[3]]) for (const y of [bx[1], bx[4]]) for (const z of [bx[2], bx[5]]) { const p = M.xf(VP, [x, y, z]); const sx = cr.left + (p[0] * .5 + .5) * cr.width, sy = cr.top + (-p[1] * .5 + .5) * cr.height; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0, right: x1, bottom: y1 }; }
  // ── 병 옮기기 ──
  // 화면 점을 z평면 위 월드 좌표로
  function planeAt(cx, cy, z) { const r = ray(cx, cy); if (Math.abs(r.d[2]) < 1e-6) return null; const t = (z - r.o[2]) / r.d[2]; return [r.o[0] + r.d[0] * t, r.o[1] + r.d[1] * t]; }
  // 끌고 있는 병을 손가락 아래로(병 가운데를 잡은 느낌)
  function dragTo(id, x, y) { const b = S && S.bottles[id]; if (!b) return; S.drag = id; b.tgt = [x, y - CFG.BH * .45, -CFG.D * .45]; kick(); }
  function endDrag() { if (S) { S.drag = null; kick(); } }
  // 술장의 줄(index 0 = 맨 위)·칸별 병 순서를 새로 받아 자리를 다시 잡는다. skip은 손에 든 병
  function arrange(key, rows, skip) { const c = S && S.cabs[key]; if (!c) return;
    rows.forEach((row, ri) => { if (ri >= c.R) return; const lists = [row.a || [], row.b || []]; if (!c.inner[1]) lists[0] = [...lists[0], ...lists[1]], lists[1] = [];
      c.lay[ri] = lists.map(l => l.slice());
      lists.forEach((l, bi) => l.forEach((id, k) => { const b = S.bottles[id]; if (!b) return; b.ri = ri; b.bi = bi; b.cab = key; if (id === skip) return; b.tgt = [slotX(c, bi, k, l.length), c.rows[c.R - 1 - ri].y0, -CFG.D * .45]; })); });
    kick(); }
  // 월드 점이 놓일 줄·칸, 그리고 그 칸 안 읽기 순서상의 위치
  function slotAt(key, x, y) { const c = S && S.cabs[key]; if (!c) return null; let best = 0, bd = 1e9;
    c.rows.forEach((r, i) => { const d = y < r.y0 ? r.y0 - y : y > r.y1 ? y - r.y1 : 0; if (d < bd) { bd = d; best = i; } });
    const ri = c.R - 1 - best, bi = c.inner[1] && x > (c.inner[0][1] + c.inner[1][0]) / 2 ? 1 : 0;
    return { ri, bi, inside: x > c.x0 - .2 && x < c.x1 + .2 && y > -.2 && y < c.h + .3 }; }
  // ── 시작·크기 ──
  function init(canvas) { cv = canvas; gl = cv.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) return false;
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    ["aP", "aN", "aT", "aC"].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(prog, i); U[u.name] = gl.getUniformLocation(prog, u.name); }
    ["uVP", "uM", "uTex", "uUseTex", "uMode", "uOp", "uEye", "uEmit", "uFresnel", "uNC", "uMetal", "uEnv", "uBump"].forEach(k => U[k] = U[k] || gl.getUniformLocation(prog, k));
    cv.addEventListener("webglcontextlost", e => e.preventDefault());
    resize(); new ResizeObserver(resize).observe(cv); return true; }
  function resize() { if (!cv) return; const r = cv.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; dpr = Math.max(.7, Math.min(devicePixelRatio || 1, MOB() ? 1.6 : 2, Math.sqrt((MOB() ? 1.1e6 : 3.2e6) / (W * H))));   // 큰 휴대폰 화면(폴드 펼침)도 화소 수 상한
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); dirty = true; kick(); }
  function setOpen(key) { if (!S) return; S.keys.forEach(k => { S.cabs[k].open = k === key; S.ledT[k] = k === key ? 1 : .04; }); kick(); }
  // 명판의 병 수만 다시 쓰기
  function label(key, n) { const c = S && S.cabs[key]; if (!c || !c.sign || c.sign.n === n) return; c.sign.n = n; makeSign(c); }
  return { init, build, setCam, label, fit, pick, rect, setOpen, kick, resize, planeAt, dragTo, endDrag, arrange, slotAt,
    get S() { return S; }, get cam() { return cam; }, get size() { return [W, H]; }, CFG,
    hide(id, on) { if (!S) return; on ? S.hide.add(id) : S.hide.delete(id); kick(); }, hideAll() { if (S) { S.hide.clear(); kick(); } },
    set onFrame(f) { onFrame = f; }, get ok() { return !!gl; } };
})();
