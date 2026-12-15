// Interactive WebGL grid.
class Hero {
get _theme() {
return document.documentElement.dataset.theme || 'dark';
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
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let mx = w * 0.7, my = h * 0.4, tx = mx, ty = my, inside = false, visible = true;
this._onMove = (e) => {
if (!visible || motion.matches) return;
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
if (!visible || document.hidden || motion.matches) return;
draw((performance.now() - t0) / 1000);
this._raf = requestAnimationFrame(loop);
};
const kick = () => {
if (motion.matches) draw(0);
else if (!this._raf && visible && !document.hidden) this._raf = requestAnimationFrame(loop);
};
this._ro = new ResizeObserver(() => { size(); kick(); });
this._ro.observe(c);
this._io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); });
this._io.observe(c);
motion.addEventListener('change', kick);
new MutationObserver(kick).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.addEventListener('visibilitychange', kick);
kick();
}
}
if (document.getElementById('hero-glow')) {
const hero = new Hero();
hero.startGlow();
window.addEventListener('pagehide', (event) => { if (!event.persisted) { hero.stopGlow(); } });
}
