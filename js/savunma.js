'use strict';
/* =====================================================================
   savunma.js — Savunma Sanayi Tedarikçisi lisansı (geç oyun yolu)
   Soyut tutulur: teknik ayrıntı yok. Lisans; Sanayi Sitesi/OSB, ISO 9001, Tesis Güvenlik Belgesi, kalite sorumlusu
   ve 1 yıllık hatasız teslim geçmişi ister. Lisansla savunma işleri (torna / 5 eksen / köprülü) açılır:
   fiyat yüksek, tolerans dar, geç teslim cezası ağır. Hatalı/geç savunma teslimi ya da güvenlik ihlali lisansı 90 gün askıya alır.
   S.sav = { durum: 'yok'|'aktif'|'askida', sonHata, sayi, yilSon, askiBitis, askiNeden, sonDenetim, aktifGun, eski }
   ===================================================================== */
const SAV = {
  basvuru: 150000, yillik: 45000, yilGun: 365,        // başvuru ücreti, yıllık gözetim ücreti
  hataliGun: 365, minTeslim: 20,                       // hatasız teslim geçmişi: gün ve en az teslim sayısı
  askiGun: 90, denetimAra: 60, denetimEsik: 65,         // askı süresi, rastgele güvenlik denetimi aralığı ve geçme (iş güvenliği) puanı
  sorusGun: 30,                                         // yeni personel için güvenlik soruşturması
  gecCeza: 0.2, gecCezaMin: 0.3, gecItibar: 10, gecAski: 3,   // savunma işinde günlük ceza, alt sınır, itibar kaybı, bu kadar gün geç = askı
  hurdaAski: 0.15, genelGec: 7, genelHurda: 0.25,      // askı hurda oranı; "hatasız" sayılmayan genel teslim eşikleri
  hataEk: 0.015, agirlik: 14, ankaraEk: 2,              // sıkı tolerans: hata ihtimali eki; parça ağırlığı; Ankara'da teklif eki
  tesisHazir: 60, tesisUcret: 60000, fabFason: 1.25     // her tesisin kendi güvenlik belgesi: hazırlık günü ve ek ücret (+ belge başvurusu); belgeli bölge fabrikasının fason çarpanı
};

function sav() {
  if (!S.sav) {
    const eski = typeof belgeGecerli === 'function' && S.kalite && belgeGecerli('savunma');
    S.sav = { durum: eski ? 'aktif' : 'yok', sonHata: S.gun > 5 ? S.gun : 0, sayi: 0, yilSon: eski ? S.gun + SAV.yilGun : 0, askiBitis: 0, askiNeden: '', sonDenetim: S.gun, aktifGun: eski ? S.gun : 0, eski: !!eski };
  }
  return S.sav;
}
// Lisans firma geneli; Tesis Güvenlik Belgesi her tesiste ayrı (ana tesis: 'savunma', şube: 'savunma@id')
const savLisansAktif = () => !!S && !!S.kalite && sav().durum === 'aktif';
const savTesisBelge = () => !!S && !!S.kalite && belgeGecerli(typeof belgeSiteAnahtar === 'function' ? belgeSiteAnahtar('savunma') : 'savunma');
const savunmaAcik = () => savLisansAktif() && savTesisBelge();
const savunmaIsMi = o => !!(o && o.sav);

function savunmaSartlar() {
  const v = sav(), temiz = S.gun - v.sonHata;
  return [
    { ad: 'Sanayi Sitesi ya da OSB', ok: !!S.sanayi, not: S.sanayi ? '' : 'Sanayi Sitesi\'ne taşın' },
    { ad: 'ISO 9001 belgesi', ok: belgeGecerli('iso9001'), not: 'Kalite ve belgeler' },
    { ad: 'Tesis Güvenlik Belgesi', ok: belgeGecerli('savunma'), not: 'Kalite ve belgeler (hazırlık 90 gün)' },
    { ad: 'Kalite sorumlusu', ok: kaliteKadroVar('sorumlu'), not: 'Personel > Ofis > Kalite' },
    { ad: 'Kalite odası + CMM (geçerli kalibrasyon)', ok: !kdAnadoluEngel(), not: 'Ofis > Kalite: oda ' + tlKisa(KDEP.ODA_UCRET) + ' + CMM ' + tlKisa(KD_CIHAZ.cmm.fiyat) },
    { ad: 'Hatasız teslim: ' + Math.min(temiz, SAV.hataliGun) + '/' + SAV.hataliGun + ' gün, ' + Math.min(v.sayi, SAV.minTeslim) + '/' + SAV.minTeslim + ' teslim', ok: temiz >= SAV.hataliGun && v.sayi >= SAV.minTeslim, not: '7+ gün geç teslim ya da çok hurdalı teslim sayacı sıfırlar' }
  ];
}
const savunmaTemelOk = () => !!S.sanayi && belgeGecerli('iso9001') && belgeGecerli('savunma') && kaliteKadroVar('sorumlu');

function savunmaAskiya(neden) {
  const v = sav();
  if (v.durum !== 'aktif') return;
  v.durum = 'askida'; v.askiBitis = S.gun + SAV.askiGun; v.askiNeden = neden;
  S.itibar = sinirla(S.itibar - 6, 0, 100);
  bildir('Savunma lisansı ' + SAV.askiGun + ' gün askıya alındı: ' + neden + '.', 'kotu');
  if (typeof ses === 'function') ses('kritik');
}

// Teslimde: sayaç ve ihlaller. gec = gecikme günü
function savunmaTeslim(o, gec) {
  const v = sav(), top = (o.iyi || 0) + (o.hurda || 0), oran = top ? (o.hurda || 0) / top : 0;
  if (o.sav) {
    if (gec > 0) S.istat.savGec = (S.istat.savGec || 0) + 1;
    S.istat.savCiro = (S.istat.savCiro || 0) + o.fiyat;
    v.sehirCiro = v.sehirCiro || {}; v.sehirCiro[sehirKimlik()] = (v.sehirCiro[sehirKimlik()] || 0) + o.fiyat;
    v.sehirSay = v.sehirSay || {}; v.sehirSay[sehirKimlik()] = (v.sehirSay[sehirKimlik()] || 0) + 1;
    if (gec >= SAV.gecAski) { v.sonHata = S.gun; v.sayi = 0; savunmaAskiya('sözleşmeye göre teslim edilemedi (' + gec + ' gün geç)'); return; }
    if (oran > savHurdaEsik()) { v.sonHata = S.gun; v.sayi = 0; savunmaAskiya('hatalı parça oranı %' + Math.round(oran * 100)); return; }
  }
  if (o.sav) S.istat.savTeslim = (S.istat.savTeslim || 0) + 1;
  if (gec >= SAV.genelGec || oran > SAV.genelHurda) { v.sonHata = S.gun; v.sayi = 0; }
  else { v.sayi++; if (o.sav) { v.top = (v.top || 0) + 1; v.yilT = (v.yilT || 0) + 1; } }
}

// Gecikmeden iptal edilen iş: hatasız geçmiş sıfırlanır
function savunmaIptal() { const v = sav(); v.sonHata = S.gun; v.sayi = 0; }

function savunmaGunluk() {
  if (!S || S.iflas || !S.kalite) return;
  savunmaDurakGunluk();                                  // duraklatılmış işler her tesiste kontrol edilir
  if (typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana') return;
  const v = sav();
  if (v.durum === 'aktif') {
    if (!savunmaTemelOk()) { savunmaAskiya(!belgeGecerli('iso9001') || !belgeGecerli('savunma') ? 'belge geçersiz' : !kaliteKadroVar('sorumlu') ? 'kalite sorumlusu yok' : 'tesis şartı bozuldu'); return; }
    if (S.gun >= v.yilSon) {
      const ucr = savYillikUcret();
      if (S.para >= ucr) { paraEkle(-ucr); v.yilSon = S.gun + SAV.yilGun; v.yilT = 0; bildir('Savunma lisansı yıllık gözetim ücreti ödendi: ' + tl(ucr) + ' (seviye ' + savSeviye() + ').', 'bilgi'); }
      else { savunmaAskiya('yıllık gözetim ücreti ödenemedi'); return; }
    }
    if (v.yilSon - S.gun === 60 && (v.yilT || 0) < 2 * savSeviye()) bildir('Savunma gözetimine 60 gün var: bu yıl ' + (v.yilT || 0) + ' savunma teslimi yapıldı, seviye ' + savSeviye() + ' için ' + 2 * savSeviye() + ' gerekir. Eksikse gözetim ücreti %50 artar.', 'uyari', { sev: 1 });
    if (S.gun - v.sonDenetim >= SAV.denetimAra) {          // rastgele güvenlik denetimi
      v.sonDenetim = S.gun;
      const p = typeof isgPuan === 'function' ? isgPuan() : 100;
      if (p < SAV.denetimEsik && sansli(0.45)) { savunmaAskiya('güvenlik denetiminde ihlal (iş güvenliği puanı %' + p + ')'); return; }
      bildir('Savunma güvenlik denetimi temiz geçti.', 'iyi');
    }
  } else if (v.durum === 'askida' && S.gun >= v.askiBitis && savunmaTemelOk() && S.gun - v.sonHata >= 1) {
    if (S.gun >= v.yilSon && S.para < SAV.yillik) return;
    if (S.gun >= v.yilSon) { paraEkle(-SAV.yillik); v.yilSon = S.gun + SAV.yilGun; }
    v.durum = 'aktif'; v.sonDenetim = S.gun; v.askiNeden = '';
    bildir('Savunma lisansı yeniden aktif.', 'iyi');
  }
}

function savunmaBasvurEngel() {
  const v = sav();
  if (v.durum !== 'yok') return v.durum === 'aktif' ? 'Lisans aktif' : 'Lisans askıda';
  const s = savunmaSartlar().find(x => !x.ok);
  if (s) return 'Şart eksik: ' + s.ad.split(':')[0];
  if (S.para < SAV.basvuru) return 'Ücret ' + tl(SAV.basvuru);
  return '';
}
function savunmaBasvur() {
  const e = savunmaBasvurEngel();
  if (e) { toast(e, 'uyari'); return; }
  const v = sav();
  paraEkle(-SAV.basvuru);
  v.durum = 'aktif'; v.aktifGun = S.gun; v.yilSon = S.gun + SAV.yilGun; v.sonDenetim = S.gun;
  bildir('Savunma Sanayi Tedarikçisi lisansını aldın. Savunma işleri açıldı; kurallar sıkı.', 'iyi');
  if (typeof ses === 'function') ses('basarim');
}

// Teklif kabulü: lisans + kalite sorumlusu (zorunlu kalite kontrol)
function savunmaEngel(o) {
  if (!o || !o.sav) return '';
  if (!savLisansAktif()) return 'Savunma Sanayi Tedarikçisi lisansı gerekir (Ofis > Kalite).';
  if (!savTesisBelge()) return 'Bu tesiste güvenlik belgesi yok (Ofis > Kalite > Savunma).';
  if (!kaliteKadroVar('sorumlu')) return 'Zorunlu kalite kontrol için kalite sorumlusu gerekir.';
  return '';
}

// Gizlilik: yeni personel güvenlik soruşturması bitmeden savunma işinde çalışamaz; stajyer hiç çalışamaz
const savunmaOpEngel = (p, o) => !!(o && o.sav && p && !p.hamza && S.gun - (p.iseGun || 0) < SAV.sorusGun);
function savunmaSorusKalan(p) { return Math.max(0, SAV.sorusGun - (S.gun - (p.iseGun || 0))); }

const savunmaAgirlik = p => SAV.agirlik * savSehirOran() * savTurFaktor(p);
const savunmaTeklifEk = () => savunmaAcik() ? Math.round(SAV.ankaraEk * savSehirOran()) : 0;
const sehirKimlik = () => S.sehir || (typeof VARSAYILAN_SEHIR !== 'undefined' ? VARSAYILAN_SEHIR : '');

// ---- Şehre göre savunma: teklif sıklığı, iş türü ve (hayali) ana yükleniciler ----
const SAV_SEHIR_ORAN = { ankara: 1.0, eskisehir: 0.9, istanbul: 0.7, konya: 0.6, bursa: 0.5, kocaeli: 0.45, izmir: 0.4, kayseri: 0.35 };
const savSehirOran = () => SAV_SEHIR_ORAN[sehirKimlik()] || 0.4;
const SAV_TUR_VARSAYILAN = 0.35;
const savTurFaktor = p => ((p && p.sehirTur && p.sehirTur[sehirKimlik()]) || SAV_TUR_VARSAYILAN);
const SAV_YUKLENICI = {
  ankara: ['Ostim Savunma Sistemleri', 'Yıldırımhan Savunma Sistemleri', 'Kuzeyyıldız Savunma Sistemleri'],
  eskisehir: ['Odunpazarı Havacılık Sistemleri', 'Porsuk Motor ve Güdüm', 'Kuzeyyıldız Savunma Sistemleri'],
  istanbul: ['Boğaziçi Hassas Sistemler', 'Haliç Elektro-Optik Savunma', 'Kuzeyyıldız Savunma Sistemleri'],
  konya: ['Selçuklu Savunma Sanayii', 'Karatay Mühimmat', 'Gökbora Mühimmat A.Ş.'],
  bursa: ['Uludağ Zırhlı Araç', 'Yeşilbursa Araç Sistemleri', 'Tunçkalkan Zırhlı Araçlar'],
  kocaeli: ['Körfez Zırhlı Araçları', 'Gebze Savunma Taşıtları', 'Tunçkalkan Zırhlı Araçlar'],
  izmir: ['Ege Savunma Elektroniği', 'Kordon Hassas Mühendislik', 'Kuzeyyıldız Savunma Sistemleri'],
  kayseri: ['Erciyes Havacılık', 'Kapadokya Hava Sistemleri', 'Gökbora Mühimmat A.Ş.']
};
const savMusteri = () => { const l = SAV_YUKLENICI[sehirKimlik()] || SAV_YUKLENICI.ankara; return l[rastgeleTam(0, l.length - 1)]; };

// Savunma işleri (soyut): ana yüklenici adları kurgusaldır; iş türü şehre göre değişir (sehirTur: şehir -> ağırlık çarpanı)
const SAV_PARCALAR = [
  { ad: 'Namlu gövdesi (savunma)', malzeme: 'celik', cycle: 1.4, fiyat: 1350, mat: 150, prog: 4, adet: [16, 40], torna: 2, sehirTur: { konya: 1.8, ankara: 1.4, kayseri: 1.0, istanbul: 0.5 } },
  { ad: 'Kovan seri işi (savunma)', malzeme: 'pirinc', cycle: 0.12, fiyat: 80, mat: 7, prog: 1, adet: [500, 1200], torna: 1, sehirTur: { konya: 1.8, kayseri: 1.2, ankara: 0.8, izmir: 0.5 } },
  { ad: 'Döküm gövde işleme (savunma)', malzeme: 'celik', cycle: 1.8, fiyat: 1500, mat: 260, prog: 4, adet: [12, 30], torna: 1, sehirTur: { konya: 2.0, kayseri: 1.4, bursa: 0.9, kocaeli: 0.6 } },
  { ad: 'Mekanizma parçası (savunma)', malzeme: 'paslanmaz', cycle: 1.6, fiyat: 2050, mat: 320, prog: 5, adet: [12, 32], eksenGerek: 2, sehirTur: { istanbul: 1.8, ankara: 1.4, izmir: 1.2, eskisehir: 1.0 } },
  { ad: 'Hassas optik gövde (savunma, 5 eksen)', malzeme: 'aluminyum', cycle: 1.9, fiyat: 2600, mat: 380, prog: 5, adet: [10, 26], eksenGerek: 2, sehirTur: { istanbul: 2.0, izmir: 1.6, ankara: 1.2, eskisehir: 1.0 } },
  { ad: 'Kule bağlantı parçası (savunma)', malzeme: 'celik', cycle: 5.5, fiyat: 4800, mat: 900, prog: 5, adet: [8, 18], kopru: true, sehirTur: { ankara: 1.4, eskisehir: 1.2, bursa: 0.8, kocaeli: 0.8 } },
  { ad: 'Zırhlı araç şasi parçası (savunma)', malzeme: 'celik', cycle: 7, fiyat: 6200, mat: 1200, prog: 6, adet: [6, 14], kopru: true, sehirTur: { bursa: 1.8, kocaeli: 1.6, konya: 0.8, ankara: 0.8 } },
  { ad: 'Araç aks ve dişli mili (savunma)', malzeme: 'celik', cycle: 1.2, fiyat: 1700, mat: 240, prog: 4, adet: [14, 36], sehirTur: { bursa: 1.8, kocaeli: 1.6, konya: 0.9, izmir: 0.5 } },
  { ad: 'Hava aracı bağlantı elemanı (savunma)', malzeme: 'aluminyum', cycle: 0.9, fiyat: 1150, mat: 160, prog: 3, adet: [20, 50], sehirTur: { eskisehir: 1.8, kayseri: 1.6, ankara: 1.2, istanbul: 0.6 } }
].map(p => Object.assign({ kategori: 'savunma', minItibar: 0, sertifika: true, sav: true, musteriler: ['Ostim Savunma Sistemleri'] }, p));
for (const p of SAV_PARCALAR) if (!PARCALAR.some(x => x.ad === p.ad)) PARCALAR.push(p);

// ---- Tesis Güvenlik Belgesi durumları (Ofis > Kalite > Savunma kartı) ----
function savTesisListe() {
  const L = [], K = S.kalite, anaSh = S.subeler ? anaVeri().sehir : sehirKimlik();
  const anaB = K.belge.savunma;
  const ad = b => !b ? ['Yok', ''] : (b.durum === 'alindi' || b.durum === 'uyari') ? ['Var', 'iyi'] : ['Askıda', 'kotu'];
  L.push({ ad: 'Ana tesis (' + ((SEHIRLER[anaSh] ? SEHIRLER[anaSh].ad : '')) + ')', durum: ad(anaB), act: '' });
  if (S.subeler) for (const b of S.subeler.liste.filter(x => x.id !== 'ana')) {
    const k = K.belge['savunma@' + b.id], bek = K.subeDen.find(d => d.sube === b.id && d.tur === 'savunma');
    const e = typeof subeSavunmaEngeli === 'function' ? subeSavunmaEngeli(b.id) : '';
    L.push({ ad: 'Şube: ' + b.ad, durum: bek ? ['Hazırlık sürüyor · denetim gün ' + bek.tarih, 'sari'] : ad(k), act: k ? '' : 'subesavunma', id: b.id, engel: e, ucret: BELGELER.savunma.basvuru + SAV.tesisUcret });
  }
  if (S.harc && S.harc.fab) S.harc.fab.forEach((f, i) => {
    const g = f.guv;
    L.push({ ad: 'Bölge fabrikası: ' + f.sehir, durum: g && g.durum === 'alindi' ? ['Var · fason +%' + Math.round((SAV.fabFason - 1) * 100), 'iyi'] : g && g.durum === 'hazirlik' ? ['Hazırlık sürüyor · gün ' + g.bitis, 'sari'] : ['Yok', ''], act: g && (g.durum === 'alindi' || g.durum === 'hazirlik') ? '' : 'fabsavunma', id: i, engel: typeof harcFabGuvEngel === 'function' ? harcFabGuvEngel(i) : '', ucret: BELGELER.savunma.basvuru + SAV.tesisUcret });
  });
  return L;
}

// ---- Arayüz: Ofis > Kalite sayfasına lisans kartı ----
function savunmaKarti() {
  const v = sav(), acik = UI.savAcik;
  const durum = v.durum === 'aktif' ? ['Aktif', 'iyi'] : v.durum === 'askida' ? ['Askıda', 'kotu'] : ['Yok', ''];
  let ic = '';
  if (v.durum === 'aktif') {
    ic = '<div class="alt">Savunma işleri açık. Yıllık gözetim ücreti ' + tl(SAV.yillik) + ' (sonraki: ' + Math.max(0, v.yilSon - S.gun) + ' gün sonra). Her savunma işinde kalite sorumlusu şart.</div>' +
      '<div class="alt">Kurallar: geç teslim ceza %' + Math.round(SAV.gecCeza * 100) + '/gün ve ' + SAV.gecAski + ' gün geç ya da %' + Math.round(SAV.hurdaAski * 100) + '+ hurda lisansı ' + SAV.askiGun + ' gün askıya alır. Stajyer çalışamaz; yeni personel ' + SAV.sorusGun + ' gün soruşturmada.</div>';
  } else if (v.durum === 'askida') {
    ic = '<div class="alt kotu">' + v.askiNeden + '. ' + Math.max(0, v.askiBitis - S.gun) + ' gün sonra şartlar tamamsa yeniden açılır.</div>';
  } else {
    ic = '<div class="alt">Savunma ana yüklenicilerine tedarikçi ol: işler pahalı ama kurallar sıkı.</div>';
  }
  if (v.durum !== 'aktif') ic += savunmaSartlar().map(s => '<div class="satir"><span>' + (s.ok ? '✓ ' : '✗ ') + s.ad + '</span>' + (s.ok ? '' : '<b style="color:var(--uyari);font-size:11px">' + s.not + '</b>') + '</div>').join('');
  if (v.durum === 'yok') { const e = savunmaBasvurEngel(); ic += '<button class="btn ' + (e ? 'pasif' : 'birincil') + '" data-act="savbasvur">' + (e || ('Lisans başvurusu ' + tl(SAV.basvuru))) + '</button>'; }
  if (v.durum !== 'yok') ic += '<div class="alt-baslik">Tesis güvenlik belgeleri</div><div class="alt">Lisans firma geneli; her tesis kendi Tesis Güvenlik Belgesini alır (hazırlık ' + SAV.tesisHazir + ' gün, ücret ' + tl(BELGELER.savunma.basvuru + SAV.tesisUcret) + ', denetimli). Belgesiz tesise savunma işi atanamaz.</div>' +
    savTesisListe().map(t => '<div class="satir"><span>' + t.ad + '</span>' + (t.act ? '<button class="btn kucuk ' + (t.engel ? 'pasif' : 'birincil') + '" data-act="' + t.act + '" data-' + (t.act === 'fabsavunma' ? 'i' : 's') + '="' + t.id + '">' + (t.engel || ('Belge al · ' + tlKisa(t.ucret))) + '</button>' : '<b class="' + t.durum[1] + '" style="font-size:12px">' + t.durum[0] + '</b>') + '</div>' + (t.act && t.durum[0] !== 'Yok' ? '' : '')).join('');
  return '<div class="kart ' + (acik ? 'vurgulu' : '') + '"><div class="kart-ust" data-act="savac" style="cursor:pointer"><h3>Savunma Sanayi Tedarikçisi</h3><span class="et ' + durum[1] + '">' + durum[0] + '</span></div>' +
    (acik || v.durum !== 'yok' ? ic : '<div class="alt">Dokun: şartlar ve başvuru</div>') + '</div>';
}
const SAV_EYLEM = {
  savac: () => { UI.savAcik = !UI.savAcik; },
  savbasvur: () => { savunmaBasvur(); },
  fabsavunma: d => { harcFabGuvBasvur(+d.i); }
};

// ---- Güvenlik soruşturması: gösterge, atama ve uygunluk ----
const savunmaGorunur = () => !!S && !!S.kalite && sav().durum !== 'yok';
const savunmaOpGorevMi = p => !!p && (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV || p.gorev === TORNA_GOREV);
const savunmaPersonelUygun = p => savunmaOpGorevMi(p) && !savunmaOpEngel(p, { sav: true });
const makineSavIsi = m => { const o = m && m.siparisId ? aktifSiparis(m.siparisId) : null; return (o && !o.bitti && o.sav) ? o : null; };
// Savunma işi bu makineye ancak gündüz (ve açıksa gece) operatörünün soruşturması bitmişse konur
function savunmaMakineHazir(m) {
  const p = personelBul(m.operatorId);
  if (!p || savunmaOpEngel(p, { sav: true })) return false;
  if (S.mesai && S.mesai.gece && m.geceOperatorId) { const g = personelBul(m.geceOperatorId); if (g && savunmaOpEngel(g, { sav: true })) return false; }
  return true;
}
// Teklif kartı: bu işi yapabilecek, soruşturması biten personel sayısı
function savunmaUygunSayi(o) {
  const tur = isTur(o);
  return S.personel.filter(p => { const r = ATAMA_KURAL.rol[p.gorev]; return savunmaPersonelUygun(p) && r && r[tur]; }).length;
}
function savunmaUygunSatir(o) {
  const n = savunmaUygunSayi(o);
  return '<div class="alt ' + (n ? '' : 'kotu') + '">Uygun personel: ' + n + (n ? '' : ' (soruşturması biten operatör yok; iş sırada bekler)') + '</div>';
}
function savunmaPersonelNot(p) {
  if (!savunmaGorunur() || !savunmaOpGorevMi(p)) return '';
  const k = savunmaSorusKalan(p);
  return (p.hamza || !k) ? 'Savunma işine uygun' : 'Güvenlik soruşturması: ' + k + ' gün kaldı';
}

// ---- Devam eden savunma işi: uygun operatör kalmazsa duraklat, gelince önceliğiyle kaldığı yerden sürdür ----
const SAV_KRITIK_GUN = 5;
const savunmaKalanGun = o => o.sonGun - S.gun;
const savunmaVardiyaUygun = (o, v) => S.personel.filter(p => savunmaPersonelUygun(p) && vardiyaOf(p) === v && operatorHazir(p) && (ATAMA_KURAL.rol[p.gorev] || {})[isTur(o)]);
function savunmaDurakBildir(o, ilk) {
  const n = savunmaKalanGun(o);
  if (n <= SAV_KRITIK_GUN && !o.savKritik) {
    o.savKritik = true;
    bildir('KRİTİK: ' + o.parca + ' savunma işi duraklatıldı, uygun operatör yok. Teslim tarihine ' + Math.max(0, n) + ' gün var.', 'kotu', { git: { sekme: 'siparis' } });
  } else if (ilk) bildir('Savunma işi duraklatıldı: uygun operatör yok. Teslim tarihine ' + Math.max(0, n) + ' gün var.', 'uyari', { git: { sekme: 'siparis' } });
}
// Uygun biri varsa (başka tezgâhta ya da yedekte) onu bu makineye koy
function savunmaOperatorTakas(m, gece, o) {
  const slot = gece ? 'geceOperatorId' : 'operatorId', v = gece ? 'gece' : 'gunduz';
  const aday = savunmaVardiyaUygun(o, v).filter(q => !(S.temizlik && S.temizlik.kim === q.id)).sort((a, b) => b.seviye - a.seviye);
  for (const q of aday) {
    const m2 = S.makineler.find(x => x !== m && x[slot] === q.id);
    const eski = personelBul(m[slot]);
    if (m2) {
      if (makineSavIsi(m2) || !atamaIzin(q, m) || (eski && !atamaIzin(eski, m2)) || (eski && !opTornaUyum(eski, m2))) continue;
      m2[slot] = eski ? eski.id : null;
    } else if (!atamaIzin(q, m)) continue;
    m[slot] = q.id; return true;
  }
  return false;
}
function savunmaDurakKontrol(m, gece) {
  const o = makineSavIsi(m);
  if (!o || !o.programli) return;
  const p = personelBul(gece ? m.geceOperatorId : m.operatorId);
  if (p && !savunmaOpEngel(p, o)) return;
  if (!p && gece) return;
  if (savunmaOperatorTakas(m, gece, o)) return;
  if (savunmaVardiyaUygun(o, gece ? 'gece' : 'gunduz').length) return;          // biri var: yerine adam/sonraki atama halleder
  o.savDur = { gun: S.gun, ilerleme: m.ilerleme || 0 };                           // yarım kalan adet (o.iyi/o.hurda) ve parça ilerlemesi korunur
  o.makineId = null; m.siparisId = null; m.ilerleme = 0;
  savunmaDurakBildir(o, true);
}
function savunmaDevamEt(m, o) {
  const d = o.savDur || { ilerleme: 0 };
  m.siparisId = o.id; o.makineId = m.id; o.programli = true; o.onayBekler = false; m.ilerleme = d.ilerleme || 0;
  const gun = S.gun - (d.gun || S.gun);
  delete o.savDur; o.savKritik = false;
  bildir('Savunma işi kaldığı yerden devam ediyor: ' + o.parca + ' (' + o.iyi + '/' + o.adet + ' adet, ' + gun + ' gün durdu). ' + m.ad, 'iyi');
}
// Duraklatılmış işler için günlük: tarih yaklaşıyorsa kritik uyarı; hazır tezgâh meşgulse normal işi sıraya al
function savunmaDurakGunluk() {
  for (const o of S.siparisler.aktif.filter(x => x.savDur && !x.makineId)) {
    savunmaDurakBildir(o, false);
    if (!S.makineler.some(m => !m.atRezerve && !m.siparisId && makineUygunIs(m, o) && !m.arizaTur)) {
      const m = S.makineler.filter(x => !x.atRezerve && !x.arizaTur && x.siparisId && makineUygunIs(x, o)).map(x => ({ x, o2: aktifSiparis(x.siparisId) }))
        .filter(z => z.o2 && !z.o2.sav && !z.o2.projeId && !z.o2.seri && !z.o2.bitti && z.o2.programli && !z.o2.acil).sort((a, b) => b.o2.sonGun - a.o2.sonGun)[0];
      if (m) {                                                                     // normal iş sıraya döner (adetleri korunur), tezgâh savunma işine geçer
        m.o2.makineId = null; m.o2.programli = false; m.x.siparisId = null; m.x.ilerleme = 0;
        bildir(m.o2.parca + ' sıraya alındı: ' + m.x.ad + ' duraklatılmış savunma işine verildi.', 'bilgi');
      }
    }
  }
}
