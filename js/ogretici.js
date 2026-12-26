'use strict';
/* =====================================================================
   ogretici.js — Yeni oyuncu öğreticisi, ekran ipuçları ve Yardım ekranı (v110)
   - S.ogretici: null = öğretici yok (eski kayıtlar) | {adim, taban, ucAcildi, bitti}
   - Öğretici babanın defteri üstünden 5 adım gösterir; ilgili düğmeyi halkayla vurgular,
     oyuncu yapınca bir sonrakine geçer. "Atla" ile kapanır, Ayarlar'dan tekrar açılır.
   - S.ipucu: {ekran: true} her ekran ipucu kartı bir kez gösterilir; eski kayıtlarda sessizce görülmüş sayılır.
   ===================================================================== */

// ---------------------------------------------------------------------
// Öğretici adımları
// ---------------------------------------------------------------------
const OGR_TOPLAM = 5;
const OGR_ADIMLAR = [
  { ad: 'İş al',
    metin: 'Önce iş lazım oğlum. Siparişler sekmesinde bir teklife bak, uygun olanı Kabul et.',
    modal: ['serikabul'],
    hedef: () => ['[data-act="serikabulonay"]', '[data-act="kabul"]', UI.sekme === 'siparis' ? '[data-act="ssekme"][data-s="teklif"]' : '', '#alt [data-act="sekme"][data-s="siparis"]'],
    taban: () => S.siparisler.aktif.map(o => o.id),
    tamam: O => S.siparisler.aktif.some(o => !O.taban.includes(o.id)) },
  { ad: 'İşi makineye ata',
    metin: 'Atölye sekmesinde makineye dokun, açılan panelde "Program yükle" de ve işi seç. Program yazılırken makine bekler.',
    modal: ['program'],
    hedef: () => ['[data-act="progsec"]', '[data-act="progmodal"]', '[data-act="sec"]', '#alt [data-act="sekme"][data-s="atolye"]'],
    taban: () => { const t = {}; S.siparisler.aktif.forEach(o => { t[o.id] = o.makineId || 0; }); return t; },
    tamam: O => S.siparisler.aktif.some(o => o.makineId && O.taban[o.id] !== o.makineId) },
  { ad: 'Ucu kontrol et',
    metin: 'Makine panelinde "Uç ömrü" yazar; %25\'in altına inince uç kırılır. "Uç değiştir"e dokun, stoktan bir uç seç. Ömrü yüksekse bakıp kapatman da yeter.',
    modal: ['uc'],
    hedef: () => ['[data-act="ucsec"]', '[data-act="ucmodal"]', '[data-act="sec"]', '#alt [data-act="sekme"][data-s="atolye"]'],
    taban: () => 0,
    tamam: O => !!O.ucAcildi && !(UI.modal && UI.modal.tip === 'uc') },
  { ad: 'Operatör al',
    metin: 'Her makineye bir operatör gerekir. Personel sekmesinde "İşe al"a dokun, bir aday seç ve işe al. Maaşı her ay ödenir.',
    modal: ['isealim'],
    hedef: () => ['[data-act="iahire"]', '[data-act="iasec"]', '[data-act="isealim"]', '#alt [data-act="sekme"][data-s="personel"]'],
    taban: () => S.personel.length,
    tamam: O => S.personel.length > O.taban },
  { ad: 'Gün sonu ve maaş',
    metin: () => 'Mesai bitince makineler durur, gün biter. Her ay maaş gününde maaş, kira ve taksit ödenir (maaşa ' + (typeof maasaKalan === 'function' ? maasaKalan() : '?') + ' gün var). Kasa yetmezse Ofis\'ten çek kırdırabilirsin. Günün bitmesini bekle.',
    modal: [],
    hedef: () => ['#ust [data-act="hiz"][data-h="3"]'],
    taban: () => S.gun,
    tamam: O => S.gun > O.taban }
];

function ogreticiBaslat() {
  S.ogretici = { adim: 0, taban: OGR_ADIMLAR[0].taban(), ucAcildi: false, bitti: false };
}

function ogreticiAdimGec() {
  const O = S.ogretici;
  O.adim++; O.ucAcildi = false;
  O.taban = O.adim < OGR_TOPLAM ? OGR_ADIMLAR[O.adim].taban() : 0;
  OGR_ANAHTAR.son = '';
}

// Her çizimde ilerleme denetimi (tek adım)
function ogreticiKontrol() {
  const O = S.ogretici;
  if (!O || O.bitti || O.adim >= OGR_TOPLAM) return;
  if (O.adim === 2 && UI.modal && UI.modal.tip === 'uc') O.ucAcildi = true;
  if (OGR_ADIMLAR[O.adim].tamam(O)) ogreticiAdimGec();
}

const OGR_ANAHTAR = { son: '', kaydir: '' };
let OGR_DINLE = false;

function ogreticiHalka() {
  const O = S.ogretici, halka = $('ogrhalka'), tel = $('telefon');
  if (!halka) return;
  const kart = $('ogretici');
  if (!O || O.bitti || O.adim >= OGR_TOPLAM || kart.className === 'gizli') { halka.className = 'gizli'; return; }
  const a = OGR_ADIMLAR[O.adim];
  let hedef = null, sel = '';
  for (const s of a.hedef()) {
    if (!s) continue;
    const e = document.querySelector(s);
    if (e && e.offsetParent !== null) { hedef = e; sel = s; break; }
  }
  const T = tel.getBoundingClientRect();
  const kartYerles = alta => { kart.style.top = alta ? 'auto' : Math.round($('ust').getBoundingClientRect().bottom - T.top + 6) + 'px'; kart.style.bottom = alta ? Math.round(T.bottom - $('alt').getBoundingClientRect().top + 8) + 'px' : 'auto'; };
  if (!hedef) { halka.className = 'gizli'; kartYerles(false); return; }
  const modalda = !!hedef.closest('#modal'), nav = !!hedef.closest('#alt') || !!hedef.closest('#ust');
  let r = hedef.getBoundingClientRect(), t = T;
  const ustAlt = $('ust').getBoundingClientRect().bottom, sheetAcik = $('sheet').classList.contains('acik');
  const altUst = sheetAcik ? $('sheet').getBoundingClientRect().top : $('alt').getBoundingClientRect().top;
  const anahtar = O.adim + '|' + sel;
  if (!modalda && !nav && (r.bottom > altUst - 4 || r.top < ustAlt) && OGR_ANAHTAR.kaydir !== anahtar) {   // hedef görünür alanda değil (alt panelin altında): bir kez ortaya kaydır
    OGR_ANAHTAR.kaydir = anahtar;
    try { hedef.scrollIntoView({ block: 'center' }); } catch (e) { /* eski tarayıcı */ }
    r = hedef.getBoundingClientRect();
  }
  kartYerles(!modalda && !nav && !sheetAcik && r.top < ustAlt + 6 + kart.offsetHeight + 6);   // hedef kartın altında kalacaksa kart alta iner
  halka.className = modalda ? 'ustte' : '';
  halka.style.left = (r.left - t.left - 4) + 'px';
  halka.style.top = (r.top - t.top - 4) + 'px';
  halka.style.width = (r.width + 8) + 'px';
  halka.style.height = (r.height + 8) + 'px';
}

function ogreticiCiz() {
  const el = $('ogretici');
  if (!el) return;
  if (!OGR_DINLE) {
    OGR_DINLE = true;
    ['ekran', 'modal'].forEach(id => { const x = $(id); if (x) x.addEventListener('scroll', ogreticiHalka, { passive: true }); });
    window.addEventListener('resize', ogreticiHalka);
  }
  const O = S && S.ogretici;
  const kapali = !O || O.bitti || S.iflas || UI.sehirSecimi || UI.acilis || UI.buyume || UI.testMenu || (typeof firmaEkraniAcik === 'function' && firmaEkraniAcik());
  if (kapali) { el.className = 'gizli'; if (el.innerHTML) el.innerHTML = ''; OGR_ANAHTAR.son = ''; ogreticiHalka(); return; }
  ogreticiKontrol();
  const bitisAdim = O.adim >= OGR_TOPLAM;
  const a = bitisAdim ? null : OGR_ADIMLAR[O.adim];
  const kritikAcik = $('kritik') && $('kritik').className !== 'gizli';
  const modalUygun = !UI.modal || (a && a.modal.includes(UI.modal.tip));
  if (kritikAcik || !modalUygun || (S.olaylar && S.olaylar.length && !UI.modal)) { el.className = 'gizli'; ogreticiHalka(); return; }
  const metin = bitisAdim ? 'Atölye artık senin patron. Takıldığında Ofis > Ayarlar > Yardım\'a bak; her yeni ekranda da kısa bir ipucu çıkacak. Bu defteri Ayarlar\'dan tekrar açabilirsin.' : (typeof a.metin === 'function' ? a.metin() : a.metin);
  const html = '<div class="ogr-kart"><div class="ogr-ust"><span class="ogr-et">Babanın defteri</span><span class="ogr-no">' + (bitisAdim ? 'Hazırsın' : (O.adim + 1) + '/' + OGR_TOPLAM + ' · ' + a.ad) + '</span></div>' +
    '<div class="ogr-metin">' + metin + '</div>' +
    '<div class="ogr-btn">' + (bitisAdim ? '<button class="btn kucuk birincil" data-act="ogrbitir">Tamam</button>' :
      '<button class="btn kucuk" data-act="ogratla">Atla</button>' + (O.adim === 4 ? '<button class="btn kucuk birincil" data-act="ogrgec">Anladım</button>' : '<button class="btn kucuk" data-act="ogrgec">Bu adımı geç</button>')) + '</div></div>';
  const anahtar = html + '|' + (UI.modal ? 1 : 0);
  if (OGR_ANAHTAR.son !== anahtar) { OGR_ANAHTAR.son = anahtar; el.innerHTML = html; }
  el.className = UI.modal ? 'ustte' : '';
  ogreticiHalka();
}

const OGRETICI_EYLEM = {
  ogratla: () => { if (S.ogretici) S.ogretici.bitti = true; },
  ogrbitir: () => { if (S.ogretici) S.ogretici.bitti = true; },
  ogrgec: () => { if (S.ogretici && S.ogretici.adim < OGR_TOPLAM) ogreticiAdimGec(); },
  ogrtekrar: () => { ogreticiBaslat(); UI.modal = null; UI.sekme = 'siparis'; UI.siparisSekme = 'teklif'; UI.secili = null; },
  yardimac: () => { UI.modal = { tip: 'yardim' }; },
  ipucukapat: d => { if (S.ipucu) S.ipucu[d.i] = true; }
};

// ---------------------------------------------------------------------
// Ekran ipuçları (her biri bir kez)
// ---------------------------------------------------------------------
const IPUCLARI = {
  ofis: { ad: 'Ofis', metin: 'Kasa, çekler, kredi, vardiyalar ve ayarlar burada. Başlıklara dokunarak aç; Ayarlar\'da Yardım ve Başarımlar da var.', var: () => true },
  sanayi: { ad: 'Sanayi Sitesi', metin: 'Burada yer büyük: makineleri bölümlere ayırırsın. Elektrik kapasitesini ve talaş konteynerini izle, ikisi de dolarsa üretim aksar.', var: () => !!(S.sanayi) },
  dokum: { ad: 'Dökümhane', metin: 'Önce kalıp, ocak ve ekip hazır olmalı. Paket işlerde parçayı önce sen dökersin, sonra CNC\'de işlenir.', var: () => !!(S.dokum) },
  robot: { ad: 'Robot hücresi', metin: 'Robot parçayı kendisi yükler ve gece gözetimsiz çalışabilir. Palet dolu ve uç ömrü yüksek olmalı, yoksa durur.', var: () => typeof robotSayisiTum === 'function' && robotSayisiTum() > 0 },
  isg: { ad: 'İş güvenliği', metin: 'Eksikler (söndürücü, KKD, levha) denetimde ceza ve kaza riski olur. Puanı yüksek tut; denetim öncesi kadro eksiklerini tamamla.', var: () => !dukkanMu() },
  belge: { ad: 'Kalite ve belgeler', metin: 'Belgeler (ISO gibi) büyük müşterilerin kilitli işlerini açar. Belge için kalite kadrosu ve denetim geçmek gerekir.', var: () => !dukkanMu() },
  torna: { ad: 'Torna tezgâhı', metin: 'Torna dönel parçalar (mil, burç, pim, flanş) yapar; freze işi yapmaz, freze de torna işi yapmaz. Torna tezgâhına yalnız Torna Operatörü bakar (Personel > İşe al > Torna). Döner takımlı torna daha pahalı işleri de yapar.', var: () => typeof tornaToplam === 'function' && tornaToplam() > 0 },
  savunma: { ad: 'Savunma lisansı', metin: 'Savunma Sanayi Tedarikçisi lisansı pahalı işler getirir ama kurallar sıkı: geç ya da hatalı teslim lisansı 90 gün askıya alır. Önce şartları tamamla (Ofis > Kalite).', var: () => typeof savunmaAcik === 'function' && savunmaAcik() },
  sube: { ad: 'Şubeler', metin: 'Şube, ayrı bir tesis demek: kendi makinesi, personeli ve kasası olur. Ana tesisten şubeye geçip yönetebilirsin.', var: () => typeof subeVar === 'function' && subeVar() }
};

// Başka bir pencere/ekran açıkken ipucu çıkmaz; pencere kapanınca gösterilir
function pencereAcikMi() {
  return !!(UI.modal || UI.buyume || UI.acilis || UI.sehirSecimi || UI.testMenu || S.iflas || (typeof firmaEkraniAcik === 'function' && firmaEkraniAcik()) || (S.olaylar && S.olaylar.length) || (UI.kritik && UI.kritik.length));
}
function ipucuKart(id) {
  const t = IPUCLARI[id];
  if (!t || !S || !S.ipucu || S.ipucu[id]) return '';
  try { if (!t.var()) return ''; } catch (e) { return ''; }
  if (S.ogretici && !S.ogretici.bitti) return '';       // öğretici sürerken ipucu çıkmaz
  if (pencereAcikMi()) return '';
  return '<div class="ipucu"><b>İpucu · ' + t.ad + '</b><span>' + t.metin + '</span><button class="btn kucuk" data-act="ipucukapat" data-i="' + id + '">Anladım</button></div>';
}
// Eski kayıt: açık olan ekranların ipuçları sessizce görülmüş sayılır
function ipucuSessiz() {
  S.ipucu = S.ipucu || {};
  for (const k in IPUCLARI) { try { if (IPUCLARI[k].var()) S.ipucu[k] = true; } catch (e) { /* yoksay */ } }
}

// ---------------------------------------------------------------------
// Yardım ekranı
// ---------------------------------------------------------------------
const YARDIM_KARTLARI = [
  ['Makine tipleri', '3 eksen: düz parçalar, en ucuzu. 3+2 eksen: eğik yüzeyli parçalar. 5 eksen: karmaşık parçalar, pahalı ama en yüksek fiyatlı işler. Teklifteki "3+2 eksen" ve "5 eksen" etiketi, işin hangi makineyi istediğini söyler.'],
  ['İş ve makine uyumu', 'Bir iş kendi eksenini ya da daha üstünü ister: 3 eksen iş her makinede, 5 eksen iş yalnız 5 eksende yapılır. Üst makinede yapmak olur ama saatlik maliyet artar. Makineye iş vermek için makineyi seç, "Program yükle" de.'],
  ['Savunma lisansı', 'Savunma Sanayi Tedarikçisi lisansı için Sanayi Sitesi/OSB, ISO 9001, Tesis Güvenlik Belgesi (el kitabı 90 gün), kalite sorumlusu ve 1 yıl hatasız teslim geçmişi gerekir; başvuru ücretli, her yıl gözetim ücreti var. Lisansla savunma işleri (torna, 5 eksen, köprülü) açılır: fiyat yüksek, geç teslim cezası ağır. 3 gün geç, %10 üstü hurda, güvenlik denetimi ihlali ya da belge/kadro kaybı lisansı 90 gün askıya alır. Stajyer savunma işinde çalışamaz; yeni personel 30 gün güvenlik soruşturmasında bekler. Ofis > Kalite\'de başvur.'],
  ['Torna', 'Torna (Mağaza > Sanayi Sitesi\'nde açılır) dönel parçalar yapar: mil, burç, pim, flanş, seri torna işi. Torna işi yalnız torna tezgâhında yapılır; teklif kartında "Torna gerekir" yazar ve torna yoksa kabul edilemez. C eksenli/döner takımlı torna hem bu işleri hem frezeli mil, valf gövdesi gibi daha pahalı işleri yapar. Torna tezgâhına yalnız Torna Operatörü bakar; 3 eksen operatörü tornada, torna operatörü frezede çalışamaz. Ayar operatörü robot hücresi olan her iki tezgâha da bakabilir. Uç, arıza, bakım, robot ve takvim kuralları frezeyle aynıdır.'],
  ['Uç ömrü', 'Her parça ucu aşındırır. Panelde "Uç ömrü" %25\'in altına inince kırılma riski artar, kırılırsa makine durur. Ucuz uç hızlı aşınır, pahalı uç çok uzun dayanır. Uç stoğunu Mağaza\'dan doldur.'],
  ['Çek ve kredi', 'Peşin iş hemen kasaya girer; çekli iş vade günü girer. Parası acil lazımsa Ofis\'te çeki kesintiyle kırdırırsın. Kredi taksidi her ay maaşla birlikte çekilir; taksit ödenmezse banka vade uzatma önerir, en sonunda haciz koyar.'],
  ['Vardiya', 'Gündüz vardiyası mesai saatinde çalışır. Akşam mesaisi ek ücretle makineleri uzatır. Gece vardiyası için yeterli makine, bekleyen iş ve gece kadrosu gerekir; doluluk düşükse zarar ettirir, Ofis\'teki net hesaba bak.'],
  ['İş güvenliği (İSG)', 'Sanayi Sitesi\'ne geçince önem kazanır: söndürücü, KKD, levha ve eğitim eksikleri denetimde ceza ve kaza demektir. Ofis > İş güvenliği\'nden eksikleri tamamla.'],
  ['Belgeler', 'Kalite belgeleri (örneğin ISO 9001) kilitli büyük işlerin kapısını açar, itibarını ve fiyatını yükseltir. Belge denetimine kalite kadrosuyla hazırlan.'],
  ['Sanayi ve OSB geçişi', 'Dükkân dar gelince Babanın defteri sana büyüme kararı sunar: Sanayi Sitesi ya da Dökümhane. Sanayi\'de yer artar, ileride yeterli makine, para ve ISO belgesiyle OSB fabrikasına geçersin. Karar kalıcıdır; kasa ve itibarı hazırla.'],
  ['Gün ve maaş', 'Her ay maaş gününde maaş, kira ve kredi taksiti birlikte ödenir. Maaşa 10 gün kala nakit yetmiyorsa oyun uyarır; Ayarlar\'daki "Otomatik nakit koruma" son günlerde çeki kendisi kırdırır.']
];
function yardimIc() {
  return '<div class="alt">Kısa notlar. Her yeni ekranda bir kez ipucu da çıkar.</div>' +
    YARDIM_KARTLARI.map(k => '<div class="defter-ip"><b>' + k[0] + '</b>' + k[1] + '</div>').join('') +
    '<div class="butonlar"><button class="btn" data-act="ogrtekrar">Öğreticiyi tekrar göster</button></div>';
}
