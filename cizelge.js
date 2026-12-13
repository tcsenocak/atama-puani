/* Puan çizelgesi — kayıtların madde madde, yazar payı hesabıyla döküldüğü çıktı (ekran önizlemesi + Word .docx)
   Çekirdek (CIZELGE.docx / CIZELGE.html) arayüzden bağımsızdır; Node ile de çalışır.
   Model: { baslik, ust:[[etiket, değer]], gruplar:[{ ad, toplam, bolumler:[{ id, ad, not, puan,
            maddeler:[{ kod, ad, taban, satirlar:[{ no, ad, alt, hesap:[satır], puan }], ara }] }] }],
            genel, kosullar:[{ ad, durum, ac }], notlar:[metin] } */
(() => {
  'use strict';
  const xe = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* ---------- zip (sıkıştırmasız) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const [name, text] of files) {
      const nm = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true);
      h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), nm, data); cen.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + data.length;
    }
    const cs = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    const all = [...parts, ...cen, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
    let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
    return out;
  }

  /* ---------- Word (.docx) ---------- */
  const W = [1150, 5200, 2756, 1100], WT = W.reduce((a, b) => a + b, 0);
  const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.c ? `<w:color w:val="${o.c}"/>` : ''}<w:sz w:val="${o.sz || 18}"/><w:szCs w:val="${o.sz || 18}"/></w:rPr><w:t xml:space="preserve">${xe(t)}</w:t></w:r>`;
  const par = (t, o = {}) => `<w:p><w:pPr><w:spacing w:before="${o.sb || 0}" w:after="${o.sa == null ? 20 : o.sa}"/>${o.al ? `<w:jc w:val="${o.al}"/>` : ''}</w:pPr>${t === '' ? '' : run(t, o)}</w:p>`;
  const cell = (inner, w, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}<w:vAlign w:val="${o.va || 'top'}"/></w:tcPr>${inner || par('')}</w:tc>`;
  const row = (cells, o = {}) => `<w:tr><w:trPr><w:cantSplit/>${o.head ? '<w:tblHeader/>' : ''}</w:trPr>${cells.join('')}</w:tr>`;
  const table = (rows, widths) => `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="8A8A8A"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`;
  const pts = v => (v === '' || v == null ? '' : typeof v === 'number' ? v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : String(v));

  function docx(m) {
    const body = [par(m.baslik, { b: 1, sz: 28, al: 'center', sa: 120 })];
    if (m.ust && m.ust.length) body.push(table(m.ust.map(([k, v]) => row([cell(par(k, { b: 1 }), 2600, { fill: 'F0F0F0' }), cell(par(v), WT - 2600)])), [2600, WT - 2600]), par('', { sa: 120 }));
    const rows = [];
    for (const g of m.gruplar) {
      rows.push(row([cell(par(g.ad.toLocaleUpperCase('tr'), { b: 1, sz: 22, c: 'FFFFFF' }), WT, { span: 4, fill: '2F4B6E' })]));
      for (const s of g.bolumler) {
        rows.push(row([cell(par(s.id, { b: 1, sz: 20 }), W[0], { fill: 'C9D7E8' }), cell(par(s.ad.toLocaleUpperCase('tr') + (s.not ? ` (${s.not})` : ''), { b: 1, sz: 20 }), W[1], { fill: 'C9D7E8' }),
          cell(par('Yazar sayısı · sıra · hesap', { b: 1, sz: 16 }), W[2], { fill: 'C9D7E8' }), cell(par('PUAN', { b: 1, sz: 20, al: 'right' }), W[3], { fill: 'C9D7E8' })]));
        for (const it of s.maddeler) {
          rows.push(row([cell(par(it.kod, { b: 1 }), W[0], { fill: 'EEF2F7' }), cell(par(it.ad, { b: 1 }), W[1], { fill: 'EEF2F7' }), cell(par('Madde puanı', { sz: 16, c: '555555' }), W[2], { fill: 'EEF2F7' }), cell(par(pts(it.taban), { b: 1, al: 'right' }), W[3], { fill: 'EEF2F7' })]));
          for (const r of it.satirlar) rows.push(row([cell(par(r.no), W[0]), cell(par(r.ad) + (r.alt ? par(r.alt, { sz: 16, c: '555555' }) : ''), W[1]),
            cell((r.hesap || []).map(h => par(h, { sz: 16 })).join(''), W[2]), cell(par(pts(r.puan), { b: 1, al: 'right' }), W[3], { va: 'center' })]));
          if (it.ara) rows.push(row([cell(par(''), W[0]), cell(par(it.ara, { i: 1, sz: 16 }), W[1] + W[2], { span: 2 }), cell(par(pts(it.sayilan), { i: 1, al: 'right' }), W[3])]));
        }
        rows.push(row([cell(par(`${s.id} bölümü toplamı` + (s.ara ? ` — ${s.ara}` : ''), { b: 1, al: 'right' }), W[0] + W[1] + W[2], { span: 3, fill: 'F0F0F0' }), cell(par(pts(s.puan), { b: 1, al: 'right' }), W[3], { fill: 'F0F0F0' })]));
      }
      rows.push(row([cell(par(`${g.ad} toplamı` + (g.ara ? ` — ${g.ara}` : ''), { b: 1, sz: 20, al: 'right' }), W[0] + W[1] + W[2], { span: 3, fill: 'DDE5EF' }), cell(par(pts(g.toplam), { b: 1, sz: 20, al: 'right' }), W[3], { fill: 'DDE5EF' })]));
    }
    rows.push(row([cell(par('GENEL TOPLAM', { b: 1, sz: 24, al: 'right', c: 'FFFFFF' }), W[0] + W[1] + W[2], { span: 3, fill: '2F4B6E' }), cell(par(pts(m.genel), { b: 1, sz: 24, al: 'right', c: 'FFFFFF' }), W[3], { fill: '2F4B6E' })]));
    body.push(table(rows, W));
    if (m.kosullar && m.kosullar.length) {
      body.push(par('Koşulların durumu', { b: 1, sz: 22, sb: 240, sa: 80 }));
      const kw = [3000, 1500, WT - 4500];
      body.push(table([row([cell(par('Koşul', { b: 1 }), kw[0], { fill: 'C9D7E8' }), cell(par('Durum', { b: 1 }), kw[1], { fill: 'C9D7E8' }), cell(par('Açıklama', { b: 1 }), kw[2], { fill: 'C9D7E8' })])]
        .concat(m.kosullar.map(k => row([cell(par(k.ad, { b: 1 }), kw[0]), cell(par(k.durum, { b: 1 }), kw[1]), cell(par(k.ac), kw[2])]))), kw));
    }
    if (m.notlar && m.notlar.length) {
      body.push(par('Açıklamalar', { b: 1, sz: 22, sb: 240, sa: 80 }));
      m.notlar.forEach((n, i) => body.push(par(`${i + 1}. ${n}`, { sz: 17, sa: 60 })));
    }
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="18"/><w:szCs w:val="18"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="20" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
    return zip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['word/document.xml', doc], ['word/styles.xml', styles],
    ]);
  }

  /* ---------- ekran önizlemesi ---------- */
  function html(m) {
    let h = `<div class="cz"><h3>${xe(m.baslik)}</h3>`;
    if (m.ust && m.ust.length) h += `<table class="cz-u">${m.ust.map(([k, v]) => `<tr><th>${xe(k)}</th><td>${xe(v)}</td></tr>`).join('')}</table>`;
    h += '<table class="cz-t"><colgroup><col style="width:11%"><col style="width:51%"><col style="width:27%"><col style="width:11%"></colgroup>';
    for (const g of m.gruplar) {
      h += `<tr class="g"><td colspan="4">${xe(g.ad.toLocaleUpperCase('tr'))}</td></tr>`;
      for (const s of g.bolumler) {
        h += `<tr class="s"><td>${xe(s.id)}</td><td>${xe(s.ad.toLocaleUpperCase('tr'))}${s.not ? ` (${xe(s.not)})` : ''}</td><td><small>Yazar sayısı · sıra · hesap</small></td><td class="n">PUAN</td></tr>`;
        for (const it of s.maddeler) {
          h += `<tr class="m"><td>${xe(it.kod)}</td><td>${xe(it.ad)}</td><td><small>Madde puanı</small></td><td class="n">${xe(pts(it.taban))}</td></tr>`;
          for (const r of it.satirlar) h += `<tr><td>${xe(r.no)}</td><td>${xe(r.ad)}${r.alt ? `<small>${xe(r.alt)}</small>` : ''}</td><td>${(r.hesap || []).map(x => `<small>${xe(x)}</small>`).join('')}</td><td class="n"><b>${xe(pts(r.puan))}</b></td></tr>`;
          if (it.ara) h += `<tr class="a"><td></td><td colspan="2"><i>${xe(it.ara)}</i></td><td class="n"><i>${xe(pts(it.sayilan))}</i></td></tr>`;
        }
        h += `<tr class="t"><td colspan="3">${xe(s.id)} bölümü toplamı${s.ara ? ` — ${xe(s.ara)}` : ''}</td><td class="n">${xe(pts(s.puan))}</td></tr>`;
      }
      h += `<tr class="gt"><td colspan="3">${xe(g.ad)} toplamı${g.ara ? ` — ${xe(g.ara)}` : ''}</td><td class="n">${xe(pts(g.toplam))}</td></tr>`;
    }
    h += `<tr class="g"><td colspan="3" class="n">GENEL TOPLAM</td><td class="n">${xe(pts(m.genel))}</td></tr></table>`;
    if (m.kosullar && m.kosullar.length) h += `<h4>Koşulların durumu</h4><table class="cz-k">${m.kosullar.map(k => `<tr><th>${xe(k.ad)}</th><td><b>${xe(k.durum)}</b></td><td>${xe(k.ac)}</td></tr>`).join('')}</table>`;
    if (m.notlar && m.notlar.length) h += `<h4>Açıklamalar</h4><ol>${m.notlar.map(n => `<li>${xe(n)}</li>`).join('')}</ol>`;
    return h + '</div>';
  }

  const CORE = { docx, html };
  if (typeof module !== 'undefined' && module.exports) module.exports = CORE;
  if (typeof window === 'undefined') return;
  window.CIZELGE = CORE;
  const APP = window.APP;
  if (!APP || APP.UAK || !APP.USER) return;

  /* ---------- uygulama kayıtlarından model ---------- */
  const { K, ITEM, num, fmt, fmtP, r1 } = APP, PW = [0.2, 0.1, 0.05, 0];
  const tr2 = x => Number(x).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  function hesap(e, it, c) {
    if (c.out) return [`${K.ref.ad[0].toLocaleUpperCase('tr') + K.ref.ad.slice(1)} tarihinden önce — puanlanmadı`];
    if (c.dil) return ['Yabancı dil ek şartında kullanıldı — puanlanmadı'];
    const L = [];
    if (it.share) {
      if (c.n <= 1) L.push('Tek yazar · tam puan');
      else {
        const pos = Math.min(4, Math.max(1, e.pos || 1));
        L.push(`${c.n} yazar · ${APP.POS[pos - 1]}`);
        L.push(`(1,4 × ${tr2(c.base)}) / ${c.n}` + (PW[pos - 1] ? ` + ${tr2(c.base)} × ${tr2(PW[pos - 1])}` : '') + ` = ${tr2(Math.round(c.share * 1000) / 1000)}`);
      }
      if (c.b.intl) L.push(`Uluslararası / iş dünyası iş birliği +${tr2(c.b.intl)}`);
      if (c.b.oa) L.push(`Açık erişim +${tr2(c.b.oa)}`);
      if (c.b.mep) L.push(`MEP (${tr2(num(e.mep))}) +${tr2(Math.round(c.b.mep * 100) / 100)}`);
    } else {
      const q = num(e.q == null ? 1 : e.q);
      if (q !== 1 && q > 0) L.push(`${tr2(q)} ${it.u || 'adet'} × ${tr2(Math.round(c.base / q * 1000) / 1000)}`);
    }
    return L;
  }
  function model() {
    const st = APP.state, s0 = st.settings, A = APP.calcAll(), gruplar = [];
    for (const g of APP.GROUPS) {
      const G = { ad: g, bolumler: [], toplam: 0 };
      for (const s of K.sections.filter(x => x.group === g)) {
        const list = st.entries.filter(e => ITEM[e.c] && ITEM[e.c].sec === s.id); if (!list.length) continue;
        const S = A.sec[s.id], B = { id: s.id, ad: s.title, not: s.cap ? `en fazla ${s.cap} puan` : '', puan: S.pts, maddeler: [], ara: S.capped ? `ham puan ${fmt(S.raw)}, tavan uygulandı` : '' };
        for (const it of s.items) {
          const es = list.filter(e => e.c === it.c); if (!es.length) continue;
          const sum = S.items[it.c] || 0, M = { kod: it.code || it.c, ad: it.t, taban: Array.isArray(it.p) ? it.p.join(' / ') : it.p, satirlar: [] };
          es.forEach((e, i) => {
            const c = APP.calcEntry(e);
            M.satirlar.push({ no: `${M.kod}.${i + 1}`, ad: e.d || '(başlık girilmedi)', alt: [e.j, APP.tarih(e.dt, e.dp), e.doi && `DOI: ${e.doi}`].filter(Boolean).join(' · '), hesap: hesap(e, it, c), puan: c.out || c.dil ? '—' : c.pts });
          });
          if (it.cap && sum > it.cap) { M.ara = `Bu maddeden en fazla ${it.cap} puan sayılır (ham ${fmt(sum)})`; M.sayilan = it.cap; }
          B.maddeler.push(M);
        }
        G.bolumler.push(B); G.toplam = r1(G.toplam + S.pts);
      }
      if (G.bolumler.length) gruplar.push(G);
    }
    const ust = [['Ad Soyad', APP.USER.name], ['Başvuru', `${K.panelAd} · ${K.kadro} · ${K.alan} temel alanı`]];
    const D = APP.doc(); if (D) ust.push([K.ref.ad[0].toLocaleUpperCase('tr') + K.ref.ad.slice(1) + ' tarihi', D.tx]);
    if (s0.orcid) ust.push(['ORCID', s0.orcid]);
    if (s0.scholar) ust.push(['Google Scholar', s0.scholar]);
    if (s0.avesis) ust.push(['AVESİS', s0.avesis]);
    ust.push(['Düzenlenme tarihi', APP.today().split('-').reverse().join('.')]);
    const kosullar = APP.requirements(A).map(r => ({ ad: r.t, durum: r.na ? 'Girilmedi' : APP.reqOk(r) ? 'Sağlandı' : 'Eksik', ac: (r.bool === undefined ? `${fmt(r.have)} / ${r.need} — ` : '') + r.d }));
    return {
      baslik: `${K.kadro.toLocaleUpperCase('tr')} — PUAN ÇİZELGESİ`, ust, gruplar, genel: A.total, kosullar,
      notlar: [
        `Dayanak: ${K.belge}.`,
        'Çok yazarlı çalışmalarda puan Madde 5/b, Tablo 1’e göre hesaplanır: (1,4 × Puan) / Yazar Sayısı + Puan × (1. isim veya sorumlu yazar 0,20 · 2. isim 0,10 · 3. isim 0,05 · 4. isim ve sonrası 0). Sorumlu yazar birinci isim sayılır.',
        'SCIE/SSCI/AHCI makalelerinde uluslararası veya iş dünyası iş birliği ile açık erişim ekleri hesaplanan puanın %30’udur (en az 3, en çok 6); MEP eki %(MEP × 10)’dur (en az 3, en çok 20). Her çalışmanın puanı virgülden sonra bir basamağa yuvarlanır (Madde 5/g).',
        'Kurumsal faaliyetlerden en fazla 50 puan sayılır; madde ve bölüm tavanları çizelgede ayrıca gösterilir. Her çalışma yalnızca bir yerde puanlanır.',
        'Bu çizelge ön hesaplamadır ve bağlayıcı değildir. Puanların, yazar sıralarının, dergi çeyreklerinin ve kanıtlayıcı belgelerin doğruluğunu kontrol etmek adayın sorumluluğundadır; esas olan ilgili komisyonun kararıdır.',
      ],
    };
  }

  APP.views.cizelge = el => {
    const m = model(), bos = !m.gruplar.length;
    el.innerHTML = `<div class="sec-h"><div><div class="eyebrow">Çıktı</div><h1><span class="k">▦</span>Puan çizelgesi</h1></div></div>
      <p class="note">Girdiğiniz kayıtlar madde madde, yazar sayısı ve sıranıza göre hesabıyla birlikte dökülür. Word dosyasını indirip başvuru dosyanıza ekleyebilir, Word’den PDF olarak kaydedebilirsiniz. Profil adreslerinizi (ORCID, Google Scholar, AVESİS) Özet → Başvuru bilgileri bölümünden girin.</p>
      <div class="uyari"><b>Sorumluluk reddi.</b> Çizelge ön hesaplamadır. Puanları, yazar sıralarını, dergi çeyreklerini ve belgeleri kontrol etmek adayın sorumluluğundadır; hiçbir mesuliyet kabul edilmez.</div>
      <div class="acts" style="margin:12px 0"><button class="btn pri" data-cz="docx"${bos ? ' disabled' : ''}>Word (.docx) indir</button><button class="btn" data-view="ozet">Özete dön</button></div>
      ${bos ? '<p class="empty">Henüz kayıt yok. Soldaki bölümlerden faaliyet ekleyin ya da makalelerinizi içe aktarın.</p>' : `<section class="card">${html(m)}</section>`}`;
  };
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-cz="docx"]'); if (!b) return;
    const blob = new Blob([docx(model())], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const a = document.createElement('a'), ad = APP.fold(APP.USER.name).replace(/\s+/g, '-') || 'aday';
    a.href = URL.createObjectURL(blob); a.download = `puan-cizelgesi-${ad}-${APP.today()}.docx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    APP.toast('Puan çizelgesi indirildi.');
  });
  if (APP.state.view === 'cizelge') APP.render();
})();
