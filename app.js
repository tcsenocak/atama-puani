/* Atama puanı hesaplayıcı — kullanıcılar, durum, hesaplama motorları (Atatürk Üni. / ÜAK) ve arayüz */
(() => {
  'use strict';
  const LS = 'atama-puan-v2', LS1 = 'atama-puan-v1';
  const POS = ['1. isim veya sorumlu yazar', '2. isim', '3. isim', '4. isim ve sonrası'];
  const POS_W = [0.2, 0.1, 0.05, 0];
  const ROL = ['Başlıca yazarım', 'Başlıca yazar başka biri', 'Başlıca yazar belirtilmemiş (eşit paylaşım)'];

  /* ---------- yardımcılar ---------- */
  const $ = (q, el = document) => el.querySelector(q);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtP = x => Number(x).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const uid = () => Math.random().toString(36).slice(2, 10);
  // Arama için: küçük harf, Türkçe karakterler sadeleştirilmiş ("TÜBİTAK" = "tubitak")
  const fold = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  function p2(n) { return String(n).padStart(2, '0'); }
  const fsize = b => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  const capFirst = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  const ptsLabel = it => Array.isArray(it.p) ? it.p.map(fmtP).join(' / ') : fmtP(it.p);
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };

  /* ---------- kullanıcılar ve durum ----------
     Depo: { v:2, active, users:[{ id, name, panel:'ata'|'uak', ata:{…}, uak:{…} }] }
     Her kullanıcının Atatürk Üniversitesi ve ÜAK panelleri ayrı kayıt listesi tutar. */
  const ORTAK = ['phdDate', 'docDate', 'docYear', 'surname', 'orcid', 'oaKey', 'lang', 'scholar', 'avesis']; // iki panelde ortak kişisel bilgiler
  const ONAY_SURUM = 1; // KVKK aydınlatma ve sorumluluk reddi metninin sürümü
  const blankPanel = panel => ({
    view: 'ozet', entries: [], skip: {}, skipSec: {}, hideSkip: false,
    settings: Object.assign({ alan: 'muh', phdDate: '', docDate: '', docYear: '', surname: '', orcid: '', oaKey: '', lang: '', scholar: '', avesis: '' },
      panel === 'uak' ? { bilimAlani: '', donem: '', dosyaOnay: false } : { kadro: 'prof', uakBelge: false, abroad: false, langRoute: '', sonAtama: '' }),
  });
  function fixPanel(s, panel) {
    const b = blankPanel(panel);
    if (!s || !Array.isArray(s.entries)) return b;
    for (const e of s.entries) { // eski kayıt biçiminden geçiş
      if (e.dt === undefined) { e.dt = e.y ? `${e.y}-${p2(num(e.m) || 1)}-01` : ''; e.dp = e.y ? (num(e.m) ? 'm' : 'y') : 'd'; }
      if (e.up) { e.use = 'proje'; delete e.up; }
    }
    if (s.settings && s.settings.langAlt && !s.settings.langRoute) s.settings.langRoute = 'yurtdisi';
    const o = Object.assign(b, s, { settings: Object.assign(b.settings, s.settings || {}) });
    o.skip = o.skip || {}; o.skipSec = o.skipSec || {};
    delete o.files; delete o.v;
    return o;
  }
  const newUser = name => ({ id: uid(), name, panel: 'ata', ata: blankPanel('ata'), uak: blankPanel('uak') });
  function fixUser(u) {
    u.id = u.id || uid(); u.name = String(u.name || 'Kullanıcı'); u.panel = u.panel === 'uak' ? 'uak' : 'ata';
    u.ata = fixPanel(u.ata, 'ata'); u.uak = fixPanel(u.uak, 'uak');
    // Ortak bilgilerden biri yalnızca bir panelde doluysa ötekine de yazılır
    ORTAK.forEach(k => { const a = u.ata.settings, b = u.uak.settings; if (!a[k] && b[k]) a[k] = b[k]; else if (!b[k] && a[k]) b[k] = a[k]; });
    // ÜAK doçentlik paneli yalnızca doçent adayları içindir; profesör adayı zaten doçenttir
    if (u.ata.settings.kadro !== 'doc') u.panel = 'ata';
    return u;
  }
  function loadStore() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem(LS)); } catch (e) { /* bozuk kayıt */ }
    if (st && Array.isArray(st.users)) {
      st.users.forEach(fixUser);
      if (!st.users.some(u => u.id === st.active)) st.active = st.users.length ? st.users[0].id : '';
      return st;
    }
    st = { v: 2, active: '', users: [] };
    try { // tek kullanıcılı eski sürümün verisi ilk kullanıcıya aktarılır
      const old = JSON.parse(localStorage.getItem(LS1));
      if (old && Array.isArray(old.entries) && (old.entries.length || (old.settings && (old.settings.docDate || old.settings.lang)))) {
        const u = newUser('Kullanıcı 1'); u.ata = fixPanel(old, 'ata'); st.users.push(u); st.active = u.id;
      }
    } catch (e) { /* yok say */ }
    return st;
  }
  /* ---------- ortak yayınlar ----------
     Makale, bildiri, kitap ve patent bir kez girilir; aynı kayıt (aynı kimlikle) öteki panelde de tutulur ve
     her panel kendi ölçütüyle puanlar. Ortak alanlar: başlık, dergi, DOI, tarih, kişi sayısı. Tür karşılığı
     aşağıdaki tablolardan türetilir; kullanıcı bir panelde türü elle değiştirirse (tm) o panelde öyle kalır. */
  const ORTAK_ALAN = ['d', 'j', 'doi', 'dt', 'dp', 'n'];
  const pat = e => [e.v ? '10.b' : '10.a'];
  const A2U = {
    'A.0': '1.0', 'A.1': '1.a1', 'A.2': '1.a2', 'A.3': '1.a3', 'A.4': '1.a4', 'A.2s': '1.c', 'A.3s': '1.c', 'A.4s': '1.c', 'A.5': '1.e', 'A.6': '1.c',
    'A.7': '2.a', 'A.8': '1.d', 'A.9': '2.b', 'A.10': '1.e', 'A.11': '1.e', 'A.12': '2.c', 'A.13': '2.c',
    'C.1': '8.b', 'C.2': '8.b', 'C.3': '8.b', 'C.4': '8.b',
    'D.1': '4.c', 'D.3': '4.c', 'D.5': '4.c', 'D.7': '4.c', 'D.2': '4.d', 'D.4': '4.d', 'D.6': '4.d', 'D.8': '4.d',
    E1: pat, E3: pat, E4: '10.c', E2: '10.d',
  };
  const U2A = {
    '1.0': 'A.0', '1.a1': 'A.1', '1.a2': 'A.2', '1.a3': 'A.3', '1.a4': 'A.4', '1.b': 'A.2', '1.c': 'A.6', '1.d': 'A.8', '1.e': 'A.10', '1.f': 'A.5',
    '2.a': 'A.7', '2.b': 'A.9', '2.c': 'A.13', '3.a': 'A.0', '3.b': 'A.6', '3.c': 'A.8', '3.d': 'A.7',
    '8.a': 'C.1', '8.b': 'C.1', '3.ı': 'C.1', '3.i': 'C.1',
    '4.a': 'D.1', '4.b': 'D.2', '4.c': 'D.3', '4.d': 'D.4', '3.e': 'D.1', '3.f': 'D.2', '3.g': 'D.3', '3.h': 'D.4',
    '10.a': ['E1', 0], '10.b': ['E1', 1], '10.c': ['E4', 1], '10.d': ['E2', 1],
  };
  // Karşılığı birebir olan türler; diğerlerinde öteki panelde "türü kontrol edin" uyarısı gösterilir
  const KESIN = new Set(['A.0', 'A.1', 'A.3', 'A.4', 'A.7', 'A.9', '1.0', '1.a1', '1.a2', '1.a3', '1.a4', '2.a', '2.b']);
  const karsilik = (e, from) => {
    const m = (from === 'ata' ? A2U : U2A)[e.c];
    return !m ? null : typeof m === 'function' ? m(e) : Array.isArray(m) ? m : [m];
  };
  const tek = e => Math.round(num(e.n) || 1) <= 1;
  // from panelindeki ortak türden kayıtları öteki panele yansıtır. sil=false: yalnızca eksikleri oluşturur.
  function esitle(u, from, sil) {
    const to = from === 'ata' ? 'uak' : 'ata', S = u[from].entries, D = u[to].entries;
    const byId = new Map(D.map(x => [x.id, x])), canli = new Set();
    for (const e of S) {
      const m = karsilik(e, from); if (!m) continue;
      canli.add(e.id);
      let x = byId.get(e.id);
      if (!x && !e.lk) { // eski sürümde iki panele ayrı ayrı girilmiş aynı yayın: DOI ya da başlıkla eşleştir
        const t = fold(e.d);
        x = D.find(y => !y.lk && !byId.has(e.id) && karsilik(y, to) && ((e.doi && y.doi && e.doi.toLowerCase() === y.doi.toLowerCase()) || (t && t === fold(y.d))));
        if (x) { x.id = e.id; x.lk = true; x.tm = true; byId.set(e.id, x); }
      }
      const yeni = !x;
      if (yeni) {
        if (!sil && e.lk) continue; // öteki panelde bilerek silinmiş
        x = { id: e.id, c: m[0], use: '', q: 1, v: 0, s: 0, x: '', o: {}, pos: 1, mep: '', au: true };
        if (to === 'ata') {
          x.pr = e.pr !== undefined ? e.pr : tek(e) || (e.rol || 0) === 0;
          x.pos = e.pos !== undefined ? e.pos : x.pr ? 1 : 4;
          x.oa = !!e.oa; x.intl = !!e.intl;
          if (e.pos === undefined && !tek(e)) x.unk = true;
        }
        if (e.idx !== undefined) x.idx = e.idx;
        D.push(x); byId.set(x.id, x);
      } else if (!sil) continue;
      e.lk = x.lk = true;
      ORTAK_ALAN.forEach(k => { if (e[k] !== undefined) x[k] = e[k]; });
      if (!x.tm) { x.c = m[0]; if (m[1] !== undefined) x.v = m[1]; }
      // başlıca yazarlık: öteki panelde elle değiştirilmediyse buradaki beyandan türetilir
      if (to === 'uak' && !x.rm) x.rol = tek(e) ? 0 : e.pr && !(u.uak.settings.alan !== 'sag' && e.idx !== undefined) ? 0 : 1;
      // (ters yönde türetilmez: Tablo 9'da başlıca yazar tanımı daha dardır, Atatürk Üni. beyanını bozmamalı)
    }
    if (sil) u[to].entries = D.filter(x => !x.lk || canli.has(x.id));
  }
  const store = loadStore();
  const USER = store.users.find(u => u.id === store.active) || null;
  const PANEL = USER ? USER.panel : 'ata';
  let state = USER ? USER[PANEL] : blankPanel('ata');
  if (!USER) state.view = 'kisi';
  const OTEKI = PANEL === 'ata' ? 'uak' : 'ata';
  const ADAY = !!USER && USER.ata.settings.kadro === 'doc'; // doçent adayı: ÜAK paneli açık
  const ONAYLI = !USER || (USER.onay && USER.onay.v === ONAY_SURUM);
  if (USER) { esitle(USER, OTEKI, false); esitle(USER, PANEL, true); }
  const save = () => {
    if (USER) esitle(USER, PANEL, true);
    if (USER) { const o = USER[PANEL === 'ata' ? 'uak' : 'ata'].settings; ORTAK.forEach(k => { o[k] = state.settings[k]; }); }
    localStorage.setItem(LS, JSON.stringify(store));
  };
  // Kullanıcı, panel, kadro ya da alan değişince ölçüt seti değişir; sayfa yeniden yüklenir.
  const reload = () => { localStorage.setItem(LS, JSON.stringify(store)); location.reload(); };

  const K = (PANEL === 'uak' ? window.KRITER_UAK : window.KRITER_ATA)(state.settings), H = K.hedef, UAK = K.mode === 'uak';
  const ITEM = {}, SEC = {};
  K.sections.forEach(s => { SEC[s.id] = s; s.items.forEach(i => { ITEM[i.c] = i; }); });
  const GROUPS = [...new Set(K.sections.map(s => s.group))];
  const REF = K.ref.ad; // puanlamada esas alınan unvan: 'doçentlik' ya da 'doktora'
  // ÜAK tablolarında yuvarlama kuralı yok: iki ondalık tutulur. Atatürk Üni. Madde 5/g: bir ondalık.
  const r1 = UAK ? x => Math.round(x * 100 + 1e-7) / 100 : x => Math.round(x * 10 + 1e-7) / 10;
  const fmt = x => r1(x).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: UAK ? 2 : 1 });
  const byId = id => state.entries.find(e => e.id === id);
  // dp = tarihin kesinliği: 'd' gün, 'm' ay, 'y' yalnızca yıl
  function tarih(dt, dp) {
    if (!dt) return '';
    const [y, m, d] = dt.split('-');
    return dp === 'y' ? y : dp === 'm' ? `${AYLAR[+m - 1]} ${y}` : `${d}.${m}.${y}`;
  }
  // Esas alınan unvan tarihi: profesörlükte doçentlik, doçentlikte doktora (eski kayıtlarda yalnızca yıl olabilir)
  function doc() {
    const s = state.settings, m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s[K.ref.key] || '');
    if (m) return { y: +m[1], m: +m[2], d: +m[3], tx: `${m[3]}.${m[2]}.${m[1]}` };
    const y = K.ref.key === 'docDate' ? num(s.docYear) : 0;
    return y ? { y, m: 0, d: 0, tx: String(y) } : null;
  }
  // 2547 sayılı Kanun md. 26: doçent unvanını aldıktan sonra en az beş yıl çalışmış olmak
  function bekleme() {
    const D = doc(); if (UAK || K.docent || K.yeniden || !D || !D.m) return null;
    const start = new Date(D.y, D.m - 1, D.d), end = new Date(D.y + 5, D.m - 1, D.d), now = new Date(); now.setHours(0, 0, 0, 0);
    const done = now >= end; let y = 0, m = 0, d = 0;
    if (!done) {
      y = end.getFullYear() - now.getFullYear(); m = end.getMonth() - now.getMonth(); d = end.getDate() - now.getDate();
      if (d < 0) { m--; d += new Date(end.getFullYear(), end.getMonth(), 0).getDate(); }
      if (m < 0) { y--; m += 12; }
    }
    const left = [y && `${y} yıl`, m && `${m} ay`, d && `${d} gün`].filter(Boolean).join(' ');
    return { done, left, pct: clamp((now - start) / (end - start), 0, 1), tx: `${p2(end.getDate())}.${p2(end.getMonth() + 1)}.${end.getFullYear()}` };
  }
  // -1: esas alınan unvan tarihinden önce · 1: sonrası · 2: aynı yıl/ay, ay ya da gün bilinmiyor · 0: karşılaştırılamıyor
  function when(dt, dp) {
    const D = doc();
    if (!D || !dt) return 0;
    const [y, m, d] = dt.split('-').map(Number);
    if (y !== D.y) return y < D.y ? -1 : 1;
    if (!D.m) return 1;
    if (dp === 'y') return 2;
    if (m !== D.m) return m < D.m ? -1 : 1;
    if (dp === 'm') return 2;
    return d < D.d ? -1 : 1;
  }

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 3200);
  }

  /* ---------- hesaplama ---------- */
  const isPr = e => Math.round(num(e.n) || 1) <= 1 || (e.rol || 0) === 0; // ÜAK: başlıca yazar
  // ÜAK: yazar paylaşımı tablo başındaki kurala göre; doktora öncesi çalışma elenmez, yalnızca "sonrası" şartlarına sayılmaz
  function calcEntryU(e) {
    const it = ITEM[e.c];
    if (!it) return { pts: 0, base: 0, share: 0, b: {}, n: 1, out: false };
    let base = Array.isArray(it.p) ? it.p[clamp(e.v || 0, 0, it.p.length - 1)] : it.p;
    (it.opts || []).forEach(([k, , o]) => { if (e.o && e.o[k] && o.mul) base *= o.mul; });
    if (!it.share) base *= Math.max(0, num(e.q ?? 1));
    const n = Math.max(1, Math.round(num(e.n) || 1)), rol = e.rol || 0;
    let w = 1;
    if (it.share === 'art' && n > 1) w = n === 2 ? (rol === 0 ? 0.8 : 0.5) : rol === 0 ? 0.5 : rol === 2 ? 1 / n : 0.5 / (n - 1);
    else if (it.share && n > 1) w = 1 / n;
    const wn = when(e.dt, e.dp);
    return { pts: r1(base * w), base, share: base * w, w, b: {}, n, out: false, pre: wn === -1, amb: wn === 2, dil: false };
  }
  function calcEntry(e) {
    if (UAK) return calcEntryU(e);
    const it = ITEM[e.c];
    if (!it) return { pts: 0, base: 0, share: 0, b: {}, n: 1, out: false };
    let base = Array.isArray(it.p) ? it.p[clamp(e.v || 0, 0, it.p.length - 1)] : it.p;
    if (it.sel) base += (it.sel[e.s || 0] || it.sel[0])[1];
    if (it.ext) base += Math.max(0, num(e.x)) * it.ext[1];
    (it.opts || []).forEach(([k, , o]) => {
      if (e.o && e.o[k]) { if (o.add) base += o.add; if (o.mul) base *= o.mul; }
    });
    if (!it.share) base *= Math.max(0, num(e.q ?? 1)); // adet / saat / yıl çarpanı
    const n =Math.max(1, Math.round(num(e.n) || 1));
    let share = base;
    // Madde 5/b, Tablo 1: (1,4 × Puan) / Yazar Sayısı + Puan × (0,20 | 0,10 | 0,05 | 0)
    if (it.share && n > 1) share = 1.4 * base / n + base * POS_W[clamp(e.pos || 1, 1, 4) - 1];
    const b = {};
    if (it.sci && share > 0) {
      if (e.intl) b.intl = clamp(share * 0.3, 3, 6);          // Madde 5/d
      if (e.oa) b.oa = clamp(share * 0.3, 3, 6);              // Madde 5/e
      const m = num(e.mep);
      if (m >= 1) b.mep = clamp(share * m / 10, 3, 20);       // Madde 5/f
    }
    const pts = r1(share + (b.intl || 0) + (b.oa || 0) + (b.mep || 0)); // Madde 5/g
    const w = when(e.dt, e.dp);
    return { pts, base, share, b, n, out: w === -1, amb: w === 2, dil: e.use === 'dil' && canDil(it) };
  }

  // Madde 6/b: yabancı dil ek şartına sayılabilen çalışmalar (ii SCI makale, iv tescil, v fon getiren projede yürütücülük)
  const ROUTES = [
    ['yayin', 'Yayınla — SCIE/SSCI/AHCI makalelerden 30 puan'],
    ['tescil', 'Tescille — patent / faydalı model / tasarımdan 20 puan'],
    ['proje', 'Projeyle — fon getiren projede en az 3 ay yürütücülük'],
    ['yurtdisi', 'Yurt dışı araştırmayla — bir üniversitede en az 89 gün Ar-Ge'],
  ];
  // Seçilen yol; puan 70 ve üzeriyse ek şart gerekmez
  const dilRoute = () => (num(state.settings.lang) >= 70 ? '' : state.settings.langRoute || '');
  const canDil = it => { const r = dilRoute(); return !!((r === 'yayin' && it.sci) || (r === 'tescil' && it.reg) || (r === 'proje' && it.pi && !it.bap)); };

  // Eksikler ve bilgilendirmeler; sec = ilgili bölüm ('ozet' genel), lvl = 'no' eksik | 'info' bilgi
  function todos(A) {
    if (UAK) return todosU(A);
    const R = A.R, st = state.settings, lang = num(st.lang), L = [], D = doc(), W = bekleme(), r = dilRoute();
    const add = (sec, lvl, t) => L.push({ sec, lvl, t });
    if (K.yeniden) { /* son atama tarihi isteğe bağlıdır */ }
    else if (!D || !D.m) add('ozet', 'no', K.docent ? 'Doktora unvan tarihinizi girin. Doçent kadrosunda doktora mezuniyet tarihinden sonraki faaliyetler puanlanır.' : 'Doçentlik unvan tarihinizi girin. Eski faaliyetlerin elenmesi ve 5 yıllık bekleme süresi bu tarihe göre hesaplanır.');
    else if (W && !W.done) add('ozet', 'no', `Bekleme süresi dolmadı: doçentlikten sonraki 5 yıl ${W.tx} tarihinde doluyor (kalan ${W.left}).`);
    if (K.docent && !st.uakBelge) add('ozet', 'no', 'Doçent kadrosuna atanmak için ÜAK doçentlik belgesi gerekir. Belgeniz varsa “Başvuru bilgileri”nde işaretleyin; ÜAK şartlarını soldaki “ÜAK Doçentlik” panelinden hesaplayabilirsiniz.');
    if (K.yeniden) { /* yeniden atamada yabancı dil şartı ayrıca hesaba katılmaz */ }
    else if (!st.lang) add('ozet', 'no', 'Yabancı dil puanınızı girin (en az 70; ek şartla 65).');
    else if (lang < 65) add('ozet', 'no', `Yabancı dil puanınız (${fmtP(lang)}) 65’in altında; ek şartla bile yeterli değil.`);
    else if (lang < 70) {
      if (!r) add('ozet', 'no', 'Yabancı dil puanınız 65–69 arasında: ek şartı yayınla mı, tescille mi, proje yürütücülüğüyle mi yoksa yurt dışı araştırmayla mı sağlayacağınızı “Başvuru bilgileri”nden seçin.');
      else if (r === 'yayin' && R.dilArt < 30) add('A', 'no', `Yabancı dil ek şartı (yayın): SCIE/SSCI/AHCI makalelerinizden 30 puanlık kısmı “Ek şartta kullan → Yabancı dil şartında” olarak işaretleyin. Şu an ${fmt(R.dilArt)} / 30. Bu makaleler başka yerde puanlanmaz.`);
      else if (r === 'tescil' && R.dilPat < 20) add('E', 'no', `Yabancı dil ek şartı (tescil): tescilli patent / faydalı model / tasarımlarınızdan 20 puanlık kısmı “Ek şartta kullan → Yabancı dil şartında” olarak işaretleyin. Şu an ${fmt(R.dilPat)} / 20.`);
      else if (r === 'proje' && !R.dilPI) add('B', 'no', 'Yabancı dil ek şartı (proje): üniversiteye fon getiren (TÜBİTAK, bakanlık, uluslararası vb.) ve en az 3 ay yürütücüsü olduğunuz bir projede “Ek şartta kullan → Yabancı dil şartında” seçin. BAP projeleri sayılmaz.');
      else if (r === 'yurtdisi') add('ozet', 'info', 'Yabancı dil ek şartını yurt dışı araştırmayla (en az 89 gün, konferans hariç) sağladığınızı beyan ettiniz; belgesini başvuru dosyasına ekleyin.');
    }
    if (A.total < H.toplam) add('ozet', 'no', `Toplam puan için ${fmt(H.toplam - A.total)} puan daha gerekiyor (en az ${H.toplam}).`);
    if (R.unset) add('A', 'no', `${R.unset} makalenin endeks ve çeyreği seçilmedi; puanı 0 sayılıyor.`);
    if (K.yeniden) {
      const ab = st.abroad;
      if (!R.yMak && !(ab && R.yPro)) add('A', 'no', `Makale şartı: en az ${H.sciAdet} SCIE/SSCI/AHCI tam metin araştırma makalesi veya derleme gerekir (şu an ${R.nSci}); ya da en az bir makaleyle birlikte dış kaynaklı (BAP hariç) Ar-Ge projesi görevi ve patent / faydalı model / tasarımdan toplam ${H.ekPuan} puan (şu an ${fmt(R.ek)}).`);
      if (!R.yPro && !(ab && R.yMak)) add('B', 'no', `Proje şartı: bir Ar-Ge projesinde görev almış olmak gerekir (şu an ${R.nArge}); ya da makale şartına ek SCIE/SSCI/AHCI makaleler ve patent / faydalı model / tasarımdan toplam ${H.ekPuan} puan (şu an ${fmt(R.sciEk)}).`);
    } else {
    if (R.makale < H.makale) add('A', 'no', `Makale şartı için ${fmt(H.makale - R.makale)} puan daha gerekiyor (A bölümünden en az ${H.makale}).`);
    if (R.sci < H.sci) add('A', 'no', `SCIE/SSCI/AHCI araştırma makalesi veya derlemelerden ${fmt(H.sci - R.sci)} puan daha gerekiyor (en az ${H.sci}).`);
    if (!R.primary) add('A', 'no', 'Başlıca yazar olduğunuz en az bir SCIE/SSCI/AHCI makalesi zorunlu (tek yazar, ilk yazar veya danışmanlığını yaptığınız öğrenciyle). İlgili makalede “Başlıca yazarım” kutusunu işaretleyin.');
    if (!R.hasPI) add('B', 'no', 'Proje şartı için en az bir Ar-Ge projesinde yürütücülük zorunlu; patent ve Q1/Q2 makaleler ancak bundan sonra proje şartına sayılır.');
    if (R.proj < R.projNeed) add('B', 'no', `Proje şartı için ${fmt(R.projNeed - R.proj)} puan daha gerekiyor (en az ${R.projNeed}).` +
      (R.hasPI && R.q12Free > 0 ? ' Q1/Q2 makalelerinizde “Ek şartta kullan → Proje şartında” seçerek tamamlayabilirsiniz.' : ''));
    }
    if (!K.yeniden && R.bap > H.bapMax) add('B', 'info', `BAP yürütücülüğünden proje şartına en fazla ${H.bapMax} puan sayılır; ${fmt(R.bap)} puanın kalanı yalnızca toplam puana girer.`);
    for (const s of K.sections) if (s.cap && A.sec[s.id].capped) add(s.id, 'info', `${s.title} bölümünden en fazla ${s.cap} puan sayılır; ham puanınız ${fmt(A.sec[s.id].raw)}.`);
    if (R.out) add('ozet', 'info', `${R.out} faaliyet ${REF} tarihinden (${D.tx}) önce olduğu için hesaba katılmadı.`);
    const amb = state.entries.filter(e => calcEntry(e).amb).length;
    if (amb) add('ozet', 'info', `${amb} faaliyetin tarihi ${REF} tarihinizle aynı ay ya da yıla düşüyor ve günü bilinmiyor; puana katıldı, tam tarihini takvimden seçin.`);
    if (R.dilN) add('ozet', 'info', `${R.dilN} çalışma yabancı dil ek şartında kullanıldığı için puanlamaya katılmadı (Madde 6/b).`);
    return L;
  }
  function todoHTML(list, link) {
    return '<div class="todos">' + list.map(t => `<div class="todo ${t.lvl}"><span class="mark">${t.lvl === 'no' ? '!' : 'i'}</span><span class="tt">${esc(t.t)}</span>` +
      (link && SEC[t.sec] ? `<button class="btn sm" data-view="${t.sec}">${t.sec} · ${esc(SEC[t.sec].title)} →</button>` : '') + '</div>').join('') + '</div>';
  }

  function calcAll() {
    if (UAK) return calcAllU();
    const sec = {};
    K.sections.forEach(s => { sec[s.id] = { raw: 0, pts: 0, count: 0, capped: false, items: {} }; });
    const R = { makale: 0, sci: 0, primary: false, pi: 0, bap: 0, hasPI: false, exArt: 0, exPat: 0, out: 0, unset: 0, q12Free: 0, dilArt: 0, dilPat: 0, dilPI: false, dilN: 0, sciL: [], nArge: 0, dis: 0, pat: 0 };
    for (const e of state.entries) {
      const it = ITEM[e.c]; if (!it) continue;
      const c = calcEntry(e), S = sec[it.sec];
      S.count++;
      if (c.out) { R.out++; continue; }
      if (c.dil) { // yabancı dil ek şartında kullanılan çalışma başka hiçbir yerde puanlanmaz
        R.dilN++; if (it.sci) R.dilArt += c.pts; if (it.reg) R.dilPat += c.pts; if (it.pi) R.dilPI = true;
        continue;
      }
      if (it.c === 'A.0') R.unset++;
      S.items[it.c] = (S.items[it.c] || 0) + c.pts;
      if (it.sec === 'A') {
        if (it.sci && c.pts > 0) R.sciL.push(c.pts);
        if (e.use === 'proje' && it.q12 && !K.yeniden) R.exArt += c.pts;
        else { R.makale += c.pts; if (it.sci) R.sci += c.pts; if (it.q12) R.q12Free += c.pts; }
        if (it.sci && e.pr) R.primary = true;
      }
      if (it.pi) { R.hasPI = true; if (it.bap) R.bap += c.pts; else R.pi += c.pts; }
      if (it.reg) R.exPat += c.pts;
      // yeniden atama şartları: B.1–B.25 Ar-Ge projeleri (B.1–B.23 dış kaynaklı), E1–E9 tescil ve başvurular
      const bn = /^B\.(\d+)$/.exec(it.c);
      if (bn && +bn[1] <= 25) { R.nArge++; if (+bn[1] <= 23) R.dis += c.pts; }
      if (/^E[1-9]$/.test(it.c)) R.pat += c.pts;
    }
    R.nSci = R.sciL.length; R.sciL.sort((a, b) => a - b);
    R.ek = r1(R.dis + R.pat);
    R.sciEk = r1(R.sciL.slice(2).reduce((a, b) => a + b, 0) + R.pat); // makale şartına sayılan iki makalenin dışındakiler
    R.yMak = R.nSci >= 2 || (R.nSci >= 1 && R.ek >= 10);
    R.yPro = R.nArge >= 1 || R.sciEk >= 10;
    let total = 0;
    for (const s of K.sections) {
      const S = sec[s.id]; let sum = 0;
      for (const [code, v] of Object.entries(S.items)) {
        const cap = ITEM[code].cap; S.raw += v;
        if (cap && v > cap) { sum += cap; S.capped = true; } else sum += v;
      }
      if (s.cap && sum > s.cap) { sum = s.cap; S.capped = true; }
      S.pts = r1(sum); S.raw = r1(S.raw); total += S.pts;
    }
    R.makale = r1(R.makale); R.sci = r1(R.sci);
    R.projNeed = state.settings.abroad ? H.projeYurtDisi : H.proje;
    R.piPts = r1(R.pi + Math.min(H.bapMax, R.bap));
    R.extra = R.hasPI ? r1(R.exArt + R.exPat) : 0;
    R.proj = r1(R.piPts + R.extra);
    return { sec, total: r1(total), R };
  }

  function requirements(A) {
    if (UAK) return requirementsU(A);
    const R = A.R, st = state.settings, lang = num(st.lang);
    const rt = dilRoute();
    const dilEk = rt === 'yurtdisi' || (rt === 'yayin' && R.dilArt >= 30) || (rt === 'tescil' && R.dilPat >= 20) || (rt === 'proje' && R.dilPI);
    const projD = `Yürütücülük ${fmt(R.piPts)}` + (R.bap > H.bapMax ? ` (BAP tavanı ${H.bapMax})` : '') +
      (R.hasPI ? ` + Q1/Q2 makale ve tescil ${fmt(R.extra)}` : '');
    const W = bekleme();
    if (K.yeniden) {
      const ab = st.abroad;
      return [
        { k: 'toplam', t: 'Toplam puan', have: A.total, need: H.toplam, d: 'Tüm bölümlerin toplamı' },
        { k: 'makale', t: 'Makale çalışması', bool: R.yMak || (!!ab && R.yPro), d: `SCIE/SSCI/AHCI makale: ${R.nSci} (en az ${H.sciAdet}; ya da 1 makale + dış kaynaklı proje / patentten ${H.ekPuan} puan, şu an ${fmt(R.ek)})` + (ab && !R.yMak && R.yPro ? ' — yurt dışı araştırma şartıyla proje şartı yeterli sayıldı' : '') },
        { k: 'proje', t: 'Proje çalışması', bool: R.yPro || (!!ab && R.yMak), d: `Görev alınan Ar-Ge projesi: ${R.nArge} (en az 1; ya da ek SCI makale / patentten ${H.ekPuan} puan, şu an ${fmt(R.sciEk)})` + (ab && !R.yPro && R.yMak ? ' — yurt dışı araştırma şartıyla makale şartı yeterli sayıldı' : '') },
      ];
    }
    return [
      K.docent ? { k: 'uak', t: 'ÜAK doçentlik belgesi', bool: !!st.uakBelge, d: 'Doçent kadrosuna atama için ÜAK doçentlik belgesi gerekir' } : {
        k: 'sure', t: 'Bekleme süresi (5 yıl)', bool: !!W && W.done, na: !W, sure: W,
        d: W ? `Doçentlikten sonraki 5 yıl ${W.tx} tarihinde ${W.done ? 'doldu' : 'doluyor'}` : 'Doçentlik tarihinizi girin; profesörlük için doçentlikten sonra en az 5 yıl gerekir',
      },
      { k: 'toplam', t: 'Toplam puan', have: A.total, need: H.toplam, d: 'Tüm bölümlerin toplamı' },
      { k: 'makale', t: 'Makale çalışması', have: R.makale, need: H.makale, d: 'A bölümündeki makaleler' },
      { k: 'sci', t: 'SCIE / SSCI / AHCI makale', have: R.sci, need: H.sci, d: 'Tam metin araştırma makalesi veya derleme (A.1–A.4)' },
      { k: 'proje', t: 'Proje çalışması', have: R.proj, need: R.projNeed, d: projD },
      { k: 'primary', t: 'Başlıca yazar', bool: R.primary, d: 'SCIE/SSCI/AHCI dergide başlıca yazar olduğunuz en az bir makale' },
      { k: 'pi', t: 'Ar-Ge projesi yürütücülüğü', bool: R.hasPI, d: 'Ulusal veya uluslararası en az bir Ar-Ge projesinde yürütücü' },
      {
        k: 'dil', t: 'Yabancı dil', bool: lang >= 70 || (lang >= 65 && dilEk), na: !st.lang,
        d: !st.lang ? 'Puan girilmedi (en az 70; ek şartla 65)' : `Puan: ${fmtP(lang)}` + (lang < 70 && lang >= 65 ? (dilEk ? ' — ek şartla yeterli' :
          !rt ? ' — ek şart yolu seçilmedi' : rt === 'yayin' ? ` — ek şart: makale ${fmt(R.dilArt)}/30` : rt === 'tescil' ? ` — ek şart: tescil ${fmt(R.dilPat)}/20` : ' — ek şart: yürütücülük işaretlenmedi') : lang < 65 ? ' — yetersiz' : ''),
      },
    ];
  }
  const reqOk = r => r.bool !== undefined ? r.bool : r.have >= r.need;

  /* ---------- ÜAK doçentlik motoru ---------- */
  const BASLICA = !UAK ? '' : K.sag
    ? 'Başlıca yazar (Tablo 10): tek yazarlı makale; makalede ilk sırada yer alan yazar; danışmanlığını yaptığınız lisansüstü öğrenci(ler)le yazılmış makale (ikinci danışman sayılmaz).'
    : 'Başlıca yazar (Tablo 9): tek yazarlı makale ya da danışmanlığını yaptığınız lisansüstü öğrenci(ler)le yazılmış makale (ikinci danışman sayılmaz). İlk isim olmak tek başına başlıca yazar yapmaz.';
  function calcAllU() {
    const sec = {};
    K.sections.forEach(s => { sec[s.id] = { raw: 0, pts: 0, post: 0, count: 0, capped: false, items: {}, itemsPost: {} }; });
    const R = { pre: 0, unset: 0, a1pr: 0, q13pr: false, n2: 0, n2a: 0, n2pr: 0, tez: 0, out: 0, dilN: 0 };
    for (const e of state.entries) {
      const it = ITEM[e.c]; if (!it) continue;
      const c = calcEntryU(e), S = sec[it.sec];
      S.count++;
      if (it.c === K.imp.unset) { R.unset++; continue; }
      S.items[it.c] = (S.items[it.c] || 0) + c.pts;
      if (c.pre) R.pre++;
      else {
        S.itemsPost[it.c] = (S.itemsPost[it.c] || 0) + c.pts;
        if (it.a1 && isPr(e)) { R.a1pr++; if (it.q13) R.q13pr = true; }
        if (it.sec === '2' && c.pts > 0) { R.n2++; if (it.tr) R.n2a++; if (isPr(e)) R.n2pr++; }
      }
      if (it.th && c.pts > 0) R.tez++;
    }
    // madde tavanı, bent grubu tavanı (ör. 4/c+d en fazla 5) ve bölüm tavanı
    const sum = (s, items) => {
      let t = 0, capped = false; const used = new Set();
      for (const g of s.sub || []) {
        let v = 0; g.codes.forEach(k => { v += items[k] || 0; used.add(k); });
        if (v > g.cap) { v = g.cap; capped = true; } t += v;
      }
      for (const [code, v] of Object.entries(items)) {
        if (used.has(code)) continue;
        const cap = ITEM[code].cap; if (cap && v > cap) { t += cap; capped = true; } else t += v;
      }
      if (s.cap && t > s.cap) { t = s.cap; capped = true; }
      return [r1(t), capped];
    };
    let total = 0, post = 0;
    for (const s of K.sections) {
      const S = sec[s.id];
      S.raw = r1(Object.values(S.items).reduce((a, b) => a + b, 0));
      [S.pts, S.capped] = sum(s, S.items); S.post = sum(s, S.itemsPost)[0];
      total += S.pts; if (s.id !== '3') post += S.post; // 3. madde "unvan sonrası 90 puan" hesabına girmez
    }
    Object.assign(R, { m1: sec['1'].post, tr: r1(sec['2'].itemsPost['2.a'] || 0), atif: sec['5'].post, top: sec['8'].post, egt: sec['9'].pts });
    R.ulusal = K.sag ? R.n2 >= 3 && R.n2a >= 2 && R.n2pr >= 2 : R.tr >= H.tr;
    R.baslica = K.sag ? R.a1pr >= 3 : R.q13pr;
    return { sec, total: r1(total), post: r1(post), R };
  }
  function requirementsU(A) {
    const R = A.R, U = capFirst(REF), D = doc(), lang = state.settings.lang;
    return [
      { k: 'dr', t: `${U} unvanı`, bool: !!D, na: !D, d: D ? `Unvan tarihi ${D.tx}. Lisans diplomasından sonra doktora ya da uzmanlık unvanı (2547 s. K. md. 24)` : 'Unvan tarihinizi “Başvuru bilgileri”ne girin (2547 s. K. md. 24)' },
      { k: 'dil', t: 'Yabancı dil', have: num(lang), need: H.dil, na: !lang, d: 'YÖK’ün belirlediği merkezî sınavdan en az 55 puan ya da eşdeğeri (2547 s. K. md. 24)' },
      { k: 'toplam', t: 'Toplam puan', have: A.total, need: H.toplam, d: 'Tüm maddelerin toplamı (madde tavanları uygulanmış)' },
      { k: 'sonra', t: `${U} sonrası puan`, have: A.post, need: H.sonra, d: 'Unvandan sonraki çalışmalar; 3. madde (tez yayınları) hariç' },
      { k: 'm1', t: 'Uluslararası makale', have: R.m1, need: H.m1, d: 'Madde 1’den, unvandan sonra' },
      K.sag ? { k: 'pr', t: 'Başlıca yazar (SCIE/SSCI)', bool: R.baslica, d: `Madde 1/a’da başlıca yazar olduğunuz makale: ${R.a1pr} / 3 (unvandan sonra)` }
        : { k: 'pr', t: 'Başlıca yazar (Q1–Q3)', bool: R.baslica, d: 'Madde 1/a’da Q1, Q2 veya Q3 dergide başlıca yazar olduğunuz en az bir makale (unvandan sonra)' },
      K.sag ? { k: 'tr', t: 'Ulusal makale', bool: R.ulusal, d: `Unvandan sonra: yayın ${R.n2}/3 · TR Dizin ${R.n2a}/2 · başlıca yazar ${R.n2pr}/2` }
        : { k: 'tr', t: 'TR Dizin makale', have: R.tr, need: H.tr, d: 'Madde 2/a’dan, unvandan sonra' },
      { k: 'tez', t: 'Tezden üretilmiş yayın', bool: R.tez > 0, d: 'Madde 3’ün a–h bentlerinden en az bir yayın' },
      { k: 'atif', t: 'Atıf', have: R.atif, need: H.atif, d: 'Unvandan sonraki yayınlara gelen atıflar (en fazla 10 puan sayılır)' },
      { k: 'top', t: 'Bilimsel toplantı', have: R.top, need: H.toplanti, d: 'Madde 8’den, unvandan sonra (en fazla 10 puan sayılır)' },
      { k: 'egt', t: 'Eğitim-öğretim', have: R.egt, need: H.egitim, d: 'Madde 9; en az 2 yıl kadrolu öğretim elemanlığı 2 puan sayılır' },
    ];
  }
  function todosU(A) {
    const R = A.R, L = [], D = doc(), add = (sec, lvl, t) => L.push({ sec, lvl, t });
    if (!D) add('ozet', 'no', `${capFirst(REF)} unvanını aldığınız tarihi girin. “Unvandan sonra” aranan şartlar ve 90 puan bu tarihe göre hesaplanır.`);
    const lang = state.settings.lang;
    if (!lang) add('ozet', 'no', `Yabancı dil puanınızı girin (en az ${H.dil}).`);
    else if (num(lang) < H.dil) add('ozet', 'no', `Yabancı dil puanınız ${fmtP(num(lang))}; doçentlik başvurusu için en az ${H.dil} gerekir.`);
    if (A.total < H.toplam) add('ozet', 'no', `Asgari toplam için ${fmt(H.toplam - A.total)} puan daha gerekiyor (en az ${H.toplam}).`);
    if (A.post < H.sonra) add('ozet', 'no', `${capFirst(REF)} sonrası çalışmalardan ${fmt(H.sonra - A.post)} puan daha gerekiyor (en az ${H.sonra}; 3. madde hariç).`);
    if (R.unset) add('1', 'no', `${R.unset} makalenin endeks ve çeyreği seçilmedi; puanı 0 sayılıyor.`);
    if (R.m1 < H.m1) add('1', 'no', `Uluslararası makalelerden (${REF} sonrası) ${fmt(H.m1 - R.m1)} puan daha gerekiyor (en az ${H.m1}).`);
    if (!R.baslica) add('1', 'no', (K.sag ? `Madde 1/a (SCIE/SSCI) kapsamında en az üç makalede başlıca yazar olmalısınız; şu an ${R.a1pr}. ` : 'Madde 1/a’da Q1, Q2 veya Q3 dergide yayımlanmış en az bir makalede başlıca yazar olmalısınız. ') + BASLICA);
    if (!R.ulusal) add('2', 'no', K.sag ? `Ulusal makale şartı: ${REF} sonrası, ikisi TR Dizin (2/a) olmak üzere en az üç yayın ve en az ikisinde başlıca yazarlık. Şu an yayın ${R.n2}/3, TR Dizin ${R.n2a}/2, başlıca yazar ${R.n2pr}/2.`
      : `TR Dizin makalelerinden (2/a, ${REF} sonrası) ${fmt(H.tr - R.tr)} puan daha gerekiyor (en az ${H.tr}).`);
    if (!R.tez) add('3', 'no', 'Lisansüstü tezinizden üretilmiş, a–h bentleri kapsamında en az bir yayın zorunlu.');
    if (R.atif < H.atif) add('5', 'no', `Atıflardan ${fmt(H.atif - R.atif)} puan daha gerekiyor (en az ${H.atif}; ${REF} sonrası yayınlarınıza gelen atıflar).`);
    if (R.top < H.toplanti) add('8', 'no', `Bilimsel toplantılardan (${REF} sonrası) ${fmt(H.toplanti - R.top)} puan daha gerekiyor (en az ${H.toplanti}).`);
    if (R.egt < H.egitim) add('9', 'no', 'Eğitim-öğretimden en az 2 puan zorunlu: dört farklı yarıyılda (ya da iki farklı yılda) ders vermiş olmak veya en az 2 yıl kadrolu öğretim elemanlığı.');
    for (const s of K.sections) if (A.sec[s.id].capped) add(s.id, 'info', `${s.id}. ${s.title}: tavan uygulandı; ham puanınız ${fmt(A.sec[s.id].raw)}, sayılan ${fmt(A.sec[s.id].pts)}.`);
    if (R.pre) add('ozet', 'info', `${R.pre} çalışma ${REF} tarihinden (${D.tx}) önce: toplam puana sayılır, “unvandan sonra” aranan şartlara ve 90 puana sayılmaz.`);
    const amb = state.entries.filter(e => calcEntryU(e).amb).length;
    if (amb) add('ozet', 'info', `${amb} çalışmanın tarihi ${REF} tarihinizle aynı ay ya da yıla düşüyor ve günü bilinmiyor; unvan sonrası sayıldı, tam tarihini takvimden seçin.`);
    return L;
  }
  function breakdownU(e, c, it) {
    const p = [`Taban ${fmtP(r1(c.base))}`];
    if (it.share && c.n > 1) {
      const rol = e.rol || 0;
      p.push(`payınız ${fmt(c.share)} (` + (it.share !== 'art' ? `${c.n} kişiye eşit` : c.n === 2 ? (rol === 0 ? 'iki yazar, başlıca yazar: 0,8' : 'iki yazar: 0,5')
        : rol === 0 ? 'başlıca yazar: yarısı' : rol === 2 ? `başlıca yazar belirtilmemiş: ${c.n} yazara eşit` : `diğer yarı ${c.n - 1} yazara eşit`) + ')');
    }
    let s = p.join(' → ');
    const sc = SEC[it.sec];
    if (sc.cap) s += ` · bu maddeden en fazla ${sc.cap} puan`;
    if (c.pre) s += ` · <b class="w">${REF} tarihinden (${doc().tx}) önce — toplam puana sayılır, “unvandan sonra” şartlarına sayılmaz</b>`;
    if (c.amb) s += ` · <b class="w">${REF} tarihiyle (${doc().tx}) aynı ${e.dp === 'm' ? 'ay' : 'yıl'}; takvimden tam tarihi seçin</b>`;
    if (e.unk) s += ' · <b class="w">yazar sayısı / sıranız doğrulanamadı, kontrol edin</b>';
    if (e.doi) s += ` · <a href="https://doi.org/${esc(e.doi)}" target="_blank" rel="noopener">DOI</a>`;
    return s;
  }

  /* ---------- başvuru bilgileri ve varsayımlar ---------- */
  function settingsHTML() {
    const st = state.settings;
    const sel = (key, label, opts) => `<label class="fld"><span>${label}</span><select data-set="${key}">${opts.map(([k, t]) => `<option value="${k}"${(st[key] || opts[0][0]) === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
    const dat = (key, label) => `<label class="fld"><span>${label} (gün.ay.yıl)</span><div class="dtw"><input type="date" data-set="${key}" value="${esc(st[key])}" max="${today()}">${st[key] ? `<button type="button" class="x" data-clr="${key}" title="Tarihi temizle" aria-label="Tarihi temizle">✕</button>` : ''}</div></label>`;
    const alan = sel('alan', 'Temel alan', [['muh', 'Mühendislik'], ['sag', 'Sağlık Bilimleri']]);
    if (UAK) return alan +
      `<p class="hint">${K.sag ? 'Tablo 10 uygulanır. Yan dal uzmanlığından başvuruda ana dal uzmanlığından sonraki çalışmalar esas alınır.' : 'Tablo 9 uygulanır.'}</p>` +
      dat('phdDate', K.sag ? 'Doktora / uzmanlık unvanını aldığınız tarih' : 'Doktora unvanını aldığınız tarih') +
      `<p class="hint">Bu tarihten önceki çalışmalar toplam 100 puana sayılır; ancak 90 puanın ve “unvandan sonra” aranan asgari şartların dışında kalır.</p>
      <label class="fld"><span>Yabancı dil puanı (YDS / YÖKDİL ya da eşdeğeri)</span><input type="number" data-set="lang" value="${esc(st.lang)}" placeholder="örn. 72,5" step="0.25" min="0" max="100"></label>
      <p class="hint">2547 sayılı Kanun md. 24: en az 55 puan. Merkezî sınavlarda (YDS, YÖKDİL, KPDS, ÜDS) süre sınırı yoktur; uluslararası sınav belgeleri sınav tarihinden itibaren en çok 5 yıl, TOEFL 2 yıl geçerlidir. ÖSYM’nin “Doktora/Sanatta Yeterlik Merkezi Yabancı Dil Sınavı” puanı doçentlik başvurusunda kullanılamaz.</p>
      <p class="hint">${esc(BASLICA)}</p>`;
    return sel('kadro', 'Başvurulan kadro', [['prof', 'Profesör — doçentlik sonrası çalışmalar, 300 puan'], ['doc', 'Doçent — doktora sonrası çalışmalar, 250 puan'], ['dry', 'Dr. Öğr. Üyesi yeniden atama — 120 puan']]) + alan +
      (K.sag ? '<p class="hint">Sağlık Bilimleri, EK-1’de Mühendislik ile aynı tabloyu paylaşır. Madde 9: Tıp ve Diş Hekimliği fakültelerinde, ilanda belirtilmek şartıyla, öğretim üyesi eksiği olan anabilim dallarında bu puan şartlarını sağlayan aday yoksa 2547 sayılı Kanun’daki asgari koşullarla atama yapılabilir.</p>' : '') +
      (K.yeniden ? dat('sonAtama', 'Son atama tarihiniz — isteğe bağlı') + '<p class="hint">Girerseniz bu tarihten önceki faaliyetler hesaba katılmaz; boş bırakırsanız tüm kayıtlar puanlanır. Esaslarda yeniden atamada hangi dönemin sayılacağı açıkça yazmaz; biriminizin uygulamasına göre doldurun.</p>' : '') +
      (K.yeniden ? '' : K.docent ? dat('phdDate', 'Doktora unvanını aldığınız tarih') : dat('docDate', 'Doçentlik unvanını aldığınız tarih')) +
      (K.yeniden ? '' : `<p class="hint">${!K.docent && !st.docDate && st.docYear ? `Şu an yalnızca yıl (${esc(st.docYear)}) kayıtlı; tam tarihi girin. ` : ''}Bu tarihten önceki faaliyetler hesaba katılmaz. Karşılaştırma yıl ve aya göre yapılır; unvan tarihiyle aynı aydaki çalışmalar uyarıyla birlikte puana katılır.</p>`) +
      (K.docent ? `<label class="chk"><input type="checkbox" data-set="uakBelge" ${st.uakBelge ? 'checked' : ''}><span>ÜAK doçentlik belgem var</span></label><p class="hint">Doçent kadrosuna atama için zorunludur. ÜAK şartlarını soldaki “ÜAK Doçentlik” panelinden hesaplayabilirsiniz.</p>` : '') +
      `<label class="chk"><input type="checkbox" data-set="abroad" ${st.abroad ? 'checked' : ''}><span>Bir önceki atamadan sonra yurt dışı araştırma şartını sağladım (onaylı kurumda en az 89 gün)</span></label>
      <p class="hint">${K.yeniden ? 'Sağlanırsa makale ya da proje şartlarından yalnızca biri yeterli sayılır.' : 'Sağlanırsa zorunlu proje puanı 30 yerine 20 olur.'}</p>` + profilHTML() + (K.yeniden ? '<p class="hint">Yabancı dil şartı (Madde 6) atama ve yükselme başvuruları için tanımlıdır; yeniden atamada ayrıca hesaba katılmadı.</p>' : `
      <label class="fld"><span>Yabancı dil puanı</span><input type="number" data-set="lang" value="${esc(st.lang)}" placeholder="örn. 72,5" step="0.25"></label>
      <label class="fld"><span>Yabancı dil şartını nasıl sağlayacaksınız?</span><select data-set="langRoute"${num(st.lang) >= 70 ? ' disabled' : ''}>
        ${[['', num(st.lang) >= 70 ? 'Puanım 70 ve üzeri — ek şart gerekmiyor' : 'Seçin…']].concat(ROUTES).map(([k, t]) => `<option value="${k}"${(num(st.lang) >= 70 ? '' : st.langRoute) === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="hint">Puanınız 70 ve üzeriyse ek şart gerekmez. 65–69 arasındaysa Madde 6/b’deki yollardan birini seçin; seçtiğiniz yola göre ilgili kayıtlarda “Ek şartta kullan → Yabancı dil şartında” seçeneği açılır. Ek şarta sayılan çalışma başka hiçbir yerde puanlanmaz.</p>`);
  }
  // Akademik profil bağlantıları: puan çizelgesinin başlığında yer alır
  function profilHTML() {
    const st = state.settings, f = (k, l, ph) => `<label class="fld"><span>${l}</span><input type="text" data-set="${k}" value="${esc(st[k] || '')}" placeholder="${ph}"></label>`;
    const lk = [st.orcid && ['ORCID', /^https?:/.test(st.orcid) ? st.orcid : 'https://orcid.org/' + st.orcid], st.scholar && ['Google Scholar', st.scholar], st.avesis && ['AVESİS', st.avesis]]
      .filter(x => x && /^https?:\/\//.test(x[1]));
    return f('orcid', 'ORCID numarası', '0000-0000-0000-0000') + f('scholar', 'Google Scholar profil adresi', 'https://scholar.google.com/citations?user=…') + f('avesis', 'AVESİS profil adresi', 'https://avesis.atauni.edu.tr/…') +
      `<p class="hint">Bu adresler puan çizelgesinin başlığına yazılır. Yayınlar ORCID üzerinden “Makale aktar” ekranından alınır; atıf sayısı ve h-indeksi Web of Science, Google Scholar ve AVESİS’ten elle girilir.${lk.length ? ' Aç: ' + lk.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`).join(' · ') : ''}</p>`;
  }
  function notesHTML() {
    if (UAK) return `
      <li>Makalelerde paylaşım: tek yazar tam puan; iki yazarda başlıca yazar 0,8, ikinci yazar 0,5; üç ve daha fazla yazarda başlıca yazar yarısını alır, kalan yarı diğer yazarlara eşit bölünür; başlıca yazar belirtilmemişse puan eşit bölünür. Kitap, bildiri ve patentte puan kişi sayısına eşit bölünür.</li>
      <li>${esc(BASLICA)}</li>
      <li>“Unvandan sonra en az 40 puan” şartı 1. maddenin (Uluslararası Makale) tamamından hesaplanır; başlıca yazarlık koşulu a bendindeki makalelerde aranır.</li>
      <li>90 puan hesabında her maddenin tavanı yalnızca unvan sonrası çalışmalara ayrıca uygulanır; 3. madde (tez yayınları) bu hesaba girmez.</li>
      <li>Atıflarda tarih olarak atıf alan yayının tarihi esas alınır. Tarihi boş bırakılan kayıtlar unvan sonrası sayılır.</li>
      <li>Puanlar iki ondalığa yuvarlanır; ÜAK tablolarında yuvarlama kuralı yoktur.</li>`;
    return `
      <li>Çok yazarlı çalışmalarda puan Tablo 1’e göre paylaştırılır: (1,4 × Puan) / yazar sayısı + Puan × (1. isim 0,20 · 2. isim 0,10 · 3. isim 0,05 · sonrası 0). Sorumlu yazar 1. isim sayılır.</li>
      <li>İş birliği ve açık erişim ekleri (%30, en az 3 – en çok 6) ile MEP eki (%MEP×10, en az 3 – en çok 20) yazar payından sonraki puana eklenir; her çalışma bir ondalığa yuvarlanır.</li>
      ${K.yeniden ? `<li>Dr. Öğr. Üyesi yeniden atanma (EK-1): toplam ${H.toplam} puan. Makale şartı en az iki SCIE/SSCI/AHCI tam metin araştırma makalesi veya derleme; ya da bir makaleyle birlikte dış kaynaklı (BAP hariç) Ar-Ge projesi görevi ve patent / faydalı model / tasarım (tescil ya da başvuru) çalışmalarından toplam 10 puan. Proje şartı bir Ar-Ge projesinde (B.1–B.25) görev almış olmak; ya da makale şartına ek SCI makaleler ve patent çalışmalarından toplam 10 puan.</li>
      <li>“Makale şartına ek” makaleler, en düşük puanlı iki SCI makale makale şartına ayrılarak hesaplanır. Bir önceki atamadan sonra yurt dışı araştırma şartı sağlanmışsa iki şarttan biri yeterlidir. Kurumsal faaliyetlerden en fazla 50 puan sayılır.</li>` : `<li>“Makale çalışması ${H.makale} puan” A bölümünün toplamı olarak, bunun ${H.sci} puanı A.1–A.4 (SCIE/SSCI/AHCI) makalelerinden aranır.</li>
      <li>Proje şartında BAP yürütücülüğünden en fazla 20 puan sayılır. Yürütücülüğünüz varsa tescilli patent/faydalı model/tasarım otomatik, Q1/Q2 makaleler ise sizin işaretlemenizle proje şartına sayılır; işaretlenen makale makale şartından düşülür (her çalışma tek yerde kullanılır) ama toplam puanda kalır.</li>
      <li>Mühendislik ve Sağlık Bilimleri temel alanları EK-1’de aynı tabloya bağlıdır: Doçent kadrosu için toplam 250, makale 55; Profesör kadrosu için toplam 300, makale 60 puan aranır. Doçent kadrosunda doktora mezuniyet tarihinden, Profesör kadrosunda doçentlik unvan tarihinden sonraki çalışmalar puanlanır.</li>
      <li>Esasların Doçent ve Profesör kadroları için yürürlük tarihi 1 Temmuz 2027’dir; şartları sağlayanlar daha önce de bu esaslara göre başvurabilir.</li>`}`;
  }

  /* ---------- kayıt ekleme ---------- */
  function newEntry(code, extra) {
    const it = ITEM[code];
    const e = { id: uid(), c: code, d: '', dt: '', dp: 'd', use: '', q: 1, v: 0, s: 0, x: '', o: {}, n: 1, pos: 1 };
    if (UAK) {
      if (it.share === 'art') Object.assign(e, { j: '', doi: '', rol: 0 });
      Object.assign(e, extra || {});
      // İçe aktarılan makale: Sağlıkta ilk yazar başlıca yazardır; Mühendislikte yalnızca tek yazar ya da danışman olunan öğrenciyle yazılan makale
      // (sıra, açık erişim vb. bilgiler Atatürk Üni. panelindeki karşılığı için kayıtta tutulur)
      if (extra && extra.pos !== undefined) e.rol = e.n <= 1 || (K.sag && extra.idx === 0) ? 0 : 1;
      return e;
    }
    if (it.sec === 'A') Object.assign(e, { j: '', doi: '', pr: true, intl: false, oa: false, mep: '' });
    return Object.assign(e, extra || {});
  }
  function addEntries(list) { state.entries.push(...list); save(); }

  /* ---------- kanıtlayıcı belgeler (IndexedDB) ---------- */
  const fileIdx = {}; // kayıt kimliği → [{id, name, size}]
  const DB = new Promise((res, rej) => {
    const r = indexedDB.open('atama-puan-belgeler', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const idb = (mode, fn) => DB.then(db => new Promise((res, rej) => {
    const t = db.transaction('files', mode), q = fn(t.objectStore('files'));
    t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error);
  }));
  const idbAll = () => idb('readonly', s => s.getAll());
  const idbGet = id => idb('readonly', s => s.get(id));
  const idbPut = rec => idb('readwrite', s => s.put(rec));
  const idbDel = id => idb('readwrite', s => s.delete(id));
  function indexFiles(list) {
    Object.keys(fileIdx).forEach(k => delete fileIdx[k]);
    for (const f of list) (fileIdx[f.entry] = fileIdx[f.entry] || []).push({ id: f.id, name: f.name, size: f.size });
  }
  async function attachFiles(entryId, files) {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    for (const f of files) {
      const rec = { id: uid(), entry: entryId, name: f.name, type: f.type, size: f.size, added: today(), blob: f };
      await idbPut(rec);
      (fileIdx[entryId] = fileIdx[entryId] || []).push({ id: rec.id, name: rec.name, size: rec.size });
    }
  }
  async function dropFiles(entryId) {
    for (const f of fileIdx[entryId] || []) await idbDel(f.id);
    delete fileIdx[entryId];
  }
  function filesHTML(id) {
    return (fileIdx[id] || []).map(f => `<span class="file"><a data-fopen="${f.id}" title="Belgeyi aç">${esc(f.name)}</a><small>${fsize(f.size)}</small>` +
      `<button class="x" data-fdel="${f.id}" title="Belgeyi sil" aria-label="Belgeyi sil">✕</button></span>`).join('') +
      `<button class="btn sm ghost" data-act="attach">+ Belge ekle</button>`;
  }
  const redrawFiles = id => {
    if (state.view === 'dosya') return render(); // dosya ekranında durum sayaçları da değişir
    const el = $(`.entry[data-id="${id}"] [data-files]`); if (el) el.innerHTML = filesHTML(id);
  };
  // Başvuru dosyasının genel belgeleri (özgeçmiş, diploma, dil belgesi…) kullanıcıya bağlı sözde kayıt kimliğiyle saklanır
  const dosyaKey = (u, slot) => `dosya:${u.id}:${slot}`;
  const ownsFile = (u, ids) => f => ids.has(f.entry) || String(f.entry).startsWith(`dosya:${u.id}:`);

  /* ---------- kenar çubuğu ve üst şerit ---------- */
  function renderSide(A) {
    const v = state.view;
    const eksik = {}; todos(A).forEach(t => { if (t.lvl === 'no') eksik[t.sec] = (eksik[t.sec] || 0) + 1; });
    let h = `<div class="brand"><div class="logo">AP</div><div><b>Atama Puanı</b><span>${esc(K.kadro)} · ${esc(K.alan)}</span></div></div>` + switcher() + '<nav>';
    if (!USER) return void ($('#side').innerHTML = h + '</nav>');
    h += `<button class="nav${v === 'ozet' ? ' on' : ''}" data-view="ozet"><span class="k">◎</span><span class="nm">Özet</span>${Object.keys(eksik).length ? `<span class="pt warn">${Object.values(eksik).reduce((a, b) => a + b, 0)} eksik</span>` : ''}</button>`;
    h += `<button class="nav${v === 'aktar' ? ' on' : ''}" data-view="aktar"><span class="k">⇩</span><span class="nm">Makale aktar</span></button>`;
    for (const g of GROUPS) {
      h += `<div class="grp">${esc(g)}</div>`;
      for (const s of K.sections.filter(x => x.group === g)) {
        const S = A.sec[s.id];
        h += `<button class="nav${v === s.id ? ' on' : ''}${state.skipSec[s.id] ? ' skip' : ''}" data-view="${s.id}" title="Sağ tık: bu bölümde faaliyetim yok, üzerini çiz"><span class="k">${s.id}</span><span class="nm">${esc(s.title)}</span>${eksik[s.id] ? '<span class="dot" title="Bu bölümde eksik koşul var"></span>' : ''}` +
          `<span class="pt${S.pts > 0 ? ' has' : ''}" data-secpt="${s.id}">${S.pts > 0 ? fmt(S.pts) : ''}</span></button>`;
      }
    }
    if (UAK) h += `<div class="grp">Başvuru</div><button class="nav${v === 'dosya' ? ' on' : ''}" data-view="dosya"><span class="k">▤</span><span class="nm">Dosya hazırlama</span></button>`;
    else h += `<div class="grp">Çıktı</div><button class="nav${v === 'cizelge' ? ' on' : ''}" data-view="cizelge"><span class="k">▦</span><span class="nm">Puan çizelgesi</span></button>`;
    $('#side').innerHTML = h + `</nav><div class="side-foot"><button class="nav pdf" data-act="pdf" title="${esc(K.belge)}"><span class="k">PDF</span><span class="nm">${esc(K.pdfAd)}</span></button><small>Alt + ↑ / ↓ ile bölüm değiştirin</small></div>`;
  }

  // Kullanıcı ve panel (Atatürk Üni. / ÜAK) seçimi
  function switcher() {
    if (!USER) return '<div class="who"><small>Başlamak için bir kullanıcı ekleyin.</small></div>';
    return `<div class="who"><label><span>Kullanıcı</span><select data-user>${store.users.map(u => `<option value="${u.id}"${u.id === USER.id ? ' selected' : ''}>${esc(u.name)}</option>`).join('')}<option value="+">Kullanıcı ekle / yönet…</option></select></label>` +
      (!ADAY ? '</div>' : `<div class="seg"><button data-panel="ata" class="${PANEL === 'ata' ? 'on' : ''}" title="Atatürk Üniversitesi Doçent / Profesör kadrosu atama puanı">Atatürk Üni.</button><button data-panel="uak" class="${PANEL === 'uak' ? 'on' : ''}" title="Üniversitelerarası Kurul doçentlik başvuru şartları">ÜAK Doçentlik</button></div></div>`);
  }
  function sureChip() {
    const W = bekleme(); if (!W) return '';
    return `<span class="chip${W.done ? ' ok' : ''}" title="Doçentlikten sonraki 5 yıl ${W.tx} tarihinde dolar"><i></i>${W.done ? '5 yıl doldu' : `Süre: <b>${W.left}</b> kaldı`}</span>`;
  }
  function renderTop(A) {
    if (!USER) return void ($('#top').innerHTML = '<div class="tb-num"><b>Atama Puanı</b><span>Atatürk Üniversitesi ve ÜAK doçentlik hesaplayıcı</span></div>');
    const R = A.R, pct = clamp(A.total / H.toplam * 100, 0, 100), left = Math.max(0, r1(H.toplam - A.total));
    const chip = (t, have, need) => `<span class="chip${have >= need ? ' ok' : ''}"><i></i>${t} <b>${fmt(have)}</b>/${need}</span>`;
    $('#top').innerHTML =
      `<div class="tb-num"><b>${fmt(A.total)}</b><span>/ ${H.toplam} puan</span></div>` +
      `<div class="tb-bar"><div class="bar"><i style="width:${pct}%"></i></div>` +
      `<span>${left > 0 ? `Kalan <b>${fmt(left)}</b> puan` : 'Toplam puan şartı tamam'}</span></div>` +
      `<div class="chips">${UAK ? chip('Unvan sonrası', A.post, H.sonra) + chip('Ulusl. makale', R.m1, H.m1) + chip('Atıf', R.atif, H.atif) + chip('Toplantı', R.top, H.toplanti) : K.yeniden ? `<span class="chip${R.yMak ? ' ok' : ''}"><i></i>SCI makale <b>${R.nSci}</b>/${H.sciAdet}</span><span class="chip${R.yPro ? ' ok' : ''}"><i></i>Ar-Ge projesi <b>${R.nArge}</b>/1</span>` : chip('Makale', R.makale, H.makale) + chip('SCI', R.sci, H.sci) + chip('Proje', R.proj, R.projNeed) + sureChip()}</div>`;
  }

  /* ---------- özet ---------- */
  function renderOzet(A) {
    const R = A.R, st = state.settings, reqs = requirements(A);
    const missing = reqs.filter(r => !reqOk(r) && !r.na).length + reqs.filter(r => r.na).length;
    const pct = clamp(A.total / H.toplam, 0, 1), C = 2 * Math.PI * 54, left = Math.max(0, r1(H.toplam - A.total));
    let h = `<section class="hero">
      <div class="ring"><svg viewBox="0 0 128 128"><circle cx="64" cy="64" r="54" class="trk"/><circle cx="64" cy="64" r="54" class="val" ${pct > 0 ? '' : 'visibility="hidden" '}stroke-dasharray="${C * pct} ${C}" transform="rotate(-90 64 64)"/></svg>
        <div class="ring-in"><b>${fmt(A.total)}</b><span>/ ${H.toplam}</span></div></div>
      <div class="hero-tx">
        <div class="eyebrow">${esc(USER.name)} · ${esc(K.panelAd)} · ${esc(K.alan)} temel alanı · ${UAK ? 'Doçentlik başvurusu' : esc(K.kadro) + ' kadrosu'}</div>
        <h1>${left > 0 ? `Hedefe <em>${fmt(left)}</em> puan kaldı` : 'Toplam puan hedefi aşıldı'}</h1>
        <p>${missing === 0 ? 'Tüm koşullar sağlanıyor görünüyor.' : `${missing} koşul henüz tamamlanmadı.`}
        ${state.entries.length ? `${state.entries.length} faaliyet girildi.` : (UAK ? 'Soldaki maddelerden eser ve faaliyetlerinizi ekleyin ya da makalelerinizi içe aktarın.' : `Soldaki bölümlerden ${REF} sonrası faaliyetlerinizi ekleyin ya da makalelerinizi içe aktarın.`)}</p>
        <div class="hero-act"><button class="btn pri" data-view="aktar">Makale aktar</button><button class="btn" data-view="${K.imp.sec}">Elle ekle</button><button class="btn" data-act="pdf">Kriter belgesini aç</button></div>
      </div></section>`;

    if (!UAK) h += `<section class="card kadro-sec"><h2>Hesaplanan kadro <small>kayıtlarınız korunur; yalnızca aranan şartlar değişir</small></h2><div class="acts">` +
      [['dry', 'Dr. Öğr. Üyesi yeniden atama', '120 puan'], ['doc', 'Doçent', '250 puan · ÜAK paneli açılır'], ['prof', 'Profesör', '300 puan']].map(([k, t, d]) =>
        `<button class="btn kadro${(st.kadro || 'prof') === k ? ' pri' : ''}" data-kadro="${k}"${(st.kadro || 'prof') === k ? ' aria-pressed="true"' : ''}><b>${t}</b><small>${d}</small></button>`).join('') + '</div></section>';
    h += '<section class="reqs">';
    for (const r of reqs) {
      const ok = reqOk(r), cls = r.na ? 'na' : ok ? 'ok' : 'no';
      h += `<div class="req ${cls}"><div class="req-h"><span class="mark">${r.na ? '?' : ok ? '✓' : '!'}</span><b>${r.t}</b></div>`;
      if (r.bool === undefined) {
        const rem = Math.max(0, r1(r.need - r.have));
        h += `<div class="req-n"><b>${fmt(r.have)}</b> / ${r.need}</div><div class="bar"><i style="width:${clamp(r.have / r.need * 100, 0, 100)}%"></i></div>` +
          `<div class="req-r">${rem > 0 ? `Kalan <b>${fmt(rem)}</b> puan` : 'Tamam'}</div>`;
      } else if (r.sure && !r.sure.done) {
        h += `<div class="req-n sm">Kalan ${r.sure.left}</div><div class="bar"><i style="width:${r.sure.pct * 100}%"></i></div>`;
      } else h += `<div class="req-n sm">${r.na ? 'Girilmedi' : ok ? 'Sağlandı' : 'Eksik'}</div>`;
      h += `<div class="req-d">${esc(r.d)}</div></div>`;
    }
    h += '</section>';

    const T = todos(A);
    h += `<section class="card todo-card"><h2>Yapılacaklar ve uyarılar <small>${T.filter(t => t.lvl === 'no').length} eksik · ${T.filter(t => t.lvl === 'info').length} bilgi</small></h2>` +
      (T.length ? todoHTML(T, true) : '<p class="empty">Eksik görünmüyor; tüm koşullar sağlanıyor.</p>') + '</section>';

    const max = Math.max(1, ...K.sections.map(s => A.sec[s.id].pts));
    h += `<div class="two"><section class="card"><h2>Bölümlere göre puan</h2><div class="dist">`;
    for (const s of K.sections) {
      const S = A.sec[s.id];
      h += `<button class="dist-r" data-view="${s.id}"><span class="k">${s.id}</span><span class="nm">${esc(s.title)}</span>` +
        `<span class="dbar"><i style="width:${S.pts / max * 100}%"></i></span><span class="dv">${S.pts > 0 ? fmt(S.pts) : '–'}</span></button>`;
    }
    h += `</div></section>
    <section class="card"><h2>Başvuru bilgileri</h2><div class="set">${settingsHTML()}
    </div></section></div>`;

    h += `<section class="card"><div class="card-h"><h2>Puan dökümü</h2><div class="acts">
      <button class="btn sm" data-act="print">Yazdır</button><button class="btn sm" data-act="export">Yedek al</button>
      <button class="btn sm" data-act="import">Yedek yükle</button><button class="btn sm danger" data-act="reset">Tümünü sil</button></div></div>`;
    if (!state.entries.length) h += '<p class="empty">Henüz faaliyet eklenmedi.</p>';
    else {
      h += '<table class="dok"><thead><tr><th>Kod</th><th>Faaliyet</th><th>Tarih</th><th class="r">Puan</th></tr></thead><tbody>';
      for (const s of K.sections) {
        const list = state.entries.filter(e => ITEM[e.c] && ITEM[e.c].sec === s.id);
        if (!list.length) continue;
        const S = A.sec[s.id];
        h += `<tr class="grp-r"><td colspan="3">${s.id} · ${esc(s.title)}${S.capped ? ` <small>(tavan uygulandı; ham ${fmt(S.raw)})</small>` : ''}</td><td class="r">${fmt(S.pts)}</td></tr>`;
        for (const e of list) {
          const it = ITEM[e.c], c = calcEntry(e);
          const nf = (fileIdx[e.id] || []).length, q = !it.share && num(e.q ?? 1) !== 1 ? ` × ${fmtP(num(e.q))}` : '';
          h += `<tr class="${c.out ? 'out' : ''}"><td>${it.c === K.imp.unset ? K.imp.sec + '.?' : esc(it.code)}</td><td>${esc(e.d || it.t)}${esc(q)}${e.d ? `<small>${esc(it.t)}</small>` : ''}` +
            `${e.use === 'proje' && it.q12 ? '<small>Proje şartında kullanıldı</small>' : ''}${c.pre ? `<small>${capFirst(REF)} öncesi — yalnızca toplam puana sayılır</small>` : ''}${c.dil ? '<small>Yabancı dil ek şartında kullanıldı — puanlanmaz</small>' : ''}` +
            `${nf ? `<small>${nf} belge ekli</small>` : ''}</td><td>${esc(tarih(e.dt, e.dp))}</td><td class="r">${c.out || c.dil ? '–' : fmt(c.pts)}</td></tr>`;
        }
      }
      h += `</tbody><tfoot><tr><td colspan="3">Toplam</td><td class="r">${fmt(A.total)}</td></tr></tfoot></table>`;
    }
    h += `</section><section class="card notes"><h2>Hesaplama varsayımları</h2><ul>${notesHTML()}
    </ul></section>`;
    $('#main').innerHTML = h;
  }

  /* ---------- bölüm görünümü ---------- */
  const OTEKI_AD = PANEL === 'ata' ? 'ÜAK Doçentlik' : 'Atatürk Üni.';
  const ortakNot = e => !e.lk || !ADAY ? '' : e.au && !e.tm && !KESIN.has(e.c)
    ? ` · <b class="w">${OTEKI_AD} panelinden geldi; türü tahmindir, yukarıdan kontrol edin</b>`
    : ` · <span class="lk" title="Bu yayın iki panelde ortak tutulur; başlık, tarih ve kişi sayısı birlikte değişir, puanı her panel kendi ölçütüyle hesaplar.">${OTEKI_AD} panelinde de puanlanıyor</span>`;
  function breakdown(e, c, it) {
    return breakdown0(e, c, it) + ortakNot(e);
  }
  function breakdown0(e, c, it) {
    if (c.out) return `${capFirst(REF)} tarihinden (${doc().tx}) önce — hesaba katılmıyor.`;
    if (UAK && it.c !== K.imp.unset) return breakdownU(e, c, it);
    if (it.c === K.imp.unset) return 'Puanın hesaplanması için yukarıdan endeks ve çeyreği seçin.';
    if (c.dil) return `Yabancı dil ek şartında kullanılıyor (${fmt(c.pts)} puan değerinde) — toplam puana ve diğer şartlara katılmaz.`;
    const p = [`Taban ${fmtP(r1(c.base))}`];
    if (it.share && c.n > 1) p.push(`yazar payı ${fmt(c.share)}`);
    if (c.b.intl) p.push(`iş birliği +${fmt(c.b.intl)}`);
    if (c.b.oa) p.push(`açık erişim +${fmt(c.b.oa)}`);
    if (c.b.mep) p.push(`MEP +${fmt(c.b.mep)}`);
    let s = p.join(' → ').replace(/ → (iş|açık|MEP)/g, ' · $1');
    if (it.cap) s += ` · bu maddeden en fazla ${it.cap} puan`;
    if (e.use === 'proje' && it.q12) s += ' · proje şartına sayılıyor';
    if (c.amb) s += ` · <b class="w">${REF} tarihiyle (${doc().tx}) aynı ${e.dp === 'm' ? 'ay' : 'yıl'}; yalnızca ${e.dp === 'm' ? 'ay' : 'yıl'} biliniyor — takvimden tam tarihi seçin</b>`;
    if (e.unk) s += ' · <b class="w">yazar sıranız bulunamadı, kontrol edin</b>';
    if (e.doi) s += ` · <a href="https://doi.org/${esc(e.doi)}" target="_blank" rel="noopener">DOI</a>`;
    return s;
  }

  function entryHTML(e) {
    const it = ITEM[e.c]; if (!it) return '';
    const c = calcEntry(e), isA = UAK ? it.share === 'art' : it.sec === 'A';
    const F = (label, inner, cls = '') => `<label class="fld ${cls}"><span>${label}</span>${inner}</label>`;
    const chk = (f, label, on, tip = '') => `<label class="chk" title="${esc(tip)}"><input type="checkbox" data-f="${f}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
    let h = `<article class="entry${c.out ? ' out' : ''}${c.pre ? ' pre' : ''}${c.dil ? ' dil' : ''}${it.c === K.imp.unset ? ' unset' : ''}" data-id="${e.id}"><div class="e-head">` +
      `<span class="code">${it.c === K.imp.unset ? K.imp.sec + '.?' : esc(it.code)}</span>`;
    const fam = it.fam ? K.sections.map(x => [x, x.items.filter(i => i.fam === it.fam)]).filter(g => g[1].length) : [];
    if (fam.length && (isA || fam.length > 1 || fam[0][1].length > 1)) {
      const opt = x => `<option value="${x.c}"${x.c === e.c ? ' selected' : ''}>${x.c === K.imp.unset ? '— Endeks ve çeyrek seçin —' : esc(x.code + ' · ' + x.t) + ' (' + ptsLabel(x) + ' puan)'}</option>`;
      // ÜAK'ta makale türü üç maddeye yayılır (1 uluslararası, 2 ulusal, 3 tezden üretilmiş); seçim kaydı ilgili maddeye taşır
      h += `<select class="type" data-f="c" data-re>` + (fam.length > 1 ? fam.map(([x, l]) => `<optgroup label="${x.id}. ${esc(x.title)}">${l.map(opt).join('')}</optgroup>`).join('') : fam[0][1].map(opt).join('')) + '</select>';
    } else h += `<span class="e-item">${esc(it.t)}</span>`;
    h += `<span class="score" data-score>${fmt(c.pts)}</span><button class="icon" data-act="del" title="Sil" aria-label="Sil">✕</button></div><div class="e-fields">`;
    h += F(isA ? 'Makale başlığı' : 'Açıklama', `<input type="text" data-f="d" value="${esc(e.d)}" placeholder="${isA ? '' : 'proje adı, dergi, etkinlik…'}">`, 'grow');
    if (isA) h += F('Dergi', `<input type="text" data-f="j" value="${esc(e.j)}">`, 'mid');
    h += F('Tarih', `<input type="date" data-f="dt" value="${esc(e.dt)}">`, 'dt');
    if (!it.share) h += F(it.u ? capFirst(it.u) : 'Adet', `<input type="number" data-f="q" value="${esc(e.q ?? 1)}" min="0" step="any" title="Puan bu sayıyla çarpılır">`, 'sm');
    if (Array.isArray(it.p)) {
      const vl = it.vl || ['Uluslararası', 'Ulusal', 'Yerel'];
      h += F('Düzey', `<select data-f="v">${it.p.map((p, i) => `<option value="${i}"${i === (e.v || 0) ? ' selected' : ''}>${vl[i]} (${fmtP(p)})</option>`).join('')}</select>`, 'mid');
    }
    if (it.sel) h += F('Program', `<select data-f="s">${it.sel.map((o, i) => `<option value="${i}"${i === (e.s || 0) ? ' selected' : ''}>${esc(o[0])}</option>`).join('')}</select>`, 'mid');
    if (it.ext) h += F(capFirst(it.ext[0]) + ` (+${fmtP(it.ext[1])})`, `<input type="number" data-f="x" value="${esc(e.x)}" min="0" placeholder="0">`, 'mid');
    if (it.share) {
      const who = it.who || (it.sec === 'E' ? 'Buluşçu' : 'Yazar');
      h += F(`${who} sayısı`, `<input type="number" data-f="n" value="${esc(e.n)}" min="1" step="1">`, 'xs');
      if (!UAK) h += F('Sıranız', `<select data-f="pos"${c.n <= 1 ? ' disabled' : ''}>${POS.map((p, i) => `<option value="${i + 1}"${(e.pos || 1) === i + 1 ? ' selected' : ''}>${p}</option>`).join('')}</select>`, 'mid');
      else if (it.share === 'art') h += F('Başlıca yazar', `<select data-f="rol"${c.n <= 1 ? ' disabled' : ''} title="${esc(BASLICA)}">${ROL.map((p, i) => `<option value="${i}"${(e.rol || 0) === i ? ' selected' : ''}>${p}</option>`).join('')}</select>`, 'mid');
    }
    h += '</div>';
    let flags = (it.opts || []).map(([k, label]) => chk('o.' + k, label, e.o && e.o[k])).join('');
    if (isA && !UAK) {
      flags += chk('pr', 'Başlıca yazarım', e.pr, 'Tek yazar, ilk yazar veya danışmanlığını yaptığınız lisansüstü öğrenciyle yazılmış makale');
      if (it.sci) {
        flags += chk('intl', 'Uluslararası / iş dünyası iş birliği', e.intl, '+%30 (en az 3, en çok 6 puan)');
        flags += chk('oa', 'Açık erişim', e.oa, '+%30 (en az 3, en çok 6 puan)');
        flags += `<label class="chk mep" title="Article Influence Score — 1,00 ve üzeri ise +%(MEP×10), en az 3, en çok 20 puan"><span>MEP</span><input type="number" data-f="mep" value="${esc(e.mep)}" step="0.001" min="0" placeholder="–"></label>`;
      }
    }
    if (!UAK && (it.q12 || canDil(it))) {
      flags += `<label class="chk use" title="Proje şartında: yürütücülüğü tamamlayan Q1/Q2 makale olarak sayılır, makale şartından düşülür. Yabancı dil şartında: Madde 6/b ek şartına sayılır, başka hiçbir yerde puanlanmaz."><span>Ek şartta kullan</span><select data-f="use">` +
        `<option value="">Hayır</option>${it.q12 && !K.yeniden ? `<option value="proje"${e.use === 'proje' ? ' selected' : ''}>Proje şartında</option>` : ''}` +
        `${canDil(it) ? `<option value="dil"${e.use === 'dil' ? ' selected' : ''}>Yabancı dil şartında</option>` : ''}</select></label>`;
    }
    if (flags) h += `<div class="e-flags">${flags}</div>`;
    h += `<div class="e-files" data-files>${filesHTML(e.id)}</div>`;
    return h + `<div class="e-foot" data-bd>${breakdown(e, c, it)}</div></article>`;
  }

  function renderSection(A, id) {
    const s = SEC[id], S = A.sec[id];
    const list = state.entries.filter(e => ITEM[e.c] && ITEM[e.c].sec === id);
    let h = `<div class="sec-h"><div><div class="eyebrow">${esc(s.group)}</div><h1><span class="k">${s.id}</span>${esc(s.title)}</h1></div>` +
      `<div class="sec-t"><b data-sectotal>${fmt(S.pts)}</b><span data-secsub>${secSub(s, S)}</span></div></div>`;
    if (s.note) h += `<p class="note">${esc(s.note)}</p>`;
    h += `<div data-sectodo>${secTodo(A, id)}</div>`;
    const items = s.items.filter(i => !i.hidden);
    const cnt = {}; list.forEach(e => { cnt[e.c] = (cnt[e.c] || 0) + 1; });
    const nSkip = items.filter(i => state.skip[i.c]).length;
    h += `<div class="sec-grid"><div class="adder"><div class="adder-h"><b>Faaliyet ekle</b><small>${items.length} madde · tıkla: ekle · sağ tık: üzerini çiz</small>` +
      `<button class="lnk" data-act="hideskip"${nSkip ? '' : ' hidden'}>${state.hideSkip ? `Çizilen ${nSkip} maddeyi göster` : 'Çizilenleri gizle'}</button></div>`;
    h += `<input type="search" class="filter" placeholder="Maddelerde ara: örn. TÜBİTAK, yürütücü, Q1…" data-filter>`;
    h += `<div class="cat${state.hideSkip ? ' hide-skip' : ''}">` + items.map(i =>
      `<button class="cat-r${state.skip[i.c] ? ' skip' : ''}" data-add="${i.c}" title="Tıkla: ekle · Sağ tık: yapmadığım / yapmayacağım olarak üzerini çiz" data-tx="${esc(fold(i.code + ' ' + i.t))}"><span class="code">${esc(i.code)}</span><span class="tx">${esc(i.t)}` +
      `${i.cap && i.cap > (Array.isArray(i.p) ? i.p[0] : i.p) ? ` <small>en fazla ${i.cap}</small>` : ''}</span><span class="n" data-cnt>${cnt[i.c] ? cnt[i.c] + ' ekli' : ''}</span>` +
      `<span class="p">${ptsLabel(i)}${i.u ? `<small>/ ${esc(i.u)}</small>` : ''}</span><span class="plus">+</span></button>`).join('') + '<div class="cat-none" hidden>Aramayla eşleşen madde yok.</div></div></div>';
    const i = ORDER.indexOf(id), prev = ORDER[i - 1], next = ORDER[i + 1], nm = v => SEC[v] ? `${v} · ${esc(SEC[v].title)}` : v === 'ozet' ? 'Özet' : 'Makale aktar';
    h += `<div class="col"><div class="entries">${list.length ? list.map(entryHTML).join('') : '<p class="empty">Bu bölümde henüz kayıt yok. Listeden bir maddeye tıklayarak ekleyin.</p>'}</div>` +
      `<div class="pager">${prev ? `<button class="btn" data-view="${prev}">← ${nm(prev)}</button>` : '<span></span>'}${next ? `<button class="btn" data-view="${next}">${nm(next)} →</button>` : `<button class="btn pri" data-view="ozet">Özete dön</button>`}</div></div></div>`;
    $('#main').innerHTML = h;
  }
  const ORDER = USER ? ['ozet', 'aktar', ...K.sections.map(s => s.id), ...(UAK ? ['dosya'] : ['cizelge'])] : ['kisi'];
  const secTodo = (A, id) => { const l = todos(A).filter(t => t.sec === id); return (id === 'B' && !UAK ? projBox(A) : '') + (l.length ? todoHTML(l) : ''); };
  // EK-1 dipnotu (*): 30 puanın en fazla 20'si BAP yürütücülüğünden; yurt dışı araştırma şartı sağlanmışsa zorunlu puan 20
  function projBox(A) {
    const R = A.R, ab = state.settings.abroad, ok = K.yeniden ? R.yPro : R.proj >= R.projNeed && R.hasPI, bapSay = Math.min(H.bapMax, R.bap);
    const row = (t, v, n) => `<div class="pb-r"><span>${t}</span><b>${v}</b>${n ? `<small>${n}</small>` : ''}</div>`;
    if (K.yeniden) return `<div class="pbox ${ok ? 'ok' : 'no'}"><div class="pb-h"><b>Proje şartı</b><span>${ok ? 'Sağlandı' : 'Eksik'}</span><small>Bir Ar-Ge projesinde görev almış olmak; ya da ek SCI makale / patentten ${H.ekPuan} puan</small></div>` +
      row('Görev alınan Ar-Ge projesi (B.1–B.25)', R.nArge, '') + row('Ek SCI makale ve patent puanı', fmt(R.sciEk), `en düşük puanlı iki SCI makale makale şartına ayrıldı`) + '</div>';
    return `<div class="pbox ${ok ? 'ok' : 'no'}"><div class="pb-h"><b>Proje şartı</b><span>${fmt(R.proj)} / ${R.projNeed}</span>` +
      `<small>${ab ? `Yurt dışı araştırma şartı sağlandı: zorunlu puan ${H.proje} yerine ${H.projeYurtDisi}` : `Zorunlu puan ${H.proje}; yurt dışı araştırma şartını sağladıysanız Özet’te işaretleyin, ${H.projeYurtDisi} olur`}</small></div>` +
      row('BAP yürütücülüğü', fmt(bapSay), R.bap > H.bapMax ? `${fmt(R.bap)} puanın yalnızca ${H.bapMax} puanı sayıldı (tavan)` : `en fazla ${H.bapMax} puan sayılır`) +
      row('Diğer Ar-Ge projelerinde yürütücülük', fmt(R.pi), '') +
      row('Q1/Q2 makale ve tescilli patent / faydalı model / tasarım', fmt(R.extra), R.hasPI ? (R.exArt + R.exPat > 0 ? '' : 'makalede “Ek şartta kullan → Proje şartında” seçin') : 'en az bir yürütücülük olmadan sayılmaz') +
      '</div>';
  }
  const secSub = (s, S) => S.capped ? `tavan uygulandı (ham ${fmt(S.raw)})` : `${S.count} kayıt`;

  /* ---------- çizim ---------- */
  const views = {};
  function render() {
    const A = calcAll();
    if (!USER) state.view = 'kisi';
    if (!ONAYLI) { // onay verilmeden hiçbir ekran açılmaz
      $('#side').innerHTML = `<div class="brand"><div class="logo">AP</div><div><b>Atama Puanı</b><span>${esc(USER.name)}</span></div></div>`;
      $('#top').innerHTML = '<div class="tb-num"><b>Atama Puanı</b><span>Devam etmek için onay gerekiyor</span></div>';
      $('#foot').textContent = '';
      return void ($('#main').innerHTML = `<div class="sec-h"><div><div class="eyebrow">${esc(USER.name)}</div><h1>Aydınlatma ve sorumluluk reddi</h1></div></div>
        <section class="card"><form data-onayform>${onayHTML()}<div class="acts" style="margin-top:14px"><button class="btn pri" type="submit">Okudum, onaylıyorum</button>${store.users.length > 1 ? '<button class="btn" type="button" data-act="baska">Başka kullanıcıya geç</button>' : ''}</div></form></section>`);
    }
    renderSide(A); renderTop(A);
    $('#foot').textContent = `Kaynak: ${K.belge}. Bu araç ön hesaplama içindir; resmî değerlendirmede ${UAK ? 'ÜAK ve jüri' : 'komisyon'} kararı esastır. Veriler yalnızca bu bilgisayarda saklanır.`;
    document.body.classList.toggle('uak', UAK);
    document.title = USER ? `Atama Puanı · ${USER.name} · ${K.panelAd}` : 'Atama Puanı';
    if (state.view === 'ozet') renderOzet(A);
    else if (views[state.view]) views[state.view]($('#main'), A);
    else if (SEC[state.view]) renderSection(A, state.view);
    else { state.view = 'ozet'; renderOzet(A); }
  }
  // Yazarken odak kaybolmasın diye yalnızca sayıları tazeler.
  function refresh() {
    const A = calcAll();
    renderTop(A);
    K.sections.forEach(s => {
      const el = $(`[data-secpt="${s.id}"]`), p = A.sec[s.id].pts;
      if (el) { el.textContent = p > 0 ? fmt(p) : ''; el.classList.toggle('has', p > 0); }
    });
    const s = SEC[state.view];
    if (!s) return;
    $('[data-sectotal]').textContent = fmt(A.sec[s.id].pts);
    $('[data-secsub]').textContent = secSub(s, A.sec[s.id]);
    const st = $('[data-sectodo]'), th = secTodo(A, s.id); if (st && st.innerHTML !== th) st.innerHTML = th;
    document.querySelectorAll('.entry').forEach(card => {
      const e = byId(card.dataset.id); if (!e) return;
      const it = ITEM[e.c], c = calcEntry(e);
      $('[data-score]', card).textContent = fmt(c.pts);
      $('[data-bd]', card).innerHTML = breakdown(e, c, it);
      card.classList.toggle('out', c.out); card.classList.toggle('dil', c.dil);
      const pos = $('[data-f="pos"],[data-f="rol"]', card); if (pos) pos.disabled = c.n <= 1;
      card.classList.toggle('pre', !!c.pre);
    });
  }
  function go(view) {
    if (view === state.view) return window.scrollTo({ top: 0, behavior: 'smooth' });
    state.view = view; save(); render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    const m = $('#main'); m.classList.remove('vin'); void m.offsetWidth; m.classList.add('vin');
    const on = $('#side .nav.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  // Alt + ↑/↓: bölümler arasında hızlı geçiş
  document.addEventListener('keydown', ev => {
    if (!ev.altKey || (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp')) return;
    const i = ORDER.indexOf(state.view) + (ev.key === 'ArrowDown' ? 1 : -1);
    if (ORDER[i]) { ev.preventDefault(); go(ORDER[i]); }
  });
  function openPdf() {
    const emb = (window.KRITER_PDFS || {})[K.pdf];
    if (!emb) return void window.open(K.pdf, '_blank');
    fetch(emb).then(r => r.blob()).then(b => window.open(URL.createObjectURL(b), '_blank')); // tek dosyalık sürüm
  }

  /* ---------- olaylar ---------- */
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-view],[data-add],[data-act],[data-fopen],[data-fdel],[data-panel],[data-u],[data-clr]'); if (!t) return;
    if (t.dataset.clr) { // tarih alanını boşaltır
      ev.preventDefault(); state.settings[t.dataset.clr] = ''; if (t.dataset.clr === 'docDate') state.settings.docYear = '';
      save(); return render();
    }
    if (t.dataset.act === 'baska') { const i = store.users.indexOf(USER); store.active = store.users[(i + 1) % store.users.length].id; return reload(); }
    if (!ONAYLI) return;
    if (t.dataset.panel) { if (ADAY && t.dataset.panel !== PANEL) { save(); USER.panel = t.dataset.panel; reload(); } return; }
    if (t.dataset.u) return userAct(t.dataset.u, t.dataset.id);
    if (t.dataset.view) return go(t.dataset.view);
    if (t.dataset.add && state.skip[t.dataset.add]) return toast('Bu maddenin üzeri çizili. Eklemek için önce sağ tıklayıp çizgiyi kaldırın.');
    if (t.dataset.add) {
      // Liste yerinde kalsın ve art arda tıklanabilsin diye sayfa yeniden çizilmez; yeni satır en alta eklenir.
      const e = newEntry(t.dataset.add);
      addEntries([e]);
      const box = $('.entries'), empty = $('.empty', box); if (empty) empty.remove();
      box.insertAdjacentHTML('beforeend', entryHTML(e));
      box.lastElementChild.classList.add('flash');
      const n = state.entries.filter(x => x.c === e.c).length; $('[data-cnt]', t).textContent = n + ' ekli';
      refresh(); toast(`${ITEM[e.c].code} eklendi — aşağıda ${state.entries.filter(x => ITEM[x.c] && ITEM[x.c].sec === ITEM[e.c].sec).length}. satır`);
      return;
    }
    if (t.dataset.fopen) {
      return void idbGet(t.dataset.fopen).then(f => { if (f) window.open(URL.createObjectURL(f.blob), '_blank'); });
    }
    if (t.dataset.fdel) {
      const id = t.closest('[data-id]').dataset.id;
      return void idbDel(t.dataset.fdel).then(() => { fileIdx[id] = (fileIdx[id] || []).filter(f => f.id !== t.dataset.fdel); redrawFiles(id); });
    }
    const act = t.dataset.act;
    if (act === 'del') {
      const id = t.closest('.entry').dataset.id, nf = (fileIdx[id] || []).length, lk = ADAY && (byId(id) || {}).lk;
      if ((nf || lk) && !confirm((lk ? `Bu yayın ${OTEKI_AD} panelinde de kayıtlı; iki panelden birlikte silinecek. ` : '') + (nf ? `Ekli ${nf} belge de silinecek. ` : '') + 'Devam edilsin mi?')) return;
      state.entries = state.entries.filter(e => e.id !== id); save(); dropFiles(id); render();
    } else if (act === 'attach') {
      const inp = $('#file-doc'); inp.dataset.entry = t.closest('[data-id]').dataset.id; inp.click();
    } else if (act === 'hideskip') {
      state.hideSkip = !state.hideSkip; save();
      $('.cat').classList.toggle('hide-skip', state.hideSkip); syncSkipBtn();
    } else if (act === 'pdf') openPdf();
    else if (act === 'print') window.print();
    else if (act === 'export') exportAll();
    else if (act === 'import') $('#file-json').click();
    else if (act === 'reset') {
      if (confirm(`${USER.name} — ${K.panelAd} panelindeki tüm faaliyetler ve ekli belgeler silinecek.${ADAY ? ` Ortak yayınlar (makale, bildiri, kitap, patent) ${OTEKI_AD} panelinden de silinir.` : ''} Emin misiniz?`)) {
        Promise.all(state.entries.map(e => dropFiles(e.id))).then(() => { state.entries = []; save(); render(); });
      }
    }
  });

  // Sağ tık: yapılmayan / yapılmayacak maddenin ya da bölümün üzerini çizer; tekrar sağ tık geri alır.
  function syncSkipBtn() {
    const b = $('[data-act="hideskip"]'); if (!b) return;
    const n = document.querySelectorAll('.cat-r.skip').length;
    b.hidden = !n; b.textContent = state.hideSkip ? `Çizilen ${n} maddeyi göster` : 'Çizilenleri gizle';
  }
  document.addEventListener('contextmenu', ev => {
    const row = ev.target.closest('.cat-r'), nav = ev.target.closest('#side .nav[data-view]');
    if (row) {
      ev.preventDefault();
      const c = row.dataset.add;
      if (state.skip[c]) delete state.skip[c]; else state.skip[c] = true;
      row.classList.toggle('skip', !!state.skip[c]); save(); syncSkipBtn();
    } else if (nav && SEC[nav.dataset.view]) {
      ev.preventDefault();
      const id = nav.dataset.view;
      if (state.skipSec[id]) delete state.skipSec[id]; else state.skipSec[id] = true;
      nav.classList.toggle('skip', !!state.skipSec[id]); save();
    }
  });

  $('#file-doc').addEventListener('change', async ev => {
    const inp = ev.target, id = inp.dataset.entry, files = [...inp.files]; inp.value = '';
    if (!id || !files.length) return;
    try { await attachFiles(id, files); toast(`${files.length} belge eklendi.`); }
    catch (e) { toast('Belge kaydedilemedi: tarayıcı depolama alanı dolu olabilir.'); }
    redrawFiles(id);
  });

  // Yedek: etkin kullanıcının iki paneli + belgeleri (belgeler base64 olarak gömülür)
  const userEntryIds = u => new Set([...u.ata.entries, ...u.uak.entries].map(e => e.id));
  async function exportAll() {
    save();
    const ids = userEntryIds(USER), files = (await idbAll().catch(() => [])).filter(ownsFile(USER, ids));
    const enc = await Promise.all(files.map(f => new Promise(res => {
      const fr = new FileReader();
      fr.onload = () => res({ id: f.id, entry: f.entry, name: f.name, type: f.type, size: f.size, added: f.added, data: fr.result });
      fr.readAsDataURL(f.blob);
    })));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ tur: 'atama-puan-kullanici', v: 2, user: USER, files: enc })], { type: 'application/json' }));
    a.download = `atama-puan-${fold(USER.name).replace(/[^a-z0-9]+/g, '-') || 'yedek'}-${today()}.json`; a.click(); URL.revokeObjectURL(a.href);
    toast(`Yedek indirildi: ${USER.name}, ${ids.size} kayıt, ${enc.length} belge.`);
  }

  $('#file-json').addEventListener('change', async ev => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try {
      const s = JSON.parse(await f.text());
      const files = s.files || [];
      let u;
      if (s.user && s.user.ata && s.user.uak) { // kullanıcı yedeği: aynı kullanıcı varsa üzerine yazar, yoksa yeni kullanıcı olarak ekler
        u = fixUser(s.user);
        const i = store.users.findIndex(x => x.id === u.id);
        if (i >= 0) {
          if (!confirm(`“${store.users[i].name}” kullanıcısının mevcut kayıtları yedekteki kayıtlarla değiştirilecek. Devam edilsin mi?`)) return;
          await Promise.all([...userEntryIds(store.users[i])].map(dropFiles));
          store.users[i] = u;
        } else store.users.push(u);
      } else if (Array.isArray(s.entries)) { // tek kullanıcılı eski sürümün yedeği → etkin kullanıcının Atatürk Üni. paneli
        if (!USER) { u = newUser('Kullanıcı 1'); store.users.push(u); }
        else {
          u = USER;
          if (u.ata.entries.length && !confirm(`Bu eski biçimli bir yedek. “${u.name}” kullanıcısının Atatürk Üniversitesi panelindeki kayıtların yerine yüklenecek. Devam edilsin mi?`)) return;
          await Promise.all(u.ata.entries.map(e => dropFiles(e.id)));
        }
        u.ata = fixPanel(s, 'ata'); u.panel = 'ata';
      } else throw new Error('biçim');
      for (const x of files) {
        const blob = await (await fetch(x.data)).blob();
        await idbPut({ id: x.id, entry: x.entry, name: x.name, type: x.type, size: x.size, added: x.added, blob });
      }
      u[u.panel].view = 'ozet'; store.active = u.id; reload();
    } catch (e) { toast('Bu dosya bir yedek dosyası değil.'); }
  });

  /* ---------- KVKK aydınlatma ve sorumluluk reddi ---------- */
  function onayHTML() {
    return `<div class="legal">
      <h3>Kişisel verilerin korunması (KVKK) aydınlatma metni</h3>
      <ul>
        <li>Bu uygulamaya girdiğiniz ad, unvan tarihleri, yabancı dil puanı, yayın ve faaliyet kayıtları ile yüklediğiniz belgeler <b>yalnızca bu bilgisayarda</b> (tarayıcı / uygulama deposunda) saklanır. Uygulamanın bir sunucusu yoktur; verileriniz geliştiriciye ya da başka bir kişiye iletilmez, toplanmaz ve işlenmez.</li>
        <li>“Makale aktar” ve “Atıfları otomatik bul” işlevlerini kullandığınızda yazdığınız ORCID numarası, ad-soyad ya da DOI, yayın ve atıf bilgilerini getirmek için doğrudan bilgisayarınızdan ORCID, Crossref ve OpenAlex servislerine gönderilir. Bu servislerin kendi gizlilik koşulları geçerlidir; bu işlevleri kullanmak zorunda değilsiniz.</li>
        <li>Aynı bilgisayardaki diğer kullanıcılar şifre olmadan bu kayıtları açabilir. Yedek dosyaları ve oluşturulan PDF dosyaları şifrelenmez; bunların saklanması ve paylaşılması sizin sorumluluğunuzdadır.</li>
        <li>Başkasına ait kişisel veri içeren belgeleri (ör. öğrenci, ortak yazar bilgileri) yüklerken 6698 sayılı Kanun’a uymak sizin yükümlülüğünüzdür.</li>
        <li>Verilerinizi dilediğiniz an “Kullanıcılar” ekranından kullanıcıyı silerek kalıcı olarak kaldırabilirsiniz.</li>
      </ul>
      <h3>Sorumluluk reddi</h3>
      <ul>
        <li>Bu araç resmî bir kurum yazılımı değildir; Üniversitelerarası Kurul Başkanlığı, YÖK ya da Atatürk Üniversitesi ile bir bağı yoktur. Yalnızca <b>ön hesaplama ve dosya düzenleme</b> amacıyla hazırlanmıştır.</li>
        <li>Hesaplanan puanlar ve “sağlandı / eksik” sonuçları bağlayıcı değildir. Ölçütler değişmiş, yanlış yorumlanmış ya da eksik aktarılmış olabilir. Esas olan yürürlükteki mevzuat ile ilgili kurul, komisyon ve jüri kararlarıdır.</li>
        <li>Girilen bilgilerin, puanların, yüklenen belgelerin ve oluşturulan dosyaların doğruluğunu, eksiksizliğini ve güncel başvuru kılavuzuna uygunluğunu <b>kontrol etmek adayın sorumluluğundadır</b>.</li>
        <li>Bu aracın kullanılmasından doğabilecek hak kaybı, başvurunun reddi ya da iptali dâhil hiçbir doğrudan ya da dolaylı sonuç için <b>hiçbir mesuliyet kabul edilmez</b>.</li>
      </ul>
      <label class="chk"><input type="checkbox" name="onay" required><span>Aydınlatma metnini ve sorumluluk reddini okudum; verilerimin bu bilgisayarda saklanmasını ve bu koşulları kabul ediyorum.</span></label></div>`;
  }
  const onayla = u => { u.onay = { v: ONAY_SURUM, t: new Date().toISOString() }; };

  /* ---------- kullanıcılar ---------- */
  views.kisi = el => {
    const card = u => {
      const on = USER && u.id === USER.id, kd = u.ata.settings.kadro === 'doc' ? 'Doçent' : u.ata.settings.kadro === 'dry' ? 'Dr. Öğr. Üyesi yeniden atama' : 'Profesör', al = x => x.settings.alan === 'sag' ? 'Sağlık Bilimleri' : 'Mühendislik';
      return `<div class="ucard${on ? ' on' : ''}"><div class="av">${esc((u.name.trim()[0] || '?').toLocaleUpperCase('tr'))}</div>
        <div class="uinfo"><input type="text" value="${esc(u.name)}" data-uname="${u.id}" aria-label="Kullanıcı adı" title="Adı değiştirmek için yazın">
        <small>Atatürk Üni. · ${kd} · ${al(u.ata)}: <b>${u.ata.entries.length}</b> kayıt${u.ata.settings.kadro === 'doc' ? ` &nbsp;|&nbsp; ÜAK Doçentlik · ${al(u.uak)}: <b>${u.uak.entries.length}</b> kayıt` : ''}</small></div>
        <div class="acts">${on ? '<span class="tag">etkin</span>' : `<button class="btn sm pri" data-u="sec" data-id="${u.id}">Bu kullanıcıya geç</button>`}<button class="btn sm danger" data-u="sil" data-id="${u.id}">Sil</button></div></div>`;
    };
    el.innerHTML = `<div class="sec-h"><div><div class="eyebrow">Atama Puanı</div><h1>Kullanıcılar</h1></div></div>
      <p class="note">Her kullanıcının kayıtları, belgeleri ve ayarları ayrıdır. Doçent adayları hem ÜAK doçentlik puanını hem Atatürk Üniversitesi Doçent kadrosu atama puanını hesaplar; paneller soldan değiştirilir. Profesör adayları zaten doçent olduğundan onlarda yalnızca Atatürk Üniversitesi paneli açılır.</p>
      <section class="card"><h2>${store.users.length ? 'Kayıtlı kullanıcılar' : 'Hoş geldiniz'}</h2>
      ${store.users.length ? `<div class="ulist">${store.users.map(card).join('')}</div>` : '<p class="empty">Henüz kullanıcı yok. Adınızı yazıp ekleyerek başlayın.</p>'}
      <form class="uadd" data-uform><label class="fld grow"><span>Yeni kullanıcı</span><input type="text" name="ad" placeholder="Ad Soyad" maxlength="60" required></label>
      <label class="fld"><span>Ne hesaplanacak?</span><select name="hedef"><option value="uak">Doçentlik — ÜAK başvurusu ve Atatürk Üni. Doçent kadrosu</option><option value="prof">Profesörlük — Atatürk Üni. Profesör kadrosu</option><option value="dry">Dr. Öğr. Üyesi yeniden atama — Atatürk Üni.</option></select></label>
      <label class="fld"><span>Temel alan</span><select name="alan"><option value="muh">Mühendislik</option><option value="sag">Sağlık Bilimleri</option></select></label>
      ${onayHTML()}
      <button class="btn pri" type="submit">Onaylıyorum, kullanıcıyı ekle</button></form>
      <div class="acts" style="margin-top:14px"><button class="btn sm" data-act="import">Yedekten kullanıcı yükle</button>${USER ? '<button class="btn sm" data-act="export">Etkin kullanıcının yedeğini al</button><button class="btn sm" data-view="ozet">Özete dön</button>' : ''}</div></section>`;
  };
  function userAct(act, id) {
    const u = store.users.find(x => x.id === id); if (!u) return;
    if (act === 'sec') { save(); store.active = id; return reload(); }
    if (act === 'sil') {
      const n = userEntryIds(u).size;
      if (!confirm(`“${u.name}” kullanıcısı, ${n} kaydı ve ekli belgeleriyle birlikte silinecek. Bu işlem geri alınamaz. Emin misiniz?`)) return;
      Promise.all([...userEntryIds(u), ...Object.keys(fileIdx).filter(k => k.startsWith(`dosya:${u.id}:`))].map(dropFiles)).then(() => {
        store.users = store.users.filter(x => x.id !== id);
        if (store.active === id) store.active = store.users.length ? store.users[0].id : '';
        reload();
      });
    }
  }
  document.addEventListener('submit', ev => {
    const o = ev.target.closest('[data-onayform]');
    if (o) { ev.preventDefault(); if (!o.onay.checked) return; onayla(USER); return reload(); }
    const f = ev.target.closest('[data-uform]'); if (!f) return;
    ev.preventDefault();
    const ad = f.ad.value.trim(); if (!ad) return;
    if (!f.onay.checked) return toast('Kullanıcı eklemek için aydınlatma metnini ve sorumluluk reddini onaylamanız gerekir.');
    if (USER) save();
    const u = newUser(ad), doc = f.hedef.value === 'uak';
    u.panel = doc ? 'uak' : 'ata'; onayla(u);
    u.ata.settings.alan = u.uak.settings.alan = f.alan.value; u.ata.settings.kadro = doc ? 'doc' : f.hedef.value === 'dry' ? 'dry' : 'prof';
    store.users.push(u); store.active = u.id; reload();
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.user !== undefined) {
      if (el.value === '+') { el.value = USER.id; return go('kisi'); }
      save(); store.active = el.value; return reload();
    }
    if (el.dataset.uname) {
      const u = store.users.find(x => x.id === el.dataset.uname), ad = el.value.trim();
      if (u && ad) { u.name = ad; localStorage.setItem(LS, JSON.stringify(store)); render(); } else if (u) el.value = u.name;
    }
  });

  function setField(e, el) {
    const f = el.dataset.f;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.tagName === 'SELECT' && f !== 'c' && f !== 'use') v = parseInt(v, 10) || 0;
    if (f === 'c') e.tm = true; // tür elle seçildi: öteki panelden gelen tahmin artık üzerine yazmaz
    if (f === 'rol') e.rm = true;
    if (f === 'c' && ITEM[v] && ITEM[v].sec !== ITEM[e.c].sec) toast(`Kayıt “${ITEM[v].sec}. ${SEC[ITEM[v].sec].title}” maddesine taşındı.`);
    if (f === 'dt') e.dp = 'd'; // takvimden seçilen tarih gün kesinliğindedir
    if (f.startsWith('o.')) { e.o = e.o || {}; e.o[f.slice(2)] = v; } else e[f] = v;
    if (f === 'n') delete e.unk;
    if (f === 'pos') delete e.unk;
  }
  const main = $('#main');
  main.addEventListener('input', ev => {
    const el = ev.target;
    if (el.dataset.filter !== undefined) {
      const words = fold(el.value).split(' ').filter(Boolean); let shown = 0;
      document.querySelectorAll('.cat-r').forEach(r => { r.hidden = !words.every(w => r.dataset.tx.includes(w)); if (!r.hidden) shown++; });
      const none = $('.cat-none'); if (none) none.hidden = shown > 0;
      return;
    }
    const card = el.closest('.entry');
    if (!card || !el.dataset.f) return;
    const e = byId(card.dataset.id); if (!e) return;
    setField(e, el); save();
    if (el.dataset.re !== undefined) render(); else refresh();
  });
  // Boş tarih alanına tıklanınca bugünün tarihi gelir; takvimden seçilince değişir.
  // Böylece takvim (ve ok tuşları) 1980'lerden değil bugünden başlar.
  main.addEventListener('focusin', ev => {
    const el = ev.target;
    // Unvan tarihleri (doktora, doçentlik) kendiliğinden dolmaz: boş bırakılabilmeli ve yalnızca seçilen tarih kaydedilmeli.
    if (el.type !== 'date' || el.value || el.dataset.f !== 'dt') return;
    el.value = today();
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  ['input', 'change'].forEach(t => main.addEventListener(t, ev => { if (ev.isTrusted) delete ev.target.dataset.auto; }, true));
  main.addEventListener('focusout', ev => {
    const el = ev.target;
    if (el.type === 'date' && el.dataset.auto) { delete el.dataset.auto; el.value = ''; }
  });
  main.addEventListener('change', ev => {
    const el = ev.target, k = el.dataset.set;
    if (!k) return;
    state.settings[k] = el.type === 'checkbox' ? el.checked : el.value.trim();
    save();
    if (k === 'kadro' || k === 'alan') return reload(); // ölçüt seti değişir
    render();
  });

  // Özet ekranından kadro değiştirme: aynı kayıtlar farklı kadronun şartlarıyla yeniden hesaplanır
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-kadro]'); if (!b || UAK || !USER) return;
    if (state.settings.kadro === b.dataset.kadro) return;
    state.settings.kadro = b.dataset.kadro; state.view = 'ozet'; save(); reload();
  });

  window.APP = {
    K, UAK, USER, ADAY, ITEM, SEC, views, esc, fmt, num, toast, doc, when, tarih, render, go, save, newEntry, addEntries,
    fileIdx, idbGet, filesHTML, dosyaKey, fsize, fold, today, calcAll, calcEntry, requirements, reqOk, GROUPS, POS, r1, fmtP,
    get state() { return state; },
  };
  document.addEventListener('DOMContentLoaded', () => {
    render();
    idbAll().then(list => { indexFiles(list); if (list.length) render(); }).catch(() => { });
  });
})();
