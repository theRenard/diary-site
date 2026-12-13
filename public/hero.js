// Effetti dell'hero: griglia luminosa e nuvola di punti del C64 (WebGL, nessuna dipendenza).
// Generato dal mockup approvato. Il tema viene letto da <html data-theme="dark|light">.
class Hero {
get _theme() {
return document.documentElement.dataset.theme || 'dark';
}
stopCloud() {
if (this._raf2) cancelAnimationFrame(this._raf2);
if (this._ro2) this._ro2.disconnect();
if (this._io2) this._io2.disconnect();
if (this._onMove2) window.removeEventListener('pointermove', this._onMove2);
this._raf2 = 0;
if (this._gl2) { const x = this._gl2.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); this._gl2 = null; }
}
buildPoints() {
let s = 1234567;
const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const W = 2, zF = 1.05, zB = -1.05, yF = 0.45, yB = 0.95;
const topY = (z) => yF + (yB - yF) * ((zF - z) / (zF - zB));
const out = [];
const push = (x, y, z, k) => out.push(x, y, z, k + rnd() * 0.999);
for (let i = 0; i < 2000; i++) { const z = zB + rnd() * (zF - zB); push((rnd() * 2 - 1) * W, topY(z), z, 0); }
for (let i = 0; i < 420; i++) push((rnd() * 2 - 1) * W, rnd() * yF, zF, 0);
for (let i = 0; i < 880; i++) push((rnd() * 2 - 1) * W, rnd() * yB, zB, 0);
for (let i = 0; i < 680; i++) { const z = zB + rnd() * (zF - zB); push((i % 2 ? 1 : -1) * W, rnd() * topY(z), z, 0); }
const line = (a, b) => {
const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const n = Math.ceil(len * 45);
for (let i = 0; i <= n; i++) { const u = i / n; push(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 1); }
};
const A = [-W, 0, zF], B = [W, 0, zF], C = [W, 0, zB], D = [-W, 0, zB];
const A2 = [-W, yF, zF], B2 = [W, yF, zF], C2 = [W, yB, zB], D2 = [-W, yB, zB];
[[A, B], [B, C], [C, D], [D, A], [A2, B2], [B2, C2], [C2, D2], [D2, A2], [A, A2], [B, B2], [C, C2], [D, D2]].forEach((e) => line(e[0], e[1]));
const key = (cx, cz, w, d, nx, nz) => {
for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
const x = cx + (i / (nx - 1) - 0.5) * w;
const z = cz + (j / (nz - 1) - 0.5) * d;
push(x, topY(z) + 0.07, z, 2);
}
};
const rows = [0.59, 0.33, 0.07, -0.19];
const offs = [0, 0.06, 0.12, 0];
rows.forEach((z0, r) => { for (let k = 0; k < 13; k++) key(-1.65 + offs[r] + k * 0.222, z0, 0.19, 0.2, 3, 3); });
key(-1.45, 0.85, 0.35, 0.2, 3, 3);
key(-0.35, 0.85, 1.3, 0.2, 14, 3);
key(0.95, 0.85, 0.5, 0.2, 4, 3);
for (let j = 0; j < 4; j++) key(1.6, 0.72 - j * 0.26, 0.3, 0.2, 3, 3);
for (let i = 0; i < 12; i++) push(1.7 + (rnd() - 0.5) * 0.06, topY(-0.75) + 0.02, -0.75 + (rnd() - 0.5) * 0.06, 3);
return new Float32Array(out);
}
startCloud() {
this.runCloud(this.buildPoints());
}
runCloud(pts) {
const c = document.getElementById('hero-cloud');
if (!c) return;
const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
if (!gl) return;
this._gl2 = gl;
const vsSrc = [
'attribute vec4 p;',
'uniform float yaw;uniform float tilt;uniform float asp;uniform float t;uniform float dpr;',
'uniform float off;uniform float gl;',
'varying float vb;varying float vs;',
'void main(){',
' float kind=floor(p.w);float r=p.w-kind;',
' vec3 q=p.xyz-vec3(0.,.5,0.);',
' float cy=cos(yaw);float sy=sin(yaw);',
' vec3 a=vec3(q.x*cy+q.z*sy,q.y,-q.x*sy+q.z*cy);',
' float ct=cos(tilt);float st=sin(tilt);',
' vec3 b=vec3(a.x,a.y*ct-a.z*st,a.y*st+a.z*ct);',
' float vz=b.z-4.8;',
' float w=-vz;',
' float ny=1.55*b.y/w;',
' float fr=floor(t*14.);',
' float band=floor(ny*16.)+fr;',
' float hh=fract(sin(band*91.7+fr*13.1)*43758.5);',
' float gx=gl*step(.8,hh)*(hh-.8)*.5*(hh>.9?-1.:1.);',
' gl_Position=vec4(1.55*b.x/asp+(.46+off+gx)*w,1.55*b.y+.02*w,0.,w);',
' float sw=-.1+1.2*fract(t*.16);',
' float d=(p.y-sw)*6.;',
' vs=exp(-d*d);',
' float base=kind<.5?.55:(kind<1.5?.95:(kind<2.5?.9:1.6));',
' float near=1.-smoothstep(3.2,7.,w);',
' vb=base*(.4+.6*near)*(1.+.8*vs);',
' float tw=.85+.3*sin(t*2.+r*40.);',
' float sz=kind<.5?2.2:(kind<1.5?2.6:(kind<2.5?2.8:4.));',
' gl_PointSize=dpr*tw*sz*(4.8/w);',
'}'
].join('\n');
const fsSrc = [
'precision mediump float;',
'uniform vec3 ca;uniform vec3 ch;uniform float k;',
'varying float vb;varying float vs;',
'void main(){',
' vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;',
' float a=smoothstep(.5,.1,d)*clamp(vb,0.,1.)*k;',
' vec3 col=mix(ca,ch,clamp(vs,0.,1.));',
' gl_FragColor=vec4(col*a,a);',
'}'
].join('\n');
const mk = (type, src) => {
const sh = gl.createShader(type);
gl.shaderSource(sh, src);
gl.compileShader(sh);
return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
};
const vs = mk(gl.VERTEX_SHADER, vsSrc);
const fs = mk(gl.FRAGMENT_SHADER, fsSrc);
if (!vs || !fs) return;
const prog = gl.createProgram();
gl.attachShader(prog, vs);
gl.attachShader(prog, fs);
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
gl.useProgram(prog);
const count = pts.length / 4;
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'p');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 16, 0);
const U = (n) => gl.getUniformLocation(prog, n);
const uYaw = U('yaw'), uTilt = U('tilt'), uAsp = U('asp'), uT = U('t'), uD = U('dpr'), uOff = U('off'), uGl = U('gl'), uCa = U('ca'), uCh = U('ch'), uK = U('k');
gl.enable(gl.BLEND);
gl.clearColor(0, 0, 0, 0);
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1, h = 1;
const size = () => {
const rect = c.getBoundingClientRect();
w = Math.max(1, rect.width); h = Math.max(1, rect.height);
c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
gl.viewport(0, 0, c.width, c.height);
};
size();
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let yaw = 0.55, tilt = 0.5, ty = 0.55, tt = 0.5, inside = false, visible = true;
const pass = (off, g, ca, ch, k) => {
gl.uniform1f(uOff, off);
gl.uniform1f(uGl, g);
gl.uniform3f(uCa, ca[0], ca[1], ca[2]);
gl.uniform3f(uCh, ch[0], ch[1], ch[2]);
gl.uniform1f(uK, k);
gl.drawArrays(gl.POINTS, 0, count);
};
const draw = (t, glitch) => {
if (!inside) { ty = 0.55 + 0.6 * Math.sin(t * 0.3); tt = 0.5; }
yaw += (ty - yaw) * 0.06; tilt += (tt - tilt) * 0.06;
gl.clear(gl.COLOR_BUFFER_BIT);
gl.uniform1f(uYaw, yaw);
gl.uniform1f(uTilt, tilt);
gl.uniform1f(uAsp, w / h);
gl.uniform1f(uT, t);
gl.uniform1f(uD, dpr);
const sp = 0.005 + 0.012 * glitch;
if (this._theme === 'light') {
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
pass(-sp, glitch, [0.0, 0.55, 0.75], [0.0, 0.55, 0.75], 0.55);
pass(sp, glitch, [0.75, 0.05, 0.5], [0.75, 0.05, 0.5], 0.55);
pass(0.0, glitch, [0.11, 0.36, 0.75], [0.0, 0.1, 0.45], 1.0);
} else {
gl.blendFunc(gl.ONE, gl.ONE);
pass(-sp, glitch, [0.0, 0.9, 1.0], [0.0, 0.9, 1.0], 0.5);
pass(sp, glitch, [1.0, 0.2, 0.75], [1.0, 0.2, 0.75], 0.5);
pass(0.0, glitch, [0.486, 0.718, 1.0], [1.0, 1.0, 1.0], 1.0);
}
};
const t0 = performance.now();
const loop = () => {
this._raf2 = 0;
if (!visible || document.hidden) return;
const t = (performance.now() - t0) / 1000;
const glitch = (t % 4.7 < 0.22 || t % 11.3 < 0.08) ? 1 : 0;
draw(t, glitch);
this._raf2 = requestAnimationFrame(loop);
};
const kick = () => { if (!this._raf2 && visible && !document.hidden) this._raf2 = requestAnimationFrame(loop); };
this._ro2 = new ResizeObserver(() => { size(); if (reduce) draw(0, 0); else kick(); });
this._ro2.observe(c);
if (reduce) { draw(0, 0); return; }
this._io2 = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); });
this._io2.observe(c);
document.addEventListener('visibilitychange', kick);
kick();
}
stopGlow() {
if (this._raf) cancelAnimationFrame(this._raf);
if (this._ro) this._ro.disconnect();
if (this._io) this._io.disconnect();
if (this._onMove) window.removeEventListener('pointermove', this._onMove);
this._raf = 0;
if (this._gl) { const x = this._gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); this._gl = null; }
}
startGlow() {
const c = document.getElementById('hero-glow');
if (!c) return;
const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
if (!gl) return;
this._gl = gl;
const vsSrc = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const fsSrc = [
'precision mediump float;',
'uniform vec2 r;uniform vec2 m;uniform float t;uniform float d;uniform vec3 c;',
'void main(){',
' vec2 px=vec2(gl_FragCoord.x,r.y*d-gl_FragCoord.y)/d;',
' float lx=abs(mod(px.x,64.)-63.5);',
' float ly=abs(mod(px.y,64.)-63.5);',
' float line=max(1.-smoothstep(0.,1.,lx),1.-smoothstep(0.,1.,ly));',
' float dd=distance(px,m);',
' float glow=exp(-dd*dd/(2.*170.*170.));',
' float wave=.5+.5*sin(px.x*.006+px.y*.004-t*.6);',
' float a=line*(glow*.85+wave*.07)+glow*.03;',
' gl_FragColor=vec4(c*a,a);',
'}'
].join('\n');
const mk = (type, src) => {
const s = gl.createShader(type);
gl.shaderSource(s, src);
gl.compileShader(s);
return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
};
const vs = mk(gl.VERTEX_SHADER, vsSrc);
const fs = mk(gl.FRAGMENT_SHADER, fsSrc);
if (!vs || !fs) return;
const prog = gl.createProgram();
gl.attachShader(prog, vs);
gl.attachShader(prog, fs);
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
gl.useProgram(prog);
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'p');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const uR = gl.getUniformLocation(prog, 'r');
const uM = gl.getUniformLocation(prog, 'm');
const uT = gl.getUniformLocation(prog, 't');
const uD = gl.getUniformLocation(prog, 'd');
const uC = gl.getUniformLocation(prog, 'c');
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gl.clearColor(0, 0, 0, 0);
const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1, h = 1;
const size = () => {
const rect = c.getBoundingClientRect();
w = Math.max(1, rect.width); h = Math.max(1, rect.height);
c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
gl.viewport(0, 0, c.width, c.height);
};
size();
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let mx = w * 0.7, my = h * 0.4, tx = mx, ty = my, inside = false, visible = true;
this._onMove = (e) => {
const rect = c.getBoundingClientRect();
const x = e.clientX - rect.left, y = e.clientY - rect.top;
inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
if (inside) { tx = x * (w / rect.width); ty = y * (h / rect.height); }
};
window.addEventListener('pointermove', this._onMove, { passive: true });
const draw = (t) => {
if (!inside) { tx = w * (0.5 + 0.35 * Math.sin(t * 0.3)); ty = h * (0.5 + 0.3 * Math.sin(t * 0.23 + 1)); }
mx += (tx - mx) * 0.08; my += (ty - my) * 0.08;
gl.clear(gl.COLOR_BUFFER_BIT);
gl.uniform2f(uR, w, h);
gl.uniform2f(uM, mx, my);
gl.uniform1f(uT, t);
gl.uniform1f(uD, dpr);
if (this._theme === 'light') gl.uniform3f(uC, 0.11, 0.36, 0.75); else gl.uniform3f(uC, 0.486, 0.718, 1.0);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
};
const t0 = performance.now();
const loop = () => {
this._raf = 0;
if (!visible || document.hidden) return;
draw((performance.now() - t0) / 1000);
this._raf = requestAnimationFrame(loop);
};
const kick = () => { if (!this._raf && visible && !document.hidden) this._raf = requestAnimationFrame(loop); };
this._ro = new ResizeObserver(() => { size(); if (reduce) draw(0); else kick(); });
this._ro.observe(c);
if (reduce) { draw(0); return; }
this._io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); });
this._io.observe(c);
document.addEventListener('visibilitychange', kick);
kick();
}
}
if (document.getElementById('hero-glow') || document.getElementById('hero-cloud')) {
const hero = new Hero();
hero.startGlow();
hero.startCloud();
window.addEventListener('pagehide', () => { hero.stopGlow(); hero.stopCloud(); });
}
