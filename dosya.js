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
  const ui = { msg: '', err: false, busy: false, url: '', info: '', name: '', amsg: '', err2: false };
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
      <p class="note">ÜAK başvurusunda eserler DBS’ye tek tek yüklenir: her eser için tek bir dosya istenir, o esere ait birkaç belge künyesiyle birlikte tek PDF’te toplanır. Bu ekranda her esere belgelerini ekleyin; “Künyeli PDF” o eserin künye sayfasını ve belgelerini sırayla tek dosyada birleştirir. Hepsini bir kerede almak için aşağıdaki “Çıktı” bölümünü kullanın.</p>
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
        g.list.map(e => { const c = APP.calcEntry(e); return dosyaSatiri(e.id, e.c === K.imp.unset ? '1.?' : ITEM[e.c].code, baslik(e), esc([e.j, APP.tarih(e.dt, e.dp), fmt(c.pts) + ' puan', c.pre ? 'unvan öncesi' : ''].filter(Boolean).join(' · ')), '<button class="btn sm" data-dosya="tek" title="Künye sayfası ve ekli belgeler tek PDF olarak hazırlanır">Künyeli PDF</button>'); }).join('') + '</div>';
    }
    h += '</section>' + atifHTML() + `
      <section class="card"><h2>Çıktı</h2>
        <label class="chk"><input type="checkbox" data-set="dosyaOnay" ${s.dosyaOnay ? 'checked' : ''}><span>Sorumluluk reddini okudum. Dosyaları ve içeriklerini kontrol etmenin benim sorumluluğumda olduğunu, bu aracın çıktısı nedeniyle hiçbir mesuliyet kabul edilmediğini kabul ediyorum.</span></label>
        <div class="acts" style="margin-top:12px"><button class="btn pri" data-dosya="zip" ${s.dosyaOnay && !ui.busy && all.length ? '' : 'disabled'}>Her eser için künyeli ayrı PDF (zip)</button>
        <button class="btn" data-dosya="pdf" ${s.dosyaOnay && !ui.busy ? '' : 'disabled'}>Tümü tek PDF (arşiv)</button>
        <button class="btn" data-dosya="cizelge" ${s.dosyaOnay && !ui.busy ? '' : 'disabled'}>Yalnızca kapak ve çizelgeler</button></div>
        <p class="hint" style="margin:10px 0 0">Zip: DBS’ye yüklemek üzere her eser ayrı dosyada (künye + belgeleri), genel belgeler ve puan çizelgesi ayrı klasörlerde. Arşiv: kapak, içindekiler, asgari şartlar özeti, puan dökümü, genel belgeler ve künyeleriyle tüm eserler tek dosyada. Yalnızca PDF, JPG ve PNG belgeler katılır.</p>
        <div class="status${ui.err ? ' err' : ''}" data-dstatus>${esc(ui.msg)}</div>
        ${ui.url ? `<div class="dsonuc"><b>${esc(ui.name)}</b><span>${esc(ui.info)}</span><a class="btn pri sm" href="${ui.url}" download="${esc(ui.name)}">İndir</a>${/\.pdf$/.test(ui.name) ? '<button class="btn sm" data-dosya="ac">Aç</button>' : ''}</div>` : ''}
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

  /* ---------- eser künyesi ---------- */
  const ROLT = ['Aday başlıca yazar', 'Başlıca yazar başka biri', 'Başlıca yazar belirtilmemiş (eşit paylaşım)'];
  const kod = e => e.c === K.imp.unset ? '1.?' : ITEM[e.c].code;
  const atifKunye = x => [x.a, x.t, [x.j, x.y].filter(Boolean).join(', '), x.doi ? 'DOI: ' + x.doi : ''].filter(Boolean).join('. ');
  function kunye(e, docs) {
    const k = Kagit(), it = ITEM[e.c], c = APP.calcEntry(e), sc = APP.SEC[it.sec], D = APP.doc();
    H1(k, 'Eser Künyesi');
    k.text(`${USER.name} · ÜAK Doçentlik Başvurusu · ${K.alan} Temel Alanı`, { size: 18, color: '#555', gap: 16 });
    const R = (a, b) => { if (b !== '' && b != null) k.row([{ t: a, w: 300, color: '#555' }, { t: String(b), w: CW - 300, bold: true }], { size: 18 }); };
    R('Madde', `${sc.id}. ${sc.title}`);
    R('Tür', `${kod(e)} — ${it.t}`);
    R(it.share === 'art' ? 'Başlık' : 'Açıklama', e.d);
    R('Dergi', e.j);
    R('Tarih', APP.tarih(e.dt, e.dp));
    R('DOI', e.doi);
    if (it.share) { R('Yazar / kişi sayısı', c.n); if (it.share === 'art' && c.n > 1) R('Başlıca yazar', ROLT[e.rol || 0]); }
    else if (num(e.q ?? 1) !== 1) R(it.u ? it.u[0].toLocaleUpperCase('tr') + it.u.slice(1) + ' sayısı' : 'Adet', num(e.q));
    if (D && e.dt) R('Unvana göre', `${capRef()} tarihinden (${D.tx}) ${c.pre ? 'önce' : 'sonra'}`);
    R('Hesaplanan puan', fmt(c.pts) + (sc.cap ? ` (bu maddeden en fazla ${sc.cap} puan sayılır)` : ''));
    const src = e.src && APP.state.entries.find(x => x.id === e.src), cl = src && src.cit ? src.cit.list.filter(x => x.k === e.c) : [];
    if (src) {
      k.space(22); k.text('Atıf alan yayın', { size: 21, bold: true, gap: 6 });
      k.text([src.d, [src.j, APP.tarih(src.dt, src.dp)].filter(Boolean).join(', '), src.doi ? 'DOI: ' + src.doi : ''].filter(Boolean).join('. '), { size: 17, gap: 16 });
      k.text(`Atıf yapan yayınlar (${cl.length})`, { size: 21, bold: true, gap: 8 });
      k.row([{ t: 'No', w: 70 }, { t: 'Atıf yapan yayın', w: CW - 70 }], { bold: true, fill: '#eef1f5', size: 16 });
      cl.forEach((x, i) => k.row([{ t: String(i + 1), w: 70 }, { t: atifKunye(x), w: CW - 70 }], { size: 15 }));
      k.space(12);
      k.text('Her atıf için, atıf yapan yayının ilk sayfası, atıfın geçtiği sayfa ve kaynakça sayfası bu künyenin arkasına yukarıdaki sırayla eklenmelidir. Liste OpenAlex kayıtlarından derlenmiştir; dergilerin endeks kapsamı ve atıfların doğruluğu aday tarafından kontrol edilmelidir.', { size: 15, color: '#555' });
    }
    k.space(22); k.text('Ekli belgeler', { size: 21, bold: true, gap: 8 });
    if (!docs.length) k.text('Bu eser için belge eklenmedi.', { size: 17, color: '#a32020' });
    docs.forEach((d, i) => k.row([{ t: String(i + 1), w: 70 }, { t: d.f.name, w: CW - 250 }, { t: `${d.n} sayfa`, w: 180, align: 'right' }], { size: 16 }));
    return k.pages;
  }

  /* ---------- PDF üretimi ---------- */
  const durum = (m, err) => { ui.msg = m; ui.err = !!err; const el = document.querySelector('[data-dstatus]'); if (el) { el.textContent = m; el.classList.toggle('err', !!err); } };
  const png = c => new Promise(res => c.toBlob(b => b.arrayBuffer().then(res), 'image/png'));
  const A4 = [595.28, 841.89];
  const slug = s => APP.fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // Bir kaydın (ya da genel belge yuvasının) ekli belgelerini okur
  async function oku(id, hatalar) {
    const PL = window.PDFLib, out = [];
    for (const f of files(id)) {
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
  }
  const tuval = async (out, c) => { const im = await out.embedPng(await png(c)); out.addPage(A4).drawImage(im, { x: 0, y: 0, width: A4[0], height: A4[1] }); };
  async function ekle(out, docs) {
    for (const d of docs) {
      if (d.pdf) (await out.copyPages(d.pdf, d.pdf.getPageIndices())).forEach(pg => out.addPage(pg));
      else {
        const im = d.png ? await out.embedPng(d.img) : await out.embedJpg(d.img), sc = Math.min((A4[0] - 60) / im.width, (A4[1] - 60) / im.height, 1);
        out.addPage(A4).drawImage(im, { x: (A4[0] - im.width * sc) / 2, y: (A4[1] - im.height * sc) / 2, width: im.width * sc, height: im.height * sc });
      }
    }
  }
  const yeniPdf = baslik2 => window.PDFLib.PDFDocument.create().then(d => { d.setTitle(baslik2); d.setAuthor(USER.name); d.setCreator('Atama Puanı'); return d; });
  // Tek eser: künye sayfası + ekli belgeler → tek PDF
  async function eserPdf(e, hatalar) {
    const docs = await oku(e.id, hatalar), out = await yeniPdf(`${kod(e)} — ${baslik(e)}`);
    for (const c of kunye(e, docs)) await tuval(out, c);
    await ekle(out, docs);
    return { bytes: await out.save(), n: out.getPageCount() };
  }
  const eserAd = (e, i) => `${String(i + 1).padStart(2, '0')}_${slug(kod(e)) || 'eser'}_${slug(baslik(e)).slice(0, 48) || 'eser'}.pdf`;
  const sirali = () => gruplar().flatMap(g => g.list);
  function sonuc(blob, name, info, hatalar) {
    if (ui.url) URL.revokeObjectURL(ui.url);
    ui.url = URL.createObjectURL(blob); ui.name = name;
    ui.info = info + (hatalar.length ? ` · ${hatalar.length} belge katılamadı` : '');
    ui.busy = false;
    durum(hatalar.length ? `Dosya hazır; ${hatalar.length} belge katılamadı: ${hatalar.join('; ')}` : 'Dosya hazır. Yüklemeden önce her sayfayı kontrol edin.', hatalar.length > 0);
    APP.render();
  }
  async function calis(fn) {
    if (!window.PDFLib) return durum('PDF kitaplığı yüklenemedi.', true);
    if (ui.busy) return;
    ui.busy = true; APP.render();
    try { await fn(); } catch (e) { ui.busy = false; durum('Dosya oluşturulamadı: ' + (e && e.message ? e.message : e), true); APP.render(); }
  }
  const kimlik = () => slug(USER.name) || 'aday';
  // a) Bir eserin künyeli PDF'i
  const tekEser = id => calis(async () => {
    const all = sirali(), e = all.find(x => x.id === id), hatalar = []; if (!e) throw new Error('kayıt bulunamadı');
    const r = await eserPdf(e, hatalar);
    sonuc(new Blob([r.bytes], { type: 'application/pdf' }), eserAd(e, all.indexOf(e)), `${r.n} sayfa · ${APP.fsize(r.bytes.length)}`, hatalar);
  });
  // b) Her eser ayrı PDF, hepsi tek zip içinde (DBS'ye eser eser yüklemek için)
  const hepsiZip = () => calis(async () => {
    const A = APP.calcAll(), hatalar = [], out = [], all = sirali();
    for (let i = 0; i < all.length; i++) {
      durum(`Hazırlanıyor (${i + 1} / ${all.length}): ${baslik(all[i])}`);
      const r = await eserPdf(all[i], hatalar);
      if (r.bytes.length > MB50) hatalar.push(`${eserAd(all[i], i)}: 50 MB sınırını aşıyor`);
      out.push({ name: 'eserler/' + eserAd(all[i], i), data: r.bytes });
    }
    let g = 0;
    for (const [k2, ad] of SLOTS) {
      const docs = await oku(APP.dosyaKey(USER, k2), hatalar); g++;
      if (!docs.length) continue;
      const d = await yeniPdf(ad); await ekle(d, docs);
      out.push({ name: `genel/${g}_${slug(ad)}.pdf`, data: await d.save() });
    }
    const cz = await yeniPdf(`Puan çizelgesi — ${USER.name}`);
    for (const c of [...kapak().slice(0, 1), ...sartlar(A, hatalar), ...dokum(A)]) await tuval(cz, c);
    out.unshift({ name: 'puan-cizelgesi.pdf', data: await cz.save() });
    durum('Zip yazılıyor…');
    const blob = zip(out);
    sonuc(blob, `docentlik-eserler-${kimlik()}-${APP.today()}.zip`, `${out.length} dosya · ${APP.fsize(blob.size)}`, hatalar);
  });
  // c) Tümü tek PDF (arşiv): kapak, içindekiler, çizelgeler, genel belgeler, künyeleriyle eserler
  const arsiv = belgeli => calis(async () => {
    const A = APP.calcAll(), hatalar = [], parts = []; // { t, lvl, pages?:[tuval], docs?:[…] }
    const genel = [];
    if (belgeli) for (const [k2, ad] of SLOTS) { const d = await oku(APP.dosyaKey(USER, k2), hatalar); if (d.length) genel.push({ ad, d }); }
    const eser = [];
    if (belgeli) for (const g of gruplar()) {
      const list = [];
      for (const e of g.list) list.push({ e, d: await oku(e.id, hatalar) });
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
      parts.push({ t: `${g.s.id}. ${g.s.title}`, lvl: 0, pages: ayrac(`Madde ${g.s.id}`, g.s.title, list.map((x, i) => `${i + 1}. ${kod(x.e)} — ${baslik(x.e)}${x.d.length ? '' : ' (belge eklenmedi)'}`)) });
      list.forEach(x => parts.push({ t: `${kod(x.e)} — ${baslik(x.e)}`, lvl: 1, pages: kunye(x.e, x.d), docs: x.d }));
    }
    const say = x => (x.pages ? x.pages.length : 0) + (x.docs ? x.docs.reduce((a, d) => a + d.n, 0) : 0);
    const nToc = icindekiler(parts.map(x => ({ t: x.t, lvl: x.lvl, p: 0 }))).length; // önce sayfa sayısı için boş çizim
    let p = 1 + nToc + 1;
    const toc = icindekiler(parts.map(x => { const l = { t: x.t, lvl: x.lvl, p }; p += say(x); return l; }));
    const out = await yeniPdf(`Doçentlik Başvuru Dosyası — ${USER.name}`);
    for (const c of kapak().slice(0, 1)) await tuval(out, c);
    for (const c of toc.slice(0, nToc)) await tuval(out, c);
    for (const x of parts) {
      for (const c of x.pages || []) await tuval(out, c);
      if (x.docs) { durum(`Ekleniyor: ${x.t}`); await ekle(out, x.docs); }
    }
    // Tuvalde çizilen sayfalara (içindekilerle eşleşsin diye) sayfa numarası basılır; yüklenen belgelere dokunulmaz.
    const PL = window.PDFLib, font = await out.embedFont(PL.StandardFonts.Helvetica), total = out.getPageCount();
    let i = 1 + nToc;
    for (const x of parts) {
      (x.pages || []).forEach((_, j) => { const pg = out.getPage(i + j), tx = `${i + j + 1} / ${total}`; pg.drawText(tx, { x: (A4[0] - font.widthOfTextAtSize(tx, 8)) / 2, y: 24, size: 8, font, color: PL.rgb(.45, .45, .45) }); });
      i += say(x);
    }
    durum('Dosya yazılıyor…');
    const bytes = await out.save();
    sonuc(new Blob([bytes], { type: 'application/pdf' }), `docentlik-dosyasi-${kimlik()}-${APP.today()}.pdf`, `${total} sayfa · ${APP.fsize(bytes.length)}`, hatalar);
  });

  /* ---------- zip (sıkıştırmasız; PDF'ler zaten sıkışıktır) ---------- */
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  })();
  function zip(list) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of list) {
      const nm = enc.encode(f.name), crc = CRC(f.data), n = f.data.length, h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nm.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      parts.push(h.buffer, nm, f.data); cen.push(c.buffer, nm); off += 30 + nm.length + n;
    }
    const cs = cen.reduce((a, b) => a + b.byteLength, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, list.length, true); e.setUint16(10, list.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, e.buffer], { type: 'application/zip' });
  }

  /* ---------- atıflar (OpenAlex) ----------
     DOI'si olan her makale için atıf yapan yayınlar bulunur; aday her atfın türünü (5.a–5.d) doğrular.
     Sayılan atıflar 5. maddeye, atıf alan yayın başına ve tür başına birer kayıt olarak yazılır (src = atıf alan yayın). */
  const OA = 'https://api.openalex.org';
  const oaKey = () => st().oaKey ? '&api_key=' + encodeURIComponent(st().oaKey) : '';
  const cleanDoi = s => String(s || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();
  async function jget(url) { const r = await fetch(url); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.json(); }
  const ATIF = K.sections.find(s => s.id === '5').items;
  const makaleler = () => APP.state.entries.filter(e => ITEM[e.c] && ITEM[e.c].share === 'art' && e.doi);
  const soyad = () => APP.fold(st().surname).split(' ').filter(Boolean);
  const benMi = a => {
    const orcid = (st().orcid.match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/i) || [''])[0].toUpperCase(), ao = ((a.author && a.author.orcid) || '').replace('https://orcid.org/', '').toUpperCase();
    if (orcid && ao) return orcid === ao;
    const want = soyad(), t = APP.fold((a.author && a.author.display_name) || '').split(' ');
    return want.length > 0 && want.every(w => t.includes(w));
  };
  // Atıf kayıtlarını (5. madde) atıf listeleriyle eşitler
  function atifYaz() {
    const S = APP.state;
    for (const e of S.entries.filter(x => x.cit)) {
      for (const it of ATIF) {
        const n = e.cit.list.filter(x => x.k === it.c).length;
        let x = S.entries.find(y => y.src === e.id && y.c === it.c);
        if (!n) { if (x && !files(x.id).length) S.entries = S.entries.filter(y => y !== x); else if (x) x.q = 0; continue; }
        if (!x) { x = APP.newEntry(it.c, { src: e.id }); S.entries.push(x); }
        Object.assign(x, { d: 'Atıf alan yayın: ' + (e.d || e.doi), dt: e.dt, dp: e.dp, q: n });
      }
    }
    // atıf alan yayını silinmiş kayıtlar bağımsız kayda döner
    S.entries.forEach(x => { if (x.src && !S.entries.some(y => y.id === x.src)) delete x.src; });
    APP.save();
  }
  async function atifBul() {
    if (ui.busy) return;
    const arts = makaleler();
    if (!arts.length) return durumA('DOI’si girilmiş makale yok. Makalelerinizi “Makale aktar” ile ekleyin ya da DOI alanını doldurun.', true);
    if (!soyad().length && !st().orcid) return durumA('Kendi atıflarınızın ayıklanabilmesi için önce “Makale aktar” ekranında soyadınızı ya da ORCID numaranızı girin.', true);
    ui.busy = true; ui.err2 = false; let bulunan = 0, hata = 0;
    try {
      for (let i = 0; i < arts.length; i++) {
        const e = arts[i];
        durumA(`Atıflar aranıyor (${i + 1} / ${arts.length}): ${baslik(e)}`);
        try {
          const w = await jget(`${OA}/works/doi:${encodeURIComponent(cleanDoi(e.doi))}?select=id,cited_by_count${oaKey()}`);
          const list = []; let cursor = '*';
          for (let pg = 0; pg < 3 && cursor && w.cited_by_count; pg++) {
            const j = await jget(`${OA}/works?filter=cites:${w.id.replace('https://openalex.org/', '')}&per-page=200&cursor=${encodeURIComponent(cursor)}&select=id,doi,title,publication_year,type,authorships,primary_location${oaKey()}`);
            for (const c of j.results || []) {
              const au = c.authorships || [], src = c.primary_location && c.primary_location.source, self = au.some(benMi);
              const eski = e.cit && e.cit.list.find(x => x.id === c.id);
              list.push({
                id: c.id, t: String(c.title || '').slice(0, 220), j: (src && src.display_name) || '', y: c.publication_year || '', doi: cleanDoi(c.doi),
                a: au.length ? ((au[0].author && au[0].author.display_name) || '') + (au.length > 1 ? ' vd.' : '') : '', self, tip: c.type || '',
                k: eski ? eski.k : self ? '' : ['article', 'review'].includes(c.type) ? '5.a' : ['book', 'book-chapter'].includes(c.type) ? '5.d' : '',
              });
            }
            cursor = (j.meta && j.meta.next_cursor) || ''; if (!(j.results || []).length) break;
          }
          e.cit = { t: APP.today(), list }; bulunan += list.length;
        } catch (err) {
          hata++;
          if (err.status === 429) { durumA('OpenAlex günlük istek sınırına takıldı. Daha sonra yeniden deneyin ya da “Makale aktar → İsimle ara” sekmesinden ücretsiz API anahtarınızı girin.', true); break; }
        }
      }
      atifYaz();
      if (!ui.err2) durumA(`${arts.length} makale tarandı, ${bulunan} atıf bulundu${hata ? `; ${hata} makale OpenAlex’te bulunamadı` : ''}. Türleri kontrol edin: sayılan atıflar 5. maddeye yazıldı.`, false);
    } finally { ui.busy = false; APP.render(); }
  }
  const durumA = (m, err) => { ui.amsg = m; ui.err2 = !!err; const el = document.querySelector('[data-astatus]'); if (el) { el.textContent = m; el.classList.toggle('err', !!err); } };
  function atifHTML() {
    const arts = makaleler(), tarali = APP.state.entries.filter(e => e.cit);
    let h = `<section class="card"><div class="card-h"><h2>Atıflar <small>${tarali.reduce((a, e) => a + e.cit.list.filter(x => x.k).length, 0)} atıf sayılıyor</small></h2>
      <div class="acts"><button class="btn pri sm" data-dosya="atif" ${ui.busy ? 'disabled' : ''}>${tarali.length ? 'Atıfları yeniden tara' : 'Atıfları otomatik bul'}</button></div></div>
      <p class="hint" style="margin:0 0 8px">DOI’si girilmiş ${arts.length} makaleniz için atıf yapan yayınlar OpenAlex’ten alınır (sorgu bilgisayarınızdan doğrudan OpenAlex’e gider). Yazarları arasında bulunduğunuz yayınlar “kendi atfınız” olarak işaretlenir ve sayılmaz. Bir eserinize aynı yayında yapılan birden çok atıf tek atıftır. Her atfın türünü doğrulayın: derginin endeks kapsamı (SCIE, SSCI, AHCI, ESCI, Scopus, TR Dizin) otomatik belirlenemez, dergi makaleleri 5.a varsayılır. Sayılan atıflar 5. maddeye, künyesinde atıf çizelgesiyle birlikte yazılır; elle girdiğiniz atıf kayıtları varsa çift saymamak için silin.</p>
      <div class="status${ui.err2 ? ' err' : ''}" data-astatus>${esc(ui.amsg || '')}</div>`;
    for (const e of tarali) {
      const L = e.cit.list, say = L.filter(x => x.k).length;
      h += `<details class="acit"><summary><b>${esc(baslik(e))}</b><span>${L.length} atıf bulundu · ${say} sayılıyor · ${L.filter(x => x.self).length} kendi atfı · tarama ${esc(APP.tarih(e.cit.t, 'd'))}</span></summary>` +
        (L.length ? L.map((x, i) => `<div class="arow${x.k ? '' : ' off'}"><select data-cit="${e.id}|${i}" aria-label="Atıf türü"><option value="">Sayma</option>${ATIF.map(it => `<option value="${it.c}"${x.k === it.c ? ' selected' : ''}>${esc(it.c + ' · ' + it.p + ' puan')}</option>`).join('')}</select>
          <div><b>${esc(x.t || '(başlıksız)')}</b><small>${esc([x.a, x.j, x.y].filter(Boolean).join(' · '))}${x.doi ? ` · <a href="https://doi.org/${esc(x.doi)}" target="_blank" rel="noopener">DOI</a>` : ''}${x.self ? ' <span class="tag w">kendi atfınız</span>' : ''}${!x.self && !['article', 'review', 'book', 'book-chapter'].includes(x.tip) ? ` <span class="tag m">${esc(x.tip || 'tür bilinmiyor')}</span>` : ''}</small></div></div>`).join('')
          : '<p class="empty">Bu yayına OpenAlex’te kayıtlı atıf bulunamadı.</p>') + '</details>';
    }
    if (tarali.length) h += `<p class="hint" style="margin-top:10px">5.a: SCIE, SSCI, AHCI, ESCI veya Scopus · 5.b: BKCI kapsamındaki kitap · 5.c: TR Dizin dergi · 5.d: diğer uluslararası / ulusal kitap veya dergi. OpenAlex’te bulunmayan atıfları 5. maddeden elle ekleyebilirsiniz.</p>`;
    return h + '</section>';
  }

  const main = document.getElementById('main');
  main.addEventListener('change', ev => {
    const el = ev.target; if (el.dataset.cit === undefined) return;
    const [id, i] = el.dataset.cit.split('|'), e = APP.state.entries.find(x => x.id === id); if (!e || !e.cit) return;
    e.cit.list[+i].k = el.value; atifYaz();
    const y = window.scrollY, acik = [...document.querySelectorAll('.acit')].map(d => d.open);
    APP.render(); document.querySelectorAll('.acit').forEach((d, k) => { d.open = !!acik[k]; }); window.scrollTo(0, y);
  });
  main.addEventListener('click', ev => {
    const t = ev.target.closest('[data-dosya]'); if (!t || APP.state.view !== 'dosya') return;
    const a = t.dataset.dosya;
    if (a === 'atif') return void atifBul();
    if (a === 'ac') return void (ui.url && window.open(ui.url, '_blank'));
    if (!st().dosyaOnay) return APP.toast('Önce “Çıktı” bölümündeki sorumluluk reddini onaylayın.');
    if (a === 'tek') tekEser(t.closest('[data-id]').dataset.id);
    else if (a === 'zip') hepsiZip();
    else if (a === 'pdf') arsiv(true);
    else if (a === 'cizelge') arsiv(false);
  });
})();
