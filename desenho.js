/* Desenha o relatório. O mesmo código gera o PDF (jsPDF) e a pré-visualização na tela (canvas). */
const AZUL = '#1c2f9c', PT = '#1a1a1a';
const soTexto = s => String(s ?? '').replace(/[^\u0020-\u017F\u2013\u2014\u2018-\u201D\u2022\u2026\u2192\u2264\u2265\u25BC\u20AC\n]/g, '');

/* ---------- superfícies ---------- */
function supPDF() {
  const doc = new jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
  for (const k of ['n', 'b', 'i']) { doc.addFileToVFS(k + '.ttf', FONTES[k]); doc.addFont(k + '.ttf', 'F' + k, 'normal'); }
  return {
    doc, pagina() { this.tem ? doc.addPage() : (this.tem = 1); },
    larg(s, z, f) { doc.setFont('F' + f, 'normal'); doc.setFontSize(z); return doc.getTextWidth(s); },
    texto(s, x, y, z, f, cor, ang) { doc.setFont('F' + f, 'normal'); doc.setFontSize(z); doc.setTextColor(cor); doc.text(s, x, y, ang ? { angle: ang } : undefined); },
    linha(a, b, c, d, w = .6, cor = PT) { doc.setDrawColor(cor); doc.setLineWidth(w); doc.line(a, b, c, d); },
    ret(x, y, w, h, fundo, borda = .6) { if (fundo) { doc.setFillColor(fundo); doc.rect(x, y, w, h, 'F'); } if (borda) { doc.setDrawColor(PT); doc.setLineWidth(borda); doc.rect(x, y, w, h, 'S'); } },
    traco(ps, w, cor) { doc.setDrawColor(cor); doc.setLineWidth(w); doc.setLineCap('round'); doc.setLineJoin('round'); if (ps.length < 2) ps = [ps[0], [ps[0][0] + .2, ps[0][1]]]; doc.lines(ps.slice(1).map((p, i) => [p[0] - ps[i][0], p[1] - ps[i][1]]), ps[0][0], ps[0][1]); doc.setLineCap('butt'); },
    img(n, x, y, w, h) { const im = IMGS[n]; doc.addImage(im.src, im.src.includes('png') ? 'PNG' : 'JPEG', x, y, w, h, n, 'FAST'); },
  };
}
let recursosTela;
function carregarTela() {
  return recursosTela ||= (async () => {
    const im = {};
    for (const k of ['n', 'b', 'i']) { const bin = Uint8Array.from(atob(FONTES[k]), c => c.charCodeAt(0)); const f = new FontFace('Rel' + k, bin); await f.load(); document.fonts.add(f); }
    await Promise.all(Object.keys(IMGS).map(k => new Promise(r => { im[k] = new Image(); im[k].onload = im[k].onerror = r; im[k].src = IMGS[k].src; })));
    return im;
  })();
}
function supTela(imgs, escala) {
  const cs = []; let c;
  return {
    cs, pagina() { const e = document.createElement('canvas'); e.width = 595.28 * escala; e.height = 841.89 * escala; c = e.getContext('2d'); c.scale(escala, escala); c.fillStyle = '#fff'; c.fillRect(0, 0, 596, 842); cs.push(e); },
    larg(s, z, f) { c.font = `${z}px Rel${f}`; return c.measureText(s).width; },
    texto(s, x, y, z, f, cor, ang) { c.font = `${z}px Rel${f}`; c.fillStyle = cor; c.save(); c.translate(x, y); if (ang) c.rotate(-ang * Math.PI / 180); c.fillText(s, 0, 0); c.restore(); },
    linha(a, b, x, y, w = .6, cor = PT) { c.strokeStyle = cor; c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); },
    ret(x, y, w, h, fundo, borda = .6) { if (fundo) { c.fillStyle = fundo; c.fillRect(x, y, w, h); } if (borda) { c.strokeStyle = PT; c.lineWidth = borda; c.strokeRect(x, y, w, h); } },
    traco(ps, w, cor) { c.strokeStyle = cor; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...ps[0]); if (ps.length < 2) c.lineTo(ps[0][0] + .2, ps[0][1]); for (const p of ps.slice(1)) c.lineTo(...p); c.stroke(); c.lineCap = 'butt'; },
    img(n, x, y, w, h) { c.drawImage(imgs[n], x, y, w, h); },
  };
}

/* ---------- texto com marcação ---------- */
function partes(s, base) {
  const out = []; let b = base === 'b', i = base === 'i', u = false;
  for (const t of s.split(/(\*\*|\/\/|__|®|□|■)/)) {
    if (t === '**') b = !b; else if (t === '//') i = !i; else if (t === '__') u = !u;
    else if (t) out.push({ t, f: b ? 'b' : i ? 'i' : 'n', u });
  }
  return out;
}
function medir(g, s, z, base) { return partes(s, base).reduce((a, p) => a + (p.t === '®' ? g.larg('®', z * .62, p.f) : /[□■]/.test(p.t) ? z * .95 : g.larg(p.t, z, p.f)), 0); }
/* o: z tamanho, f fonte, al e|c|d, max largura máxima (reduz a letra), cor, ang */
function T(g, s, x, y, o = {}) {
  let { z = 6, f = 'n', al = 'e', max, cor = PT, ang = 0 } = o; s = soTexto(s).replace(/\n/g, ' ') && String(s).replace(/\n/g, ' ');
  if (!s) return 0;
  let w = medir(g, s, z, f); if (max && w > max) { z *= max / w; w = max; }
  let dx = al === 'c' ? -w / 2 : al === 'd' ? -w : 0; const r = ang * Math.PI / 180, cx = Math.cos(r), sx = Math.sin(r);
  for (const p of partes(s, f)) {
    const px = x + dx * cx, py = y - dx * sx; let pw;
    if (p.t === '®') { pw = g.larg('®', z * .62, p.f); g.texto('®', px, py - z * .36, z * .62, p.f, cor, ang); }
    else if (p.t === '□' || p.t === '■') { pw = z * .95; const q = z * .62; g.ret(px + z * .1, py - q, q, q, null, .5); if (p.t === '■') risco(g, px + z * .1 + q / 2, py - q / 2, q); }
    else { const t = soTexto(p.t); pw = g.larg(t, z, p.f); g.texto(t, px, py, z, p.f, cor, ang); }
    if (p.u && !ang) g.linha(px, py + z * .14, px + pw, py + z * .14, .35, cor);
    dx += pw;
  }
  return w;
}
/* bloco de linhas separadas por | centralizado na altura */
function B(g, s, x, y, h, o = {}) {
  const ls = s.split('|'), z = o.z || 6, e = o.e || z * 1.16; let yy = y + h / 2 - (ls.length - 1) * e / 2 + z * .35, w = 0;
  for (const l of ls) { w = Math.max(w, T(g, l, x, yy, o)); yy += e; } return w;
}
const risco = (g, cx, cy, q) => g.traco([[cx - q * .75, cy + q * .7], [cx + q * .85, cy - q * .95]], Math.max(.8, q * .19), AZUL);
function caixa(g, cx, cy, marcada) { const q = 5.6; g.ret(cx - q / 2, cy - q / 2, q, q, '#fff', .75); if (marcada) risco(g, cx, cy, q); }
function quebrar(g, s, z, max) {
  const out = [];
  for (const par of soTexto(s).split('\n')) {
    let l = '';
    for (let p of par.split(/\s+/)) {
      while (g.larg(p, z, 'n') > max) { let k = p.length - 1; while (k > 1 && g.larg(p.slice(0, k), z, 'n') > max) k--; if (l) out.push(l), l = ''; out.push(p.slice(0, k)); p = p.slice(k); }
      const t = l ? l + ' ' + p : p; if (g.larg(t, z, 'n') > max) { out.push(l); l = p; } else l = t;
    }
    if (l) out.push(l);
  }
  return out;
}
/* texto preenchido pelo técnico: tenta 1 linha, depois 2; devolve false se não couber legível */
function valor(g, s, x, y, w, h, o = {}) {
  s = soTexto(s).trim(); if (!s) return true;
  for (const z of [8.5, 7.5, 6.8, 6.2]) if (g.larg(s, z, 'n') <= w && !s.includes('\n')) { T(g, s, o.c ? x + w / 2 : x, y + h / 2 + z * .35, { z, cor: AZUL, al: o.c ? 'c' : 'e' }); return true; }
  if (o.forca && !/\s/.test(s)) { T(g, s, o.c ? x + w / 2 : x, y + h / 2 + 2, { z: 6.2, cor: AZUL, max: w, al: o.c ? 'c' : 'e' }); return true; }
  for (const z of [6.4, 5.6]) { const ls = quebrar(g, s, z, w); if (ls.length <= 2 && ls.length * z * 1.12 <= h) { ls.forEach((l, i) => T(g, l, x, y + h / 2 + z * .35 + (i - (ls.length - 1) / 2) * z * 1.12, { z, cor: AZUL })); return true; } }
  if (o.forca) { T(g, s, o.c ? x + w / 2 : x, y + h / 2 + 2, { z: 6, cor: AZUL, max: w, al: o.c ? 'c' : 'e' }); return true; }
  return false;
}
function assinatura(g, a, x, y, w, h) {
  if (!a?.length) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const t of a) for (const [p, q] of t) { x0 = Math.min(x0, p); x1 = Math.max(x1, p); y0 = Math.min(y0, q); y1 = Math.max(y1, q); }
  const k = Math.min(w / Math.max(x1 - x0, 1), h / Math.max(y1 - y0, 1)), ox = x + (w - (x1 - x0) * k) / 2, oy = y + (h - (y1 - y0) * k) / 2;
  for (const t of a) g.traco(t.map(([p, q]) => [ox + (p - x0) * k, oy + (q - y0) * k]), .85, AZUL);
}
const duas = (a, b) => b ? a + '|' + b : a;
const dataBR = s => s ? s.split('-').reverse().join('/') : '';

/* ---------- páginas ---------- */
function rodape(g, M, i, n, r) {
  const f = M.rodape;
  if (f.path) { T(g, f.path, M.x[0] - 6, 806, { z: 5.2 }); T(g, `Seite/Page   ${i}/${n}`, M.x[6], 802, { z: 5.6, al: 'd' }); return; }
  B(g, f.e, 30, 768, 14, { z: 5.5 }); B(g, `${i} / ${n}|${f.c}`, 316, 768, 20, { z: 5.1, al: 'c' }); B(g, `${f.d}|Print date: ${dataBR(r.emitido || r.d.data)}`, 588, 774, 14, { z: 5.8, al: 'd' });
}
function cabColunas(g, M, y, h) {
  const x = M.x; g.img('dots', x[0], y, x[6] - x[0], h); g.ret(x[0], y, x[6] - x[0], h);
  B(g, M.escopo, x[0] + (x[2] - x[0]) * .42, y, h, { z: 8.2, f: 'b', al: 'c', e: 10.5 });
  for (const i of [2, 3, 4, 5]) g.linha(x[i], y + h, x[i] + h * (i === 5 ? .93 : 1), y + (i === 5 ? h * .07 : 0), .9);
  M.colunas.forEach((c, i) => { const ls = c.split('|'), W = x[i + 3] - x[i + 2]; ls.forEach((l, j) => T(g, l, x[i + 2] + W * (ls.length === 3 ? .5 : .58) + j * (ls.length === 3 ? 9 : 8.6), y + h - 2, { z: 5.9, f: 'b', ang: 45 })); });
  B(g, M.obsTit, x[5] + (x[6] - x[5]) * .64, y, h + 6, { z: 7.2, f: 'b', al: 'c', e: 9.4 });
}
function faixa(g, M, x, y, h, n, t) { g.ret(x[0], y, x[6] - x[0], h, M.cor); g.linha(x[1], y, x[1], y + h); T(g, n + '.', (x[0] + x[1]) / 2, y + h / 2 + 2.4, { z: 6.9, f: 'b', al: 'c' }); B(g, t, x[1] + 2, y, h, { z: 6.9, f: 'b', max: x[2] - x[1] + (t.includes('|') ? -4 : 30) }); }

function linhaCheck(g, M, l, y, h, r, sobra, desc) {
  const d = r.d, x = M.x, k = l.n + '.', v = s => d[k + s] || '', cy = y + h / 2;
  g.ret(x[0], y, x[5] - x[0], h); for (const i of [1, 2, 3, 4]) g.linha(x[i], y, x[i], y + h);
  T(g, l.n, (x[0] + x[1]) / 2, cy + 2, { z: 5.6, al: 'c', cor: '#444' });
  B(g, duas(l.a, l.b), x[1] + 2, y, h, { z: 6.2, max: x[2] - x[1] - 4 - (l.dir ? 32 : 0), e: 7.6 });
  if (l.dir) T(g, l.dir, x[2] - 3, cy + 2, { z: 6.2, al: 'd' });
  // referência
  const m = (a, b) => (a + b) / 2;
  if (l.ref === 'old') { const w = B(g, l.alt ? M.old2 : M.old, x[2] + 2, y, h, { z: 4.8, e: 5.5 }); valor(g, v('old'), x[2] + w + 4, y, x[3] - x[2] - w - 6, h, { forca: 1 }); }
  else B(g, l.ref, m(x[2], x[3]), y, h, { z: 6.1, al: 'c', max: x[3] - x[2] - 4, e: 7.4 });
  // realizado
  const [t, arg] = l.c2.split(/:(.*)/s), X = x[3], W = x[4] - x[3];
  if (t === 'x') caixa(g, m(x[3], x[4]), cy, d[k + 's'] === 's');
  if (t === '-') T(g, '-', m(x[3], x[4]), cy + 2, { z: 6, al: 'c' });
  if (t === 'ok') { caixa(g, X + 8, cy, d[k + 's'] === 's'); T(g, M.ok[0], X + 18, cy + 2.2, { z: 6.6 }); }
  if (t === 'new') { const w = B(g, l.alt ? M.novo2 : M.novo, X + 2, y, h, { z: 4.8, e: 5.5 }); valor(g, v('new'), X + w + 4, y, W - w - 6, h, { forca: 1 }); }
  if (t === 'v') { const w = arg ? B(g, arg, X + W - 2, y, h, { z: arg.length > 14 ? 4.8 : 5.6, al: 'd', e: 5.6 }) : 0; v('v') ? valor(g, v('v'), X + 2, y, W - w - 5, h, { forca: 1, c: 1 }) : M.forma === 'pt' && g.linha(X + 6, cy + 2, X + 16, cy + 2, .5); }
  if (t === 'mm') [['Min.:', 'min', -3.8], ['Max.:', 'max', 3.8]].forEach(([a, q, dy]) => { T(g, a, X + 2, cy + dy + 2, { z: 5.6 }); v(q) ? T(g, v(q), X + 18, cy + dy + 2.2, { z: 6.6, cor: AZUL, max: W - 20 }) : g.linha(X + 22, cy + dy + 1, X + 28, cy + dy + 1, .5); });
  if (t === 'lance') arg.split(',').forEach((a, i) => { const yy = cy + (i ? 5.4 : -2); v('q' + i) ? T(g, v('q' + i), X + 11, yy, { z: 6.6, cor: AZUL, al: 'c', max: 16 }) : T(g, '-', X + 11, yy, { z: 5.6, al: 'c' }); T(g, '*' + a, X + W - 3, yy, { z: 5.4, al: 'd' }); });
  // não realizado
  const nao = d[k + 's'] === 'n', c = m(x[4], x[5]);
  if (l.c3 === 'x') caixa(g, c, cy, nao);
  if (l.c3 === '-') T(g, '-', c, cy + 2, { z: 6, al: 'c' });
  if (l.c3 === 'd') nao ? risco(g, c, cy, 5.6) : T(g, '-', c, cy + 2, { z: 6, al: 'c' });
  if (l.c3 === 'm') v('m') ? valor(g, v('m'), x[4] + 2, y, x[5] - x[4] - 4, h, { forca: 1, c: 1 }) : T(g, '-', c, cy + 2, { z: 6, al: 'c' });
  if (l.c3 === 'nok') { caixa(g, x[4] + 7, cy, nao); B(g, M.ok[1], x[4] + 13, y, h, { z: 5.9, e: 6.8 }); }
  // observações
  const nx = x[5], nw = x[6] - x[5];
  if (l.note !== null) g.ret(nx, y, nw, h * (l.span || 1)); else g.linha(x[6], y, x[6], y + h);
  let w = 0;
  if (l.note) { let s = l.note; if (l.yn && d[k + 'yn']) s = d[k + 'yn'] === 's' ? s.replace(/□/g, '■') : s.replace(/\/(NÃO|NO)/g, '/__$1__'); const n = s.split('|').length; w = B(g, s, nx + 2, y, h * (l.span || 1), { z: l.span ? 5 : n > 2 ? 4.9 : 5.6, max: nw - 4, e: l.span ? 6.1 : n > 2 ? 5.7 : 7 }) + 5; }
  const obs = [l.dev ? v('dev') : '', v('o')].filter(Boolean).join(' · ');
  if (obs) { const lx = nx + 2 + w, lw = x[6] - lx - 2; if (l.note === null || lw < 22 || !valor(g, obs, lx, y, lw, h)) { sobra.push(`${l.n}: ${obs}`); if (l.note !== null && lw >= 22) T(g, `→ ${desc}`, lx, cy + 2, { z: 6, cor: AZUL }); } }
}
function notas(g, M, N, y, h, txt, extra) {
  const x = M.x, W = x[6] - x[0]; faixa(g, M, x, y, h, N.n, N.t); y += h;
  const y0 = y, w = x[6] - x[1] - 8; g.ret(x[0], y, W, h * N.linhas); g.linha(x[1], y, x[1], y + h * N.linhas);
  for (let i = 1; i < N.linhas; i++) g.linha(x[1], y + h * i, x[6], y + h * i);
  let ls = quebrar(g, txt, 8, w), por = 1, z = 8;
  if (ls.length > N.linhas) { z = 6.6; por = 2; ls = quebrar(g, txt, z, w); }
  const cab = N.linhas * por; if (ls.length > cab) { extra.push([N.t, ls.slice(cab - 1)]); ls = ls.slice(0, cab - 1).concat('→ continua na página de anexo'); }
  ls.forEach((l, i) => T(g, l, x[1] + 4, y0 + h / por * (i + 1) - (por === 1 ? 5.5 : 2.6), { z, cor: AZUL }));
  y += h * N.linhas;
  if (N.fim) { g.ret(x[0], y, W, h * 1.7, M.cor); g.linha(x[1], y, x[1], y + h * 1.7); B(g, N.fim, x[1] + 2, y, h * 1.7, { z: 6.8, f: 'b', e: N.fim.includes('||') ? 8.5 : 10 }); if (N.fim2) T(g, N.fim2, x[3] + 40, y + h * .85 - 3, { z: 6.8, f: 'b' }); }
}
function paginaFinal(g, M, r) {
  const F = M.final, x = F.x, d = r.d, W = x[6] - x[0], h = F.rh; let y = 52;
  const cel = (y, h) => { g.ret(x[0], y, W, h); };
  const val = (k, i, y, hh = h) => valor(g, d[k] || '', x[i] + 3, y, x[i + 1] - x[i] - 6, hh, { forca: 1, c: i < 5 });
  g.ret(x[0], y, W, 21); T(g, F.tit, F.cab === 'alto' ? x[0] + W / 2 : x[0] + 3, y + 14, { z: 9.4, f: 'b', al: F.cab === 'alto' ? 'c' : 'e', max: W - 8 }); y += 21;
  if (F.cab === 'alto') { g.img('dots', x[0], y, x[5] - x[0], 42); g.ret(x[0], y, x[5] - x[0], 42); g.ret(x[5], y, x[6] - x[5], 21); g.ret(x[5], y + 21, x[6] - x[5], 21); B(g, M.serieTit, (x[5] + x[6]) / 2, y, 21, { z: 6.8, f: 'b', al: 'c', e: 8.4 }); val2(d.serie, x[5], y + 21, x[6] - x[5], 21); y += 42; }
  else { g.ret(x[0], y, W, h); g.linha(x[5], y, x[5], y + h); B(g, M.serieTit, x[5] - 2, y, h, { z: 6.6, f: 'b', al: 'd', e: 8 }); val2(d.serie, x[5], y, x[6] - x[5], h); y += h; }
  function val2(s, X, Y, w, hh) { valor(g, s || '', X + 4, Y, w - 8, hh, { forca: 1 }); }
  const cab = (n, t, c, de) => { g.ret(x[0], y, W, h, M.cor); g.linha(x[1], y, x[1], y + h); T(g, n + '.', (x[0] + x[1]) / 2, y + h / 2 + 2.4, { z: 6.6, f: 'b', al: 'c' }); B(g, t, x[1] + 2, y, h, { z: 6.6, f: 'b', max: (c ? x[de] : x[6]) - x[1] - 5, e: 8 }); c?.forEach((q, i) => { const a = de + i; g.linha(x[a], y, x[a], y + h); const e = a === 5 && M.forma === 'pt'; B(g, q, e ? x[a] + 3 : (x[a] + x[a + 1]) / 2, y, h, { z: 6.2, f: 'b', al: e ? 'e' : 'c', max: x[a + 1] - x[a] - 3, e: 8 }); }); y += h; };
  const grade = (de = 2) => { cel(y, h); for (const i of [1, 2, 3, 4, 5]) if (i === 1 || i >= de) g.linha(x[i], y, x[i], y + h); };
  cab('16', F.p16.t, F.p16.c, 2);
  F.p16.r.forEach((p, i) => { const k = `16.${i}.`; grade(); B(g, duas(p[0], p[1]), x[1] + 2, y, h, { z: 6.1, e: 7.6, max: x[2] - x[1] - 4 });
    if (p[4]) { B(g, p[4], x[1] + 98, y, h, { z: 6.1, e: 7.6 }); caixa(g, x[1] + 180, y + h / 2, d[k + 'sup']); }
    val(k + 'loc', 2, y); val(k + 'q', 3, y); T(g, p[2], (x[4] + x[5]) / 2, y + h / 2 + 2, { z: 6, al: 'c' });
    if (p[3] === '?') { g.ret(x[5] + 3, y + 2.5, 110, h - 5, '#fafafa', .4); g.ret(x[5] + 97, y + 2.5, 16, h - 5, '#cfd6da', .4); T(g, '▼', x[5] + 105, y + h / 2 + 2.6, { z: 7, al: 'c', cor: '#444' }); valor(g, d[k + 'part'] || '', x[5] + 6, y, 88, h, { forca: 1 }); }
    else d[k + 'part'] ? val(k + 'part', 5, y) : T(g, p[3], x[5] + 3, y + h / 2 + 2, { z: 6.1 });
    y += h; });
  const livre = k => { grade(); valor(g, d[k + 'desc'] || '', x[1] + 3, y, x[2] - x[1] - 6, h, { forca: 1 }); val(k + 'loc', 2, y); val(k + 'q', 3, y); val(k + 'un', 4, y); val(k + 'part', 5, y); y += h; };
  for (let i = 0; i < F.p16.livres; i++) livre(`16.L${i}.`);
  cab('17', F.p17.t, F.p16.c, 2); for (let i = 0; i < F.p17.livres; i++) livre(`17.L${i}.`);
  cab('18', F.p18.t, F.p18.c, 3);
  for (const p of F.p18.r) { grade(3); num(p[0]); B(g, duas(p[1], p[2]), x[1] + 2, y, h, { z: 6.1, e: 7.6 }); val(p[0] + '.q', 3, y); T(g, '[h]', (x[4] + x[5]) / 2, y + h / 2 + 2, { z: 6, al: 'c' }); val(p[0] + '.mot', 5, y); y += h; }
  function num(n) { T(g, n, (x[0] + x[1]) / 2, y + h / 2 + 2, { z: 5.4, al: 'c', cor: '#444', max: x[1] - x[0] - 1 }); }
  const xm = x[3] + 24;
  cab('19', F.p19.t);
  for (const p of F.p19.r) { cel(y, h); for (const q of [x[1], xm, x[5]]) g.linha(q, y, q, y + h); num(p[0]); B(g, duas(p[1], p[2]), x[1] + 2, y, h, { z: 6.1, e: 7.6, max: xm - x[1] - 4 }); B(g, p[3], (xm + x[5]) / 2, y, h, { z: 6.1, al: 'c', e: 7.4 }); val2(d[p[0] + '.quem'], x[5], y, x[6] - x[5], h); y += h; }
  cab('20', F.p20.t);
  if (F.p20.aviso) { const H = h * 1.72; cel(y, H); g.linha(x[1], y, x[1], y + H); T(g, F.p20.aviso[0], (x[0] + x[1]) / 2, y + H / 2 + 2, { z: 5.4, al: 'c', cor: '#444' }); let yy = y + 7.4; for (const a of F.p20.aviso[1]) { T(g, a[0], x[1] + 2, yy, { z: 6.5, f: 'b', cor: '#c8323c' }); T(g, a[1], x[1] + 32, yy, { z: 6.5, f: 'b', cor: '#c8323c' }); T(g, a[2], x[1] + 33, yy + 7.6, { z: 6.5, f: 'b', cor: '#c8323c' }); yy += 15.2; } y += H; }
  for (const p of F.p20.r) { cel(y, h); num(p[0]); g.linha(x[1], y, x[1], y + h); g.linha(x[5], y, x[5], y + h); B(g, duas(p[1], p[2]), x[1] + 2, y, h, { z: 6.1, e: 7.6, max: (p[4] ? xm : x[5]) - x[1] - 4 });
    if (p[4]) { g.linha(xm, y, xm, y + h); B(g, p[4], (xm + x[5]) / 2, y, h, { z: 5.3, al: 'c', e: 6.6 }); }
    if (p[5]) { B(g, M.custo, xm - 22, y, h, { z: 6, al: 'd', e: 8.4 }); for (const [q, dy] of [['g', -4.4], ['c', 4.4]]) caixa(g, xm - 11, y + h / 2 + dy, d.custo === q); }
    if (p[3] === 'tec') assinatura(g, r.assTec, x[5] + 6, y + 1.5, x[6] - x[5] - 12, h - 3);
    if (p[3] === 'cli' && (M.forma === 'pt' || d['conf' + p[0]])) assinatura(g, r.assCli, x[5] + 6, y + 1.5, x[6] - x[5] - 12, h - 3);
    if (p[3] === 'contato') val2(d.contato, x[5], y, x[6] - x[5], h); if (p[3] === 'fone') val2(d.fone, x[5], y, x[6] - x[5], h);
    y += h; }
}

function desenhar(g, r) {
  const M = MD(r), x = M.x, W = x[6] - x[0], d = r.d, tot = M.paginas.length + 1, extra = []; let sobra = [];
  M.paginas.forEach((P, pi) => {
    g.pagina(); let y = 52; const h = P.rh;
    if (P.capa) {
      const Hh = 43; g.ret(x[0], y, W, Hh);
      for (const [n, lx, ly, lw] of M.logo) g.img(n, lx, y + ly, lw, lw * IMGS[n].h / IMGS[n].w);
      for (const [t, lx, ly, z, f, al] of M.logoTxt || []) T(g, t, lx, y + ly, { z, f, al });
      const tx = x[0] + W * (M.forma === 'pt' ? .49 : .505); T(g, M.titulo[0], tx, y + 18, { z: 12, f: 'b', al: 'c', max: 212 }); T(g, M.titulo[1], tx, y + 34, { z: 12, f: 'b', al: 'c', cor: M.corTitulo2 });
      M.local.forEach((l, i) => { const yy = y + 11 + i * 20.5; caixa(g, x[0] + W * .783, yy, d.localServ === String(i)); B(g, duas(l[0], l[1]), x[0] + W * .812, yy - 8, 16, { z: 5.8, e: 6.9, max: W * .185 }); }); y += Hh;
      const q = 14.4, a = [x[0], x[1], x[0] + W * .235, x[0] + W * .55, x[0] + W * .588, x[0] + W * .737, x[6]];
      g.ret(a[0], y, W, q * 4); for (const c of a.slice(1, 6)) g.linha(c, y, c, y + q * 4);
      M.info.forEach(([k, t], i) => { const yy = y + q * i; if (i) g.linha(a[1], yy, a[3], yy); T(g, t, a[1] + 2, yy + 9.6, { z: 7.2, f: M.forma === 'pt' && i % 3 === 0 ? 'b' : 'n', max: a[2] - a[1] - 4 }); valor(g, d[k] || '', a[2] + 5, yy, a[3] - a[2] - 8, q, { forca: 1 }); });
      for (const i of [1, 3]) g.linha(a[3], y + q * i, a[6], y + q * i);
      const pf = M.forma === 'pt' ? 'b' : 'n'; T(g, M.info2[0], a[4] + 2, y + 9.6, { z: 6.8, f: pf }); B(g, M.info2[1], a[4] + 2, y + q, q * 2, { z: 6.6, e: 8 }); T(g, M.info2[2], a[4] + 2, y + q * 3 + 9.6, { z: 6.8, f: pf, max: a[5] - a[4] - 4 });
      valor(g, dataBR(d.data), a[5] + 5, y, a[6] - a[5] - 8, q, { forca: 1 }); valor(g, r.tecNome || '', a[5] + 5, y + q, a[6] - a[5] - 8, q * 2, { forca: 1 }); valor(g, d.pedido || '', a[5] + 5, y + q * 3, a[6] - a[5] - 8, q, { forca: 1 });
      y += q * 4; g.ret(x[0], y, W, 19); T(g, P.tit, x[0] + W / 2, y + 13, { z: 9.4, f: 'b', al: 'c' }); y += 19;
    } else { g.ret(x[0], y, W, 20); g.linha(x[5], y, x[5], y + 20); T(g, P.tit, x[0] + (x[2] - x[0]) * .5, y + 13.4, { z: 9.6, f: 'b', al: 'c' }); B(g, M.serieTit, x[5] - 2, y, 20, { z: 6.9, f: 'b', al: 'd', e: 8.8 }); valor(g, d.serie || '', x[5] + 5, y, x[6] - x[5] - 8, 20, { forca: 1 }); y += 20; }
    cabColunas(g, M, y, 42); y += 42;
    const ref = pi < 3 ? '11' : '15';
    for (const s of P.secoes) { faixa(g, M, x, y, h, s.n, s.t); for (const i of [2, 3, 4, 5]) g.linha(x[i], y, x[i], y + h); y += h; for (const l of s.rows) { linhaCheck(g, M, l, y, h, r, sobra, 'ver ' + ref); y += h; } }
    for (let i = 0; i < (P.vazias || 0); i++) { g.ret(x[0], y, W, h); for (const c of [1, 2, 3, 4, 5]) g.linha(x[c], y, x[c], y + h); y += h; }
    if (P.notas) { notas(g, M, P.notas, y, h, [d['notas' + P.notas.n], ...sobra].filter(Boolean).join('\n'), extra); sobra = []; }
    rodape(g, M, pi + 1, tot, r);
  });
  g.pagina(); paginaFinal(g, M, r); rodape(g, M, tot, tot, r);
  if (extra.length) { // observações que não couberam: página de anexo, nada se perde
    let y = 900; for (const [t, ls] of extra) for (const l of ['#' + t, ...ls]) { if (y > 770) { g.pagina(); T(g, `Anexo - ${M.nome} - ${d.cliente || ''} - ${d.serie || ''} - ${dataBR(d.data)}`, x[0], 60, { z: 9.5, f: 'b', max: W }); y = 84; } if (l[0] === '#') { y += 6; T(g, l.slice(1), x[0], y, { z: 8.5, f: 'b' }); } else T(g, l, x[0], y, { z: 7.5, cor: AZUL }); y += 12; }
  }
}
function gerarPDF(r) { const g = supPDF(); desenhar(g, r); g.doc.setProperties({ title: nomeArquivo(r).replace('.pdf', '') }); return g.doc.output('blob'); }
async function gerarTelas(r, escala = 2) { const g = supTela(await carregarTela(), escala); desenhar(g, r); return g.cs; }
const nomeArquivo = r => ['Relatorio', MODELOS[r.modelo].curto, r.d.cliente, r.d.serie, r.d.data].filter(Boolean).join('_').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-') + '.pdf';
