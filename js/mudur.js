'use strict';
/* =====================================================================
   mudur.js — Fabrika müdürü.
   Hiyerarşi: Patron → Fabrika müdürü → 2 vardiya sorumlusu → operatörler.
   Müdür teklif/pazarlık (iş alma), personel kararları (işe alım, kurs) ve
   vardiya dengesini yönetir; vardiya sorumluları üretim/program/bakıma bakar.
   Şubelerde şube müdürü (S.sorumlu, unvan 'Şube müdürü') aynı rolü üstlenir.
   Müdür yokken her şey eskisi gibi çalışır.
   ===================================================================== */

const FM_MIN_MAKINE = 8;            // sanayi sitesi/dökümhane aşamasında en az bu kadar makine
const FM_MAAS_CARPAN = 2.6;         // operatör maaşı tabanının katı (yüksek maaş)
const FM_ADAY_GUN = 10;
const unvanAd = sr => (sr && sr.unvan) || 'Sorumlu';

const subedeMi = () => !!(S.subeler && typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana');
// Bu tesisin fabrika müdürü: ana tesiste S.fm, şubede şube müdürü
function fabrikaMuduru() {
  if (subedeMi()) return (S.sorumlu && S.sorumlu.unvan === 'Şube müdürü') ? S.sorumlu : null;
  return S.fm || null;
}
const fmAcik = () => !subedeMi() && !S.fm && !!(S.sanayi || S.dokum) && S.makineler.length >= FM_MIN_MAKINE;
const fmMaas = () => (S && S.fm && !subedeMi() ? S.fm.maas : 0);

function fmAdayUret() {
  const seviye = sec([3, 3, 4, 4, 5]);
  const cam = sec([2, 3, 3, 4]);
  const maas = Math.round(SEVIYE_MAAS[seviye] * FM_MAAS_CARPAN * sehir().maasCarpan / 100) * 100;
  return { id: yeniId(), ad: sec(ISIMLER), seviye, cam, karakter: sec(Object.keys(SORUMLU_KARAKTERLER)), maas };
}
function fmAdaylariYenile(zorla) {
  if (subedeMi()) return;
  if (S.fm || !fmAcik()) { S.fmAdaylari = []; return; }
  if (zorla || !S.fmAdaylari.length || S.gun - S.fmAdayGunu >= FM_ADAY_GUN) {
    S.fmAdaylari = Array.from({ length: rastgeleTam(1, 2) }, fmAdayUret);
    S.fmAdayGunu = S.gun;
  }
}
function fmAl(id) {
  const a = S.fmAdaylari.find(x => x.id === id);
  if (!a || !fmAcik()) return;
  S.fm = { id: a.id, ad: a.ad, seviye: a.seviye, xp: SEVIYE_XP[a.seviye], karakter: a.karakter, cam: a.cam, maas: a.maas, gorev: null, log: [], dun: [], uyari: {}, mesaiAcan: false,
    unvan: 'Fabrika müdürü', fm: true, kurallar: null, ay: fmAyBos(), onceki: null };
  S.fmAdaylari = [];
  S.pYetki.acik = false;                                  // personel yetkisi kapalı başlar: patron açar (o zamana kadar müdür yalnızca öneri yapar)
  bildir('Fabrika müdürü ' + a.ad + ' işe başladı (' + SORUMLU_KARAKTERLER[a.karakter].ad + ', seviye ' + a.seviye + '). Aylık ' + tl(a.maas) + '. Teklifleri ve pazarlıkları o yürütecek; vardiya sorumluları üretime bakacak. Personel yetkisi kapalı: Personel sekmesinden açabilirsin.', 'iyi', { sev: 0 });
  kaydet();
}
function fmCikar() {
  if (!S.fm) return;
  const fm = S.fm; S.fm = null;
  S.pYetki.acik = false;                                  // müdür gidince personel yetkisi kapanır
  bildir('Fabrika müdürü ' + fm.ad + ' ayrıldı. İş alma ve personel kararları vardiya sorumlularına döndü.', 'bilgi', { sev: 0 });
  fmAdaylariYenile(true);
  kaydet();
}

const fmAyBos = () => ({ ay: personelAyi(), kabul: 0, pazarlik: 0, tutar: 0, ise: 0, kurs: 0, dengele: 0 });
function fmSay(fm, alan, n) {
  if (!fm || !fm.ay) return;
  if (fm.ay.ay !== personelAyi()) { fm.onceki = fm.ay; fm.ay = fmAyBos(); }
  fm.ay[alan] += (n === undefined ? 1 : n);
}

// Saatlik: iş alma (teklif/pazarlık, döküm teklifi) ve teslim
function fmSaat() {
  const fm = fabrikaMuduru();
  if (!fm || fm.opHs === S.gun * 100 + S.saat) return;
  const once = SR_CUR; SR_CUR = fm;
  try {
    if (fm.fm) {
      fm.xp += 1;
      if (fm.seviye < MAX_SEVIYE && fm.xp >= SEVIYE_XP[fm.seviye + 1]) { fm.seviye++; bildir('Fabrika müdürü ' + fm.ad + ' seviye atladı (Seviye ' + fm.seviye + ').', 'iyi', { sev: 0 }); }
      if (!gunduzSorumlu()) sorumluTeslim(fm);            // vardiya sorumlusu yoksa teslimi müdür yapar
    }
    if (!sansli(sorumluTurOlasiligi(fm))) return;
    for (let i = 0; i < sorumluKarakter(fm).islem; i++) { sorumluSiparis(fm, true); sorumluDokum(fm); }
  } finally { SR_CUR = once; }
}

// Günlük: aday yenileme, ay/kayıt devri, vardiya dengesi
function fmGunluk() {
  if (subedeMi()) { seriFmYonet(); return; }          // şube müdürü de büyük seri iş için robot önerir
  fmAdaylariYenile(false);
  const fm = S.fm;
  if (!fm) return;
  fm.dun = fm.log; fm.log = [];
  fmSay(fm, 'kabul', 0);
  seriFmYonet();                                          // büyük seri iş + robot hücresi yoksa öneri
  makineSatOneriGunluk();                                 // 30 gündür %30'un altında çalışan makine: satılabilir önerisi
  fmVardiyaDengele(fm);
}

// Operatörleri vardiyalara dağıt: bir vardiyada fazla, diğerinde eksik varsa makinesiz (yedek) operatörü kaydırır
function fmVardiyaDengele(fm) {
  const d = vardiyaDengeOneri();
  if (d) vardiyaDengele(d, { ad: fm.ad, unvan: 'Fabrika müdürü', sr: fm });
}
function fmVardiyaDengeleEski(fm) {
  if (!S.mesai.gece) return;
  const kg = kadroGerek(), km = kadroMevcut();
  for (const [kaynak, hedef] of [['gunduz', 'gece'], ['gece', 'gunduz']]) {
    if (km[kaynak] > kg[kaynak] && km[hedef] < kg[hedef]) {
      const p = S.personel.filter(x => (x.vardiya === 'gece' ? 'gece' : 'gunduz') === kaynak && x.gorev === 'Operatör' && !S.makineler.some(m => m.operatorId === x.id || m.geceOperatorId === x.id)).sort((a, b) => b.seviye - a.seviye)[0];
      if (!p) continue;
      p.vardiya = hedef === 'gece' ? 'gece' : 'gunduz'; p.vardiyaBas = S.gun;
      fmSay(fm, 'dengele');
      const once = SR_CUR; SR_CUR = fm;
      try { sLog('Fabrika müdürü ' + fm.ad + ', ' + p.ad + ' operatörünü ' + (hedef === 'gece' ? 'gece' : 'gündüz') + ' vardiyasına kaydırdı (kadro dengesi).', 'bilgi', { sev: 0, popup: false }); } finally { SR_CUR = once; }
      return;
    }
  }
}

// ---- Arayüz ----
function fmAdayKartlari() {
  if (!S.fmAdaylari.length) return '';
  return S.fmAdaylari.map(a => {
    const kr = SORUMLU_KARAKTERLER[a.karakter];
    return '<div class="kart"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">Fabrika müdürü adayı</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
      '<div class="etiketler"><span class="et sari">Seviye ' + a.seviye + '</span><span class="et">' + kr.ad + '</span><span class="et">CAM ' + yildizYaz(a.cam) + '</span></div>' +
      '<div class="alt">' + kr.aciklama + '</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="fmal" data-id="' + a.id + '">Fabrika müdürü al</button></div></div>';
  }).join('');
}
// Personel sekmesi bloğu
function fmBolumu() {
  if (subedeMi()) return '';
  if (S.fm) {
    const fm = S.fm, kr = SORUMLU_KARAKTERLER[fm.karakter];
    return '<div class="kart vurgulu"><div class="kart-ust"><div><h3>' + fm.ad + '</h3><div class="alt">Fabrika müdürü · ' + kr.ad + '</div></div><div class="fiyat" style="font-size:15px">' + tl(fm.maas) + '/ay</div></div>' +
      '<div class="etiketler"><span class="et sari">Seviye ' + fm.seviye + '</span><span class="et">' + kr.ad + '</span><span class="et iyi">Teklif · pazarlık · kadro</span></div>' +
      '<div class="alt">Teklifleri ve pazarlıkları o yapar, personeli ve kursları patronun sınırları içinde o yönetir. Ayrıntı: Ofis > Vardiyalar.</div>' +
      '<div class="butonlar"><button class="btn tehlike" data-act="fmcikar">İşten çıkar</button></div></div>';
  }
  if (!fmAcik()) return '<div class="bos-mesaj">Fabrika müdürü: Sanayi Sitesi ya da dökümhane aşamasında ve en az ' + FM_MIN_MAKINE + ' makineyle açılır (şu an ' + S.makineler.length + ' makine).</div>';
  return '<div class="alt">Teklif ve pazarlığı, işe alımı ve kursları yönetir. Maaşı yüksektir.</div>' + iaYonDugme('fm', 'Fabrika müdürü adayları Personel > İşe al > Yöneticiler ekranında.');
}
// Ofis > Vardiyalar kartı
function fmOfisKarti() {
  if (subedeMi() || !S.fm) return '';
  const fm = S.fm, kr = SORUMLU_KARAKTERLER[fm.karakter], K0 = S.kurallar, Y = S.pYetki;
  fmSay(fm, 'kabul', 0);
  const A = fm.ay, O = fm.onceki;
  const ay = x => x ? x.kabul + ' iş · ' + x.pazarlik + ' pazarlık · ' + tlKisa(x.tutar) + ' · ' + x.ise + ' işe alım · ' + x.kurs + ' kurs' + (x.dengele ? ' · ' + x.dengele + ' vardiya kaydırma' : '') : '—';
  return '<div class="kart vurgulu"><div class="kart-ust"><h3>Fabrika müdürü ' + fm.ad + '</h3><span class="et ' + (fm.gorev ? 'sari' : 'iyi') + '">Seviye ' + fm.seviye + '</span></div>' +
    '<div class="alt">' + kr.ad + ' · ' + tl(fm.maas) + '/ay. Patron → Fabrika müdürü → vardiya sorumluları → operatörler. İş alma ve personel kararları onda; büyük kalıp projesi, sınır üstü harcama ve makine alımı sende.</div>' +
    '<div class="alt-baslik" style="margin:2px 0 0">Kurallar ve sınırlar</div>' +
    '<div class="satir"><span>En düşük kâr</span><b>%' + K0.minKar + '</b></div>' +
    '<div class="satir"><span>Ödeme / vade</span><b>' + (K0.odeme === 'pesin' ? 'Peşin' : 'En çok ' + K0.vade + ' gün çek') + '</b></div>' +
    '<div class="satir"><span>Personel üst sınırı</span><b>' + yetkiMax() + ' kişi</b></div>' +
    '<div class="satir"><span>Aylık işe alım / kurs bütçesi</span><b>' + tl(Y.butce) + ' (kalan ' + tl(Math.max(0, yetkiButceKalan())) + ')</b></div>' +
    '<div class="alt-baslik" style="margin:2px 0 0">Bugün ne yaptı</div>' + logKutusu(fm.log, 'Bugün henüz bir şey yapmadı.') +
    '<div class="alt-baslik" style="margin:2px 0 0">Aylık performans</div>' +
    '<div class="alt sabit2">Bu ay: ' + ay(A) + '</div><div class="alt sabit2">Geçen ay: ' + ay(O) + '</div>' +
    '</div>' + yetkiKarti();
}

// Personel > Talaşlı İmalat: kim hangi makinede (gündüz/gece), boş makine kırmızı
function vardiyaAtamaKarti(ayarsiz) {
  if (!S.makineler.length) return '';
  const yapan = atamaYapan('gunduz') || atamaYapan('gece');
  const geceAcik = !!S.mesai.gece;
  const hucre = (m, slot) => {
    const gece = slot === 'geceOperatorId', p = personelBul(m[slot]);
    const nd = atamaNeden(m, gece ? 'gece' : 'gunduz');
    if (nd && (nd.k === 'robot' || nd.k === 'robotdur')) return '<span class="atama-h ' + (nd.ton === 'kotu' ? 'bos' : 'bos-gri') + '" title="' + nd.tam.replace(/"/g, '') + '">' + nd.kisa + '</span>';
    if (p) {
      const kil = atamaKilitli(m, p.id), x5 = p.gorev === UZMAN_GOREV && !atamaOzel(m);
      return '<button class="atama-h' + (kil ? ' kilit' : '') + '" data-act="atamakilit" data-m="' + m.id + '" data-p="' + p.id + '">' + p.ad.split(' ')[0] + (kil ? ' ◆' : '') + (x5 ? ' <small class="x5">5X</small>' : '') + '</button>';
    }
    return nd ? '<span class="atama-h ' + (nd.ton === 'kotu' ? 'bos' : 'bos-gri') + '" title="' + nd.tam.replace(/"/g, '') + '">' + nd.kisa + '</span>' : '<span class="atama-h bos-gri">-</span>';
  };
  const satirlar = S.makineler.filter(m => S.gun >= m.kurulumGunu).map(m => {
    const ng = atamaNeden(m, 'gunduz'), nn = geceAcik ? atamaNeden(m, 'gece') : null, sorun = (ng && ng.ton === 'kotu') || (nn && nn.ton === 'kotu');
    const tam = [ng && ng.ton === 'kotu' ? 'Gündüz: ' + ng.tam : '', nn && nn.ton === 'kotu' ? 'Gece: ' + nn.tam : ''].filter(Boolean).join(' · ');
    return '<div class="atama-s' + (sorun ? ' bosvar' : '') + '"><span class="atama-m">' + (S.makineler.indexOf(m) + 1) + '. ' + kisaAd(m) + '</span>' + hucre(m, 'operatorId') + hucre(m, 'geceOperatorId') + (tam ? '<div class="atama-n">' + tam + '</div>' : '') + '</div>';
  }).join('');
  return '<div class="kart"><div class="kart-ust"><div><h3>Vardiya atamaları</h3><div class="alt">' + (yapan && atamaOtoAcik() ? (yapan.fm ? 'Fabrika müdürü' : 'Sorumlu') + ' ' + yapan.ad + ' otomatik atıyor' : yapan ? 'Otomatik atama kapalı: elle atanır' : 'Müdür/sorumlu yok: elle atanır') + '</div></div></div>' +
    '<div class="atama-s baslik"><span class="atama-m">Makine</span><span class="atama-h">Gündüz</span><span class="atama-h">Gece</span></div>' + satirlar + ayarSatiri() +
    '<div class="alt">Bir isme dokunarak atamayı kilitle (◆): otomatik atama kilitli kişilere dokunmaz.</div>' + atamaKontrolSatiri() +
    (yapan && !ayarsiz ? '<div class="butonlar"><button class="btn kucuk ' + (atamaOtoAcik() ? 'birincil' : '') + '" style="flex:1" data-act="atamaoto">Otomatik: ' + (atamaOtoAcik() ? 'açık' : 'kapalı') + '</button><button class="btn kucuk" style="flex:1" data-act="atamayap">Şimdi dağıt</button></div>' : '') + '</div>';
}
