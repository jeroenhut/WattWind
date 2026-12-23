// Indeling voor telefoon en smalle tablet: schermvullend beeld, tabbladen onderin en een paneel dat je omhoog sleept.
// De bestaande onderdelen worden verplaatst, niet dubbel gemaakt; op een breed scherm gaan ze terug.
const $ = id => document.getElementById(id);
const lijn = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICOON = {
  fiets: lijn('<circle cx="5.5" cy="16" r="3.8"/><circle cx="18.5" cy="16" r="3.8"/><path d="M5.5 16 9 9h6.5l3 7M9 9l3 7 3.5-7M5.5 16H12M8 7h2.4M15.5 9l-.6-2.6h2.6"/>'),
  wielen: lijn('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.6"/><path d="M12 6.4v11.2M6.4 12h11.2M8 8l8 8M16 8l-8 8"/>'),
  renner: lijn('<circle cx="12" cy="5" r="2.6"/><path d="M7.5 13.5V12a3 3 0 0 1 3-3h3a3 3 0 0 1 3 3v1.5M9.7 9.5V21M14.3 9.5V21M9.7 15h4.6"/>'),
  houding: lijn('<circle cx="16.6" cy="5" r="2.3"/><path d="M5 13.5c1-4 4-6.3 8.6-6.4M13 7.4l1.5 4.4 4.5.7M5 13.5l5.6 1.4L9.4 21M20.5 10.5v3.4"/>'),
  weer: lijn('<path d="M3 9h11a2.6 2.6 0 1 0-2.4-3.6M3 13h15.5a2.6 2.6 0 1 1-2.4 3.6M3 17h7.5a2 2 0 1 1-1.9 2.7"/>'),
  uitkomst: lijn('<path d="M4 20V4M4 20h16M8.5 16.5v-4M13 16.5v-8M17.5 16.5V6"/>'),
  camera: lijn('<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20v10H4z"/><circle cx="12" cy="13.2" r="3.1"/>'),
  lagen: lijn('<path d="m12 4 8.5 4.5L12 13 3.5 8.5zM3.8 12.4 12 16.8l8.2-4.4M3.8 16.2 12 20.6l8.2-4.4"/>'),
  op: lijn('<path d="m6 14.5 6-6 6 6"/>'), dicht: lijn('<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>'),
};

export class Mobiel {
  // haak: { h, B, S, stage(), paneel, tabs, zetModus, wijzig, opTonen, bediening(n), marge }
  constructor(haak) {
    Object.assign(this, haak); this.aan = false; this.tab = null; this.stand = 'dicht'; const h = this.h, app = $('app'); this.app = app;
    const knop = (k, naam, op) => { const b = h('button', { type: 'button', class: 'rond', 'aria-label': naam, onclick: op }); b.innerHTML = ICOON[k]; return b; };
    this.titel = h('h2', {}); this.groot = knop('op', 'Paneel groter of kleiner', () => this.zet(this.stand === 'vol' ? 'half' : 'vol')); this.herstelplek = h('div', { class: 'herstelplek' });
    this.kop = h('div', { class: 'bladkop' }, h('i', { class: 'greep', 'aria-hidden': 'true' }), this.titel, this.herstelplek, this.groot, knop('dicht', 'Paneel sluiten', () => this.zet('dicht')));
    this.lijf = h('div', { class: 'bladlijf' }); this.blad = h('section', { id: 'blad', 'aria-label': 'Instellingen', inert: true }, this.kop, this.lijf);
    // zwevende knoppen voor camera en beeldlagen, met een klein venster ernaast
    const zweef = (k, naam) => { const b = h('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'beeld', onclick: () => this.beeld(this.open === k ? null : k) }); b.innerHTML = ICOON[k]; b.append(h('span', {}, naam)); b.dataset.k = k; return b; };
    this.zweef = h('div', { id: 'zweef' }, zweef('camera', 'Camera'), zweef('lagen', 'Beeld')); this.hint = h('p', { id: 'hint', role: 'status' }, 'Sleep om te draaien, knijp om te zoomen');
    // derde vak in de vermogensbalk: CdA, opent de uitkomst
    this.cda = h('b', {}, '0,000'); this.cdaKnop = h('button', { type: 'button', id: 'cdaknop', onclick: () => this.kies('uitkomst') }, h('small', {}, 'CdA'), h('span', {}, this.cda, h('em', {}, 'm²')));
    this.vak = { watt: $('watt').closest('.veld'), snel: $('snel').closest('.veld') }; for (const [k, v] of Object.entries(this.vak)) {
      v.append(h('small', { class: 'verschil', 'aria-live': 'polite' }));
      v.addEventListener('click', e => { if (!this.aan || this.S.doel === k || e.target.type === 'range') return; e.preventDefault(); this.kiesDoel(k); this.actief(); });
      const i = $(k); i.addEventListener('focus', () => { if (!this.aan) return; const v = i.value; i.select(); setTimeout(() => { if (i.value === v) i.select(); }, 0); }); i.addEventListener('input', () => { this.breed(); this.actief(); });
    }
    this.sleep(); $('doek').addEventListener('pointerdown', () => { this.beeld(null); this.klaarHint(); });
    addEventListener('keydown', e => { if (!this.aan || e.key !== 'Escape' || $('venster').open) return; if (this.open) this.beeld(null); else if (this.stand !== 'dicht') this.zet('dicht'); });
    this.mm = matchMedia('(max-width:980px)'); this.lig = matchMedia('(max-width:980px) and (max-height:520px) and (orientation:landscape)'); this.mm.addEventListener('change', () => { this.indeling(); this.tabs(); this.paneel(); this.bediening(); }); this.lig.addEventListener('change', () => this.zet(this.stand, true)); this.indeling();
  }
  indeling() {
    const m = this.mm.matches, app = this.app; if (m === this.aan) return; this.aan = m; document.documentElement.classList.toggle('mobiel', m);
    if (m) { this.lijf.append($('paneel'), $('rechts')); this.herstelplek.append($('herstel')); app.append(this.blad, $('tabs')); $('toneel').append(this.zweef, this.hint); $('beeld').append($('legenda')); $('vermogen').append(this.cdaKnop); this.hint.hidden = this.gezien(); this.actief(); this.zet('dicht', true); }
    else { const s = this.stage(); if (s) s.basis = 25; $('links').append($('tabs'), $('paneel'), $('herstel')); app.append($('links'), $('vermogen'), $('rechts')); this.blad.remove(); this.zweef.remove(); this.hint.remove(); this.cdaKnop.remove(); $('toneel').append($('legenda')); this.beeld(null); $('watt').style.width = $('snel').style.width = ''; this.margeWeg(); }
  }
  gezien() { try { return !!localStorage.getItem('wattwind-hint'); } catch { return false; } }
  klaarHint() { if (this.hint.hidden) return; this.hint.classList.add('weg'); setTimeout(() => { this.hint.hidden = true; }, 400); try { localStorage.setItem('wattwind-hint', '1'); } catch { } }

  // ---- tabbladen en paneel
  kies(id) {
    if (this.tab === id && this.stand !== 'dicht') return this.zet('dicht');
    const nieuw = this.tab !== id; this.tab = id; this.beeld(null);
    if (id !== 'uitkomst') { this.B.tab = id; if (id !== 'renner' && this.B.modus !== 'fiets') this.zetModus('fiets'); this.paneel(); }
    this.blad.dataset.toon = id === 'uitkomst' ? 'rechts' : 'paneel'; this.titel.textContent = this.naam(id); if (nieuw) (id === 'uitkomst' ? $('rechts') : $('paneel')).scrollTop = 0;
    if (this.stand === 'dicht') this.zet('half'); else this.tabs(); if (id === 'uitkomst') this.opTonen();
  }
  volgTab() { if (this.aan && this.tab !== 'uitkomst') { this.tab = this.B.tab; this.titel.textContent = this.naam(this.tab); } } // als een andere knop van tabblad wisselt
  hoogte(s) { const a = $('toneel').clientHeight; return s === 'dicht' ? 0 : this.lig.matches ? a : s === 'half' ? Math.round(a < 480 ? a * .54 : Math.max(250, a * .48)) : a - 62; }
  zet(s, direct) {
    this.stand = s; const b = this.blad; b.inert = s === 'dicht'; b.dataset.stand = s; b.classList.toggle('sleept', !!direct); b.style.height = this.hoogte(s) + 'px'; this.groot.setAttribute('aria-expanded', String(s === 'vol')); if (s !== 'dicht') this.klaarHint(); if (s === 'vol') this.beeld(null);
    this.tabs(); this.volg(direct ? 0 : 340); if (direct) requestAnimationFrame(() => b.classList.remove('sleept'));
  }
  volg(ms) { // het 3D-beeld schuift mee zolang het paneel beweegt
    const t0 = performance.now(), f = () => { this.margeZetten(); if (performance.now() - t0 < ms) requestAnimationFrame(f); }; f();
  }
  margeZetten() { const s = this.stage(); if (!s || !this.aan) return; const l = this.lig.matches, r = this.blad.getBoundingClientRect(), a = $('toneel').clientHeight, open = r.height > 4, m = this.B.modus; s.basis = m === 'fiets' ? 19.5 : m === 'rij' ? 25 : 22.5; s.marge = l ? { l: 0, r: open ? r.width : 0, o: 44, b: 0 } : { l: 0, r: m === 'fiets' ? 44 : m === 'rij' ? 60 : 0, o: open ? m === 'fiets' ? 30 : 48 : 62, b: Math.min(r.height, this.hoogte('half')) + (open ? 0 : a * .05) }; if (s.bw > 2) s.kader(); }
  sleep() {
    let y0 = 0, h0 = 0, laatst = [], bezig = false; const k = this.kop;
    k.addEventListener('pointerdown', e => { if (e.target.closest('button') || this.lig.matches) return; bezig = true; y0 = e.clientY; h0 = this.blad.offsetHeight; laatst = [[e.timeStamp, e.clientY]]; k.setPointerCapture(e.pointerId); this.blad.classList.add('sleept'); });
    k.addEventListener('pointermove', e => { if (!bezig) return; laatst.push([e.timeStamp, e.clientY]); if (laatst.length > 5) laatst.shift(); this.blad.style.height = Math.max(0, Math.min(this.hoogte('vol'), h0 + y0 - e.clientY)) + 'px'; this.margeZetten(); });
    const los = e => {
      if (!bezig) return; bezig = false; this.blad.classList.remove('sleept'); void this.blad.offsetHeight; const a = laatst[0], b = laatst.at(-1), v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]), H = this.blad.offsetHeight, P = ['dicht', 'half', 'vol'];
      if (Math.abs(e.clientY - y0) < 6) return this.zet(this.stand === 'vol' ? 'half' : 'vol'); // tik op de kop
      const doel = H - v * 180; this.zet(P.reduce((m, s) => Math.abs(this.hoogte(s) - doel) < Math.abs(this.hoogte(m) - doel) ? s : m));
    };
    k.addEventListener('pointerup', los); k.addEventListener('pointercancel', los);
  }
  naKeuze() { if (this.aan && this.stand === 'vol') { this.zet('half'); setTimeout(() => $('paneel').querySelector('.kaart[aria-checked=true]')?.scrollIntoView({ block: 'center' }), 360); } } // iets gekozen in het grote paneel: laat het resultaat zien

  // ---- camera en lagen
  beeld(k) { this.open = k; const b = $('beeld'); if (k) b.dataset.open = k; else delete b.dataset.open; for (const x of this.zweef.children) x.setAttribute('aria-expanded', String(x.dataset.k === k)); }

  // ---- vermogensbalk
  actief() { for (const [k, v] of Object.entries(this.vak)) v.classList.toggle('actief', this.S.doel === k); }
  breed() { if (!this.aan) return; for (const id of ['watt', 'snel']) { const e = $(id), n = e.value.length || 1, d = /[.,]/.test(e.value) ? .62 : 0; e.style.width = `calc(${Math.max(1, n - d)}ch + 3px)`; } }
  // Onthoudt de uitkomst van voor een wijziging, zodat het verschil even zichtbaar is
  voor(u) { if (!this.aan || !u) return; if (!this.basis) this.basis = { v: u.v, P: u.P, cda: u.cda, doel: this.S.doel }; clearTimeout(this.klok); this.klok = setTimeout(() => { this.basis = null; this.wisVerschil(); }, 5000); }
  stopVerschil() { clearTimeout(this.klok); this.basis = null; this.wisVerschil(); }
  wisVerschil() { for (const v of Object.values(this.vak)) v.querySelector('.verschil').textContent = ''; }
  resultaat(u, teken) {
    if (!this.aan) return; this.cda.textContent = $('cdawaarde').textContent; this.breed(); this.actief(); const b = this.basis; if (!b || b.doel !== this.S.doel) return;
    const opW = b.doel === 'snel', d = opW ? u.P - b.P : (u.v - b.v) * 3.6, e = this.vak[opW ? 'watt' : 'snel'].querySelector('.verschil'); if (Math.abs(d) < (opW ? .5 : .05)) { e.textContent = ''; return; } e.textContent = teken(d, opW ? 0 : 1); e.classList.toggle('beter', opW ? d < 0 : d > 0);
  }
}
