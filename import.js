/* Makale içe aktarma: ORCID, DOI listesi, OpenAlex isim araması ve dosya/metin (BibTeX, RIS, Web of Science, Scholar CSV) */
(() => {
  'use strict';
  const APP = window.APP, { esc, toast, num } = APP;
  const OA = 'https://api.openalex.org';
  const SELECT = 'select=id,doi,title,publication_year,publication_date,type,open_access,authorships,primary_location';
  const TABS = [['orcid', 'ORCID'], ['dosya', 'Dosya / yapıştır'], ['doi', 'DOI listesi'], ['isim', 'İsimle ara']];
  const ui = { tab: 'orcid', cands: [], msg: '', err: false, busy: false, authors: [], text: '', dois: '', q: '' };

  const st = () => APP.state.settings;
  // Panele göre: makalelerin eklendiği bölüm, 'çeyrek seçilmedi' maddesi ve esas alınan unvan
  const UAK = APP.UAK, UN = APP.K.imp.unset, ASEC = APP.K.imp.sec, REFAD = APP.K.ref.ad;
  const isArt = it => !!it && (UAK ? it.share === 'art' : it.sec === 'A');
  const key = () => st().oaKey ? '&api_key=' + encodeURIComponent(st().oaKey) : '';
  const fold = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanOrcid = s => (String(s || '').match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/i) || [''])[0].toUpperCase();
  const cleanDoi = s => String(s || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/[.,;)\]]+$/, '').trim();

  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const MON_TR = ['oca', 'sub', 'mar', 'nis', 'may', 'haz', 'tem', 'agu', 'eyl', 'eki', 'kas', 'ara'];
  // "5", "05", "May", "MAY 15", "Mayıs" → 5; tanınmazsa 0
  function monthOf(v) {
    const s = String(v ?? '').trim();
    if (/^\d{1,2}$/.test(s)) { const n = +s; return n >= 1 && n <= 12 ? n : 0; }
    const t = fold(s).slice(0, 3);
    return Math.max(MON.indexOf(t), MON_TR.indexOf(t)) + 1;
  }

  const p2 = n => String(n).padStart(2, '0');
  // Bilinen kadarıyla tarih üretir; dp kesinliği gösterir ('d' gün, 'm' ay, 'y' yalnızca yıl)
  function dateOf(year, month, day) {
    const y = parseInt(year, 10) || 0, mo = monthOf(month);
    let d = mo ? parseInt(day, 10) || 0 : 0; if (d < 1 || d > 31) d = 0;
    if (!y) return { dt: '', dp: 'd' };
    return { dt: `${y}-${p2(mo || 1)}-${p2(d || 1)}`, dp: !mo ? 'y' : !d ? 'm' : 'd' };
  }

  async function jget(url, headers) {
    const r = await fetch(url, { headers });
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    return r.json();
  }
  const me = () => ({ orcid: cleanOrcid(st().orcid), surname: fold(st().surname) });

  function findMe(authors, who) {
    if (who.aid) { const i = authors.findIndex(a => a.id === who.aid); if (i >= 0) return i; }
    if (who.orcid) { const i = authors.findIndex(a => a.orcid && a.orcid.toUpperCase() === who.orcid); if (i >= 0) return i; }
    if (who.surname) {
      const want = who.surname.split(' ');
      return authors.findIndex(a => { const t = fold(a.name).split(' '); return want.every(w => t.includes(w)); });
    }
    return -1;
  }

  // Ortak aday biçimi
  function mk(o) {
    const n = Math.max(1, o.n || 1), idx = o.idx ?? -1;
    return {
      title: (o.title || '').replace(/<[^>]+>/g, '').trim() || '(başlıksız)', journal: o.journal || '', ...dateOf(o.year, o.month, o.day),
      doi: cleanDoi(o.doi).toLowerCase(), n, idx, corr: !!o.corr, oa: !!o.oa, intl: !!o.intl, c: o.c || UN,
      pos: idx < 0 ? 4 : o.corr ? 1 : Math.min(idx + 1, 4), unk: idx < 0 && n > 1, pr: idx === 0 || (n === 1 && !o.partial),
      partial: !!o.partial, on: true,
    };
  }

  function fromOpenAlex(w, who) {
    const au = (w.authorships || []).map(a => ({
      name: (a.author && a.author.display_name) || '', id: a.author && a.author.id,
      orcid: ((a.author && a.author.orcid) || '').replace('https://orcid.org/', ''),
      corr: !!a.is_corresponding, cc: (a.institutions || []).map(i => i.country_code).filter(Boolean),
    }));
    const idx = findMe(au, who), cc = new Set(au.flatMap(a => a.cc));
    const src = w.primary_location && w.primary_location.source;
    // OpenAlex bilinmeyen ay/günü 01 ile doldurur; 01'leri "bilinmiyor" sayıyoruz.
    const pd = w.publication_date || '', pm = pd.slice(5, 7), pg = pd.slice(8, 10), yearOnly = pm === '01' && pg === '01';
    return mk({
      title: w.title, journal: src && src.display_name, year: w.publication_year, month: yearOnly ? '' : pm, day: pg === '01' ? '' : pg, doi: w.doi, n: au.length, idx,
      corr: idx >= 0 && au[idx].corr, oa: ['gold', 'hybrid', 'diamond'].includes(w.open_access && w.open_access.oa_status), intl: cc.size > 1,
    });
  }
  function fromCrossref(m, who) {
    const au = (m.author || []).map(a => ({ name: [a.given, a.family].filter(Boolean).join(' '), orcid: cleanOrcid(a.ORCID) }));
    const d = (m.published || m.issued || {})['date-parts'];
    return mk({
      title: (m.title || [])[0], journal: (m['container-title'] || [])[0], year: d && d[0] && d[0][0], month: d && d[0] && d[0][1], day: d && d[0] && d[0][2], doi: m.DOI, n: au.length,
      idx: findMe(au, who), oa: (m.license || []).some(l => /creativecommons/i.test(l.URL || '')),
    });
  }
  async function byDoi(doi, who) {
    try { return fromOpenAlex(await jget(`${OA}/works/doi:${encodeURIComponent(doi)}?${SELECT}${key()}`), who); }
    catch (e) {
      const j = await jget('https://api.crossref.org/works/' + encodeURIComponent(doi));
      return fromCrossref(j.message, who);
    }
  }
  async function enrich(list, who, label) {
    const out = [];
    for (let i = 0; i < list.length; i += 5) {
      status(`${label}: ${Math.min(i + 5, list.length)} / ${list.length} yayın alınıyor…`);
      const part = await Promise.all(list.slice(i, i + 5).map(async x => {
        if (!x.doi) return mk(Object.assign({ partial: true }, x));
        try { const c = await byDoi(x.doi, who); if (c.dp === 'y' && x.month) Object.assign(c, dateOf(x.year || c.dt.slice(0, 4), x.month, x.day)); return c; } catch (e) { return x.title === x.doi ? null : mk(Object.assign({ partial: true }, x)); }
      }));
      out.push(...part);
    }
    enrich.failed = out.filter(x => !x).length;
    return out.filter(Boolean);
  }

  /* ---------- kaynaklar ---------- */
  async function runOrcid() {
    const id = cleanOrcid(st().orcid);
    if (!id) return status('Geçerli bir ORCID iD girin (0000-0000-0000-0000).', true);
    const j = await jget(`https://pub.orcid.org/v3.0/${id}/works`, { Accept: 'application/json' });
    let old = 0;
    const list = [];
    for (const g of j.group || []) {
      const w = (g['work-summary'] || [])[0]; if (!w) continue;
      const ids = ((g['external-ids'] || {})['external-id'] || []);
      const doi = (ids.find(x => x['external-id-type'] === 'doi') || {})['external-id-value'];
      const type = w.type || '';
      if (!/journal-article|review/i.test(type)) continue;
      const pd = w['publication-date'] || {}, year = pd.year && pd.year.value, month = pd.month && pd.month.value, day = pd.day && pd.day.value;
      const dd = dateOf(year, month, day);
      // unvan öncesi yayınlar atlanmaz: listede işaretsiz gelir, öteki panelde (ÜAK) puanlanabilsin diye istenirse eklenir
      list.push({ title: w.title && w.title.title && w.title.title.value, journal: w['journal-title'] && w['journal-title'].value, year, month, day, doi: doi ? cleanDoi(doi) : '' });
    }
    if (!list.length) return status(old ? `ORCID kaydındaki ${old} makalenin tamamı ${REFAD} tarihinden eski.` : 'Bu ORCID kaydında herkese açık dergi makalesi bulunamadı.', true);
    setCands(await enrich(list, me(), 'ORCID'), old ? `${old} makale ${REFAD} tarihinden eski olduğu için atlandı.` : '');
  }

  async function runDois() {
    const dois = [...new Set((ui.dois.match(/10\.\d{4,9}\/[^\s"<>]+/g) || []).map(cleanDoi))];
    if (!dois.length) return status('Metinde DOI bulunamadı. DOI’ler 10. ile başlar (örn. 10.1016/j.surfcoat.2024.130000).', true);
    const list = await enrich(dois.map(doi => ({ doi, title: doi })), me(), 'DOI');
    if (!list.length) return status('DOI’lerin hiçbiri OpenAlex veya Crossref’te bulunamadı.', true);
    setCands(list, enrich.failed ? `${enrich.failed} DOI bulunamadı.` : '');
  }

  async function searchAuthors() {
    const q = ui.q.trim(); if (!q) return status('Aranacak adı yazın.', true);
    status('OpenAlex’te yazar aranıyor…');
    const j = await jget(`${OA}/authors?search=${encodeURIComponent(q)}&per-page=8&select=id,display_name,works_count,last_known_institutions${key()}`);
    ui.authors = (j.results || []).map(a => ({
      id: a.id, name: a.display_name, works: a.works_count,
      inst: ((a.last_known_institutions || [])[0] || {}).display_name || '',
    }));
    status(ui.authors.length ? 'Kendi profilinizi seçin:' : 'Eşleşen yazar bulunamadı.', !ui.authors.length);
    draw();
  }
  async function runAuthor(aid) {
    const D = UAK ? null : APP.doc();
    status('Yayınlar alınıyor…');
    const f = `author.id:${aid.replace('https://openalex.org/', '')},type:article|review` + (D ? `,from_publication_date:${D.y}-${String(D.m || 1).padStart(2, '0')}-01` : '');
    const j = await jget(`${OA}/works?filter=${f}&per-page=200&sort=publication_year:desc&${SELECT}${key()}`);
    setCands((j.results || []).map(w => fromOpenAlex(w, { aid })));
  }

  /* ---------- dosya ayrıştırıcılar ---------- */
  const splitAuthors = s => String(s || '').split(/\s+and\s+|;/).map(a => a.trim()).filter(Boolean).map(a => {
    const m = a.split(','); return { name: m.length > 1 ? `${m.slice(1).join(' ').trim()} ${m[0].trim()}` : a };
  });
  function candFromAuthors(o, authors, who) {
    const more = authors.some(a => /^(\.\.\.|…|others)$/i.test(a.name.trim()));
    return mk(Object.assign(o, { n: authors.length, idx: findMe(authors, who), partial: o.partial || more || !authors.length }));
  }

  function parseBib(txt, who) {
    const out = [], re = /@(\w+)\s*\{/g; let m, skipped = 0;
    const tex = s => s.replace(/\\i\b/g, 'i').replace(/\\[`'"^~=.]|\\[a-zA-Z]+\s?/g, '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
    while ((m = re.exec(txt))) {
      let i = re.lastIndex, d = 1; const start = i;
      while (i < txt.length && d > 0) { if (txt[i] === '{') d++; else if (txt[i] === '}') d--; i++; }
      const body = txt.slice(start, i - 1); re.lastIndex = i;
      const type = m[1].toLowerCase();
      if (/comment|string|preamble/.test(type)) continue;
      const f = {}, fr = /([A-Za-z][\w-]*)\s*=\s*/g; fr.lastIndex = body.indexOf(',') + 1; let fm;
      while ((fm = fr.exec(body))) {
        let j = fr.lastIndex, v = '';
        if (body[j] === '{') { let dd = 0, k = j; do { if (body[k] === '{') dd++; else if (body[k] === '}') dd--; k++; } while (dd > 0 && k < body.length); v = body.slice(j + 1, k - 1); j = k; }
        else if (body[j] === '"') { let k = j + 1; while (k < body.length && !(body[k] === '"' && body[k - 1] !== '\\')) k++; v = body.slice(j + 1, k); j = k + 1; }
        else { const k = body.indexOf(',', j); v = body.slice(j, k < 0 ? body.length : k); j = k < 0 ? body.length : k; }
        f[fm[1].toLowerCase()] = tex(v); fr.lastIndex = j;
      }
      if (type !== 'article') { skipped++; continue; }
      out.push(candFromAuthors({ title: f.title, journal: f.journal || f.journaltitle, year: (f.year || f.date || '').slice(0, 4), month: f.month || (/^\d{4}-(\d{2})/.exec(f.date || '') || [])[1], day: f.day || (/^\d{4}-\d{2}-(\d{2})/.exec(f.date || '') || [])[1], doi: f.doi }, splitAuthors(f.author), who));
    }
    return { out, skipped };
  }

  function parseRis(txt, who) {
    const out = []; let cur = null, skipped = 0;
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^([A-Z][A-Z0-9])\s{1,2}-\s?(.*)$/); if (!m) continue;
      const [, tag, val] = m;
      if (tag === 'TY') cur = { ty: val.trim(), au: [] };
      else if (!cur) continue;
      else if (tag === 'ER') {
        if (/JOUR/.test(cur.ty)) out.push(candFromAuthors({ title: cur.ti, journal: cur.jo, year: cur.py, month: cur.mo, day: cur.dy, doi: cur.doi }, cur.au, who)); else skipped++;
        cur = null;
      } else if (tag === 'AU' || tag === 'A1') cur.au.push(...splitAuthors(val));
      else if ((tag === 'TI' || tag === 'T1') && !cur.ti) cur.ti = val;
      else if ((tag === 'JO' || tag === 'JF' || tag === 'T2') && !cur.jo) cur.jo = val;
      else if ((tag === 'PY' || tag === 'Y1' || tag === 'DA') && !cur.mo && /^\d{4}[\/-]\d{1,2}/.test(val)) { cur.mo = val.split(/[\/-]/)[1]; cur.dy = val.split(/[\/-]/)[2]; cur.py = cur.py || val.slice(0, 4); }
      else if ((tag === 'PY' || tag === 'Y1') && !cur.py) cur.py = (val.match(/\d{4}/) || [''])[0];
      else if (tag === 'DO') cur.doi = val;
    }
    return { out, skipped };
  }

  // Web of Science kaydından aday üretir (alan adları WoS etiketleridir)
  function wosCand(r, who) {
    const authors = (r.AU || []).map(a => { const m = a.split(','); return { name: m.length > 1 ? `${m[1].trim()} ${m[0].trim()}` : a }; });
    const countries = new Set((r.C1 || []).map(a => {
      const last = a.replace(/\.$/, '').split(',').pop().trim();
      return /USA$/.test(last) ? 'usa' : fold(last).replace(/^turkey$/, 'turkiye');
    }).filter(Boolean));
    const idx = findMe(authors, who), we = (r.WE || []).join(' '), rp = fold((r.RP || []).join(' '));
    const core = /Science Citation Index Expanded|Social Science Citation Index|Arts &|Arts and Humanities/i.test(we);
    return mk({
      title: (r.TI || []).join(' '), journal: (r.SO || []).join(' ').replace(/\b([A-Z])([A-Z]+)/g, (_, a, b) => a + b.toLowerCase()), year: (r.PY || [])[0] || ((r.EA || [])[0] || '').slice(-4), month: (r.PD || [])[0] || (r.EA || [])[0], day: (/\b\d{1,2}\b/.exec((r.PD || [])[0] || '') || [])[0], doi: (r.DI || [])[0],
      n: authors.length, idx, corr: !!who.surname && rp.includes(who.surname), oa: /gold|hybrid/i.test((r.OA || []).join(' ')),
      intl: countries.size > 1, c: !core && /Emerging Sources/i.test(we) ? (UAK ? '1.c' : 'A.6') : UN,
    });
  }
  function parseWosPlain(txt, who) {
    const out = []; let rec = null, tag = '', skipped = 0;
    for (const line of txt.split(/\r?\n/)) {
      if (/^ER\b/.test(line)) {
        if (rec) { if (/^J/.test((rec.PT || ['J'])[0]) && !/Meeting Abstract|Editorial|Correction/i.test((rec.DT || []).join(' '))) out.push(wosCand(rec, who)); else skipped++; }
        rec = null; continue;
      }
      const m = line.match(/^([A-Z][A-Z0-9]) (.*)$/);
      if (m) { if (m[1] === 'PT') rec = {}; if (!rec) continue; tag = m[1]; (rec[tag] = rec[tag] || []).push(m[2]); }
      else if (rec && tag && /^\s{2,}\S/.test(line)) {
        const v = line.trim();
        if (tag === 'AU' || tag === 'AF' || tag === 'C1') rec[tag].push(v); else rec[tag][rec[tag].length - 1] += ' ' + v;
      }
    }
    return { out, skipped };
  }
  function parseWosTab(txt, who) {
    const rows = txt.split(/\r?\n/).filter(Boolean).map(l => l.split('\t')), head = rows.shift().map(h => h.replace(/^﻿/, '').trim());
    const col = k => head.indexOf(k), out = []; let skipped = 0;
    for (const r of rows) {
      const g = k => (col(k) >= 0 ? r[col(k)] || '' : '');
      if (g('PT') && !/^J/.test(g('PT'))) { skipped++; continue; }
      out.push(wosCand({ AU: g('AU').split(';').map(s => s.trim()).filter(Boolean), TI: [g('TI')], SO: [g('SO')], PY: [g('PY')], PD: [g('PD')], EA: [g('EA')], DI: [g('DI')], WE: [g('WE')], OA: [g('OA')], RP: [g('RP')], C1: g('C1').split(/;\s*(?=\[)/).filter(Boolean) }, who));
    }
    return { out, skipped };
  }

  function parseCsv(txt) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(c => c !== '')) rows.push(row); row = []; }
      else cur += ch;
    }
    row.push(cur); if (row.some(c => c !== '')) rows.push(row);
    return rows;
  }
  function parseScholarCsv(txt, who) {
    const rows = parseCsv(txt.replace(/^﻿/, '')), head = rows.shift().map(h => h.trim().toLowerCase());
    const col = (...ks) => head.findIndex(h => ks.includes(h));
    const cA = col('authors', 'author', 'yazarlar'), cT = col('title', 'başlık'), cJ = col('publication', 'journal', 'source title', 'yayın'), cY = col('year', 'yıl'), cD = col('doi');
    const out = rows.filter(r => r[cT]).map(r => candFromAuthors({ title: r[cT], journal: cJ >= 0 ? r[cJ] : '', year: cY >= 0 ? r[cY] : '', doi: cD >= 0 ? r[cD] : '' }, splitAuthors(cA >= 0 ? r[cA] : ''), who));
    return { out, skipped: 0 };
  }

  function parseAny(txt) {
    const who = me(), t = txt.replace(/^﻿/, '');
    const first = (t.split(/\r?\n/).find(l => l.trim()) || '');
    if (/^FN |^PT [JBSP]\b/m.test(t) && /^ER\b/m.test(t)) return ['Web of Science', parseWosPlain(t, who)];
    if (first.includes('\t') && /(^|\t)AU(\t|$)/.test(first)) return ['Web of Science', parseWosTab(t, who)];
    if (/@\w+\s*\{/.test(t)) return ['BibTeX', parseBib(t, who)];
    if (/^TY\s{1,2}-/m.test(t)) return ['RIS', parseRis(t, who)];
    if (/title|başlık/i.test(first) && first.includes(',')) return ['CSV', parseScholarCsv(t, who)];
    return [null, null];
  }
  function runText(txt) {
    const [kind, res] = parseAny(txt || '');
    if (!kind) return status('Biçim tanınamadı. BibTeX (.bib), RIS (.ris), Web of Science (düz metin / sekmeyle ayrılmış) veya Google Scholar CSV bekleniyor.', true);
    if (!res.out.length) return status(`${kind} dosyasında dergi makalesi bulunamadı.`, true);
    setCands(res.out, `${kind} biçimi algılandı.` + (res.skipped ? ` Makale olmayan ${res.skipped} kayıt atlandı.` : ''));
  }

  /* ---------- aday listesi ---------- */
  function setCands(list, extra) {
    const have = APP.state.entries.filter(e => isArt(APP.ITEM[e.c]));
    const dois = new Set(have.map(e => (e.doi || '').toLowerCase()).filter(Boolean)), titles = new Set(have.map(e => fold(e.d)).filter(Boolean));
    const seen = new Set();
    ui.cands = list.filter(c => { const k = c.doi || fold(c.title); if (seen.has(k)) return false; seen.add(k); return true; });
    for (const c of ui.cands) {
      c.dup = (c.doi && dois.has(c.doi)) || titles.has(fold(c.title));
      c.old = APP.when(c.dt, c.dp) === -1;
      c.on = !c.dup && (UAK || !c.old);
    }
    ui.cands.sort((a, b) => b.dt.localeCompare(a.dt));
    ui.authors = [];
    const unk = ui.cands.filter(c => c.unk).length;
    status(`${ui.cands.length} makale bulundu. ${extra || ''}` + (unk ? ` ${unk} makalede yazar sıranız belirlenemedi${st().surname || st().orcid ? '' : ' — yukarıya soyadınızı yazıp yeniden deneyin'}.` : ''));
    draw();
  }
  function commit() {
    const pick = ui.cands.filter(c => c.on);
    if (!pick.length) return toast('Eklenecek makale seçilmedi.');
    APP.addEntries(pick.map(c => APP.newEntry(c.c, {
      d: c.title, j: c.journal, dt: c.dt, dp: c.dp, doi: c.doi, n: c.n, pos: c.pos, idx: c.idx, pr: c.pr, oa: c.oa, intl: c.intl, ...(c.unk ? { unk: true } : {}),
    })));
    const unset = pick.filter(c => c.c === UN).length;
    ui.cands = []; ui.msg = '';
    APP.go(ASEC);
    toast(`${pick.length} makale eklendi.` + (unset ? ` ${unset} makale için çeyrek seçin.` : ''));
  }

  /* ---------- arayüz ---------- */
  let root = null;
  function status(msg, err) { ui.msg = msg; ui.err = !!err; const el = root && root.querySelector('.status'); if (el) { el.textContent = msg; el.classList.toggle('err', !!err); } }
  async function guard(fn) {
    if (ui.busy) return; ui.busy = true; status('Çalışıyor…');
    try { await fn(); }
    catch (e) {
      status(e.status === 429 || e.status === 403 ? 'Servis istek sınırına takıldı. Biraz sonra yeniden deneyin ya da ORCID / dosya yolunu kullanın.' :
        e.status === 404 ? 'Kayıt bulunamadı. Girdiğiniz bilgiyi kontrol edin.' : 'Servise ulaşılamadı (' + e.message + '). İnternet bağlantınızı kontrol edin.', true);
    }
    ui.busy = false;
  }

  function pane() {
    const s = st();
    if (ui.tab === 'orcid') return `<p class="how">ORCID kaydınızdaki herkese açık dergi makaleleri alınır; yazar sayısı, sıranız, açık erişim ve uluslararası iş birliği bilgisi DOI üzerinden OpenAlex / Crossref’ten tamamlanır. AVESİS ve Web of Science profilinizi ORCID ile eşlediyseniz en kolay yol budur.</p>
      <div class="row"><label class="fld"><span>ORCID iD</span><input type="text" data-s="orcid" value="${esc(s.orcid)}" placeholder="0000-0000-0000-0000"></label><button class="btn pri" data-imp="orcid">Yayınları getir</button></div>`;
    if (ui.tab === 'doi') return `<p class="how">AVESİS, Web of Science, Scopus veya özgeçmişinizden kopyaladığınız metni olduğu gibi yapıştırın; içindeki DOI’ler ayıklanır.</p>
      <textarea data-u="dois" placeholder="10.1016/j.surfcoat.2024.130000&#10;https://doi.org/10.1007/s11665-023-08000-0">${esc(ui.dois)}</textarea>
      <div class="row"><button class="btn pri" data-imp="doi">DOI’leri çözümle</button></div>`;
    if (ui.tab === 'isim') return `<p class="how">OpenAlex’teki yazar profilinizden yayınlarınızı alır. Anahtarsız kullanımda günlük istek sınırı düşüktür; sınıra takılırsanız ücretsiz OpenAlex API anahtarınızı girebilir ya da ORCID sekmesini kullanabilirsiniz.</p>
      <div class="row"><label class="fld"><span>Ad Soyad</span><input type="text" data-u="q" value="${esc(ui.q)}" placeholder="Ad Soyad"></label>
      <label class="fld"><span>OpenAlex API anahtarı (isteğe bağlı)</span><input type="text" data-s="oaKey" value="${esc(s.oaKey)}"></label><button class="btn pri" data-imp="isim">Ara</button></div>
      ${ui.authors.length ? `<div class="auth-list">${ui.authors.map(a => `<button class="btn" data-author="${esc(a.id)}"><b>${esc(a.name)}</b> <small>${esc(a.inst)} · ${a.works} yayın</small></button>`).join('')}</div>` : ''}`;
    return `<div class="drop" data-drop><b>Dosyayı buraya bırakın</b> ya da <a data-imp="pick">bilgisayardan seçin</a><br><small>.bib · .ris · .txt · .csv</small></div>
      <textarea data-u="text" placeholder="…veya dosya içeriğini buraya yapıştırın">${esc(ui.text)}</textarea>
      <div class="row"><button class="btn pri" data-imp="text">Metni çözümle</button></div>
      <details class="how"><summary>Dosyayı nereden alırım?</summary><ul>
        <li><b>Google Scholar:</b> profilinizde makaleleri işaretleyin → <i>Dışa aktar</i> → BibTeX veya CSV. Scholar uzun yazar listelerini kısaltabilir; yazar sayısını kontrol edin.</li>
        <li><b>Web of Science:</b> yayın listenizde <i>Export</i> → <i>Plain text file</i> veya <i>Tab delimited file</i>, içerik olarak <i>Full Record</i>. Bu biçimde açık erişim, yazar adresleri ve endeks bilgisi de gelir.</li>
        <li><b>Scopus / Mendeley / Zotero / EndNote:</b> BibTeX veya RIS olarak dışa aktarın.</li>
        <li><b>AVESİS:</b> doğrudan bağlantı sunmuyor; yayın sayfanızdaki listeyi kopyalayıp <i>DOI listesi</i> sekmesine yapıştırın ya da ORCID kullanın.</li></ul></details>
      <input type="file" data-file accept=".bib,.ris,.txt,.csv,.tsv,.ciw" hidden>`;
  }

  function candsHTML() {
    if (!ui.cands.length) return '';
    const types = APP.K.sections.flatMap(x => x.items.filter(isArt)), nOn = ui.cands.filter(c => c.on).length;
    return `<section class="card"><div class="cands-h"><h2>Bulunan makaleler</h2><div class="acts">
        <button class="btn sm" data-imp="all">Tümünü seç</button><button class="btn sm" data-imp="none">Seçimi kaldır</button>
        <button class="btn pri sm" data-imp="commit">Seçilen ${nOn} makaleyi ekle</button></div></div><div class="cands">` +
      ui.cands.map((c, i) => `<div class="cand${c.on ? '' : ' off'}"><input type="checkbox" data-ci="${i}" ${c.on ? 'checked' : ''} aria-label="Seç">
        <div><b>${esc(c.title)}</b><div class="meta">${esc([c.journal, APP.tarih(c.dt, c.dp)].filter(Boolean).join(' · '))}${c.dt && c.dp === 'y' ? ' <span class="tag w">ay yok</span>' : ''}${c.n > 1 || !c.partial ? ` · ${c.n} yazar` + (c.idx >= 0 ? `, ${c.idx + 1}. sıradasınız` : '') : ''}</div>
        ${c.dup ? '<span class="tag m">zaten ekli</span>' : ''}${c.old ? `<span class="tag m">${REFAD} öncesi</span>` : ''}${c.corr ? '<span class="tag">sorumlu yazar</span>' : ''}${(UAK ? c.n <= 1 || (APP.K.sag && c.idx === 0) : c.pr) ? '<span class="tag">başlıca yazar</span>' : ''}${c.oa ? '<span class="tag">açık erişim</span>' : ''}${c.intl ? '<span class="tag">uluslararası iş birliği</span>' : ''}${c.unk ? '<span class="tag w">sıra bulunamadı</span>' : ''}${c.partial ? '<span class="tag w">yazar bilgisi eksik</span>' : ''}</div>
        <select data-cc="${i}" aria-label="Endeks ve çeyrek">${types.map(t => `<option value="${t.c}"${t.c === c.c ? ' selected' : ''}>${t.c === UN ? 'Çeyrek: sonra seçeceğim' : esc(t.code + ' · ' + t.t.split(' dergide')[0])}</option>`).join('')}</select></div>`).join('') +
      `</div><p class="hint" style="margin-top:12px">Çeyrek (Q) bilgisi lisanslı JCR / SJR verisi olduğu için otomatik gelmez; makalenin yayımlandığı yıldaki çeyreği burada ya da ekledikten sonra seçin. Açık erişim ve iş birliği işaretleri tahmindir, ekledikten sonra düzeltebilirsiniz.</p></section>`;
  }

  const dateFld = (key, label) => `<label class="fld"><span>${label} (gün.ay.yıl)</span><div class="dtw"><input type="date" data-s="${key}" value="${esc(st()[key])}" max="${APP.today()}"><button type="button" class="x" data-clr="${key}" title="Tarihi temizle" aria-label="Tarihi temizle">✕</button></div></label>`;
  const tarihUyari = s => (s.phdDate && s.phdDate > APP.today()) || (s.docDate && s.docDate > APP.today()) ? ' <b class="w">Girilen tarih bugünden ileride; kontrol edin.</b>'
    : s.phdDate && s.docDate && s.docDate <= s.phdDate ? ' <b class="w">Doçentlik tarihi doktora bitiş tarihinden önce görünüyor; kontrol edin.</b>' : '';
  function draw() {
    if (!root) return;
    const s = st();
    root.innerHTML = `<div class="sec-h"><div><div class="eyebrow">${UAK ? 'Yayın · 1–3. maddeler' : 'Araştırma · A bölümü'}</div><h1><span class="k">⇩</span>Makale aktar</h1></div></div>
      <p class="note">Yayın listenizi dışarıdan alıp ${UAK ? '“1. Uluslararası Makale” maddesine ekleyin; ulusal ya da tezden üretilmiş makalelerin türünü listeden seçtiğinizde kayıt ilgili maddeye geçer.' : 'A (Makale) bölümüne ekleyin.'} Sorgular doğrudan tarayıcınızdan ilgili servise gider; başka hiçbir yere veri gönderilmez.</p>
      <section class="card"><div class="pane"><div class="row">
        <label class="fld"><span>Soyadınız (yazar sıranızı bulmak için)</span><input type="text" data-s="surname" value="${esc(s.surname)}" placeholder="Soyad"></label>
        ${APP.K.yeniden ? dateFld('sonAtama', 'Son atama tarihi (isteğe bağlı)') : APP.ADAY ? dateFld('phdDate', UAK && APP.K.sag ? 'Doktora / uzmanlık bitiş tarihi' : 'Doktora bitiş tarihi') + dateFld('docDate', 'Doçentlik tarihi (yoksa boş bırakın)') : dateFld('docDate', 'Doçentlik tarihi')}</div>
        <p class="hint">${APP.K.yeniden ? 'Son atama tarihinizi girerseniz bu tarihten önceki yayınlar listede seçilmeden gelir; boş bırakırsanız tüm yayınlar seçili gelir.' : APP.ADAY ? `Doçent adayı olarak hesap doktora bitiş (mezuniyet) tarihinize göre yapılır: bu tarihten önceki yayınlar ${UAK ? '“unvan öncesi” olarak eklenir, yalnızca toplam puana sayılır' : 'listede seçilmeden gelir, puanlanmaz'}. Doçentlik tarihi bu hesapta kullanılmaz; doçent değilseniz boş bırakın.` : 'Doçentlik tarihinizden önceki yayınlar listede seçilmeden gelir, puanlanmaz.'}${tarihUyari(s)}</p></div>
        <div class="tabs">${TABS.map(([k, t]) => `<button class="tab${ui.tab === k ? ' on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>
        <div class="pane">${pane()}<div class="status${ui.err ? ' err' : ''}">${esc(ui.msg)}</div></div></section>${candsHTML()}`;
  }

  APP.views.aktar = el => { root = el; draw(); };

  const main = document.getElementById('main');
  main.addEventListener('input', ev => {
    const el = ev.target;
    if (el.dataset.s) { st()[el.dataset.s] = el.value.trim(); APP.save(); }
    else if (el.dataset.u) ui[el.dataset.u] = el.value;
  });
  main.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.ci !== undefined) { ui.cands[+el.dataset.ci].on = el.checked; draw(); }
    else if (el.dataset.cc !== undefined) ui.cands[+el.dataset.cc].c = el.value;
    else if (el.dataset.file !== undefined && el.files[0]) el.files[0].text().then(t => { ui.text = ''; runText(t); });
  });
  main.addEventListener('click', ev => {
    const t = ev.target.closest('[data-tab],[data-imp],[data-author]'); if (!t || APP.state.view !== 'aktar') return;
    if (t.dataset.tab) { ui.tab = t.dataset.tab; ui.msg = ''; ui.err = false; return draw(); }
    if (t.dataset.author) return guard(() => runAuthor(t.dataset.author));
    const a = t.dataset.imp;
    if (a === 'orcid') guard(runOrcid);
    else if (a === 'doi') guard(runDois);
    else if (a === 'isim') guard(searchAuthors);
    else if (a === 'text') runText(ui.text);
    else if (a === 'pick') root.querySelector('[data-file]').click();
    else if (a === 'all' || a === 'none') { ui.cands.forEach(c => { c.on = a === 'all' && !c.dup; }); draw(); }
    else if (a === 'commit') commit();
  });
  ['dragover', 'dragleave', 'drop'].forEach(type => main.addEventListener(type, ev => {
    const d = ev.target.closest && ev.target.closest('[data-drop]'); if (!d) return;
    ev.preventDefault(); d.classList.toggle('over', type === 'dragover');
    if (type === 'drop' && ev.dataTransfer.files[0]) ev.dataTransfer.files[0].text().then(runText);
  }));
})();
