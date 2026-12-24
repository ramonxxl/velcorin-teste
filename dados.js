/* Dados: tudo é gravado primeiro no aparelho (IndexedDB) e depois sincronizado.
   MODO 'servidor' = hospedado com api.php · 'claude' = página no Claude · 'local' = só neste aparelho */
const Loja = {
  mem: new Map(), bd: null,
  async abrir() {
    try {
      this.bd = await new Promise((ok, no) => { const q = indexedDB.open('velcorin', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
      await new Promise((ok, no) => { const c = this.bd.transaction('kv').objectStore('kv').openCursor(); c.onsuccess = () => { const k = c.result; if (k) { this.mem.set(k.key, k.value); k.continue(); } else ok(); }; c.onerror = no; });
      navigator.storage?.persist?.().catch(() => {});
    } catch { this.bd = null; }
  },
  pega(k) { return this.mem.get(k); },
  lista(p) { return [...this.mem].filter(([k]) => k.startsWith(p)).map(([, v]) => v); },
  _tx(f) { if (!this.bd) return Promise.resolve(false); return new Promise(ok => { try { const t = this.bd.transaction('kv', 'readwrite'); f(t.objectStore('kv')); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch { ok(false); } }); },
  poe(k, v) { this.mem.set(k, v); const c = JSON.parse(JSON.stringify(v)); return this._tx(s => s.put(c, k)); },
  tira(k) { this.mem.delete(k); return this._tx(s => s.delete(k)); },
};
const novoId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
async function embaralhar(senha, sal) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 210000 }, k, 256));
}

const Dados = {
  modo: 'local', db: null, eu: null, sincErro: '', temConta: false,
  async iniciar() {
    await Loja.abrir();
    if (window.claude?.use) {
      this.modo = 'claude';
      this.db = await Promise.race([claude.use('db'), new Promise(r => setTimeout(r, 12000, null))]).catch(() => null);
      if (!this.db) this.modo = 'local'; else await this.baixarClaude().catch(e => { this.sincErro = 'Sem conexão com os dados na nuvem.'; });
    } else if (location.protocol.startsWith('http')) {
      try { const s = await this.api('status'); this.modo = 'servidor'; this.temConta = s.tem; Loja.poe('modo', 'servidor'); }
      catch { if (Loja.pega('modo') === 'servidor') { this.modo = 'servidor'; this.temConta = true; } }
    }
    if (this.modo !== 'servidor') this.temConta = Loja.lista('tec:').length > 0;
    const s = Loja.pega('sessao'); if (s) this.eu = this.modo === 'servidor' ? s.eu : Loja.pega('tec:' + s.id) || null;
  },
  async api(a, corpo = {}) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
    try {
      const r = await fetch('api.php?a=' + a, { method: 'POST', signal: c.signal, headers: { 'Content-Type': 'application/json', 'X-Token': Loja.pega('sessao')?.token || '' }, body: JSON.stringify(corpo), cache: 'no-store' });
      const j = await r.json(); if (!j.ok) { const e = new Error(j.erro || 'Erro no servidor'); e.meu = 1; e.cod = r.status; throw e; } return j;
    } catch (e) { if (e.meu) throw e; throw new Error('Sem conexão com o servidor.'); } finally { clearTimeout(t); }
  },
  /* --- contas --- */
  async criarPrimeiro(c) {
    if (this.modo === 'servidor') { const j = await this.api('primeiro', c); await this.abrirSessao(j); }
    else { if (this.sincErro) throw new Error(this.sincErro); await this.salvarTec({ ...c, admin: true }); await this.entrar(c.login, c.senha); }
    this.temConta = true;
  },
  async entrar(login, senha) {
    login = login.trim().toLowerCase();
    if (this.modo === 'servidor') return this.abrirSessao(await this.api('entrar', { login, senha }));
    let t = Loja.lista('tec:').find(t => t.login === login && !t.inativo);
    if (!t && login) for (const x of Loja.lista('tec:')) if (!x.login && !x.inativo && x.sal && await embaralhar(senha, x.sal) === x.hash) { // conta que perdeu o login numa versão antiga: a senha certa recupera
      await this.salvarTec({ id: x.id, login }); t = Loja.pega('tec:' + x.id); break;
    }
    if (!t || await embaralhar(senha, t.sal) !== t.hash) throw new Error('Login ou senha incorretos.');
    this.eu = t; await Loja.poe('sessao', { id: t.id });
  },
  async abrirSessao(j) { const velho = Loja.pega('sessao')?.eu?.id || Loja.pega('ultimo'); if (velho && velho !== j.eu.id) for (const r of Loja.lista('rel:')) if (!r.sujo) await Loja.tira('rel:' + r.id); this.eu = j.eu; await Loja.poe('sessao', { token: j.token, eu: j.eu, rev: 0 }); await Loja.poe('ultimo', j.eu.id); },
  async sair() { if (this.modo === 'servidor') await this.api('sair').catch(() => {}); this.eu = null; await Loja.tira('sessao'); },
  async tecnicos() { if (this.modo === 'servidor') return (await this.api('tecnicos')).lista; return Loja.lista('tec:').filter(t => !t.inativo); },
  async salvarTec(c) { // c: {id?, nome, login, senha?, ass?, admin?, inativo?}
    c = { ...c }; if (c.login == null) delete c.login; else c.login = c.login.trim().toLowerCase(); // sem login informado, mantém o atual
    if (this.modo === 'servidor') { const j = await this.api('salvarTec', c); if (this.eu && j.eu.id === this.eu.id) { this.eu = j.eu; await Loja.poe('sessao', { ...Loja.pega('sessao'), eu: j.eu }); } return; }
    if (c.login && Loja.lista('tec:').some(t => t.login === c.login && t.id !== c.id && !t.inativo)) throw new Error('Esse login já existe.');
    const { senha, ...resto } = c, t = { ...(Loja.pega('tec:' + c.id) || { id: novoId() }), ...resto }; t.id ||= novoId();
    if (senha) { t.sal = novoId(); t.hash = await embaralhar(senha, t.sal); }
    if (this.db) await this.db.doc('tecnicos/' + t.id).set({ json: JSON.stringify(t) });
    await Loja.poe('tec:' + t.id, t); if (this.eu?.id === t.id) this.eu = t;
  },
  /* --- relatórios --- */
  relatorios() { return Loja.lista('rel:').filter(r => !r.apagado && (this.eu.admin || r.tec === this.eu.id)).sort((a, b) => b.upd - a.upd); },
  salvar(r) { r.upd = Math.max(Date.now(), (r.upd || 0) + 1); r.sujo = 1; return Loja.poe('rel:' + r.id, r); },
  _fila: Promise.resolve(),
  sincronizar() { return this._fila = this._fila.then(() => this._sinc()).catch(e => { this.sincErro = e.message || 'Falha ao sincronizar.'; if (e.cod === 401) { this.eu = null; Loja.tira('sessao'); } }); },
  async _sinc() {
    if (this.modo === 'local' || !this.eu) return;
    const sujos = Loja.lista('rel:').filter(r => r.sujo && (this.modo !== 'servidor' || this.eu.admin || r.tec === this.eu.id));
    const limpo = r => { const c = { ...r }; delete c.sujo; return c; };
    const marcar = async (id, upd) => { const a = Loja.pega('rel:' + id); if (a && a.upd === upd) { delete a.sujo; await (a.apagado ? Loja.tira('rel:' + id) : Loja.poe('rel:' + id, a)); } };
    if (this.modo === 'claude') { for (const r of sujos) { const u = r.upd; await this.db.doc('relatorios/' + r.id).set({ json: JSON.stringify(limpo(r)) }); await marcar(r.id, u); } await this.baixarClaude(); }
    else {
      for (let i = 0; i < sujos.length || i === 0; i += 20) {
        const lote = sujos.slice(i, i + 20).map(r => [r.id, r.upd, JSON.stringify(limpo(r))]), s = Loja.pega('sessao');
        const j = await this.api('sincronizar', { envia: lote, desde: s.rev || 0 });
        for (const [id, u] of lote) await marcar(id, u);
        for (const t of j.recebe) await this.receber(JSON.parse(t));
        await Loja.poe('sessao', { ...Loja.pega('sessao'), rev: j.rev, eu: j.eu }); this.eu = j.eu;
      }
    }
    this.sincErro = '';
  },
  async receber(n) { const a = Loja.pega('rel:' + n.id); if (a?.sujo && a.upd >= n.upd) return; if (a && a.upd >= n.upd) return; await (n.apagado ? Loja.tira('rel:' + n.id) : Loja.poe('rel:' + n.id, n)); },
  async baixarClaude() {
    const ler = async c => { const s = await this.db.collection(c).get(); if (!s.docs.length && s.metadata?.fromCache) throw new Error('Sem conexão com os dados na nuvem.'); return s.docs.map(d => JSON.parse(d.data().json)); };
    for (const t of await ler('tecnicos')) await Loja.poe('tec:' + t.id, t);
    for (const r of await ler('relatorios')) await this.receber(r);
    if (this.eu) this.eu = Loja.pega('tec:' + this.eu.id) || this.eu;
  },
};
