/* ÜAK doçentlik başvuru dosyası hazırlama: belge kontrol listesi ve tek parça PDF çıktısı.
   Kaynak: ÜAK Doçentlik Başvuru Kılavuzu (2026 Ekim dönemi) — “Doçentlik Bilgi Sisteminde istenen belgeler”.
   Türkçe karakterler için kapak, içindekiler ve çizelgeler tuvalde çizilip PDF'e görüntü olarak eklenir;
   yüklenen PDF'ler pdf-lib ile sayfa sayfa kopyalanır. */
(() => {
  'use strict';
  const APP = window.APP;
  if (!APP.UAK || !APP.USER) return;
  const { esc, fmt, num, K, ITEM, USER } = APP;
  const MB50 = 50 * 1048576;
  const SLOTS = [
    ['cv', 'Özgeçmiş ve Eserler Listesi', true, 'Akademik çalışmalarınızın tamamı yer almalıdır (Doçentlik Yönetmeliği md. 4/3). DBS, YÖKSİS özgeçmişinizden oluşturur; çıktısını buraya ekleyin.'],
    ['ogrenim', 'Öğrenim belgeleri', true, 'Lisans, yüksek lisans ve doktora / uzmanlık / sanatta yeterlik diplomaları. Yurt dışından alındıysa denklik belgesiyle birlikte. Bilgiler DBS’ye YÖKSİS’ten çekilir; çekilemeyenleri aday yükler.'],
    ['tez', 'Doktora / uzmanlık tezi', false, 'Tez bilgisi Ulusal Tez Merkezi’nden alınır. Tezden üretilmiş yayın şartı için tezin kapak ve onay sayfası elinizde bulunsun.'],
    ['dil', 'Yabancı dil belgesi', true, 'En az 55 puan (YDS, YÖKDİL, KPDS, ÜDS) ya da eşdeğeri. ÖSYM kaynaklı sonuçlar sistemden gelir; uluslararası sınav belgelerinin aslı ayrıca ÜAK’a gönderilir (TOEFL iBT, PTE Academic, Oxford ve Linguaskill hariç).'],
    ['diger', 'Diğer belgeler', false, 'Varsa: başka alandan alınmış doçentliğe ait özgeçmiş ve eserler listesi, 50 MB’tan büyük eserler için dilekçe, doğrudan / bütünleşik doktora belgesi, başlıca yazarlık ve danışmanlık kanıtları.'],
  ];
  const ui = { msg: '', err: false, busy: false, url: '', info: '', name: '' };
  const st = () => APP.state.settings;
  const files = id => APP.fileIdx[id] || [];
  const isPdf = f => /\.pdf$/i.test(f.name), isImg = f => /\.(jpe?g|png)$/i.test(f.name);
  const baslik = e => e.d || ITEM[e.c].t;
  const gruplar = () => K.sections.map(s => ({ s, list: APP.state.entries.filter(e => ITEM[e.c] && ITEM[e.c].sec === s.id) })).filter(g => g.list.length);
  const RED = 'Bu ekran ve oluşturulan dosya yalnızca yardımcı bir düzenleme aracıdır; resmî başvuru Doçentlik Bilgi Sistemi (DBS) üzerinden yapılır. Dosyaları, belgeleri ve puanları kontrol etmek adayın sorumluluğundadır. Eksik, hatalı ya da kılavuza aykırı belge ve beyandan doğacak sonuçlar için hiçbir mesuliyet kabul edilmez.';

  /* ---------- ekran ---------- */
  function kontrol(A) {
    const L = [], add = (lvl, t, view) => L.push({ lvl, t, view }), all = APP.state.entries;
    const reqs = APP.requirements(A), eksik = reqs.filter(r => r.na || !APP.reqOk(r));
    if (eksik.length) add('no', `Asgari başvuru şartlarından ${eksik.length} tanesi sağlanmıyor ya da girilmemiş: ${eksik.map(r => r.t).join(', ')}.`, 'ozet');
    else add('ok', 'Asgari başvuru şartlarının tamamı sağlanıyor görünüyor.');
    for (const [k, ad, zorunlu] of SLOTS) if (zorunlu && !files(APP.dosyaKey(USER, k)).length) add('no', `“${ad}” eklenmedi.`);
    const bos = all.filter(e => !files(e.id).length).length;
    if (!all.length) add('no', 'Henüz eser ya da faaliyet girilmedi.', '1');
    else if (bos) add('no', `${bos} eser / faaliyetin kanıtlayıcı belgesi eklenmedi.`);
    else add('ok', 'Tüm eser ve faaliyetlerin belgesi ekli.');
    const tum = [...all.map(e => e.id), ...SLOTS.map(x => APP.dosyaKey(USER, x[0]))].flatMap(files);
    const buyuk = tum.filter(f => f.size > MB50), yabanci = tum.filter(f => !isPdf(f) && !isImg(f));
    if (buyuk.length) add('no', `${buyuk.length} belge 50 MB’tan büyük (${buyuk.map(f => f.name).join(', ')}). DBS’ye yüklenemez; kılavuza göre taşınabilir bellekle ve dilekçe ekinde ÜAK’a gönderilir.`);
    if (yabanci.length) add('info', `${yabanci.length} belge PDF ya da görüntü (JPG, PNG) değil; oluşturulan dosyaya katılamaz: ${yabanci.map(f => f.name).join(', ')}.`);
    const unset = all.filter(e => e.c === K.imp.unset).length;
    if (unset) add('no', `${unset} makalenin endeks ve çeyreği seçilmedi.`, '1');
    if (!st().bilimAlani) add('info', 'Başvurulan bilim alanını yazın; kapakta yer alır.');
    return L;
  }
  const dosyaSatiri = (id, kod, ad, alt, ek) => {
    const fl = files(id), var_ = fl.length > 0;
    return `<div class="drow${var_ ? ' ok' : ''}" data-id="${esc(id)}"><span class="dk">${esc(kod)}</span><div class="dt"><b>${esc(ad)}</b>${alt ? `<small>${alt}</small>` : ''}
      <div class="e-files" data-files>${APP.filesHTML(id)}</div></div><span class="ds">${ek || ''}<span class="tag${var_ ? '' : ' w'}">${var_ ? fl.length + ' belge' : 'belge yok'}</span></span></div>`;
  };
  function draw(el, A) {
    const s = st(), G = gruplar(), all = APP.state.entries, hazir = all.filter(e => files(e.id).length).length, C = kontrol(A);
    let h = `<div class="sec-h"><div><div class="eyebrow">ÜAK Doçentlik · Başvuru</div><h1><span class="k">▤</span>Dosya hazırlama</h1></div>
      <div class="sec-t"><b>${hazir} / ${all.length}</b><span>eserin belgesi ekli</span></div></div>
      <div class="uyari"><b>Sorumluluk reddi</b><p>${esc(RED)}</p></div>
      <p class="note">ÜAK başvurusunda belgeler ve eserler DBS’ye tek tek yüklenir; ÜAK tek parça bir dosya biçimi tanımlamaz. Bu ekran, belgelerinizi başvuru kılavuzundaki sıraya koymanız, eksikleri görmeniz ve kapak, içindekiler, puan çizelgesi ile birlikte tek bir PDF olarak arşivlemeniz içindir.</p>
      <section class="card"><h2>Kapak bilgileri</h2><div class="row">
        <label class="fld"><span>Aday</span><input type="text" value="${esc(USER.name)}" disabled></label>
        <label class="fld"><span>Başvurulan bilim alanı</span><input type="text" data-set="bilimAlani" value="${esc(s.bilimAlani)}" placeholder="örn. Malzeme ve Metalurji Mühendisliği"></label>
        <label class="fld"><span>Başvuru dönemi</span><input type="text" data-set="donem" value="${esc(s.donem)}" placeholder="örn. 2027 Mart"></label></div>
        <p class="hint" style="margin-top:10px">Temel alan: ${esc(K.alan)} · ${esc(capRef())} tarihi: ${APP.doc() ? APP.doc().tx : 'girilmedi'} · Yabancı dil puanı: ${s.lang ? esc(s.lang) : 'girilmedi'}. Bu bilgiler Özet ekranından değişir.</p></section>
      <section class="card"><h2>Kontrol listesi</h2><div class="todos">${C.map(t => `<div class="todo ${t.lvl === 'no' ? '' : t.lvl}"><span class="mark">${t.lvl === 'ok' ? '✓' : t.lvl === 'info' ? 'i' : '!'}</span><span class="tt">${esc(t.t)}</span>${t.view ? `<button class="btn sm" data-view="${t.view}">Git</button>` : ''}</div>`).join('')}</div></section>
      <section class="card"><h2>Genel belgeler</h2><div class="dlist">${SLOTS.map(([k, ad, z, acik], i) => dosyaSatiri(APP.dosyaKey(USER, k), String(i + 1), ad, esc(acik), z ? '' : '<span class="tag m">isteğe bağlı</span>')).join('')}</div></section>
      <section class="card"><h2>Eserler ve faaliyetler <small>${all.length} kayıt</small></h2>`;
    if (!G.length) h += '<p class="empty">Henüz kayıt yok. Soldaki maddelerden eserlerinizi ekleyin; her kaydın belgesini burada ya da kendi maddesinde yükleyebilirsiniz.</p>';
    for (const g of G) {
      h += `<div class="dsec"><b>${g.s.id}. ${esc(g.s.title)}</b><span>${fmt(A.sec[g.s.id].pts)} puan${A.sec[g.s.id].capped ? ' (tavan uygulandı)' : ''}</span></div><div class="dlist">` +
        g.list.map(e => { const c = APP.calcEntry(e); return dosyaSatiri(e.id, e.c === K.imp.unset ? '1.?' : ITEM[e.c].code, baslik(e), esc([e.j, APP.tarih(e.dt, e.dp), fmt(c.pts) + ' puan', c.pre ? 'unvan öncesi' : ''].filter(Boolean).join(' · ')), ''); }).join('') + '</div>';
    }
    h += `</section>
      <section class="card"><h2>Çıktı</h2>
        <p class="hint" style="margin:0 0 10px">Sıra: kapak, içindekiler, asgari şartlar özeti, puan dökümü, genel belgeler, ardından madde sırasıyla eserler. Yalnızca PDF, JPG ve PNG belgeler dosyaya katılır.</p>
        <label class="chk"><input type="checkbox" data-set="dosyaOnay" ${s.dosyaOnay ? 'checked' : ''}><span>Sorumluluk reddini okudum. Dosyaları ve içeriklerini kontrol etmenin benim sorumluluğumda olduğunu, bu aracın çıktısı nedeniyle hiçbir mesuliyet kabul edilmediğini kabul ediyorum.</span></label>
        <div class="acts" style="margin-top:12px"><button class="btn pri" data-dosya="pdf" ${s.dosyaOnay && !ui.busy ? '' : 'disabled'}>Başvuru dosyasını PDF olarak oluştur</button>
        <button class="btn" data-dosya="cizelge" ${s.dosyaOnay && !ui.busy ? '' : 'disabled'}>Yalnızca kapak ve çizelgeler</button></div>
        <div class="status${ui.err ? ' err' : ''}" data-dstatus>${esc(ui.msg)}</div>
        ${ui.url ? `<div class="dsonuc"><b>${esc(ui.name)}</b><span>${esc(ui.info)}</span><a class="btn pri sm" href="${ui.url}" download="${esc(ui.name)}">İndir</a><button class="btn sm" data-dosya="ac">Aç</button></div>` : ''}
      </section>
      <section class="card notes"><h2>Başvuru kılavuzundan hatırlatmalar</h2><ul>
        <li>Başvuru için lisanstan sonra doktora ya da tıpta / diş hekimliğinde / eczacılıkta / veteriner hekimlikte uzmanlık unvanı, en az 55 yabancı dil puanı ve temel alan tablosundaki asgari şartlar aranır: en az 100 puan, bunun en az 90’ı doktora sonrası çalışmalardan.</li>
        <li>Başvuru https://dbs.yok.gov.tr üzerinden yapılır. “Başvuruyu Sonlandır” işleminden sonra bilgi ve belgelerde ekleme, çıkarma ya da düzeltme yapılamaz. Başvuru ücreti aynı ekrandan kartla ödenir.</li>
        <li>Aynı dönemde iki ayrı bilim alanından başvurulamaz. Sonuçlanmamış başvurusu olan aday yeniden başvuramaz.</li>
        <li>Dergi çeyreklerinde Clarivate JCR sınıflaması esas alınır; SCImago (SJR) çeyreği kullanılmaz. Çeyreğin doğruluğunu kontrol etmek adayın sorumluluğundadır.</li>
        <li>Makale kabulünden sonra yayımlamak için yazardan ücret isteyen şaibeli dergilerdeki makaleler özgeçmiş ve eserler listesine yazılır ama beyannamede kullanılmaz.</li>
        <li>50 MB’tan büyük eserler DBS’ye yüklenemez; ilgili eserin dosya bölümüne dilekçe eklenir ve eser taşınabilir bellekle başvuru süresi içinde ÜAK’a gönderilir.</li>
        <li>Merkezî dil sınavlarında süre sınırı yoktur; uluslararası sınavlar sınav tarihinden itibaren en çok 5 yıl, TOEFL 2 yıl geçerlidir. Doktora/Sanatta Yeterlik Merkezi Yabancı Dil Sınavı puanı kullanılamaz.</li>
        <li>Asgari şartları sağlamak, eser incelemesinde başarılı olmak anlamına gelmez. Dönem tarihleri, ücret ve belge kuralları her dönem değişebilir; güncel kılavuz için: <a href="https://www.uak.gov.tr/page/docentlik-basvuru-islemleri-IAKds" target="_blank" rel="noopener">ÜAK Doçentlik Başvuru İşlemleri</a>.</li></ul></section>`;
    el.innerHTML = h;
  }
  const capRef = () => K.ref.ad[0].toLocaleUpperCase('tr') + K.ref.ad.slice(1);
  APP.views.dosya = (el, A) => draw(el, A);

  /* ---------- sayfa çizimi (tuval) ---------- */
  const PW = 1240, PH = 1754, ML = 110, MR = 110, MT = 120, MBT = 130, CW = PW - ML - MR; // A4, 150 dpi
  const F = (size, bold) => `${bold ? '600 ' : ''}${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  function Kagit() {
    const pages = []; let g, y;
    const yeni = () => {
      const c = document.createElement('canvas'); c.width = PW; c.height = PH;
      g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); g.textBaseline = 'top'; pages.push(c); y = MT;
    };
    yeni();
    const need = h => { if (y + h > PH - MBT) yeni(); };
    const wrap = (s, w) => {
      const out = [];
      for (const para of String(s ?? '').split('\n')) {
        let line = '';
        for (let wd of para.split(/\s+/)) {
          while (g.measureText(wd).width > w) { // çok uzun sözcük (bağlantı vb.) bölünür
            let i = wd.length; while (i > 1 && g.measureText(wd.slice(0, i)).width > w) i--;
            if (line) { out.push(line); line = ''; }
            out.push(wd.slice(0, i)); wd = wd.slice(i);
          }
          const t = line ? line + ' ' + wd : wd;
          if (line && g.measureText(t).width > w) { out.push(line); line = wd; } else line = t;
        }
        out.push(line);
      }
      return out;
    };
    const fit = (s, w) => { s = String(s ?? ''); if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
    const text = (s, o = {}) => {
      const size = o.size || 21, lh = Math.round(size * 1.42), x = o.x ?? ML, w = o.w ?? CW;
      g.font = F(size, o.bold);
      for (const ln of wrap(s, w)) {
        need(lh); g.font = F(size, o.bold); g.fillStyle = o.color || '#161616'; g.textAlign = o.align || 'left';
        g.fillText(ln, o.align === 'center' ? x + w / 2 : o.align === 'right' ? x + w : x, y); y += lh;
      }
      y += o.gap ?? 8;
    };
    const row = (cells, o = {}) => {
      const size = o.size || 18, lh = Math.round(size * 1.38), pad = 9;
      const font = c => F(c.size || size, c.bold ?? o.bold);
      const W = cells.map(c => { g.font = font(c); return o.tek ? [fit(c.t, c.w - 2 * pad)] : wrap(c.t, c.w - 2 * pad); });
      const h = Math.max(...W.map(l => l.length)) * lh + 2 * pad - 4;
      need(h);
      if (o.fill) { g.fillStyle = o.fill; g.fillRect(ML, y, CW, h); }
      let x = ML;
      cells.forEach((c, i) => {
        g.font = font(c); g.fillStyle = c.color || '#161616'; g.textAlign = c.align || 'left';
        W[i].forEach((ln, k) => g.fillText(ln, c.align === 'right' ? x + c.w - pad : x + pad, y + pad + k * lh));
        x += c.w;
      });
      y += h; g.fillStyle = '#d9d6cf'; g.fillRect(ML, y, CW, 1);
    };
    return {
      pages, text, row, need, yeni,
      space: n => { y += n; }, rule: () => { g.fillStyle = '#1f3a5f'; g.fillRect(ML, y, CW, 3); y += 18; },
      box: (s, o = {}) => { // çerçeveli not
        const size = o.size || 17, lh = Math.round(size * 1.45); g.font = F(size); const L = wrap(s, CW - 48), h = L.length * lh + 40;
        need(h + 10); g.strokeStyle = '#b9b4a8'; g.lineWidth = 2; g.strokeRect(ML, y, CW, h);
        g.font = F(size); g.fillStyle = '#444'; g.textAlign = 'left'; L.forEach((ln, k) => g.fillText(ln, ML + 24, y + 20 + k * lh)); y += h + 14;
      },
      setY: v => { y = v; }, get y() { return y; },
    };
  }
  const H1 = (k, t) => { k.text(t, { size: 30, bold: true, color: '#1f3a5f', gap: 6 }); k.rule(); };

  function kapak() {
    const k = Kagit(), s = st();
    k.setY(330);
    k.text('DOÇENTLİK BAŞVURU DOSYASI', { size: 46, bold: true, color: '#1f3a5f', align: 'center', gap: 14 });
    k.text('Üniversitelerarası Kurul Başkanlığı', { size: 24, color: '#555', align: 'center', gap: 110 });
    k.text(USER.name, { size: 40, bold: true, align: 'center', gap: 60 });
    const satir = (a, b) => { if (!b) return; k.row([{ t: a, w: 380, color: '#555' }, { t: b, w: CW - 380, bold: true }], { size: 22 }); };
    satir('Temel alan', K.alan + ' Temel Alanı');
    satir('Bilim alanı', s.bilimAlani);
    satir('Başvuru dönemi', s.donem);
    satir(capRef() + ' tarihi', APP.doc() ? APP.doc().tx : '');
    satir('Düzenlenme tarihi', APP.tarih(APP.today(), 'd'));
    k.setY(PH - 400);
    k.box('Bu dosya adayın kendi kayıtlarından “Atama Puanı” aracıyla derlenmiştir; resmî bir belge değildir. Resmî başvuru Doçentlik Bilgi Sistemi (DBS) üzerinden yapılır. Dosyadaki bilgi, belge ve puanların doğruluğunu ve eksiksizliğini kontrol etmek adayın sorumluluğundadır; hiçbir mesuliyet kabul edilmez.');
    return k.pages;
  }
  function sartlar(A, hatalar) {
    const k = Kagit(), s = st();
    H1(k, 'Asgari Başvuru Şartları ve Puan Özeti');
    k.text(`${USER.name} · ${K.alan} Temel Alanı${s.bilimAlani ? ' · ' + s.bilimAlani : ''}`, { size: 20, color: '#555', gap: 18 });
    k.row([{ t: 'Şart', w: 330 }, { t: 'Açıklama', w: 420 }, { t: 'Durum', w: 150, align: 'right' }, { t: 'Sonuç', w: CW - 900, align: 'right' }], { bold: true, fill: '#eef1f5', size: 17 });
    for (const r of APP.requirements(A)) {
      const ok = APP.reqOk(r);
      k.row([{ t: r.t, w: 330, bold: true }, { t: r.d, w: 420, size: 15, color: '#555' },
        { t: r.bool === undefined ? `${fmt(r.have)} / ${r.need}` : '', w: 150, align: 'right' },
        { t: r.na ? 'Girilmedi' : ok ? 'Sağlandı' : 'Eksik', w: CW - 900, align: 'right', bold: true, color: r.na ? '#8a6d00' : ok ? '#1b6b3a' : '#a32020' }], { size: 17 });
    }
    k.space(26);
    k.text('Maddelere göre puan', { size: 23, bold: true, gap: 10 });
    k.row([{ t: 'Madde', w: 620 }, { t: 'Kayıt', w: 110, align: 'right' }, { t: 'Unvan sonrası', w: 150, align: 'right' }, { t: 'Puan', w: CW - 880, align: 'right' }], { bold: true, fill: '#eef1f5', size: 17 });
    for (const sc of K.sections) {
      const S = A.sec[sc.id]; if (!S.count && !S.pts) continue;
      k.row([{ t: `${sc.id}. ${sc.title}${S.capped ? ` (tavan uygulandı; ham ${fmt(S.raw)})` : ''}`, w: 620 }, { t: String(S.count), w: 110, align: 'right' }, { t: fmt(S.post || 0), w: 150, align: 'right' }, { t: fmt(S.pts), w: CW - 880, align: 'right', bold: true }], { size: 17 });
    }
    k.row([{ t: 'Toplam', w: 620 }, { t: '', w: 110 }, { t: fmt(A.post), w: 150, align: 'right' }, { t: fmt(A.total), w: CW - 880, align: 'right' }], { bold: true, fill: '#eef1f5', size: 18 });
    k.space(18);
    k.text('“Unvan sonrası” toplamında 3. madde (tez yayınları) yer almaz ve madde tavanları unvan sonrası çalışmalara ayrıca uygulanır. Puanlar adayın beyanına dayanan ön hesaptır.', { size: 15, color: '#555' });
    if (hatalar.length) { k.space(10); k.text('Dosyaya katılamayan belgeler', { size: 20, bold: true, color: '#a32020' }); hatalar.forEach(x => k.text('• ' + x, { size: 15, gap: 2 })); }
    return k.pages;
  }
  function dokum(A) {
    const k = Kagit();
    H1(k, 'Puan Dökümü');
    k.text('Eser ve faaliyetler, ÜAK temel alan tablosundaki madde sırasıyla. Belge sütunu, bu dosyaya eklenen kanıtlayıcı belge sayısıdır.', { size: 16, color: '#555', gap: 14 });
    const cols = (a, b, c, d, e2) => [{ t: a, w: 120 }, { t: b, w: 590 }, { t: c, w: 130 }, { t: d, w: 80, align: 'right' }, { t: e2, w: CW - 920, align: 'right' }];
    k.row(cols('Kod', 'Eser / faaliyet', 'Tarih', 'Belge', 'Puan'), { bold: true, fill: '#eef1f5', size: 16 });
    for (const g of gruplar()) {
      const S = A.sec[g.s.id];
      k.row([{ t: `${g.s.id}. ${g.s.title}${S.capped ? ` — tavan uygulandı (ham ${fmt(S.raw)})` : ''}`, w: CW - 100 }, { t: fmt(S.pts), w: 100, align: 'right' }], { bold: true, fill: '#f6f4ee', size: 16 });
      for (const e of g.list) {
        const it = ITEM[e.c], c = APP.calcEntry(e), q = !it.share && num(e.q ?? 1) !== 1 ? ` × ${num(e.q)}` : '';
        const alt = [e.d ? it.t : '', e.j, c.n > 1 ? `${c.n} kişi` : '', c.pre ? 'unvan öncesi' : ''].filter(Boolean).join(' · ');
        k.row(cols(e.c === K.imp.unset ? '1.?' : it.code, baslik(e) + q + (alt ? '\n' + alt : ''), APP.tarih(e.dt, e.dp), String(files(e.id).length || '–'), fmt(c.pts)), { size: 15 });
      }
    }
    k.row([{ t: 'Toplam (madde tavanları uygulanmış)', w: CW - 100 }, { t: fmt(A.total), w: 100, align: 'right' }], { bold: true, fill: '#eef1f5', size: 17 });
    return k.pages;
  }
  function ayrac(ust, baslik2, satirlar) {
    const k = Kagit();
    k.setY(520);
    k.text(ust, { size: 22, color: '#555', align: 'center', gap: 16 });
    k.text(baslik2, { size: 38, bold: true, color: '#1f3a5f', align: 'center', gap: 50 });
    for (const x of satirlar) k.text(x, { size: 17, gap: 6 });
    return k.pages;
  }
  function icindekiler(lines) {
    const k = Kagit();
    H1(k, 'İçindekiler');
    for (const l of lines) k.row([{ t: l.t, w: CW - 110, bold: l.lvl === 0 }, { t: String(l.p), w: 110, align: 'right', bold: l.lvl === 0 }], { size: l.lvl === 0 ? 18 : 15, tek: true, fill: l.lvl === 0 ? '#f6f4ee' : '' });
    return k.pages;
  }

  /* ---------- PDF üretimi ---------- */
  const durum = (m, err) => { ui.msg = m; ui.err = !!err; const el = document.querySelector('[data-dstatus]'); if (el) { el.textContent = m; el.classList.toggle('err', !!err); } };
  const png = c => new Promise(res => c.toBlob(b => b.arrayBuffer().then(res), 'image/png'));
  async function uret(belgeli) {
    const PL = window.PDFLib;
    if (!PL) return durum('PDF kitaplığı yüklenemedi.', true);
    ui.busy = true; APP.render();
    try {
      const A = APP.calcAll(), hatalar = [];
      // 1) Belgeler okunur: sayfa sayıları içindekiler için gerekir
      const oku = async id => {
        const out = [];
        for (const f of belgeli ? files(id) : []) {
          durum(`Okunuyor: ${f.name}`);
          const rec = await APP.idbGet(f.id); if (!rec) continue;
          try {
            const buf = await rec.blob.arrayBuffer();
            if (isPdf(f)) { const d = await PL.PDFDocument.load(buf, { ignoreEncryption: true }); out.push({ f, pdf: d, n: d.getPageCount() }); }
            else if (isImg(f)) out.push({ f, img: buf, png: /\.png$/i.test(f.name), n: 1 });
            else hatalar.push(`${f.name}: PDF ya da görüntü değil`);
          } catch (e) { hatalar.push(`${f.name}: okunamadı (bozuk ya da şifreli olabilir)`); }
        }
        return out;
      };
      const parts = []; // { t, lvl, pages?:[canvas], docs?:[…] }
      const genel = [];
      for (const [k2, ad] of SLOTS) { const d = await oku(APP.dosyaKey(USER, k2)); if (d.length) genel.push({ ad, d }); }
      const eser = [];
      for (const g of gruplar()) {
        const list = [];
        for (const e of g.list) list.push({ e, d: await oku(e.id) });
        eser.push({ g, list });
      }
      durum('Sayfalar hazırlanıyor…');
      parts.push({ t: 'Asgari başvuru şartları ve puan özeti', lvl: 0, pages: sartlar(A, hatalar) });
      parts.push({ t: 'Puan dökümü', lvl: 0, pages: dokum(A) });
      if (genel.length) {
        parts.push({ t: 'Genel belgeler', lvl: 0, pages: ayrac('Bölüm', 'Genel Belgeler', genel.map((x, i) => `${i + 1}. ${x.ad} — ${x.d.length} belge`)) });
        genel.forEach(x => parts.push({ t: x.ad, lvl: 1, docs: x.d }));
      }
      for (const { g, list } of eser) {
        if (!list.some(x => x.d.length)) continue;
        parts.push({ t: `${g.s.id}. ${g.s.title}`, lvl: 0, pages: ayrac(`Madde ${g.s.id}`, g.s.title, list.map((x, i) => `${i + 1}. ${ITEM[x.e.c].code} — ${baslik(x.e)}${x.d.length ? '' : ' (belge eklenmedi)'}`)) });
        list.forEach(x => { if (x.d.length) parts.push({ t: `${ITEM[x.e.c].code} — ${baslik(x.e)}`, lvl: 1, docs: x.d }); });
      }
      // 2) Sayfa numaraları
      const nToc = icindekiler(parts.map(x => ({ t: x.t, lvl: x.lvl, p: 0 }))).length; // önce sayfa sayısı için boş çizim
      let p = 1 + nToc + 1;
      const lines = parts.map(x => { const l = { t: x.t, lvl: x.lvl, p }; p += x.pages ? x.pages.length : x.docs.reduce((a, d) => a + d.n, 0); return l; });
      let toc = icindekiler(lines);
      while (toc.length < nToc) toc.push(Kagit().pages[0]);
      // 3) Birleştirme
      const out = await PL.PDFDocument.create(), A4 = [595.28, 841.89];
      out.setTitle(`Doçentlik Başvuru Dosyası — ${USER.name}`); out.setAuthor(USER.name); out.setCreator('Atama Puanı');
      const tuval = async c => { const im = await out.embedPng(await png(c)); out.addPage(A4).drawImage(im, { x: 0, y: 0, width: A4[0], height: A4[1] }); };
      for (const c of kapak().slice(0, 1)) await tuval(c);
      for (const c of toc.slice(0, nToc)) await tuval(c);
      for (const x of parts) {
        if (x.pages) { for (const c of x.pages) await tuval(c); continue; }
        for (const d of x.docs) {
          durum(`Ekleniyor: ${d.f.name}`);
          if (d.pdf) (await out.copyPages(d.pdf, d.pdf.getPageIndices())).forEach(pg => out.addPage(pg));
          else {
            const im = d.png ? await out.embedPng(d.img) : await out.embedJpg(d.img), sc = Math.min((A4[0] - 60) / im.width, (A4[1] - 60) / im.height, 1);
            out.addPage(A4).drawImage(im, { x: (A4[0] - im.width * sc) / 2, y: (A4[1] - im.height * sc) / 2, width: im.width * sc, height: im.height * sc });
          }
        }
      }
      // Tuvalde çizilen sayfalara (içindekilerle eşleşsin diye) sayfa numarası basılır; yüklenen belgelere dokunulmaz.
      const font = await out.embedFont(PL.StandardFonts.Helvetica), total = out.getPageCount();
      let i = 1 + nToc;
      for (const x of parts) {
        if (x.pages) x.pages.forEach((_, j) => { const pg = out.getPage(i + j), tx = `${i + j + 1} / ${total}`; pg.drawText(tx, { x: (A4[0] - font.widthOfTextAtSize(tx, 8)) / 2, y: 24, size: 8, font, color: PL.rgb(.45, .45, .45) }); });
        i += x.pages ? x.pages.length : x.docs.reduce((a, d) => a + d.n, 0);
      }
      durum('Dosya yazılıyor…');
      const bytes = await out.save();
      if (ui.url) URL.revokeObjectURL(ui.url);
      ui.url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      ui.name = `docentlik-dosyasi-${APP.fold(USER.name).replace(/[^a-z0-9]+/g, '-') || 'aday'}-${APP.today()}.pdf`;
      ui.info = `${total} sayfa · ${APP.fsize(bytes.length)}` + (hatalar.length ? ` · ${hatalar.length} belge katılamadı` : '');
      ui.busy = false;
      durum(hatalar.length ? `Dosya hazır; ${hatalar.length} belge katılamadı: ${hatalar.join('; ')}` : 'Dosya hazır. İndirmeden önce her sayfayı kontrol edin.', hatalar.length > 0);
      APP.render();
    } catch (e) {
      ui.busy = false; durum('Dosya oluşturulamadı: ' + (e && e.message ? e.message : e), true); APP.render();
    }
  }

  document.getElementById('main').addEventListener('click', ev => {
    const t = ev.target.closest('[data-dosya]'); if (!t || APP.state.view !== 'dosya') return;
    if (!st().dosyaOnay) return APP.toast('Önce sorumluluk reddini onaylayın.');
    if (t.dataset.dosya === 'pdf') uret(true);
    else if (t.dataset.dosya === 'cizelge') uret(false);
    else if (t.dataset.dosya === 'ac' && ui.url) window.open(ui.url, '_blank');
  });
})();
