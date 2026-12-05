/* Üniversitelerarası Kurul — Doçentlik Başvuru Şartları
   Tablo 9 (Mühendislik Temel Alanı) ve Tablo 10 (Sağlık Bilimleri Temel Alanı).
   Madde biçimi data.js ile aynıdır. Ek seçenekler:
   share = 'art' makale paylaşımı (tek yazar tam; iki yazar: başlıca 0,8 – diğeri 0,5; üç ve üzeri: başlıca yarısı, diğerleri kalan yarıyı eşit;
           başlıca yazar belirtilmemişse eşit) · 'eq' kişi sayısına eşit bölünür
   a1 = madde 1/a (SCIE-SSCI) makalesi, q13 = Q1–Q3, tr = TR Dizin makalesi (2/a), th = tez yayını a–h bentleri */
(function () {
  const ES = ['es', 'İkinci / eş danışmanım (puanın yarısı)', { mul: 0.5 }];
  const TOPL = 'Diğer uluslararası/ulusal bilimsel toplantıda sunulan, tam metni/özeti basılı/elektronik yayımlanmış çalışma';

  function build(alan) {
    const sag = alan === 'sag';
    const sonra = sag ? 'doktora / uzmanlık unvanından sonra' : 'doktora unvanından sonra';
    const sections = [
      {
        id: '1', group: 'Yayın', title: 'Uluslararası Makale', share: 'art',
        note: `Lisansüstü tezlerden üretilmemiş olmalıdır. Zorunlu: ${sonra} bu maddeden en az 40 puan` +
          (sag ? '; a bendinden (SCIE/SSCI) en az üç makalede başlıca yazar olmak.' : '; a bendinden Q1, Q2 veya Q3 dergide en az bir makalede başlıca yazar olmak.') +
          ' Çeyrek: Web of Science JIF Quartile.',
        items: [
          ['1.0', 'Endeks / çeyrek henüz seçilmedi', 0, { hidden: 1 }],
          ['1.a1', 'SCIE veya SSCI · Q1 dergide makale', 30, { code: '1.a Q1', a1: 1, q13: 1 }],
          ['1.a2', 'SCIE veya SSCI · Q2 dergide makale', 20, { code: '1.a Q2', a1: 1, q13: 1 }],
          ['1.a3', 'SCIE veya SSCI · Q3 dergide makale', 15, { code: '1.a Q3', a1: 1, q13: 1 }],
          ['1.a4', 'SCIE veya SSCI · Q4 dergide makale', 10, { code: '1.a Q4', a1: 1 }],
          ['1.b', 'AHCI kapsamındaki dergide makale', 20],
          ['1.c', 'ESCI veya Scopus kapsamındaki dergide makale', 10],
          ['1.d', 'Diğer uluslararası indekslerde taranan dergide makale', 5],
          ['1.e', 'a, b, c veya d kapsamındaki dergide editöre mektup, araştırma notu, özet veya kitap kritiği', 3],
        ].concat(sag ? [['1.f', 'a bendi kapsamındaki (SCIE/SSCI) dergide vaka takdimi', 5]] : []),
      },
      {
        id: '2', group: 'Yayın', title: 'Ulusal Makale', share: 'art',
        note: 'Lisansüstü tezlerden üretilmemiş olmalıdır. Zorunlu: ' + (sag
          ? `${sonra}, ikisi a bendinden (TR Dizin) olmak üzere en az üç yayın ve bunların en az ikisinde başlıca yazar olmak.`
          : `${sonra} a bendinden (TR Dizin) en az 10 puan.`),
        items: [
          ['2.a', 'TR Dizin kapsamındaki dergide makale', 10, { tr: 1 }],
          ['2.b', 'Diğer hakemli dergide makale', 4],
          ['2.c', 'Hakemli dergide editöre mektup, araştırma notu, özet veya kitap kritiği', 2],
        ],
      },
      {
        id: '3', group: 'Yayın', title: 'Lisansüstü Tezlerden Üretilmiş Yayın', cap: 20,
        sub: sag ? [{ codes: ['3.g', '3.h'], cap: 5, ad: 'g ve h bentleri' }] : [],
        note: 'Adayın kendi lisansüstü tezleriyle ilgili yayınlar yalnızca bu maddede puanlanır. a–h bentlerinden en az bir yayın zorunludur; maddeden en fazla 20 puan alınır. Bu maddenin puanı “doktora sonrası 90 puan” hesabına girmez.',
        items: [
          ['3.a', 'SCIE, SSCI veya AHCI kapsamındaki dergide makale', 20, { share: 'art', th: 1 }],
          ['3.b', 'ESCI veya Scopus kapsamındaki dergide makale', 10, { share: 'art', th: 1 }],
          ['3.c', 'Diğer uluslararası indekslerde taranan dergide makale', 5, { share: 'art', th: 1 }],
          ['3.d', 'TR Dizin kapsamındaki dergide makale', 8, { share: 'art', th: 1 }],
          ['3.e', 'BKCI kapsamındaki kitap', 20, { share: 'eq', th: 1 }],
          ['3.f', 'BKCI kapsamındaki kitapta bölüm', 10, { share: 'eq', th: 1 }],
          ['3.g', 'Diğer uluslararası/ulusal kitap', 5, { share: 'eq', th: 1 }],
          ['3.h', 'Diğer uluslararası/ulusal kitapta bölüm', 3, { share: 'eq', th: 1 }],
          ['3.ı', 'Uluslararası bilimsel toplantıda sunulan, tam metni/özeti CPCI’da yayımlanmış çalışma', sag ? 3 : 5, { share: 'eq' }],
          ['3.i', TOPL, 2, { share: 'eq' }],
        ],
      },
      {
        id: '4', group: 'Yayın', title: 'Kitap', cap: 20, share: 'eq',
        sub: [{ codes: ['4.c', '4.d'], cap: 5, ad: 'c ve d bentleri' }],
        note: 'Yalnızca ders kitabı dışındaki özgün bilimsel kitaplar; aynı kitaptaki bölümlerden yalnızca biri puanlanır. En fazla 20 puan; c ve d bentlerinden toplamda en fazla 5 puan.',
        items: [
          ['4.a', 'BKCI kapsamındaki kitap', 20], ['4.b', 'BKCI kapsamındaki kitapta bölüm', 10],
          ['4.c', 'Diğer uluslararası/ulusal kitap', 5], ['4.d', 'Diğer uluslararası/ulusal kitapta bölüm', 3],
        ],
      },
      {
        id: '5', group: 'Yayın', title: 'Atıf', cap: 10, unit: 'atıf',
        note: `Zorunlu: ${sonra} yapılmış yayınlarınıza gelen atıflardan en az 5 puan; en fazla 10 puan. Kendi kendine atıf sayılmaz; bir eserinize aynı yayında yapılan birden fazla atıf tek atıftır. Tarih olarak atıf alan yayınınızın tarihini, adet olarak atıf sayısını girin.`,
        items: [
          ['5.a', 'SCIE, SSCI, AHCI, ESCI veya Scopus kapsamında yapılan atıf', 3], ['5.b', 'BKCI kapsamındaki kitapta yapılan atıf', 2],
          ['5.c', 'TR Dizin kapsamındaki dergide yapılan atıf', 2], ['5.d', 'Diğer uluslararası/ulusal kitap veya dergide yapılan atıf', 1],
        ],
      },
      {
        id: '6', group: 'Araştırma ve Eğitim', title: 'Lisansüstü Tez Danışmanlığı', cap: 10, unit: 'tez',
        note: 'Tamamlanmış tezler. En fazla 10 puan. İkinci/eş danışman puanın yarısını alır.',
        items: [['6.a', 'Doktora tezi danışmanlığı', 5, { opts: [ES] }], ['6.b', 'Yüksek lisans tezi danışmanlığı', 3, { opts: [ES] }]],
      },
      {
        id: '7', group: 'Araştırma ve Eğitim', title: 'Bilimsel Araştırma Projesi', cap: sag ? 20 : 30, unit: 'proje',
        note: `Başarı ile tamamlanmış projeler. Bu maddeden en fazla ${sag ? 20 : 30} puan alınabilir.`,
        items: [
          ['7.a', 'AB Çerçeve Programı / TÜBİTAK bilimsel araştırma projesi (öğrenci projesi hariç)', [15, 10, 5], { vl: ['Koordinatör / yürütücü', 'Araştırmacı', 'Danışman'] }],
          ['7.b', 'Uluslararası destekli bilimsel araştırma projesinde yürütücü / araştırmacı / danışman (derleme ve rapor hazırlama hariç)', 10],
          ['7.c', 'Üniversite dışı kamu kurumu / özel kuruluşla yapılan Ar-Ge / Ür-Ge projesinde yürütücü / araştırmacı / danışman', 5],
          ['7.d', 'Üniversitedeki BAP projesinde yürütücü (tez ve uzmanlık projeleri hariç)', 3],
        ],
      },
      {
        id: '8', group: 'Araştırma ve Eğitim', title: 'Bilimsel Toplantı', cap: 10, share: 'eq',
        note: `Lisansüstü tezlerden üretilmemiş olmalıdır. Zorunlu: ${sonra} en az 5 puan; en fazla 10 puan. Aynı toplantıda sunulan en fazla bir çalışma puanlanır.`,
        items: [
          ['8.a', 'Uluslararası bilimsel toplantıda sunulan, tam metni/özeti CPCI’da yayımlanmış çalışma', 5],
          ['8.b', TOPL + ' (düzenleme komitesinde resmî görevli akademisyen temsilcisi bulunmalı)', 3],
        ],
      },
      {
        id: '9', group: 'Araştırma ve Eğitim', title: 'Eğitim-Öğretim', cap: 6,
        note: `${sag ? 'Doktora / uzmanlık' : 'Doktora'} eğitimini tamamladıktan sonra. Zorunlu: en az 2 puan; en fazla 6 puan.`,
        items: [
          ['9.a', 'Dönemlik programlarda dört farklı yarıyılda ön lisans/lisans/lisansüstü ders vermiş olmak', 2, { u: 'kez' }],
          ['9.b', 'Yıllık programlarda iki farklı yılda ön lisans/lisans/lisansüstü ders vermiş olmak', 2, { u: 'kez' }],
          ['9.k', 'Unvandan sonra yükseköğretim kurumlarında en az 2 yıl kadrolu öğretim elemanı olarak görev (2 puan almış sayılır)', 2, { code: '9', cap: 2 }],
        ],
      },
      {
        id: '10', group: 'Diğer', title: 'Patent / Faydalı Model', share: 'eq',
        note: 'Patentlerde puan kişi sayısına bölünür.',
        items: [
          ['10.a', 'Tescil edilmiş uluslararası patent', 20, { who: 'Kişi' }], ['10.b', 'Tescil edilmiş ulusal patent', 10, { who: 'Kişi' }],
          ['10.c', 'Tescil edilmiş faydalı model', 5, { who: 'Kişi' }],
          ['10.d', sag ? 'Kişisel patent başvurusunda bulunmuş olmak' : 'Değerlendirmeye alınmış kişisel patent başvurusunda bulunmuş olmak', 2, { who: 'Kişi' }],
        ],
      },
      {
        id: '11', group: 'Diğer', title: 'Ödül', cap: 25,
        note: 'Bu maddeden en fazla 25 puan alınabilir.',
        items: [
          ['11.a', 'YÖK Yılın Doktora Tezi Ödülü', 25], ['11.b', 'YÖK Üstün Başarı Ödülü', 25], ['11.c', 'TÜBİTAK Bilim Ödülü', 25],
          ['11.d', 'TÜBİTAK Teşvik Ödülü (UBYT ödülü hariç)', 25], ['11.e', 'TÜBA GEBİP Ödülü', 25], ['11.f', 'TÜBA TESEP Ödülü', 25],
        ],
      },
      {
        id: '12', group: 'Diğer', title: 'Editörlük', cap: 4,
        note: 'Bu maddeden en fazla 4 puan alınabilir.',
        items: [
          ['12.a', 'SCIE, SSCI, AHCI, ESCI veya Scopus kapsamındaki dergide editörlük', 2], ['12.b', 'BKCI veya Scopus kapsamındaki kitapta editörlük', 1],
          ['12.c', 'TR Dizin kapsamındaki dergide editörlük', 1],
        ],
      },
      {
        id: '13', group: 'Diğer', title: 'Diğer', cap: 10,
        note: 'Bu maddeden en fazla 10 puan alınabilir. Sıralama kuruluşları: ARWU, CWTS Leiden, QS, THE, URAP.',
        items: [
          ['13.a', 'Web of Science’a göre h-indeksi en az 5 olmak', 5, { cap: 5 }],
          ['13.b', 'YÖK’ün kabul ettiği sıralamalarda ilk 300’deki bir üniversitede kesintisiz en az altı ay yurt dışı araştırma / öğretim faaliyeti', 5, { cap: 5 }],
        ],
      },
    ];
    sections.forEach(s => {
      s.items = s.items.map(([c, t, p, o]) => Object.assign({ c, t, p, sec: s.id }, o || {}));
      s.items.forEach(it => {
        if (s.share && it.share === undefined) it.share = s.share;
        if (s.unit && !it.u) it.u = s.unit;
        if (!it.code) it.code = it.c;
        it.fam = it.share === 'art' ? 'art' : ['8.a', '8.b', '3.ı', '3.i'].includes(it.c) ? 'bil' : /^4\./.test(it.c) || ['3.e', '3.f', '3.g', '3.h'].includes(it.c) ? 'kit' : s.id === '10' ? 'pat' : undefined;
      });
    });
    return {
      mode: 'uak', panelAd: 'ÜAK Doçentlik', kadro: 'Doçentlik', alan: sag ? 'Sağlık Bilimleri' : 'Mühendislik', sag,
      belge: `Üniversitelerarası Kurul Başkanlığı Doçentlik Başvuru Şartları — Tablo ${sag ? '10. Sağlık Bilimleri' : '9. Mühendislik'} Temel Alanı`,
      pdf: sag ? 'uak-saglik.pdf' : 'uak-muhendislik.pdf', pdfAd: `ÜAK Tablo ${sag ? 10 : 9} belgesi`,
      ref: { key: 'phdDate', ad: sag ? 'doktora / uzmanlık' : 'doktora' },
      imp: { sec: '1', unset: '1.0' },
      hedef: { toplam: 100, sonra: 90, m1: 40, tr: 10, atif: 5, toplanti: 5, egitim: 2, dil: 55 },
      sections,
    };
  }
  window.KRITER_UAK = st => build(st && st.alan === 'sag' ? 'sag' : 'muh');
})();
