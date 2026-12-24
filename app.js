/* Telas do aplicativo */
{
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const limpo = s => esc(s.replace(/\*\*|\/\/|__/g, ''));
const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toJSON().slice(0, 10); };
let tela = '', rel = null, aba = 0, busca = '', filtro = 'todos', baixar = null, tAviso, tSalva, mostrarFalta = false;
const acoes = {};

function avisar(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => a.hidden = true, 3500); }
function perguntar(t, txt, sim, nao = 'Cancelar') {
  return new Promise(ok => { const d = document.createElement('dialog'); d.innerHTML = `<h2>${esc(t)}</h2><p>${esc(txt)}</p><button class="b" value="1">${esc(sim)}</button>${nao ? `<button class="b o" value="">${esc(nao)}</button>` : ''}`; document.body.append(d); d.onclick = e => { if (e.target.tagName === 'BUTTON') d.close(e.target.value); }; d.onclose = () => { ok(d.returnValue === '1'); d.remove(); }; d.showModal(); });
}
const volta = '<button data-a="voltar" aria-label="Voltar"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>';
const PAI = { modelos: 'inicio', relatorio: 'inicio', conferir: 'relatorio', tecnicos: 'inicio', tecnico: 'tecnicos', perfil: 'inicio' };
function mostrar(nome, cab, corpo, fim = '', meio = '') {
  const mesma = tela === nome, chave = nome + (nome === 'relatorio' ? aba : ''), nova = chave !== mostrar.chave; mostrar.chave = chave; tela = nome; if (location.hash.slice(1) !== nome) location.hash = nome;
  app.innerHTML = `<header>${cab}</header>${meio}<main${nova ? ' class="nova"' : ''}>${corpo}</main>${fim ? `<div class="fim"><div>${fim}</div></div>` : ''}`; if (!mesma) scrollTo(0, 0);
}
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h === tela || !Dados.eu) return; gravarJa(); ({ inicio, modelos, perfil, tecnicos, relatorio: () => rel ? abrir(rel) : inicio(), conferir: () => rel ? conferir() : inicio() }[h] || inicio)(); });
acoes.voltar = () => { gravarJa(); const p = tela === 'conferir' && rel?.status === 'final' ? 'inicio' : PAI[tela] || 'inicio'; ({ inicio, tecnicos, relatorio: () => abrir(rel) }[p] || inicio)(); };

/* ---------- entrada ---------- */
function entrada() {
  rel = null;
  if (window.claude?.use && !Dados.temConta && (!Dados.db || Dados.sincErro)) return mostrar('entrar', '<h1>Manutenção Velcorin</h1>', '<div class="cx"><b>Não consegui carregar a sua conta</b><p class="fraco">Ela continua guardada. Confira a internet e tente de novo.</p><button class="b v" style="margin:0" data-a="recarregar">Tentar de novo</button></div>');
  const novo = !Dados.temConta && Dados.modo !== 'local'; // no site de teste não há tela de criar conta: o primeiro acesso cria sozinho
  mostrar('entrar', '<h1>Manutenção Velcorin</h1>', `<div class="capa"><span class="placa"><img src="${IMGS.hss.src}" alt="HSS Automation"></span><h1>${novo ? 'Crie a conta do administrador' : 'Entre com seu login'}</h1><p>${novo ? 'Esta primeira conta cadastra os outros técnicos.' : 'Cada técnico usa o próprio login e a própria assinatura.'}</p>${CENA}</div>
  <form data-f="${novo ? 'primeiro' : 'entrar'}">${novo ? '<label>Nome completo<input id="nome" required autocomplete="name"></label>' : ''}<label>Login<input id="login" required autocapitalize="none" autocorrect="off" autocomplete="username"></label><label>Senha${novo ? ' (mínimo 6 caracteres)' : ''}<input id="senha" type="password" required ${novo ? 'minlength="6"' : ''} autocomplete="${novo ? 'new' : 'current'}-password"></label><button class="b v">${novo ? 'Criar conta e entrar' : 'Entrar'}</button></form>${rodModo()}`);
  ligarCena(document.querySelector('.cena'));
}
const rodModo = () => Dados.modo === 'local' ? '<p class="fraco">Versão de teste: tudo fica guardado só neste navegador. Baixe o PDF para guardar.' + (Dados.temConta ? '' : ' No primeiro acesso, escolha qualquer login e senha; depois use os mesmos.') + (Loja.bd ? '' : ' <b>Esta aba não guarda nada: saia da navegação anônima.</b>') + '</p>' : Dados.modo === 'claude' ? '<p class="fraco">Versão de teste no Claude. Os dados ficam guardados nesta página.</p>' : '';
const forms = {
  async primeiro(v) { await Dados.criarPrimeiro({ nome: v('nome').trim(), login: v('login'), senha: v('senha') }); perfil(); avisar('Conta criada. Agora grave a sua assinatura.'); },
  async entrar(v) { if (Dados.modo === 'local' && !Dados.temConta) { const l = v('login').trim(); await Dados.criarPrimeiro({ nome: l[0].toUpperCase() + l.slice(1), login: l, senha: v('senha') }); perfil(); return avisar('Bem-vindo! Confira seu nome e grave a assinatura.'); }
    await Dados.entrar(v('login'), v('senha')); inicio(); sincronizar(); if (!Dados.eu.ass) avisar('Falta gravar a sua assinatura, em Minha conta.'); },
  async tecnico(v) { const c = { nome: v('nome').trim(), login: v('login'), admin: $('#admin').checked }; if (v('tid')) c.id = v('tid'); if (v('senha')) c.senha = v('senha'); await Dados.salvarTec(c); avisar('Técnico salvo.'); tecnicos(); },
  async nome(v) { await Dados.salvarTec({ id: Dados.eu.id, nome: v('nome').trim() }); perfil(); avisar('Nome salvo.'); },
  async senha(v) { await Dados.salvarTec({ id: Dados.eu.id, senha: v('senha') }); $('#senha').value = ''; avisar('Senha alterada.'); },
};

/* ---------- início ---------- */
function linhas(r) { return MD(r).paginas.flatMap(p => p.secoes).flatMap(s => s.rows); }
function feito(l, d) {
  const k = l.n + '.', s = d[k + 's'], t = l.c2.split(':')[0];
  if (l.opc) return true;
  if (l.grupo) return !!(d[l.grupo + 'a.s'] || d[l.grupo + 'b.s']);
  if (s === 's' || s === 'n') return true;
  if (t === 'x' || t === 'ok') return false;
  return ['v', 'm', 'min', 'max', 'q0', 'q1', 'old', 'new', 'o'].some(q => d[k + q]);
}
const conta = r => { const L = linhas(r); return [L.filter(l => feito(l, r.d)).length, L.length]; };
function cartoes() {
  const q = busca.toLowerCase(), l = Dados.relatorios().filter(r => filtro === 'todos' || (filtro === 'final') === (r.status === 'final')).filter(r => !q || [r.d.cliente, r.d.serie, r.d.modelo, r.d.lugar, r.tecNome, dataBR(r.d.data)].join(' ').toLowerCase().includes(q));
  if (!l.length) return `<div class="cx"><b>${q ? 'Nenhum relatório encontrado.' : filtro === 'todos' ? 'Nenhum relatório ainda.' : 'Nenhum relatório aqui.'}</b><p class="fraco" style="margin:4px 0 0">${q ? 'Procure por cliente, nº de série, cidade ou data.' : 'Toque em Novo relatório para começar uma manutenção.'}</p></div>`;
  return l.map(r => { const [a, b] = conta(r), f = r.status === 'final'; const pc = f ? 100 : Math.round(a / b * 100); return `<button class="rel com" data-a="abrir" data-id="${esc(r.id)}"><span class="anel" style="--p:${pc}${f ? ';--a:#1c9a4b' : ''}"><span>${pc}%</span></span><b>${esc(r.d.cliente || 'Sem cliente')}</b><u class="${f ? 'ok' : ''}">${f ? 'Finalizado' : `${a} de ${b}`}</u><i>${esc([MODELOS[r.modelo]?.curto, r.d.modelo, r.d.serie && 'nº ' + r.d.serie].filter(Boolean).join(' · '))}</i><i>${esc(dataBR(r.d.data))}</i>${Dados.eu.admin ? `<i>${esc(r.tecNome)}</i>` : ''}</button>`; }).join('');
}
function filtros() { const l = Dados.relatorios(), f = l.filter(r => r.status === 'final').length; return [['todos', 'Todos', l.length], ['aberto', 'Abertos', l.length - f], ['final', 'Finalizados', f]].map(([k, t, n]) => `<button data-a="filtrar" data-v="${k}" aria-pressed="${filtro === k}"><b>${n}</b>${t}</button>`).join(''); }
acoes.filtrar = b => { filtro = b.dataset.v; $('#filtro').innerHTML = filtros(); $('#lista').innerHTML = cartoes(); };
function estadoSinc() { const n = Loja.lista('rel:').filter(r => r.sujo).length; return Dados.modo === 'local' ? 'Dados só neste aparelho' : Dados.sincErro ? 'Sem conexão · salvo no aparelho' : n ? 'Sincronizando…' : 'Tudo sincronizado'; }
function inicio() {
  rel = null;
  mostrar('inicio', `<h1>Relatórios<small id="sinc">${estadoSinc()} · ${esc(Dados.eu.nome)}</small></h1>${Dados.eu.admin ? '<button data-a="tecnicos">Técnicos</button>' : ''}<button data-a="perfil">Conta</button>`,
    `<input id="busca" type="search" aria-label="Buscar relatório" placeholder="Buscar cliente, série ou data" value="${esc(busca)}" style="margin-bottom:12px"><div class="filtro" id="filtro">${filtros()}</div><div id="lista">${cartoes()}</div>`, '<button class="b v" data-a="modelos">Novo relatório</button>');
}
async function sincronizar() { await Dados.sincronizar(); if (!Dados.eu) { entrada(); return avisar('Sua sessão terminou. Entre de novo; seus relatórios continuam no aparelho.'); } if (tela === 'inicio') { $('#filtro').innerHTML = filtros(); $('#lista').innerHTML = cartoes(); $('#sinc').textContent = estadoSinc() + ' · ' + Dados.eu.nome; } }

async function modelos() {
  mostrar('modelos', volta + '<h1>Escolha o modelo</h1>', Object.entries(MODELOS).map(([k, M]) => `<button class="mod" data-a="criar" data-id="${k}"><span class="folha"><canvas data-m="${k}"></canvas></span><span><b>${esc(M.nome)}</b><span class="fraco">${esc(M.sub)}</span></span></button>`).join(''));
  for (const c of document.querySelectorAll('.mod canvas')) { const t = await gerarTelas({ modelo: c.dataset.m, d: {} }, .8); if (!c.isConnected) return; c.width = t[0].width; c.height = t[0].height; c.getContext('2d').drawImage(t[0], 0, 0); }
}
acoes.recarregar = () => location.reload();
acoes.modelos = modelos;
acoes.criar = async b => { const r = { id: novoId(), modelo: b.dataset.id, tec: Dados.eu.id, tecNome: Dados.eu.nome, status: 'aberto', d: { data: hoje(), localServ: '0' } }; await Dados.salvar(r); aba = 0; mostrarFalta = false; abrir(r); };
acoes.abrir = b => { const r = Loja.pega('rel:' + b.dataset.id); aba = 0; mostrarFalta = false; rel = r; r.status === 'final' ? conferir() : abrir(r); };

/* ---------- preenchimento ---------- */
const abas = r => { const M = MD(r), a = [{ t: 'Dados', f: abaDados }]; for (const P of M.paginas) { for (const s of P.secoes) a.push({ s, t: s.n + '. ' + s.t.split('/')[0].trim(), rep: P.reparo, f: () => abaSecao(s, P) }); if (P.notas) a.push({ t: P.notas.n + '. ' + (P.reparo ? 'Obs. reparo' : 'Observações'), f: () => abaNotas(P.notas) }); } a.push({ t: '16. Peças', f: abaPecas }, { t: '18. Horas e entrega', f: abaHoras }, { t: '20. Assinar', f: abaAssinar }); return a; };
const cp = (k, rot, o = {}) => `<label>${rot}<input id="c-${esc(k)}" data-k="${esc(k)}" type="${o.tipo || 'text'}" ${o.modo ? `inputmode="${o.modo}"` : ''} ${o.lista ? `list="${o.lista}"` : ''} placeholder="${esc(o.ph || '')}" value="${esc(rel.d[k] || '')}" autocomplete="off"></label>`;
function navAbas() { return abas(rel).map((a, i) => { let s = ''; if (a.s) { const n = a.s.rows.filter(l => feito(l, rel.d)).length; s = `<span>${n} de ${a.s.rows.length}</span>`; } return `<button data-a="aba" data-i="${i}" class="${i === aba ? 'at' : ''} ${a.s && a.s.rows.every(l => feito(l, rel.d)) ? 'ok' : ''}">${esc(a.t.length > 26 ? a.t.slice(0, 24) + '…' : a.t)}${s}</button>`; }).join(''); }
function abrir(r) {
  rel = r; const A = abas(r); aba = Math.min(aba, A.length - 1);
  const M = MD(r);
  mostrar('relatorio', `${volta}<h1>${esc(r.d.cliente || 'Novo relatório')}<small>${esc(M.nome)}${r.d.modelo ? ' · ' + esc(r.d.modelo) : ''}</small></h1><button data-a="conferir">Ver PDF</button>`, A[aba].f(),
    `${aba ? '<button class="b o" data-a="ant">Anterior</button>' : ''}${aba < A.length - 1 ? '<button class="b" data-a="prox">Próximo</button>' : '<button class="b v" data-a="finalizar">Finalizar</button>'}`, `<nav>${navAbas()}</nav>`);
  const at = $('nav .at'); $('nav').scrollLeft = at.offsetLeft - 60;
}
const irAba = i => { gravarJa(); aba = i; scrollTo(0, 0); abrir(rel); };
Object.assign(acoes, { aba: b => irAba(+b.dataset.i), prox: () => irAba(aba + 1), ant: () => irAba(aba - 1) });

function abaDados() {
  const M = MD(rel), ant = Dados.relatorios().filter(r => r.id !== rel.id), op = k => [...new Set(ant.map(r => r.d[k]).filter(Boolean))].map(v => `<option value="${esc(v)}">`).join('');
  return `<h2>Cliente e equipamento</h2><div class="cx">${cp('serie', 'Nº de série', { lista: 'ls', ph: 'Se já foi atendido, preenche o resto' })}<datalist id="ls">${op('serie')}</datalist>${cp('cliente', 'Cliente', { lista: 'lc' })}<datalist id="lc">${op('cliente')}</datalist>${cp('modelo', 'Unidade, modelo', { lista: 'lm' })}<datalist id="lm">${M.unidades.map(u => `<option value="${u}">`).join('') || op('modelo')}</datalist>${cp('lugar', 'Localidade')}<div class="g2">${cp('data', 'Data', { tipo: 'date' })}${cp('pedido', 'Nº do pedido')}</div></div>
  <h2>Idioma do relatório</h2><div class="cx sn tres">${Object.entries(IDIOMAS).map(([k, t]) => `<button class="s" data-a="idioma" data-v="${k}" aria-pressed="${(rel.idioma || M.nativo) === k}">${t}</button>`).join('')}</div>
  <h2>Local do serviço</h2><div class="cx sn">${M.local.map((l, i) => `<button class="s" data-a="valor" data-k="localServ" data-v="${i}" aria-pressed="${rel.d.localServ === String(i)}">${esc(l[0])}</button>`).join('')}</div><p class="fraco">Técnico: ${esc(rel.tecNome)}</p>`;
}
acoes.idioma = async b => { gravarJa(); const v = b.dataset.v; if (v === (rel.idioma || MD(rel).nativo)) return; const tinha = rel.assCli; rel.idioma = v; delete rel.assCli; await Dados.salvar(rel); const y = scrollY; abrir(rel); scrollTo(0, y); avisar(tinha ? 'Idioma trocado: o cliente precisa assinar de novo.' : 'Relatório em ' + IDIOMAS[v] + '.'); };
const num = s => { const n = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
function foraTxt(l) { if (!l.lim) return ''; const k = l.n + '.', f = ['v', 'm', 'min', 'max'].map(q => num(rel.d[k + q] ?? '')).some(n => n !== null && (n < l.lim[0] || n > l.lim[1])); return f ? `Fora da referência (${String(l.lim[0]).replace('.', ',')} a ${String(l.lim[1]).replace('.', ',')})` : ''; }
function item(l) {
  const k = l.n + '.', d = rel.d, [t, arg = ''] = l.c2.split(/:(.*)/s), un = /strokes/i.test(arg) ? arg.split('|')[0].toLowerCase() : arg.replace(/-?\|/g, '').replace(/[[\]]/g, '');
  const placa = l.ref === 'old' && l.c3 === '-'; let c = ''; const dec = { modo: 'decimal' };
  if (placa) c += cp(k + 'o', 'Número atual'); if (l.ref === 'old') c += cp(k + 'old', 'Nº antigo'); if (t === 'new') c += cp(k + 'new', 'Nº novo');
  if (t === 'v') c += cp(k + 'v', 'Valor' + (un ? ` (${un})` : ''), l.n === '6.3' ? {} : dec);
  if (t === 'mm') c += cp(k + 'min', 'Mínimo (ml)', dec) + cp(k + 'max', 'Máximo (ml)', dec); if (l.c3 === 'm') c += cp(k + 'm', 'Medido (ml)', dec); if (l.dev) c += cp(k + 'dev', 'Desvio', {});
  if (t === 'lance') arg.split(',').forEach((a, i) => c += cp(k + 'q' + i, 'Quantidade ' + a, { modo: 'numeric' }));
  const so = t === '-' && l.c3 === '-'; if (so) c += cp(k + 'o', /nº|serie|série|no\.|number/i.test(l.a + l.b) ? 'Número' : 'Valor');
  const bt = (v, tx) => `<button class="${l.sim ? (v === 's' ? 'n' : 's') : v}" data-a="marca" data-n="${l.n}" data-v="${v}" aria-pressed="${d[k + 's'] === v}">${tx}</button>`; let b = '';
  if (t === 'x') b += bt('s', l.sim ? 'Sim' : 'Feito'); if (t === 'ok') b += bt('s', 'OK');
  if (['x', 'd', 'nok'].includes(l.c3)) b += bt('n', l.sim ? 'Não' : t === 'ok' ? 'Não OK' : 'Não feito');
  const nota = l.note && !/^(N[ºro]|No|Stand|Valor|Desvia|Devia|In[jy]e|Iny)/.test(l.note) && !l.yn ? `<p>${limpo(l.note.split('|').join(' · '))}</p>` : '', f = foraTxt(l);
  return `<article class="li ${mostrarFalta && !feito(l, d) ? 'falta' : ''}" data-l="${l.n}"><h3><b>${l.n}</b><span>${limpo(l.a)}</span></h3><p>${limpo(l.b)}</p>${/^(-|old)$/.test(l.ref) ? '' : `<span class="ref">Referência ${esc(l.ref.replace('|', ' / '))}</span>`}${nota}${l.yn ? `<label class="ck" style="margin-bottom:9px"><input type="checkbox" data-ck="${k}yn" data-sn="1" ${d[k + 'yn'] === 's' ? 'checked' : ''}>${l.yn}</label>` : ''}${c ? `<div class="cps">${c}</div>` : ''}${b ? `<div class="sn">${b}</div>` : ''}<p class="fora" ${f ? '' : 'hidden'}>${f}</p>${so || placa ? '' : d[k + 'o'] ? `<div class="obs">${cp(k + 'o', /^(In[jy]e|Nozzle)/.test(l.note || '') ? 'Nº do injetor / observação' : 'Observação')}</div>` : `<button class="mais" data-a="obs" data-n="${l.n}">${/^(In[jy]e|Nozzle)/.test(l.note || '') ? 'Nº do injetor / observação' : 'Adicionar observação'}</button>`}</article>`;
}
function abaSecao(s, P) { return `<h2>${esc(s.n + '. ' + s.t.split('/')[0].trim())}</h2>${P.reparo ? `<p class="fraco">Reparo ou modificação.</p><button class="b o" data-a="nada" data-n="${s.n}">Nada foi trocado: marcar pendentes como não feito</button>` : ''}${s.rows.map(item).join('')}`; }
const achar = n => linhas(rel).find(l => l.n === n);
acoes.obs = b => { const l = achar(b.dataset.n); b.outerHTML = `<div class="obs">${cp(l.n + '.o', b.textContent)}</div>`; document.getElementById('c-' + l.n + '.o').focus(); };
acoes.nada = b => { for (const l of MD(rel).paginas.flatMap(p => p.secoes).find(s => s.n === b.dataset.n).rows) if (!feito(l, rel.d) && ['x', 'd'].includes(l.c3)) por(l.n + '.s', 'n'); abrir(rel); };
acoes.marca = b => { const { n, v } = b.dataset, l = achar(n), k = n + '.s'; por(k, rel.d[k] === v ? '' : v); if (l.grupo && rel.d[k]) por(l.grupo + (n.endsWith('a') ? 'b' : 'a') + '.s', ''); if (l.grupo) { const y = scrollY; abrir(rel); scrollTo(0, y); } else atualizar(l); };
acoes.valor = b => { por(b.dataset.k, b.dataset.v); for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); };
function atualizar(l) { const a = document.querySelector(`[data-l="${l.n}"]`); if (!a) return; for (const b of a.querySelectorAll('.sn button')) b.setAttribute('aria-pressed', rel.d[l.n + '.s'] === b.dataset.v); const f = foraTxt(l), p = a.querySelector('.fora'); p.textContent = f; p.hidden = !f; if (feito(l, rel.d)) a.classList.remove('falta'); const N = $('nav'), x = N.scrollLeft; N.innerHTML = navAbas(); N.scrollLeft = x; }
function por(k, v) {
  if (!rel || rel.status === 'final') return; if (v === '' || v === false || v == null) { if (!(k in rel.d)) return; delete rel.d[k]; } else { if (rel.d[k] === v) return; rel.d[k] = v; }
  if (rel.assCli) { delete rel.assCli; avisar('Relatório alterado: o cliente precisa assinar de novo.'); if ($('#assCli')) $('#assCli').innerHTML = 'Toque para o cliente assinar'; }
  clearTimeout(tSalva); tSalva = setTimeout(gravarJa, 350);
}
function gravarJa() { if (!tSalva || !rel) return; clearTimeout(tSalva); tSalva = 0; Dados.salvar(rel).then(ok => { if (!ok) avisar('Este navegador não está gravando no aparelho. Não feche antes de gerar o PDF.'); }); }
addEventListener('pagehide', () => gravarJa()); document.addEventListener('visibilitychange', () => { if (document.hidden) { gravarJa(); if (Dados.eu) Dados.sincronizar(); } });
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'busca') { busca = t.value; $('#lista').innerHTML = cartoes(); return; }
  if (t.dataset.ck) return por(t.dataset.ck, t.dataset.sn ? (t.checked ? 's' : 'n') : t.checked);
  const k = t.dataset.k; if (!k) return; por(k, t.value);
  const l = /^\d/.test(k) && achar(k.slice(0, k.lastIndexOf('.'))); if (l) { if (/\.(v|m|min|max|q\d|new)$/.test(k) && t.value && rel.d[l.n + '.s'] === 'n') por(l.n + '.s', ''); atualizar(l); }
});
document.addEventListener('change', e => { // série já atendida: completa cliente, modelo e local
  if (e.target.dataset.k !== 'serie' || !e.target.value) return; const a = Dados.relatorios().find(r => r.id !== rel.id && r.modelo === rel.modelo && r.d.serie === e.target.value.trim()); if (!a) return; let n = 0;
  for (const k of ['cliente', 'modelo', 'lugar', 'contato', 'fone']) if (!rel.d[k] && a.d[k]) { por(k, a.d[k]); n++; } if (n) { abrir(rel); avisar('Dados preenchidos a partir do último atendimento.'); }
});

function abaNotas(N) { const k = 'notas' + N.n; return `<h2>${esc(N.n + '. ' + N.t.split('/')[0].trim())}</h2><textarea id="c-${k}" data-k="${k}" aria-label="Observações" style="min-height:240px" placeholder="Escreva o que foi encontrado, peças pendentes, recomendações">${esc(rel.d[k] || '')}</textarea><p class="fraco" style="margin-top:8px">As observações dos itens que não couberem na linha entram aqui sozinhas no PDF.</p>`; }
function abaPecas() {
  const F = MD(rel).final, d = rel.d, dec = { modo: 'decimal' };
  const livre = (s, n) => { const p = i => `${s}.L${i}.`, usa = i => ['desc', 'q', 'part', 'loc', 'un'].some(q => d[p(i) + q]); let m = 0; for (let i = 0; i < n; i++) if (usa(i)) m = i + 1; const ate = Math.min(n, m + 1); return [...Array(ate)].map((_, i) => `<div class="cx">${cp(p(i) + 'desc', 'Peça ou serviço')}<div class="g2">${cp(p(i) + 'q', 'Quantidade', dec)}${cp(p(i) + 'un', 'Unidade')}${cp(p(i) + 'part', 'Nº do artigo')}${cp(p(i) + 'loc', 'Localização')}</div></div>`).join('') + (ate < n ? `<button class="b o" data-a="aba" data-i="${aba}">Adicionar outra linha</button>` : ''); };
  return `<h2>16. Peças da manutenção (grátis)</h2>${F.p16.r.map((p, i) => { const k = `16.${i}.`; return `<div class="cx"><b>${esc(p[0])}</b><p class="fraco">${esc(p[1])}${p[3].length > 1 ? ' · ' + esc(p[3]) : ''}</p>${p[4] ? `<label class="ck"><input type="checkbox" data-ck="${k}sup" ${d[k + 'sup'] ? 'checked' : ''}>Fornecido pelo cliente</label>` : ''}<div class="g2">${cp(k + 'q', `Quantidade (${p[2].replace(/[[\]]/g, '')})`, dec)}${cp(k + 'loc', 'Localização')}</div>${p[3] === '?' ? cp(k + 'part', 'Nº do artigo') : ''}</div>`; }).join('')}<p class="fraco">Outras peças grátis</p>${livre(16, F.p16.livres)}<h2>17. Peças do reparo (com custos)</h2>${livre(17, F.p17.livres)}`;
}
function abaHoras() { const F = MD(rel).final; return `<h2>18. Horas de trabalho</h2>${F.p18.r.map(p => `<div class="cx"><b>${limpo(p[1])}</b><p class="fraco">${limpo(p[2])}</p><div class="g2">${cp(p[0] + '.q', 'Horas', { modo: 'decimal' })}${cp(p[0] + '.mot', 'Motivo')}</div></div>`).join('')}<h2>19. Entrega</h2>${F.p19.r.map(p => `<div class="cx"><b>${limpo(p[1])}</b><p class="fraco">${limpo(p[2])}</p>${cp(p[0] + '.quem', 'Entregue para (Sr./Sra.)')}</div>`).join('')}`; }

/* ---------- assinaturas ---------- */
function svgAss(a) { if (!a?.length) return ''; const p = a.flat(), xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs) - 8, y = Math.min(...ys) - 8; return `<svg viewBox="${x} ${y} ${Math.max(...xs) - x + 8} ${Math.max(...ys) - y + 8}"><g fill="none" stroke="#1c2f9c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${a.map(t => `<path vector-effect="non-scaling-stroke" d="M${t.map(q => q.map(Number).join(' ')).join('L')}${t.length < 2 ? 'h.1' : ''}"/>`).join('')}</g></svg>`; }
function colher(titulo, texto) {
  return new Promise(ok => {
    const p = document.createElement('div'); p.id = 'pad'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', titulo); p.innerHTML = `<b>${esc(titulo)}</b><p>${esc(texto)}</p><canvas></canvas><div class="bs"><button class="b o" data-x="c">Cancelar</button><button class="b o" data-x="l">Limpar</button><button class="b v" data-x="o">Confirmar</button></div>`; document.body.append(p); document.body.style.overflow = 'hidden';
    const c = p.querySelector('canvas'), g = c.getContext('2d'); let T = [], t = null, k = 1;
    const pinta = () => { k = devicePixelRatio || 1; c.width = c.clientWidth * k; c.height = c.clientHeight * k; g.scale(k, k); g.strokeStyle = '#c3cad0'; g.lineWidth = 1; g.beginPath(); g.moveTo(20, c.clientHeight * .74); g.lineTo(c.clientWidth - 20, c.clientHeight * .74); g.stroke(); g.strokeStyle = '#1c2f9c'; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; for (const s of T) { g.beginPath(); g.moveTo(...s[0]); s.forEach(q => g.lineTo(...q)); g.stroke(); } };
    const pos = e => { const r = c.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10]; };
    c.onpointerdown = e => { if (t) return; c.setPointerCapture(e.pointerId); t = [pos(e)]; t.id = e.pointerId; T.push(t); };
    c.onpointermove = e => { if (!t || e.pointerId !== t.id) return; const q = pos(e), u = t.at(-1); if (Math.hypot(q[0] - u[0], q[1] - u[1]) < 1.6) return; t.push(q); g.beginPath(); g.moveTo(...u); g.lineTo(...q); g.stroke(); };
    c.onpointerup = c.onpointercancel = e => { if (t && e.pointerId === t.id) t = null; };
    const ro = new ResizeObserver(pinta); ro.observe(c);
    p.onclick = e => { const x = e.target.dataset.x; if (!x) return; if (x === 'l') { T = []; return pinta(); } if (x === 'o' && T.reduce((n, s) => n + s.length, 0) < 6) return avisar('Assine no quadro antes de confirmar.'); ro.disconnect(); p.remove(); document.body.style.overflow = ''; ok(x === 'o' ? T.map(s => s.map(q => [...q])) : null); };
  });
}
function abaAssinar() {
  const M = MD(rel), d = rel.d, meu = rel.tec === Dados.eu.id, falta = linhas(rel).filter(l => !feito(l, d)), es = M.forma === 'es', semTeste = !es && !(d['9.6a.s'] === 's' && d['9.7.s'] === 's');
  return `<h2>20. Assinaturas</h2>${falta.length ? `<div class="cx"><b>${falta.length} ${falta.length > 1 ? 'itens sem marcação' : 'item sem marcação'}</b><p class="fraco">Primeiro: ${esc(falta[0].n)} ${limpo(falta[0].a)}</p><button class="b o" style="margin:0" data-a="pendente">Ir para o pendente</button></div>` : ''}${semTeste ? '<div class="cx"><p class="fora" style="margin:0!important">Sem o teste dinâmico (9.6a e 9.7) marcado como feito, o formulário avisa que não há garantia do funcionamento do doseador.</p></div>' : ''}
  <div class="cx"><b>Técnico: ${esc(rel.tecNome)}</b><p class="fraco">${meu ? 'A assinatura vem da sua conta.' : 'A assinatura entra quando o técnico finalizar.'}</p>${meu ? `<button class="ass" data-a="minhaAss">${svgAss(Dados.eu.ass) || 'Toque para gravar sua assinatura'}</button>` : ''}</div>
  <div class="cx"><b>Cliente</b><p class="fraco">Mostre o relatório antes de pedir a assinatura.</p>${cp('contato', 'Nome da pessoa de contato')}${cp('fone', 'Telefone', { tipo: 'tel' })}
  ${es ? `<p class="fraco" style="margin-bottom:6px">20.1 Manutenção</p><div class="sn" style="margin-bottom:12px">${[['g', 'Grátis'], ['c', 'Com custo']].map(([v, t]) => `<button class="s" data-a="valor" data-k="custo" data-v="${v}" aria-pressed="${d.custo === v}">${t}</button>`).join('')}</div>${[['20.1', 'Cliente confirma a manutenção (20.1)'], ['20.2', 'Cliente confirma o reparo com peças e custos (20.2)']].map(([n, t]) => `<label class="ck"><input type="checkbox" data-ck="conf${n}" ${d['conf' + n] ? 'checked' : ''}>${t}</label>`).join('')}<div style="height:8px"></div>` : ''}
  <button class="b o" data-a="conferir">Mostrar o relatório ao cliente</button><button class="ass" id="assCli" data-a="assCli">${svgAss(rel.assCli) || 'Toque para o cliente assinar'}</button></div>`;
}
acoes.pendente = () => { mostrarFalta = true; const A = abas(rel), i = A.findIndex(a => a.s && a.s.rows.some(l => !feito(l, rel.d))); if (i < 0) return; irAba(i); $('.li.falta')?.scrollIntoView({ block: 'start' }); };
acoes.minhaAss = async () => { const a = await colher('Assinatura do técnico', Dados.eu.nome + ' · fica gravada na sua conta e entra nos seus relatórios.'); if (!a) return; await Dados.salvarTec({ id: Dados.eu.id, ass: a }); avisar('Assinatura gravada.'); tela === 'perfil' ? perfil() : abrir(rel); };
acoes.assCli = async () => {
  const d = rel.d, es = MD(rel).forma === 'es'; gravarJa(); if (!d.contato) { avisar('Preencha o nome de quem vai assinar.'); return document.getElementById('c-contato').focus(); } if (es && !d['conf20.1'] && !d['conf20.2']) return avisar('Marque o que o cliente está confirmando: 20.1, 20.2 ou os dois.');
  const X = { pt: ['Assinatura do cliente', 'Confirmo', 'manutenção realizada', 'reparo com peças e custos', ' e ', 'serviço realizado, incluindo peças de substituição', 'série', 'não informada'], es: ['Firma del cliente', 'Confirmo', 'mantenimiento realizado', 'reparación con repuestos y costos', ' y ', 'servicio realizado, incluidos los repuestos', 'serie', 'no informada'], en: ['Customer signature', 'I confirm', 'executed maintenance', 'repair including spare parts with costs', ' and ', 'executed service, including spare parts', 'serial no.', 'not informed'] }[rel.idioma || MD(rel).nativo];
  const o = es ? [d['conf20.1'] && X[2], d['conf20.2'] && X[3]].filter(Boolean).join(X[4]) : X[5];
  const a = await colher(X[0] + ': ' + d.contato, `${X[1]}: ${o}. ${MD(rel).curto} ${d.modelo || ''}, ${X[6]} ${d.serie || X[7]}, ${dataBR(d.data)}.`); if (!a) return; rel.assCli = a; await Dados.salvar(rel); abrir(rel);
};
acoes.finalizar = async () => {
  gravarJa(); if (rel.tec !== Dados.eu.id) return perguntar('Só o dono finaliza', `Este relatório é de ${rel.tecNome}. A assinatura precisa ser dele.`, 'Entendi', '');
  if (!Dados.eu.ass) return acoes.minhaAss(); const f = [], n = linhas(rel).filter(l => !feito(l, rel.d)).length;
  for (const [k, t] of [['cliente', 'cliente'], ['serie', 'nº de série'], ['modelo', 'modelo']]) if (!rel.d[k]) f.push(t); if (n) f.push(n > 1 ? n + ' itens sem marcação' : '1 item sem marcação'); if (!rel.assCli) f.push('assinatura do cliente');
  if (f.length && !await perguntar('Ainda falta preencher', f.join(', ') + '. O PDF sai com esses campos em branco.', 'Finalizar assim mesmo', 'Voltar e completar')) return;
  rel.assTec = Dados.eu.ass; rel.tecNome = Dados.eu.nome; rel.status = 'final'; rel.emitido = hoje(); await Dados.salvar(rel); conferir(); avisar('Relatório finalizado.'); selo(); Dados.sincronizar();
};

/* ---------- conferir e PDF ---------- */
async function conferir() {
  gravarJa(); const r = rel, f = r.status === 'final', v = { ...r, assTec: r.assTec || (r.tec === Dados.eu.id ? Dados.eu.ass : null) };
  mostrar('conferir', `${volta}<h1>${f ? 'Relatório finalizado' : 'Conferir relatório'}<small>${esc(r.d.cliente || 'Sem cliente')} · toque na página para ampliar</small></h1>`, '<div id="pgs"><p>Montando as páginas…</p></div>' + (f ? `<button class="b o" data-a="reabrir">Reabrir para corrigir</button>${Dados.eu.admin ? '<button class="b p" data-a="apagar">Apagar relatório</button>' : ''}` : '<button class="b p" data-a="apagar">Apagar rascunho</button>'),
    `${f ? '' : '<button class="b o" data-a="voltar">Voltar</button>'}<button class="b v" data-a="pdf">${podeEnviar() ? 'Enviar PDF' : 'Baixar PDF'}</button>`);
  try { const cs = await gerarTelas(v, 2); const P = $('#pgs'); if (!P || rel !== r) return; P.innerHTML = ''; for (const c of cs) { const d = document.createElement('div'); d.className = 'pag'; d.onclick = () => d.classList.toggle('zoom'); d.append(c); P.append(d); } } catch (e) { if ($('#pgs')) $('#pgs').textContent = 'Não consegui mostrar a prévia aqui. O PDF continua disponível no botão abaixo.'; }
}
const podeEnviar = () => { try { return !window.claude?.use && navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch { return false; } };
acoes.conferir = conferir;
acoes.pdf = async () => {
  const v = { ...rel, assTec: rel.assTec || (rel.tec === Dados.eu.id ? Dados.eu.ass : null) }, nome = nomeArquivo(rel), pdf = gerarPDF(v);
  try {
    if (window.claude?.use) { baixar ||= await claude.use('downloads'); if (!baixar) return avisar('O download não está disponível nesta visualização. Abra a página pelo link.'); await baixar.save({ filename: nome, data: pdf }); return; }
    if (podeEnviar()) return await navigator.share({ files: [new File([pdf], nome, { type: 'application/pdf' })], title: nome });
    const a = document.createElement('a'); a.href = URL.createObjectURL(pdf); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  } catch (e) { if (e.name !== 'AbortError') avisar('O PDF não foi salvo. Tente de novo.'); }
};
acoes.reabrir = async () => { if (!await perguntar('Reabrir o relatório?', 'As assinaturas saem e o cliente precisa assinar de novo.', 'Reabrir')) return; rel.status = 'aberto'; delete rel.assCli; delete rel.assTec; delete rel.emitido; await Dados.salvar(rel); aba = 0; abrir(rel); };
acoes.apagar = async () => { if (!await perguntar('Apagar este relatório?', 'Ele some de todos os aparelhos e não dá para recuperar.', 'Apagar')) return; clearTimeout(tSalva); tSalva = 0; const r = rel; rel = null; Object.assign(r, { apagado: 1, d: {} }); delete r.assCli; delete r.assTec; await Dados.salvar(r); inicio(); if (Dados.modo === 'local') Loja.tira('rel:' + r.id); else sincronizar(); };

/* ---------- conta e técnicos ---------- */
function perfil() {
  mostrar('perfil', volta + '<h1>Minha conta</h1>', `<h2>${esc(Dados.eu.nome)}</h2><p class="fraco">Login ${esc(Dados.eu.login)}${Dados.eu.admin ? ' · administrador' : ''}</p><div class="cx"><b>Minha assinatura</b><p class="fraco">Entra sozinha nos relatórios que você finalizar.</p><button class="ass" data-a="minhaAss" style="margin:0">${svgAss(Dados.eu.ass) || 'Toque para gravar sua assinatura'}</button></div>
  ${Dados.eu.admin ? `<form class="cx" data-f="nome"><label>Nome que sai no relatório<input id="nome" required value="${esc(Dados.eu.nome)}"></label><button class="b o" style="margin:0">Salvar nome</button></form>` : ''}<form class="cx" data-f="senha"><label>Nova senha (mínimo 6 caracteres)<input id="senha" type="password" minlength="6" required autocomplete="new-password"></label><button class="b o" style="margin:0">Trocar senha</button></form>${!window.claude?.use && window.isSecureContext && !matchMedia('(display-mode:standalone)').matches ? '<div class="cx"><b>Instalar no celular</b><p class="fraco" style="margin:4px 0 0">iPhone: no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Android: no Chrome, abra o menu e toque em Instalar app.</p></div>' : ''}<button class="b o" data-a="inicio">Ir para os relatórios</button><button class="b p" data-a="sair">Sair</button>${rodModo()}`);
}
Object.assign(acoes, { perfil, inicio: () => { inicio(); sincronizar(); }, tecnicos });
acoes.sair = async () => { await Dados.sincronizar(); const n = Loja.lista('rel:').filter(r => r.sujo).length; if (n && Dados.modo !== 'local' && !await perguntar('Há relatórios não enviados', `${n} ainda estão só neste aparelho. Eles são enviados quando você entrar de novo.`, 'Sair mesmo assim')) return; await Dados.sair(); entrada(); };
async function tecnicos() {
  if (!Dados.eu.admin) return inicio(); mostrar('tecnicos', volta + '<h1>Técnicos</h1>', '<div id="tl"><p>Carregando…</p></div>', '<button class="b v" data-a="novoTec">Cadastrar técnico</button>');
  try { const l = await Dados.tecnicos(); if (tela !== 'tecnicos') return; tecnicos.l = l; $('#tl').innerHTML = l.map((t, i) => `<button class="rel" data-a="editTec" data-i="${i}"><b>${esc(t.nome)}</b><u class="${t.ass ? 'ok' : ''}">${t.ass ? 'Com assinatura' : 'Sem assinatura'}</u><i>${esc(t.login)}${t.admin ? ' · administrador' : ''}</i></button>`).join(''); } catch (e) { if ($('#tl')) $('#tl').textContent = e.message; }
}
function fichaTec(t) {
  const eu = t?.id === Dados.eu.id;
  mostrar('tecnico', volta + `<h1>${t ? 'Editar técnico' : 'Novo técnico'}</h1>`, `<form class="cx" data-f="tecnico"><input type="hidden" id="tid" value="${esc(t?.id || '')}"><label>Nome completo<input id="nome" required value="${esc(t?.nome || '')}"></label><label>Login<input id="login" required autocapitalize="none" autocorrect="off" value="${esc(t?.login || '')}"></label><label>${t ? 'Nova senha (deixe vazio para manter)' : 'Senha (mínimo 6 caracteres)'}<input id="senha" type="password" minlength="6" ${t ? '' : 'required'} autocomplete="new-password"></label><label class="ck" style="margin-bottom:12px"><input type="checkbox" id="admin" ${t?.admin ? 'checked' : ''} ${eu ? 'disabled' : ''}>Administrador: vê todos os relatórios e cadastra técnicos</label><button class="b v" style="margin:0">Salvar</button></form><p class="fraco">O técnico grava a própria assinatura no primeiro acesso, em Conta.</p>${t && !eu ? `<button class="b p" data-a="tiraTec" data-id="${esc(t.id)}">Remover acesso</button>` : ''}`);
}
acoes.novoTec = () => fichaTec(); acoes.editTec = b => fichaTec(tecnicos.l[b.dataset.i]);
acoes.tiraTec = async b => { if (!await perguntar('Remover o acesso?', 'O técnico não entra mais. Os relatórios dele continuam guardados.', 'Remover')) return; await Dados.salvarTec({ id: b.dataset.id, inativo: true }); tecnicos(); };

/* ---------- eventos e partida ---------- */
document.addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b) return; try { await acoes[b.dataset.a]?.(b); } catch (x) { console.error(x); avisar(x.message || 'Algo deu errado.'); } });
document.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, b = f.querySelector('button.b'); b.disabled = true; try { await forms[f.dataset.f](i => document.getElementById(i).value); } catch (x) { avisar(x.message || 'Algo deu errado.'); } finally { if (b.isConnected) b.disabled = false; } });
addEventListener('online', () => Dados.eu && sincronizar());
(async () => {
  await Dados.iniciar(); if (window.claude?.use) claude.use('downloads').then(d => baixar = d).catch(() => {});
  if (Dados.eu) { inicio(); sincronizar(); } else entrada();
  if (Dados.modo !== 'claude' && window.isSecureContext && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
