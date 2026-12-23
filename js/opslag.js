// Eigen fietsen, wielen en opstellingen. Bewaard bij de pagina (gedeelde database) en anders in deze browser.
const SOORTEN = ['fietsen', 'wielen', 'opstellingen'];
export class Opslag {
  constructor() { for (const s of SOORTEN) { this[s] = []; } this.db = null; }
  async start() {
    for (const s of SOORTEN) { try { this[s] = JSON.parse(localStorage.getItem('fwt-' + s) || '[]').filter(x => x && x.id); } catch { this[s] = []; } if (this[s].length) this.op(s); }
    try { this.db = await (globalThis.claude?.use?.('db')); } catch { this.db = null; } if (!this.db) return;
    for (const s of SOORTEN) this.db.collection(s).onSnapshot(q => { const l = q.docs.map(d => ({ ...d.data(), id: d.id })); if (!l.length && q.metadata?.fromCache) return; const lokaal = this[s].filter(x => !l.some(y => y.id === x.id) && x.los); this[s] = [...l, ...lokaal]; this.lokaal(s); this.op(s); }, () => { });
  }
  lokaal(s) { try { localStorage.setItem('fwt-' + s, JSON.stringify(this[s])); } catch { } }
  async zet(s, x) {
    if (s !== 'opstellingen') x.eigen = true; this[s] = [...this[s].filter(y => y.id !== x.id), x]; if (s === 'opstellingen') this[s] = this[s].slice(-6); this.lokaal(s); this.op(s);
    if (this.db) try { await this.db.doc(`${s}/${x.id}`).set(JSON.parse(JSON.stringify(x))); } catch { x.los = true; this.lokaal(s); }
  }
  async wis(s, id) { this[s] = this[s].filter(y => y.id !== id); this.lokaal(s); this.op(s); if (this.db) try { await this.db.doc(`${s}/${id}`).delete(); } catch { } }
}
