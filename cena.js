/* Máquina em 3D da tela de entrada, em WebGL2 puro. A foto da dosadora foi recortada em peças (maquina.js)
   e cada uma vira um sólido na sua profundidade. Coordenadas em px da foto original (800 x 800):
   x para a direita, y para baixo, z para a frente. */
const CENA = '<div class="cena"><canvas role="img" aria-label="Dosadora Velcorin em 3D. Arraste para girar."></canvas></div>';
function pecas() {
  const G = {}, F = 118; // G[textura] = vértices: posição, uv, normal, tipo (0 foto, 1 aço, 2 sombra, 3 luz, 4 vidro, 5 cor lisa) e tom
  const q = (tex, p, uv, n, tipo = 0, tom = 1) => { const [a, b, c, d] = p.map((v, i) => [...v, ...uv[i], ...n, tipo, tom]); (G[tex] ||= []).push(...a, ...b, ...c, ...a, ...c, ...d); };
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const frente = (t, x0, y0, x1, y1, z, tipo, tom, uv = UV) => q(t, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], uv, [0, 0, 1], tipo, tom);
  const costas = (t, x0, y0, x1, y1, z, tipo, tom) => q(t, [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]], UV, [0, 0, -1], tipo, tom);
  const lado = (t, x, y0, y1, z0, z1, s, tipo, tom) => q(t, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], UV, [s, 0, 0], tipo, tom);
  const plano = (t, x0, x1, y, z0, z1, s, tipo, tom) => q(t, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], UV, [0, s, 0], tipo, tom);
  const caixa = (x0, y0, x1, y1, z0, z1, t = 'aco', tipo = 1, tom = 1) => { lado(t, x0, y0, y1, z0, z1, -1, tipo, tom); lado(t, x1, y0, y1, z0, z1, 1, tipo, tom); plano(t, x0, x1, y0, z0, z1, -1, tipo, tom); plano(t, x0, x1, y1, z0, z1, 1, tipo, tom); costas(t, x0, y0, x1, y1, z0, tipo, tom); };
  const grosso = (t, x0, y0, x1, y1, z, esp) => { const n = Math.ceil(esp / 1.1); for (let i = 0; i <= n; i++) frente(t, x0, y0, x1, y1, z - esp / 2 + esp * i / n, 0, i === n ? 1 : .8); };
  const cilindro = (t, cx, r, y0, y1, z, u, v, n = 28) => { // enrola a foto: a metade de trás repete a da frente
    for (let i = 0; i < n; i++) { const a = [i, i + 1].map(k => k / n * 2 * Math.PI), P = a.map(k => [cx - r * Math.cos(k), z + r * Math.sin(k)]), U = P.map(p => u[0] + (u[1] - u[0]) * Math.min(.96, Math.max(.04, (p[0] - cx + r) / (2 * r)))), m = (a[0] + a[1]) / 2; q(t, [[P[0][0], y0, P[0][1]], [P[1][0], y0, P[1][1]], [P[1][0], y1, P[1][1]], [P[0][0], y1, P[0][1]]], [[U[0], v[0]], [U[1], v[0]], [U[1], v[1]], [U[0], v[1]]], [-Math.cos(m), 0, Math.sin(m)], 0, 1); } };
  // gabinete, com o visor recuado
  caixa(282.6, 98.6, 659, 703, -F, F); frente('frente', 282.6, 98.6, 659, 703, F, 1);
  const V = [307, 133, 448, 304], f = F - 52; frente('dentro', 299, 123, 456, 314, f, 0, .95);
  lado('aco', V[0] - 1, V[1], V[3], f, F - 1, 1, 5, .16); lado('aco', V[2] + 1, V[1], V[3], f, F - 1, -1, 5, .16); plano('aco', V[0], V[2], V[1] - 1, f, F - 1, 1, 5, .12); plano('aco', V[0], V[2], V[3] + 1, f, F - 1, -1, 5, .3);
  grosso('knob', 592, 272, 637.5, 316.5, F + 4, 7);
  // caixa da esquerda, tubulação, filtro e medidor
  caixa(204.4, 96.4, 282, 310.4, -66, 66); frente('caixa', 204.4, 96.4, 282.6, 310.4, 66, 1); grosso('alca', 188, 118, 206, 182, 0, 8);
  grosso('suporte', 208, 330, 284, 682, 0, 14); grosso('tubo', 66, 205, 206, 266, 0, 22); grosso('filtro', 150, 240, 216, 534, 0, 22); cilindro('filtro', 182, 29.5, 304, 492, 0, [2.5 / 66, 61.5 / 66], [64 / 294, 252 / 294]); grosso('medidor', 52, 344, 151, 450, 4, 32);
  // caixa azul, olhais, lâmpada e pés
  caixa(658, 161, 687, 243, -31, 31, 'aco', 6, 1); frente('azul', 658, 160, 689, 254, 31.2);
  grosso('olhal1', 287, 57, 324, 99, 0, 10); grosso('olhal2', 579, 56, 614, 99, -70, 10); grosso('olhal3', 612, 62, 650, 99.5, 70, 10);
  cilindro('lampada', 563.2, 14.2, 53, 99, 0, [1 / 30.6, 29.5 / 30.6], [1 / 46, 1]); for (let i = 0; i < 20; i++) { const p = k => [563.2 + 14 * Math.cos(k / 20 * 2 * Math.PI), 54, 14 * Math.sin(k / 20 * 2 * Math.PI)]; q('aco', [[563.2, 53, 0], p(i), p(i + 1), p(i + 1)], UV, [0, -1, 0], 5, .15); }
  for (const x of [284, 628]) for (const z of [98, -98]) grosso('pe', x, 701, x + 29, 772, z, 16);
  const S = Object.entries(G); for (const k in G) delete G[k];
  plano('sombra', -70, 960, 773, -430, 430, -1, 2); frente('vidro', ...V, F - 2, 4); frente('luz', 503, 13, 623, 133, 0, 3);
  return [S, G];
}
function ligarCena(el) {
  if (!el) return; const cv = el.querySelector('canvas'), g = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (!g) { el.remove(); return; }
  const parado = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const vs = `#version 300 es
  in vec3 p;in vec2 uv;in vec3 n;in vec2 t;uniform vec2 a;uniform vec2 e;out vec2 u;out vec3 N;out vec3 P;flat out vec2 k;
  void main(){float cy=cos(a.y),sy=sin(a.y),cx=cos(a.x),sx=sin(a.x);mat3 R=mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx)*mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
  vec3 q=vec3(p.x-418.,415.-p.y,p.z);if(t.x==3.)q=R*(q+vec3(0.,0.,0.))-R*vec3(q.x-145.,q.y-342.,q.z)+vec3(q.x-145.,q.y-342.,20.);else q=R*q;P=p;N=R*vec3(n.x,-n.y,n.z);u=uv;k=t;
  float w=1.-q.z/2500.;gl_Position=vec4(q.xy*e,-q.z/1600.*w,w);}`;
  const fs = `#version 300 es
  precision highp float;in vec2 u;in vec3 N;in vec3 P;flat in vec2 k;uniform sampler2D s;uniform vec2 a;uniform float h;out vec4 o;
  void main(){float d=length(u-.5)*2.;
  if(k.x==2.){float x=smoothstep(1.,.12,d);o=vec4(vec3(.01,.02,.05),1.)*x*x*.85;return;}
  if(k.x==3.){float x=pow(max(0.,1.-d),2.2)*h;o=vec4(.2,1.,.6,.35)*x*.75;return;}
  if(k.x==4.){float x=u.x*1.25+u.y*.45+sin(a.y)*1.1;float b=smoothstep(.3,.34,x)*smoothstep(.62,.58,x)*.3+smoothstep(.7,.73,x)*smoothstep(.86,.83,x)*.2+.05;o=vec4(b);return;}
  vec4 c=texture(s,u);if(k.x==5.)c=vec4(vec3(.85,.93,1.)*k.y,1.);if(k.x==6.)c=vec4(P.y<205.?vec3(.17,.24,.47):vec3(.07,.08,.1),1.);if(c.a<.08)discard;
  vec3 n=normalize(N),L=normalize(vec3(-.35,.75,.75));float l=.56+.5*max(0.,dot(n,L));vec3 r=c.rgb/max(c.a,.01)*l*1.12;if(k.x!=5.)r*=k.y;
  if(k.x==1.){float b=(P.x-470.+P.y*.22-60.)/150.+(P.z*.004)-sin(a.y)*2.6;r+=.3*exp(-b*b*3.)*c.rgb;r*=mix(1.05,.86,smoothstep(98.,703.,P.y));}
  r=mix(r,r*vec3(.9,.97,1.1),.6);o=vec4(r*c.a,c.a);}`;
  const pr = g.createProgram(); for (const [t, c] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(t); g.shaderSource(s, c); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s)); g.attachShader(pr, s); }
  g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) { el.remove(); return; } g.useProgram(pr);
  const [solidos, claros] = pecas(), tudo = [...solidos, ...Object.entries(claros)], faixas = []; let ini = 0;
  for (const [t, v] of tudo) { faixas.push([t, ini, v.length / 10]); ini += v.length / 10; }
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(tudo.flatMap(x => x[1])), g.STATIC_DRAW);
  [['p', 3, 0], ['uv', 2, 12], ['n', 3, 20], ['t', 2, 32]].forEach(([n, q, o]) => { const l = g.getAttribLocation(pr, n); if (l < 0) return; g.enableVertexAttribArray(l); g.vertexAttribPointer(l, q, g.FLOAT, false, 40, o); });
  const U = n => g.getUniformLocation(pr, n), ua = U('a'), ue = U('e'), uh = U('h'), tex = {}; let falta = Object.keys(MAQ).length;
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const n in MAQ) { const im = new Image(); im.onload = () => { if (g.isContextLost()) return; const t = tex[n] = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); falta--; }; im.src = MAQ[n]; }
  g.enable(g.DEPTH_TEST); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  let ry = -46, rx = -9, v = 0, p = null, solto = -1e9; el.girar = (y, x) => { ry = y; rx = x; v = 0; solto = Infinity; };
  const quadro = t => {
    if (!el.isConnected) { g.getExtension('WEBGL_lose_context')?.loseContext(); return; } requestAnimationFrame(quadro); if (falta || document.hidden || g.isContextLost()) return;
    if (!p) { ry += v; v *= .95; if (!parado && t - solto > 1800) { const alvo = -6 + 30 * Math.sin(t / 2300); let d = (alvo - ry) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; ry += d * .03; rx += (-9 - rx) * .03; } }
    const k = Math.min(devicePixelRatio || 1, 3), w = Math.round(el.clientWidth * k), h = Math.round(el.clientHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); const e = Math.min(.885 * el.clientHeight / 800, el.clientWidth / 800); // px de tela por px da foto
    g.uniform2f(ue, 2 * e / el.clientWidth, 2 * e / el.clientHeight); g.uniform2f(ua, -rx * Math.PI / 180, ry * Math.PI / 180); g.uniform1f(uh, parado ? .8 : .65 + .35 * Math.sin(t / 420));
    const chao = faixas.find(f => f[0] === 'sombra'); g.enable(g.BLEND); g.depthMask(false); g.drawArrays(g.TRIANGLES, chao[1], chao[2]); g.depthMask(true); g.disable(g.BLEND);
    g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); for (const [n, i, q] of faixas) if (tex[n]) { g.bindTexture(g.TEXTURE_2D, tex[n]); g.drawArrays(g.TRIANGLES, i, q); } g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
    g.enable(g.BLEND); g.depthMask(false); for (const [n, i, q] of faixas) if (n === 'vidro' || n === 'luz') g.drawArrays(g.TRIANGLES, i, q); g.depthMask(true); g.disable(g.BLEND);
  };
  el.onpointerdown = e => { p = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (!p) return; v = (e.clientX - p[0]) * .5; ry += v; rx = Math.max(-34, Math.min(6, rx - (e.clientY - p[1]) * .25)); p = [e.clientX, e.clientY]; };
  el.onpointerup = el.onpointercancel = () => { p = null; solto = performance.now(); };
  requestAnimationFrame(quadro);
}
function selo() { document.getElementById('selo')?.remove(); const d = document.createElement('div'); d.id = 'selo'; d.innerHTML = '<div><svg viewBox="0 0 24 24" fill="none" stroke="#1b2a41" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13l5.500 5.500L20 6.500"/></svg></div>'; document.body.append(d); setTimeout(() => d.remove(), 2200); }
