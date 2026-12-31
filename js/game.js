'use strict';
/* =====================================================================
   game.js — Oyun mekanikleri (zaman, üretim, sipariş, para, personel).
   Arayüz (DOM) ile işi yok; sadece S durumunu değiştirir.
   ===================================================================== */

// ---------------------------------------------------------------------
// Bulucular ve hesaplar
// ---------------------------------------------------------------------
const makineDef = m => MAKINELER[m.tip];
// Seçili şehir ve şehre bağlı değerler (eski kayıtlarda şehir yoksa Konya)
const sehir = () => SEHIRLER[(S && S.sehir) || VARSAYILAN_SEHIR];
const kira = () => Math.round(AYAR.kira * sehir().kiraCarpan * (S && S.sanayi ? SANAYI_KIRA_CARPAN * sanayiKiraEk() : 1) * (S && S.dokum ? DOKUM_KIRA_CARPAN * dokumKampusDef().kira : 1) / 50) * 50 + ofisKira();
// Kira: dökümhane payı ayrı gösterilir (toplam kira() ile aynı)
function kiraParcalari() {
  const ofis = ofisKira(), toplam = kira() - ofis;
  const cnc = S.dokum ? Math.round(AYAR.kira * sehir().kiraCarpan * (S.sanayi ? SANAYI_KIRA_CARPAN * sanayiKiraEk() : 1) / 50) * 50 : toplam;
  return { cnc, dokum: toplam - cnc, ofis };
}
const aktifLimit = () => (S && S.sanayi) ? (osbAktif() ? osbAktifLimit() : SANAYI_AKTIF_LIMIT[S.sanayi.kademe || 0]) : (S && S.dokum) ? Math.max(AYAR.maxAktifSiparis, dokumKampusDef().aktif) : AYAR.maxAktifSiparis;
const maxYer = () => (S && S.subeYer) ? S.subeYer : (S && S.sanayi) ? (osbAktif() ? osbYer() : SANAYI_KADEMELER[S.sanayi.kademe || 0].yer) : (S && S.dokum) ? Math.max(AYAR.maxYer, dokumKampusDef().yer) : AYAR.maxYer;
// İşin eksen şartı ve köprü şartı bu makinede karşılanıyor mu?
// Uyum hiyerarşisi js/atama.js'deki IS_UYUM tablosundadır (5 eksen > 3+2 > 3 eksen; köprülü ayrı)
const makineUygunIs = (m, o) => !m.atRezerve && IS_UYUM[isTur(o)].includes(makineTur(m)) && (!o.sav || savunmaMakineHazir(m));
// Torna: torna tezgâhında yalnız Torna Operatörü, diğer tezgâhlarda Torna Operatörü çalışamaz
const opTornaUyum = (p, m) => !!(m && makineDef(m).torna) === (p.gorev === TORNA_GOREV);
const tornaMakineVar = sev => S.makineler.some(m => !m.atRezerve && S.gun >= m.kurulumGunu && (makineDef(m).torna || 0) >= (sev || 1));
const eksenMakineVar = sev => S.makineler.some(m => !m.atRezerve && S.gun >= m.kurulumGunu && (makineDef(m).eksenSeviye || 0) >= sev);
// Dükkân aşaması: Sanayi Sitesi ya da Dökümhane'ye geçilene kadar İSG ve kalite/belge sistemleri kapalıdır
const dukkanMu = () => !!(S && !S.sanayi && !S.dokum);
const tasiniyor = () => !!(S && S.sanayi && S.gun < S.sanayi.tasinmaBitis);
const sertifikaKilitli = o => !!o.sertifika && !sertifikaAcik(o.kategori);
const makineBul = id => S.makineler.find(m => m.id === id) || null;
// Kimlikten personel: dizi/uzunluk değişince indeks yeniden kurulur (çevrimdışı hesapta çok çağrılır); isabet doğrulanır, ıska doğrusal aramaya düşer
let _pbDizi = null, _pbUz = -1, _pbHarita = null;
function personelBul(id) {
  if (id == null) return null;
  const L = S.personel;
  if (_pbDizi !== L || _pbUz !== L.length) { _pbDizi = L; _pbUz = L.length; _pbHarita = new Map(); for (let i = 0; i < L.length; i++) _pbHarita.set(L[i].id, i); }
  const i = _pbHarita.get(id);
  if (i !== undefined && L[i] && L[i].id === id) return L[i];
  return L.find(p => p.id === id) || null;
}
const aktifSiparis = id => S.siparisler.aktif.find(o => o.id === id) || null;
const ozellikDef = p => OZELLIKLER[p.ozellik];
// ---- Hafta sonu: Pazar insan vardiyası yok, Cumartesi yarım gün; isteyen "hafta sonu mesaisi" açar (ücret 2 kat, moral düşer). Robotlar 7/24 kurallarıyla çalışır ----
const CUMARTESI_BITIS = 13, HS_UCRET_CARPANI = 2, HS_MORAL_DUSUS = 4;
const HAFTA_KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const haftaSonuMu = () => haftaGunu() >= 5;
const hsAcikMi = () => !!(S.mesai && S.mesai.hsAcik);
const normalMesaiBitis = () => haftaGunu() === 6 ? AYAR.mesaiBas : haftaGunu() === 5 ? CUMARTESI_BITIS : AYAR.mesaiBit;
const insanGeceVar = () => !haftaSonuMu() || hsAcikMi();                   // Cumartesi ve Pazar gecesi insan vardiyası yok (hafta sonu mesaisi açıksa var)
const mesaiBitisSaati = () => haftaSonuMu() ? (hsAcikMi() ? AYAR.mesaiBit : normalMesaiBitis()) : ((S.mesai && S.mesai.acik) ? MESAI_BITIS : AYAR.mesaiBit);
// Hafta sonu mesaisi saati (Cmt 13:00 sonrası, Pazar, hafta sonu geceleri): ücret 2 kat
const hsFazlaMi = () => haftaSonuMu() && hsAcikMi() && ((S.saat >= normalMesaiBitis() && S.saat < AYAR.mesaiBit) || geceSaatiMi());
// Hafta sonu kaybı normal saatlerin üretimine yedirilir: haftalık toplam üretim 7 gün çalışan haftayla aynı kalır (oyun zorlaşmaz)
function haftaDenge(gece, rb) {
  if (fazlaMesaiMi() || hsFazlaMi()) return 1;
  if (gece) return (rb && argeVar('isikkapali')) ? 1 : 7 / 5;
  const tam = AYAR.mesaiBit - AYAR.mesaiBas;
  return 7 * tam / (5 * tam + (CUMARTESI_BITIS - AYAR.mesaiBas));
}
// Kabul edilen işin süresi: hafta sonu günleri düşük kapasiteli sayılır, süre o kadar uzar (üretim dengesi haftaya göre ayarlı)
function teslimSuresiAyarla(sure) {
  const f = haftaDenge(false), kap = g => { const d = ((S.gun + g - 1) % 7); return d === 6 ? 0 : d === 5 ? f * (CUMARTESI_BITIS - AYAR.mesaiBas) / (AYAR.mesaiBit - AYAR.mesaiBas) : f; };
  let acc = 0, d = 0;
  while (acc < sure - 1e-9 && d < sure * 3 + 7) { d++; acc += kap(d); }
  return Math.max(sure, d);
}
const mesaiMi = () => S.saat >= AYAR.mesaiBas && S.saat < mesaiBitisSaati();
const fazlaMesaiMi = () => S.saat >= AYAR.mesaiBit && mesaiMi();   // akşam mesaisi saati mi?

// ---- Gece vardiyası ----
const geceSaatiMi = () => S.saat >= GECE_BASLANGIC;
const vardiyaDisiMi = () => S.saat >= mesaiBitisSaati();                     // mesai bitti: akşam, gece ve sabaha kadar (insan vardiyası dışı ya da gece vardiyası)
// Gün sonu: ışıksız üretim varsa gün 24 saat sürer (robotlar akşam ve sabah da çalışır), yoksa gece vardiyasıyla 06:00, o da yoksa mesai bitişi
const gunSonuSaati = () => (isiksizGeceVar() || subeIsiksizVar()) ? AYAR.mesaiBas + 24 : ((geceAcikMi() && insanGeceVar()) || subeGeceIstiyor()) ? GECE_BITIS : mesaiBitisSaati();
const geceOperatorlar = () => S.makineler.map(m => personelBul(m.geceOperatorId)).filter((p, i, a) => p && a.indexOf(p) === i);
// Açık sayılması için: oyuncu açtı + vardiya sorumlusu var + en az 1 gece operatörü bir makineye atanmış
const geceAcikMi = () => !!(S.mesai && S.mesai.gece && (S.sorumlu || argeVar('isikkapali')) && (geceOperatorlar().length || robotGeceTekn()));
const geceSorumluAktif = () => geceAcikMi() && !!geceSorumlu();
const geceCalisan = p => !!p && p.vardiya === 'gece' && geceAcikMi();
const maasEf = p => p.hamza ? 0 : Math.round(p.maas * (geceCalisan(p) ? GECE_MAAS_CARPAN : 1) * (S.mesai && S.mesai.geceAmir === p.id && geceCalisan(p) ? 1 + GECE_AMIR_PRIM : 1));          // gece zammı dahil
const sorumluMaasEf = () => sorumlular().reduce((t, sr) => t + srMaas(sr), 0);
const aktifOperator = m => personelBul(geceSaatiMi() && geceAcikMi() ? m.geceOperatorId : m.operatorId);

// Program süresi yazısı (0.5 = 30 dk)
function progYaz(h) { h = Math.round(h * 10) / 10; return h < 1 ? Math.round(h * 60) + ' dk' : (h % 1 ? h + ' sa' : h + ' saat'); }
const programEnerji = o => Math.round(6 + 3 * o.prog);

// Moral (eski kayıtlarda yoksa 100 say)
const moralDeger = p => p.moral === undefined ? 100 : p.moral;
function moralDurum(p) {
  const m = moralDeger(p);
  if (m >= MORAL_IYI) return { ad: 'İyi', sinif: 'iyi' };
  if (m >= MORAL_YORGUN) return { ad: 'Yorgun', sinif: 'sari' };
  return { ad: 'Bıkkın', sinif: 'uyari' };
}
const moralOlayCarpani = p => 1 + Math.max(0, MORAL_OLAY_ESIK - moralDeger(p)) / MORAL_OLAY_ESIK * (MORAL_OLAY_MAX_CARPAN - 1);
const biriken = p => Math.round(p.mesaiUcret || 0);

// Bakıma kalan gün (negatif = bakım günü geçti)
const bakimKalan = m => makineDef(m).bakimAralik - (S.gun - m.sonBakim) - Math.floor(m.ekAsinma || 0);   // ekAsinma: kirli zeminin ek yıpratması (gün)

// ---- Talaş yardımcıları ----
const kovaKapasite = () => KOVA_KAPASITE_TEMEL * (S.kovaSeviye === 3 ? KONVEYOR.carpan : S.kovaSeviye === 2 ? KONTEYNER_CARPAN : S.kovaSeviye === 1 ? KOVA_BUYUK_CARPAN : 1);
const kirlilik = () => sinirla((S.yer || 0) / YER_TAM_KIRLI, 0, 1);          // 0-1
function kirlilikAd() { const k = kirlilik(); return k < 0.1 ? 'Temiz' : k < 0.5 ? 'Kirli' : 'Çok kirli'; }
const kazaOrani = () => (KAZA_TEMEL + kirlilik() * KAZA_KIRLI) * isgKazaCarpan() * (dukkanMu() ? DUKKAN_KAZA_CARPAN : 1);
// Patron temizlik yaparken başka iş yapamaz
const patronTemizlikte = () => !!(S.temizlik && S.temizlik.kim === 'patron');

// Operatör şu an işbaşında mı? (hasta değil, geç kalan geldi mi)
function operatorHazir(p) {
  if (!p) return false;
  if (p.durum === 'hasta' || p.durum === 'rapor' || p.durum === 'kurs') return false;
  if (p.durum === 'gec') return S.saat >= p.gecSaat;
  return true;
}

// Bir sonraki maaş gününe kalan gün
function maasaKalan() {
  const sonraki = Math.floor((S.gun - 1) / AYAR.odemeDongusu) * AYAR.odemeDongusu + 1 + AYAR.odemeDongusu;
  return sonraki - S.gun;
}
const aylikGider = () => kira() + S.personel.reduce((t, p) => t + maasEf(p), 0) + ekMaas();

// Makinenin anlık durumu (kayıtlı değil, hesaplanır)
function makineDurum(m) {
  if (tasiniyor()) return { k: 'servis', ad: 'Taşınma sürüyor', sinif: 'bekle' };
  if (haftaSonuMu() && !mesaiMi() && !robotModu(m) && !(m.durSaat > 0) && !m.arizaTur) return { k: 'gece', ad: 'Hafta sonu tatili', sinif: 'bekle' };
  if (S.gun < m.kurulumGunu) return { k: 'kurulum', ad: 'Devreye alınıyor', sinif: 'bekle' };
  if (m.arizaTur === 'uc') return { k: 'uc', ad: (typeof ucStokToplam === 'function' && !ucStokToplam()) ? 'Uç yok' : 'Uç kırıldı', sinif: 'kotu', sebepUzun: (typeof ucStokToplam === 'function' && !ucStokToplam()) ? 'Bu tesisin uç stoğu bitti: sipariş gelene ya da Mağaza\'dan uç alınana kadar makine durur' : undefined };
  if (m.arizaTur === 'ariza') return { k: 'ariza', ad: m.servisBitis ? 'Ucuz servis yolda' : 'Arızalı', sinif: 'kotu' };
  if (m.durSaat > 0) return { k: 'servis', ad: m.durSebep || 'Serviste', sinif: 'bekle' };
  const gece = geceSaatiMi() || (vardiyaDisiMi() && robotModu(m) && isiksizGeceVar());
  if (gece ? !((geceAcikMi() && insanGeceVar() && m.geceOperatorId) || (robotModu(m) && robotCalisma(m, true).ok)) : !mesaiMi()) { const nd = (gece && robotModu(m)) ? robotNeden(m, true) : null; return { k: 'gece', ad: nd || 'Mesai dışı', sinif: nd ? 'uyari' : 'bekle' }; }
  if (m.durdu) return { k: 'durdu', ad: 'Durduruldu', sinif: 'bekle' };
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  if (!o) { const is = makineyeGercekIs(m); const bs = bosSebep(m); return { k: 'bos', ad: is ? 'İş var, atanıyor' : 'Boş, iş al', sinif: is ? 'bekle' : 'uyari', sebep: bs ? bs.ad : null, sebepUzun: bs ? bs.uzun : null }; }
  if (o.bitti) return { k: 'teslim', ad: 'Teslim bekliyor', sinif: 'bekle' };
  if (!o.programli) return { k: 'program', ad: 'Program yazılıyor', sinif: 'bekle' };
  if (robotModu(m)) {
    const nd = robotNeden(m, gece);
    if (nd) return { k: 'bekle', ad: nd, sinif: 'uyari' };
    const rb = robotCalisma(m, gece);
    return { k: 'calisiyor', ad: rb.gozetimsiz ? 'Işıksız çalışıyor' : 'Robot çalışıyor', sinif: 'iyi' };
  }
  const p = personelBul(gece ? m.geceOperatorId : m.operatorId);
  if (m.yerine && m.yerine.gun === S.gun && S.saat - m.yerine.saat <= 1 && (!p || !operatorHazir(p) || !opTornaUyum(p, m) || (makineDef(m).uzman && p.gorev !== UZMAN_GOREV))) return { k: 'calisiyor', ad: 'Yerine ' + m.yerine.ad + ' bakıyor', sinif: 'iyi' };
  if (!p) return operatorYokDurum(m, gece);
  if (!operatorHazir(p) && YONETIM_YERINE && (gece ? geceSorumlu() : gunduzSorumlu()) && atamaSerbestAdaylar(gece ? 'gece' : 'gunduz', m).length) return { k: 'bekle', ad: 'Yerine biri atanıyor', sinif: 'bekle' };   // boşta uygun kişi varken "Operatör hasta/yok" yazılmaz: sorumlu bir sonraki saatte yerine koyar
  if (!operatorHazir(p)) return { k: 'operatoryok', ad: p.durum === 'kurs' ? 'Operatör kursta' : p.durum === 'hasta' ? 'Operatör hasta' : p.durum === 'rapor' ? 'Operatör raporlu' : 'Operatör geç kaldı', sinif: 'uyari' };
  if (S.temizlik && S.temizlik.kim === p.id) return { k: 'temizlik', ad: 'Operatör temizlikte', sinif: 'bekle' };
  return { k: 'calisiyor', ad: 'Çalışıyor', sinif: 'iyi' };
}

// Hatalı parça ihtimali (arayüzde de gösterilir)
function hataOrani(m, p) {
  if (m.ucKirikGizli) return 0.95;                        // gece kırık uçla çalışan makine: sabaha kadar hurda
  let h = 0.03;
  // Uç aşınması: %25 altında yavaş, %10 altında belirgin artış
  const u = m.ucOmru;
  if (u < UC_UYARI_ESIGI) h += Math.min(1, (UC_UYARI_ESIGI - u) / (UC_UYARI_ESIGI - UC_KRITIK_ESIGI)) * UC_UYARI_EK_HATA;
  if (u < UC_KRITIK_ESIGI) h += (UC_KRITIK_ESIGI - u) / UC_KRITIK_ESIGI * UC_KRITIK_EK_HATA;
  // Bakım gecikmesi: her geçen gün biraz artar
  if (bakimKalan(m) < 0) h += Math.min(HATA_GECIKME_TAVAN, -bakimKalan(m) * HATA_GUNLUK_ARTIS);
  if (p) { h += ozellikDef(p).hata; h -= (p.seviye - 1) * 0.012; }
  { const o2 = m.siparisId ? aktifSiparis(m.siparisId) : null; if (o2 && p && p.gorev === 'Kalıpçı' && o2.kategori === 'kalip') h += KALIPCI_HATA; }
  h += makineDef(m).hataEk || 0;                           // 3+2 / 5 eksen: tek bağlama, daha az fire
  if (m.ikinciEl) h += 0.02;
  h += m.yerEk || 0;                                       // yerine geçen operatör biraz daha çok hata yapar
  if (p === ROBOT_OP && !m.rbKapsam) h += ROBOT_KAPSAMSIZ_HATA;   // teknisyen kapsamı dışındaki robot hücresi
  const sip = m.siparisId ? aktifSiparis(m.siparisId) : null;
  if (sip && sip.sav) h += SAV.hataEk;                                 // savunma: dar tolerans
  if (sip && !m.hamBu) h += sehir().malzemeHata[sip.malzeme] || 0;     // örn. Konya'da döküm boşluğu
  if ((fazlaMesaiMi() || hsFazlaMi()) && p !== ROBOT_OP) h += MESAI_EK_HATA;                 // akşam mesaisinde yorgunluk
  if (geceSaatiMi() && p !== ROBOT_OP) h += GECE_EK_HATA;                   // gece vardiyası
  h -= m.yukselt * 0.005;
  if (!S.sanayi && S.gun < HATA_YUMUSAK_GUN) h *= 0.7 + 0.3 * S.gun / HATA_YUMUSAK_GUN;   // ilk 90 gün: fire cezası biraz yumuşak
  if (argeVar('titresim')) h *= 0.85;
  h *= (argeVar('cmm') ? 0.88 : 1) * kaliteHurdaCarpan() * kdHurdaCarpan(sip);
  if (argeVar('robot')) h *= 0.97;
  if (osbAktif()) h *= osbHataCarpan(m);
  return sinirla(h, 0.005, 0.85);
}

// Saatlik arıza ihtimali
function arizaOrani(m) {
  const o = (makineDef(m).arizaTaban * m.carp.ariza + Math.max(0, -bakimKalan(m)) * ARIZA_GUNLUK_ARTIS) * ARIZA_CARPAN * robotArizaCarpan(m);
  const sr = suSorumlu();
  const bb = (m.bbGun && S.gun - m.bbGun < 120) ? 0.4 : 1;                       // büyük bakım: 120 gün arıza ihtimali %60 az
  return bb * ((sr && srKural(sr).bakimSorumlu) ? o * sorumluKarakter(sr).ariza : o);   // titiz sorumlu belirtileri erken görür
}

// Arıza üst sınırı: son 30 günde tesis başına en çok ceil(makine/6) arıza (büyük tesiste de arızalar sınırsız birikmez)
const ARIZA_KOTA_GUN = 30, ARIZA_KOTA_ORAN = 6;
function arizaKota() { return Math.max(1, Math.ceil(S.makineler.length / ARIZA_KOTA_ORAN)); }
function arizaListe() {
  S.arizaGunleri = S.arizaGunleri || {};
  const k = typeof SUBE_CUR !== 'undefined' ? SUBE_CUR : 'ana';
  const l = S.arizaGunleri[k] = (S.arizaGunleri[k] || []).filter(g => S.gun - g < ARIZA_KOTA_GUN);
  return l;
}
const arizaKotaVar = () => arizaListe().length < arizaKota();
const arizaKaydet = () => arizaListe().push(S.gun);

// Vardiya sorumlusu / şube müdürü bu arıza ya da uç kırığını kendisi çözebilir mi? (öyleyse pencere açılmaz)
function sorumluCozerMi(tur) {
  const sr = typeof suSorumlu === 'function' ? suSorumlu() : null;
  if (!sr) return false;
  if (tur === 'uc') return Object.keys(UCLAR).some(t => S.stok[t] > 0);
  return !!srKural(sr).bakimSorumlu;
}

// Arıza çıkınca türünü ve servis ücretini belirle (küçük: sorumlu çözebilir, büyük: servis ister)
function arizaUret(m) {
  const d = makineDef(m), buyuk = sansli(ARIZA_BUYUK_OLASILIK);
  ses('ariza'); m.arizaTur = 'ariza'; m.ilerleme = 0; m.farkSaat = 0; m.servisBitis = 0; m.onayGun = 0; vardSay('ariza');
  if (CEVRIMDISI.aktif) CEVRIMDISI.rapor.ariza++;
  m.arizaDetay = buyuk
    ? { ad: sec(ARIZALAR.buyuk), buyuk: true, ucret: Math.round(d.onarimUcret * rastgele(ARIZA_BUYUK_UCRET[0], ARIZA_BUYUK_UCRET[1]) / 50) * 50 }
    : { ad: sec(ARIZALAR.kucuk), buyuk: false, ucret: Math.round(d.onarimUcret * ARIZA_KUCUK_UCRET / 10) * 10 };
  S.istat.arizaSay = (S.istat.arizaSay || 0) + 1; S.istat.arizaTutar = (S.istat.arizaTutar || 0) + m.arizaDetay.ucret;
  if (typeof arizaKarar === 'function') { arizaKarar(m); return; }
  bildir(m.ad + ' arıza yaptı: ' + (buyuk ? m.arizaDetay.ad.charAt(0).toLocaleUpperCase('tr-TR') + m.arizaDetay.ad.slice(1) : m.arizaDetay.ad) + '. Servis ' + tl(m.arizaDetay.ucret) + ' istiyor.', 'kotu', { git: { sekme: 'atolye', makine: m.id }, sorumluCozer: 'ariza' });
}
const arizaUcret = m => m.arizaDetay ? m.arizaDetay.ucret : makineDef(m).onarimUcret;
const kisaAd = m => m.ad.split(' ')[0];

// Anlık hassasiyet (mm)
function hassasiyet(m) {
  const d = makineDef(m);
  const asinma = 1 + (100 - m.ucOmru) / 200 + (bakimKalan(m) < 0 ? 0.15 : 0);
  return d.hassasiyet * m.carp.hass * asinma * (1 - 0.12 * m.yukselt);
}

function enerjiHarca(n) { S.patron.enerji = sinirla(S.patron.enerji - n * (S.sorumlu ? SORUMLU_ENERJI_CARPAN : 1), 0, 100); }   // sorumlu varken patron %40 daha yavaş yorulur

// ---------------------------------------------------------------------
// Oyun kurulumu
// ---------------------------------------------------------------------
function makineOlustur(tip, yerId, ikinciEl) {
  const d = MAKINELER[tip];
  const ie = ikinciEl && d.satin && d.satin.ikinciEl;
  return {
    id: yeniId(), tip, yerId,
    ad: d.ad + (ie ? ' (ikinci el)' : ''),
    yil: ie ? d.satin.ikinciEl.yil : d.yil,
    ikinciEl: !!ie,
    carp: { hiz: ie ? d.satin.ikinciEl.hizCarpan : 1, hass: ie ? d.satin.ikinciEl.hassasiyetCarpan : 1, ariza: ie ? d.satin.ikinciEl.arizaCarpan : 1 },
    ucOmru: 100, ucTur: 'ucuz',
    sonBakim: S.gun, ekAsinma: 0,
    siparisId: null, ilerleme: 0, operatorId: null,
    durdu: false, arizaTur: null, durSaat: 0, durSebep: '',
    yukselt: 0, kurulumGunu: 0, baba: false
  };
}

function personelOlustur(ad, gorev, maas, seviye, ozellik, sadakat) {
  return { id: yeniId(), iseGun: S.gun, bolum: 'cnc', vardiya: 'gunduz', vardiyaBas: 0, ad, gorev, maas, seviye, xp: SEVIYE_XP[seviye] || 0, ozellik, sadakat: sadakat === undefined ? 60 : sadakat, durum: 'ok', gecSaat: 0, moral: 100, mesaiBugun: false, ardisikMesai: 0, mesaisizGun: 0, mesaiUcret: 0 };
}

function yeniOyunKur(sehirId) {
  S = bosDurum();
  S.sehir = SEHIRLER[sehirId] ? sehirId : VARSAYILAN_SEHIR;
  const sh = sehir();
  S.para = Math.round(AYAR.baslangicPara * sh.baslangicParaCarpan);
  S.itibar = sh.baslangicItibar;
  S.yerler = [{ id: 1, makineId: null, gelen: null }, { id: 2, makineId: null, gelen: null }];
  const m = makineOlustur('vm600', 1, false);
  m.sonBakim = S.gun - 3;                 // eski tezgâh, bakıma 4 gün var
  m.baba = true;                          // babanın tezgâhı: satılamaz, yalnız müzeye konur
  S.makineler.push(m);
  S.yerler[0].makineId = m.id;
  ILK_PERSONEL.forEach(x => S.personel.push(personelOlustur(x.ad, x.gorev, Math.round(x.maas * sh.maasCarpan / 100) * 100, x.seviye, x.ozellik, x.sadakat)));
  m.operatorId = S.personel[0].id;
  teklifleriYenile(true);
  adaylariYenile();
  stajAdaylariYenile(true);
  bildir('Babandan kalan ' + sh.ad + ' (' + sh.semt + ') atölyesine hoş geldin patron. Defter CAM masasında.', 'bilgi', false);
}

// ---------------------------------------------------------------------
// Zaman
// ---------------------------------------------------------------------
let zamanlayici = null;

function hizAyarla(n) {
  S.hiz = n;
  zamanlamaYap();
  kaydet();
  if (typeof arayuzCiz === 'function') arayuzCiz(true);
}

function zamanDurdur() { clearTimeout(zamanlayici); }

// Bir oyun günü 1x hızda GUN_GERCEK_MS sürer: adım aralığı = günün adım sayısına bölünür (önceki günün adım sayısı; gece vardiyası olunca adım artar)
// Gün süresi: ilk GUN_OGRETICI gün 1 dk; sonra Ayarlar'daki seçim (1 dk / 2 dk, varsayılan 2 dk)
const gunSuresiMs = () => (S.gun <= GUN_OGRETICI || (S.ayarlar && S.ayarlar.gunDk === 1)) ? GUN_GERCEK_MS / 2 : GUN_GERCEK_MS;
const adimAraligi = () => Math.max(150, gunSuresiMs() / Math.min(40, Math.max(4, (S && S.adimOnce) || 10)) / Math.max(1, S.hiz));
function zamanlamaYap() {
  clearTimeout(zamanlayici);
  if (S.hiz > 0) zamanlayici = setTimeout(zamanAdimi, adimAraligi());
}

function zamanAdimi() {
  saatIlerlet();
  if (typeof arayuzCiz === 'function') arayuzCiz();
  zamanlamaYap();
}

// Oyunda 1 saat ilerler
function saatIlerlet() {
  if (S.iflas) return;                                  // atölye kapandı
  S.adimSay = (S.adimSay || 0) + 1;
  const gece = (geceAcikMi() && insanGeceVar()) || subeGeceIstiyor() || isiksizGeceVar() || subeIsiksizVar();        // bir şubede gece vardiyası açıksa gün gece boyu sürer
  if (S.saat >= gunSonuSaati()) { S.adimOnce = S.adimSay; S.adimSay = 0; if (gece && geceAcikMi() && insanGeceVar()) vardiyaDevir('gece'); yeniGun(); if (S.makineler.length && !S.iflas) atamaKontrol(); return; }   // gece vardiyası yoksa geceyi atla
  if (gece && geceSaatiMi()) geceSaati();
  else if (S.saat < mesaiBitisSaati()) mesaiSaati();
  else if (isiksizGeceVar()) robotAksamSaati();                                     // akşam saatleri (mesai bitişi-22): yalnız robot hücreleri; ışıksız üretim yoksa üretim yok
  robotIstatSaat();                                                                 // robot çalışma/durma kaydı (son 7 gün)
  makineKulSaat(); geceTakipSaat();                                                                  // makine kullanım kaydı (son 30 gün)
  robotKadroHsUcret();                                                              // hafta sonu mesaisinde robot teknisyeni ve ayar operatörü de ek ücret alır
  S.saat++;
  atamaSaat();                                                                    // tüm atamalar tek modülde (js/atama.js): ayar, robot işi, 5 eksen, tutarlılık kontrolü
  if (S.saat === mesaiBitisSaati()) robotPaletGunSonu();                         // gündüz vardiyası biterken paletler tam dolar, gece yetmezse uyarı
  if (S.saat === GECE_BASLANGIC - 1 && geceAcikMi()) vardiyaAta('gece', false);     // gece vardiyasından önce gece atamaları yenilenir
  kaliteSaat();
  if (S.saat === 11 || S.saat === 14) teklifTakviye();
  talasYonetSaat();
  if (S.saat === mesaiBitisSaati()) vardiyaDevir('gunduz');
  if (S.saat === mesaiBitisSaati() && !gece) bildir('Mesai bitti. Makineler yarın sabaha kadar durdu.' + (typeof kucukOnarimOzet === 'function' ? kucukOnarimOzet() : ''), 'bilgi', false);
  eksiKontrol();
  kaydet();
}

// Gece vardiyası saati: sadece gece operatörü olan makineler çalışır; patron yok
function robotAksamSaati() { for (const m of S.makineler) if (robotModu(m)) makineSaat(m, true); }
// Hafta sonu mesaisi (2 kat ücret): makine başında olmayan robot teknisyeni ve ayar operatörü de o saat için ek ücret alır, morali düşer
function robotKadroHsUcret() {
  if (!hsFazlaMi() || !S.makineler.some(m => robotModu(m))) return;
  const gece = geceSaatiMi();
  if (gece && S.saat >= GECE_BITIS) return;                  // sabah 06-08: yalnız robot hücreleri, insan yok
  for (const p of S.personel) {
    if (!(p.gorev === ROBOT_GOREV || p.ayar) || !operatorHazir(p) || p.ihbarGun || p.kursBitis) continue;
    if ((p.vardiya === 'gece') !== gece || p.ucretHs === hsNow()) continue;
    p.ucretHs = hsNow(); p.mesaiBugun = true; p.hsBugun = true;
    p.mesaiUcret = (p.mesaiUcret || 0) + p.maas / AYLIK_CALISMA_SAATI * HS_UCRET_CARPANI;
  }
}
function geceSaati() {
  const sabah = S.saat >= GECE_BITIS;                       // 06:00-08:00 (ışıksız üretimde gün 24 saat sürer): yalnız robot hücreleri
  const insan = insanGeceVar();                              // hafta sonu geceleri insan vardiyası yok: yalnız robot hücreleri
  for (const m of S.makineler) if ((!sabah && insan) || robotModu(m)) makineSaat(m, true);
  if (sabah || !insan) return;
  yedekSaat(true);
  camciSaat(true);
  const gs = geceSorumlu();
  if (gs) sorumluSaat(true, gs);                         // gece sorumlusu: uç değiştirir, küçük arızaya bakar
}

// Bir saatIlerlet() adımının kapsadığı oyun saati (gün atlama adımı gece boyunca ya da akşamdan sabaha kadar sayılır)
function saatMaliyeti() {
  const sonu = isiksizGeceVar() ? AYAR.mesaiBas + 24 : geceAcikMi() ? GECE_BITIS : mesaiBitisSaati();
  return S.saat >= sonu ? 24 + AYAR.mesaiBas - S.saat : 1;
}

function mesaiSaati() {
  // Akşam mesaisinde patron ancak kalıyorsa çalışır; kalırsa enerjisi hızlı düşer
  const fazla = fazlaMesaiMi() || hsFazlaMi();
  const patronVar = !CEVRIMDISI.aktif && patronBurada() && (!fazla || (S.mesai.patron && !S.patron.evde));   // kapalıyken patron atölyede değil
  if (fazla && patronVar) enerjiHarca(PATRON_MESAI_ENERJI);
  // Patronun CAM işi
  const g = S.patron.gorev;
  if (g && patronVar && !patronTemizlikte()) {
    g.saat -= haftaDenge(false);
    if (g.saat <= 0) programBitti(g);
  }
  const temiz = S.temizlik;
  for (const m of S.makineler) makineSaat(m, false);
  stajyerSaat();
  if (!fazla) { sorumluSaat(false); camciSaat(); dokumSaat(); yonetimSaat(null); isBolSaat(); otoIsAlSaat(); }          // sorumlu ve CAM programcısı normal mesai saatlerinde çalışır
  if (temiz) {                                           // temizlik bu saat sürdü
    temiz.saat--;
    if (temiz.saat <= 0) {
      const miktar = Math.round(S.yer || 0);
      S.yer = 0; S.temizlik = null;
      bildir('Atölye zemini temizlendi (' + miktar + ' birim talaş süpürüldü).', 'iyi');
    }
  }
}

// ---------------------------------------------------------------------
// Oyun kapalıyken ilerleme (en fazla 1 oyun günü)
// ---------------------------------------------------------------------
// Vardiya sorumlusu varsa atölye kurallarla çalışmaya devam eder; yoksa makineler eldeki işi bitirip durur.
// Patron atölyede değildir: enerjisi dolar, program yazma gerektiren işler bekler.
// Büyük kararlar (proje teklifi, sınır üstü harcama...) S.olaylar kuyruğunda birikir, açılınca sırayla sorulur.
// Karar bekleyen teklifler oyuncu yokken beklesin: süreleri işlemez (zam talebi, rakip transferi, proje teklifi)
function cevrimdisiSureler() {
  const Z = typeof zS === 'function' ? zS() : null;
  return { zam: Z && Z.zam && Z.zam.durum === 'karar' ? Z.zam.son - S.gun : null, tr: Z && Z.tr ? Z.tr.son - S.gun : null, proje: S.projeTeklif ? S.projeTeklif.bitis - S.gun : null };
}
function cevrimdisiSureGeri(o) {
  const Z = typeof zS === 'function' ? zS() : null;
  if (Z && Z.zam && Z.zam.durum === 'karar') Z.zam.son = S.gun + (o.zam !== null ? o.zam : ZOR.ZAM_KARAR);
  if (Z && Z.tr) Z.tr.son = S.gun + (o.tr !== null ? o.tr : ZOR.TRANSFER_KARAR);
  if (S.projeTeklif) S.projeTeklif.bitis = S.gun + (o.proje !== null ? o.proje : 14);
}
function tumPersonel() {   // tüm tesislerdeki personel (kaydırma/taşıma ayrılma sayılmasın)
  const L = S.personel.slice();
  if (S.subeler) for (const b of S.subeler.liste) if (b.ctx && b.ctx.personel) L.push(...b.ctx.personel);
  return L;
}
function cevrimdisiBaslat(sn) {
  if (!S || !S.sehir || S.iflas || CEVRIMDISI.aktif) return null;
  const saatler = Math.min(OFFLINE_MAX_SAAT, Math.floor(sn / OFFLINE_SANIYE_SAAT));
  if (!(sn >= OFFLINE_MIN_SN) || saatler < 1) return null;
  zamanDurdur();
  const D = S.dokum;
  const bas = { gun: S.gun, saat: S.saat, para: S.para, parca: S.istat.parca, teslim: S.istat.teslim, dokumAdet: D ? D.stat.adet : 0, dokumTeslim: D ? D.stat.dis + D.stat.paket : 0, sorumlu: !!S.sorumlu, yonetici: !!kararVerici('gunduz'),
    gecikme: S.istat.gecikme || 0, kabul: S.istat.kabul || 0, arizaSay: S.istat.arizaSay || 0, personel: tumPersonel().map(p => ({ id: p.id, ad: p.ad })), cur: S.personel.map(p => p.id), sureler: cevrimdisiSureler(), t0: Date.now() };
  const r = { gercekSn: Math.round(sn), gelir: 0, gider: 0, ariza: 0, uc: 0, tamir: 0, olaylar: [], istifalar: [], istifaSube: {} };
  CEVRIMDISI.aktif = true; CEVRIMDISI.rapor = r;
  return { saatler, harcanan: 0, guard: 0, bas, r };
}
// Bütçe (ms) dolana kadar saat ilerletir; bittiyse true
function cevrimdisiAdim(c, butceMs) {
  const t0 = Date.now();
  try {
    for (; !S.iflas && c.guard < 2000; c.guard++) {
      const m = saatMaliyeti();
      if (c.harcanan + m > c.saatler) return true;
      saatIlerlet(); c.harcanan += m;
      if (Date.now() - t0 > butceMs) return false;
    }
  } catch (e) { CEVRIMDISI.aktif = false; throw e; }
  return true;
}
function cevrimdisiIlerle(sn) {
  const c = cevrimdisiBaslat(sn);
  if (!c) return null;
  while (!cevrimdisiAdim(c, 1e9)) { /* tamamlanana kadar */ }
  return cevrimdisiBitir(c);
}
function cevrimdisiBitir(c) {
  const bas = c.bas, r = c.r;
  CEVRIMDISI.aktif = false;
  cevrimdisiSureGeri(bas.sureler);
  const tum = tumPersonel(), onceki = new Set(bas.personel.map(p => p.id)), simdiki = new Set(tum.map(p => p.id)), curNow = new Set(S.personel.map(p => p.id));
  r.ise = tum.filter(p => !onceki.has(p.id)).map(p => p.ad);
  r.ayrilan = bas.personel.filter(p => !simdiki.has(p.id)).map(p => p.ad);                    // gerçekten ayrılanlar
  r.kaydirilan = bas.cur.filter(id => !curNow.has(id) && simdiki.has(id)).length;                // başka şubeye/tesise kaydırılanlar
  if (r.fazlaSube && r.fazlaSube[SUBE_CUR] && typeof fazlaKisiler === 'function') {                // yönetimin çıkarma önerisi: oyuncuya kalır
    const L = fazlaKisiler().filter(p => !p.hamza);
    if (L.length) r.fazla = { n: L.length, ids: L.map(p => p.id), adlar: L.map(p => p.ad), tutar: L.reduce((t, p) => t + tzToplam(tzHesap(p), 'pesin'), 0) };
  }
  r.fazlaDiger = Object.keys(r.fazlaSube || {}).filter(k => k !== SUBE_CUR).map(k => subeAd(k));
  r.gecikme = (S.istat.gecikme || 0) - bas.gecikme; r.kabul = (S.istat.kabul || 0) - bas.kabul; r.yonetici = bas.yonetici; r.hesapMs = Date.now() - bas.t0;
  S.patron.enerji = 100;                                  // patron evde dinlendi
  S.olaylar = S.olaylar.filter(o => o.tip !== 'teslim');  // "reklamla ödeme 2 katı" teklifi anlamsız
  const D2 = S.dokum;
  Object.assign(r, { oyunSaat: c.harcanan, gunSay: S.gun - bas.gun, basGun: bas.gun, basSaat: bas.saat, sonGun: S.gun, sonSaat: S.saat, sorumlu: bas.sorumlu,
    parca: S.istat.parca - bas.parca, teslim: S.istat.teslim - bas.teslim, dokumAdet: D2 ? D2.stat.adet - bas.dokumAdet : 0, dokumTeslim: D2 ? D2.stat.dis + D2.stat.paket - bas.dokumTeslim : 0,
    para0: bas.para, para1: S.para, bekleyen: S.olaylar.length });
  S.sonZaman = Date.now();
  kaydet();
  return r;
}

// ---------------------------------------------------------------------
// Makine çalışması
// ---------------------------------------------------------------------
// Makinenin bir saatlik üretim hızı (iş birimi/saat). Takvim tahmini (js/takvim.js) de aynı formülü kullanır.
function uretimHizi(m, p, o, gece, yer) {
  return makineDef(m).hiz * m.carp.hiz * (1 + 0.08 * m.yukselt) * (1 + 0.03 * (p.seviye - 1)) * ozellikDef(p).hiz * hamzaHizCarpani(p) * stajyerHizCarpani(m) * kalipciHiz(p, o) * (p.gorev === UZMAN_GOREV ? UZMAN_HIZ : 1) * (argeVar('yhi') ? 1.10 : 1) * (argeVar('robot') ? 1.06 : 1) * (yer ? yer.hiz : 1) * yedekHiz(gece) * kaliteHiz() * kdHizCarpan();
}
function makineSaat(m, gece) {
  if (S.gun < m.kurulumGunu) return;
  if (m.siparisId) savunmaDurakKontrol(m, gece);
  if (tasiniyor()) return;                               // Sanayi Sitesi'ne taşınma: üretim durur
  if (S.sanayi) { elektrikSaat(); if (elektrikYok()) return; }
  if (isgDurdu(m)) return;                               // iş müfettişi geçici durdurma (hassas işleme bölümü)   // elektrik kesintisi (jeneratör yoksa üretim durur)
  if (!gece && m.ucKirikGizli) { gizliUcAcikla(m); return; }   // gece fark edilmeyen uç kırığı sabah ortaya çıkar
  const rb = robotModu(m) ? robotCalisma(m, gece) : null;
  if (rb && !gece && !rb.ok) return;                           // ayar operatörü yok: robot hücresi başlayamaz
  if (gece && !m.geceOperatorId && !(rb && rb.ok)) return;     // gece vardiyasında operatörü yoksa makine durur (robot hücresi hariç)
  if (!rb && ucOtoDene(m, gece)) { /* operatör ucu kendisi taktı: durSaat=1, bu saat kısa duruş */ }
  if (m.arizaTur) return;
  if (m.durSaat > 0) { m.durSaat--; return; }
  if (m.durdu) return;
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  if (!o || !o.programli || o.bitti) return;
  const asil = rb ? null : personelBul(gece ? m.geceOperatorId : m.operatorId);
  let p = asil, yer = null;
  if (rb) { p = ROBOT_OP; if (!robotHazirla(m, rb, gece)) return; }   // robot hücresi: operatör gerekmez
  else if (!operatorHazir(asil) || (makineDef(m).uzman && asil.gorev !== UZMAN_GOREV) || !opTornaUyum(asil, m) || savunmaOpEngel(asil, o) || (S.temizlik && S.temizlik.kim === asil.id) || operatorMesgul(asil) || (asil.hamza && (gece || haftaSonuMu() || fazlaMesaiMi()))) {
    yer = yerineAdam(m, gece, asil, o);                   // raporlu/izinli/kursta/geç kalan yerine sorumlu başkasını koyar
    if (!yer) { yerinesizBildir(m, gece, asil); return; }  // kimse yoksa makine durur
    p = yer.p;
  }
  if (!rb) operatorIsaretle(p);
  m.kulHs = S.gun * 100 + S.saat;                          // kullanım kaydı (makine satma önerisi)

  if (!p.sorumluOp && sansli(kazaOrani())) {                             // kirli zeminde iş kazası
    const gun = dukkanMu() ? rastgeleTam(1, 2) : rastgeleTam(RAPOR_GUN[0], RAPOR_GUN[1]);
    p.durum = 'rapor'; p.raporBitis = S.gun + 1 + gun;
    kazaKaydi(); bildir(p.ad + (dukkanMu() ? ' kaygan talaşta hafif bir iş kazası geçirdi, ' + gun + ' gün rapor aldı.' : ' kaygan talaşta iş kazası geçirdi, ' + gun + ' gün rapor aldı.'), dukkanMu() ? 'uyari' : 'kotu', dukkanMu() ? { sev: 0, popup: false } : undefined);
    return;
  }

  if (arizaKotaVar() && sansli(arizaOrani(m))) {
    arizaKaydet();
    arizaUret(m);
    return;
  }

  if ((fazlaMesaiMi() || hsFazlaMi()) && !rb) {            // fazla mesai: ücret 1.5 kat (hafta sonu 2 kat), ay sonu maaşa eklenir
    const hs = hsFazlaMi();
    p.mesaiBugun = true; if (hs) p.hsBugun = true;
    p.ucretHs = hsNow();                                     // bu saatin ücreti yazıldı (robot kadrosu ikinci kez eklenmesin)
    p.mesaiUcret = (p.mesaiUcret || 0) + p.maas / AYLIK_CALISMA_SAATI * (hs ? HS_UCRET_CARPANI : MESAI_UCRET_CARPANI);
  }
  const hiz = uretimHizi(m, p, o, gece, yer);
  if (rb) m.rbCalisti = hsNow();                                   // robot bu saat çalıştı (son 7 gün kaydı)
  m.ilerleme += hiz * ((rb && rb.yavas) ? AYAR_YAVASLAMA : 1) * haftaDenge(gece, rb);   // ayar operatörü eksikken geniş kapsamdaki robot biraz yavaş
  m.yerEk = yer ? yer.hata : 0;
  while (m.ilerleme >= o.cycle && !(rb && m.robot.kalan <= 0)) {
    m.ilerleme -= o.cycle;
    parcaBitti(m, o, p);
    if (m.arizaTur || !m.siparisId || o.bitti) { m.ilerleme = 0; break; }
  }
  m.yerEk = 0;
  // Operatör tecrübe kazanır (çalıştığı her saat 1)
  if (!p.hamza) p.xp += 1;
  if (!p.sorumluOp && p.seviye < MAX_SEVIYE && p.xp >= SEVIYE_XP[p.seviye + 1]) {
    p.seviye++;
    bildir(p.ad + ' seviye atladı! (Seviye ' + p.seviye + ')', 'iyi');
    zamTalebi(p.id);
  }
}

// Şehre bağlı kalite cezası (örn. Bursa'da otomotiv): hatalı parça başına parça fiyatının oranı
function kaliteCezasi(o) {
  const oran = (sehir().kaliteCeza[o.kategori] || 0) * osbKaliteCezaCarpan() * (o.projeId ? PROJE_KALITE_CEZA : 1) * (argeVar('titresim') ? 0.7 : 1) * kaliteCezaCarpan();
  if (!oran) return;
  const ceza = Math.round(o.fiyat / o.adet * oran);
  paraEkle(-ceza);
  o.ceza = (o.ceza || 0) + ceza;
}

function parcaBitti(m, o, p) {
  const ham = hamKullan(o); m.hamBu = ham;              // kendi dökümün varsa malzeme ucuz
  paraEkle(-malzemeMaliyeti(ham && !o.paket ? o.mat * DOKUM_HAM_MAT_PAYI : o.mat));   // malzeme her denemede harcanır
  { const oran = o.projeId ? 0 : isUstMaliyetOran(m, o); if (oran) { const ek = Math.round(o.fiyat / Math.max(1, o.adet) * oran * 100) / 100; paraEkle(-ek); o.ustMal = (o.ustMal || 0) + ek; o.ustTur = makineTur(m); } }   // alt iş üst makinede: saatlik maliyet farkı
  const hata = hataOrani(m, p);
  if (p === ROBOT_OP && m.robot) m.robot.kalan = Math.max(0, m.robot.kalan - 1);   // palet azalır
  if (m.ucKirikGizli) { gizliHurdaParca(m, o); return; }
  m.ucOmru -= 100 / MATERYALLER[o.malzeme].omurParca / UCLAR[m.ucTur].omur * (1 - SEVIYE_ASINMA_AZALMA * (p.seviye - 1)) * (o.asinma || 1) * (geceSaatiMi() ? GECE_ASINMA : 1) / (argeVar('kaplama') ? 1.3 : 1);
  S.istat.parca++; vardSay('parca');
  if (m.ucOmru <= 0) {                                  // uç kırıldı: parça gider, makine durur
    m.ucOmru = 0;
    if (m.robotGozetimsiz && !m.sensor) { gizliUcKirigi(m, o); return; }   // gece gözetimsiz, sensör yok: kimse fark etmez
    m.arizaTur = 'uc'; vardSay('uc'); vardSay('hurda'); ses('uc');
    if (CEVRIMDISI.aktif) CEVRIMDISI.rapor.uc++;
    o.hurda++; S.istat.hurda++; kaliteCezasi(o); talasEkle(KOVA_HURDA_PARCA);
    bildir(m.ad + (m.robotGozetimsiz ? ': takım kırılma sensörü gece uç kırığını yakaladı ve makineyi durdurdu. Sabah ucu değiştir.' : ': uç kırıldı! Makine durdu, ucu değiştir.'), 'kotu', { git: { sekme: 'atolye', makine: m.id }, sorumluCozer: 'uc' });
    return;
  }
  if (m.ucOmru < 20) { if (!m.ucUyarildi) { m.ucUyarildi = true; bildir(m.ad + ': uç %20\'nin altına indi, yakında değişmeli.', 'uyari'); } }
  else m.ucUyarildi = false;
  let programHatasi = o.ilkHurda;                        // hatalı programda ilk parça hurda çıkar
  if (programHatasi && o.projeId) {                       // büyük kalıpta hatayı deneme kesimi yakalar: parça gitmez, zaman kaybedilir
    o.ilkHurda = false; programHatasi = false;
    m.durSaat = PROJE_PROGRAM_DUZELTME_SAAT; m.durSebep = 'Program düzeltiliyor';
    bildir(o.parca + ': deneme kesiminde program hatası bulundu, düzeltme ' + PROJE_PROGRAM_DUZELTME_SAAT + ' saat sürecek.', 'uyari', false);
  }
  if (programHatasi) { o.ilkHurda = false; bildir(o.parca + ': programda hata çıktı, ilk parça hurda oldu.', 'uyari'); }
  const hatali = programHatasi || sansli(hata), kacak = hatali && !programHatasi && kdKacakMi(o);
  kdParcaSay(o, hatali, kacak);
  if (hatali && !kacak) {
    o.hurda++; S.istat.hurda++; kaliteCezasi(o); vardSay('hurda');
    talasEkle(KOVA_HURDA_PARCA);
  } else {
    o.iyi++;
    talasEkle(KOVA_IYI_PARCA);
    if (o.seri) seriKontrol(o, m);                         // seri iş: partiler halinde teslim
    else if (o.iyi >= o.adet) {
      if (!S.sorumlu) teslimEt(o, m);
      else { o.bitti = true; m.ilerleme = 0; if (!sorumluMesgul()) sorumluTeslim(S.sorumlu); }   // sorumlu programdaysa teslimat bekler
    }
  }
}

// ---------------------------------------------------------------------
// Siparişler
// ---------------------------------------------------------------------
// Ödeme şekli seçimi: ilk 30 gün çoğu peşin, sonra çekli işler yavaşça artar
function odemeSec() {
  const k = sinirla((S.gun - ERKEN_ODEME_GUN) / ODEME_GECIS_GUN, 0, 1);   // 0 = erken, 1 = normal
  const agirliklar = ODEMELER.map((o, i) => ({ o, agirlik: ODEME_AGIRLIK_ERKEN[i] * (1 - k) + o.agirlik * k }));
  return agirlikliSec(agirliklar).o;
}

// Şehrin kategori ağırlıklarına göre parça seç (kilitsiz: sertifikalı parçaları çıkar)
// v85: iş karışımı makine parkına uysun. Her iş grubu (3 eksen, 3+2, 5 eksen, köprülü) için hedef pay = makine sayısı / o grubun ortalama iş süresi;
// böylece her makine türüne yaklaşık eşit saatlik iş gelir (9 adet 5 eksen => çok 5 eksen iş, 5 köprülü => büyük parça/kalıp işi). Satış ve belgeler adedi artırır, oranı bozmaz.
const TORNA_AGIRLIK = 2.5;
const parcaGrup = p => p.torna ? (p.torna >= 2 ? 'tc' : 't') : p.kopru ? 'k' : p.eksenGerek === 2 ? 'e5' : p.eksenGerek === 1 ? 'e32' : 'e3';
function parkHedefi() {
  const c = { e3: 0, e32: 0, e5: 0, k: 0, t: 0, tc: 0 };
  for (const m of S.makineler) { if (m.atRezerve) continue; const t = makineTur(m); if (t === 'eks5') c.e5++; else if (t === 'eks32') c.e32++; else if (t === 'kopru') c.k++; else if (t === 'torna') c.t++; else if (t === 'tornac') c.tc++; else c.e3++; }
  return { e3: Math.max(1, c.e3 + 0.5 * c.k), e32: c.e32 + 0.2 * c.e5, e5: c.e5, k: c.k, t: c.t + 0.5 * c.tc, tc: c.tc, say: c };
}
function parcaKarisimUygula(adaylar) {
  const hedef = parkHedefi(), G = {};
  for (const a of adaylar) { const g = parcaGrup(a.p), s = (a.p.adet[0] + a.p.adet[1]) / 2 * a.p.cycle; const x = G[g] || (G[g] = { w: 0, sw: 0 }); x.w += a.agirlik; x.sw += a.agirlik * s; }
  const wTop = Object.values(G).reduce((t, x) => t + x.w, 0);
  let tTop = 0; for (const g in G) { G[g].hedef = hedef[g] / Math.max(1, G[g].sw / G[g].w); tTop += G[g].hedef; }
  if (!(tTop > 0) || !(wTop > 0)) return adaylar;
  for (const a of adaylar) { const x = G[parcaGrup(a.p)]; a.agirlik *= (wTop * x.hedef / tTop) / x.w; }
  return adaylar;
}
// Sektör ağı teklifleri hep 3 eksen: park 5 eksen/köprülü ağırlıklıysa 3 eksen payı hedefi aşınca ağ teklifi yerine park karışımına uygun teklif üretilir
function karisimKayit(p) {
  const K = S.karisim || (S.karisim = { e3: 0, e32: 0, e5: 0, k: 0, t: 0, tc: 0 });
  for (const g in K) K[g] *= 0.985;
  K[parcaGrup(p)] = (K[parcaGrup(p)] || 0) + 1;
}
function karisimAsildi(p) {
  const K = S.karisim; if (!K) return false;
  const g = parcaGrup(p), top = Object.values(K).reduce((t, x) => t + (x || 0), 0);
  if (top < 20) return false;
  const ad = parcaAdaylari(false), W = ad.reduce((t, a) => t + a.agirlik, 0), Wg = ad.filter(a => parcaGrup(a.p) === g).reduce((t, a) => t + a.agirlik, 0);
  return W > 0 && (K[g] || 0) / top > Wg / W + 0.02;
}
function parcaSec(kilitsiz) {
  const adaylar = parcaAdaylari(kilitsiz || dukkanMu());   // dükkânda belge isteyen iş hiç gelmez
  return adaylar.length ? agirlikliSec(adaylar).p : PARCALAR[0];
}
function parcaAdaylari(kilitsiz) {
  const sh = sehir();
  const adaylar = PARCALAR
    .filter(p => p.minItibar <= S.itibar + 10 + siraItibarEk() && !(kilitsiz && p.sertifika) && !kaliteAskida(p.kategori) && (!p.sav || savLisansAktif()) && (!p.dikey || dikeyVar(p.dikey)) && ((p.sav && !p.torna && !p.kopru && !p.eksenGerek) ? true : p.torna ? !!(S.sanayi && tornaMakineVar(p.torna)) : p.kopru ? S.makineler.some(m => !m.atRezerve && makineDef(m).kopru) : p.eksenGerek ? !!(S.sanayi && eksenMakineVar(p.eksenGerek)) : (sh.parcaAgirlik[p.kategori] || 0) > 0))
    .map(p => ({ p, agirlik: p.sav ? savunmaAgirlik(p) : p.torna ? TORNA_AGIRLIK : p.kopru ? (sh.parcaAgirlik.kalip || 1) : (p.eksenGerek ? (HASSAS_SEHIR_AGIRLIK[S.sehir || VARSAYILAN_SEHIR] || 2) : sh.parcaAgirlik[p.kategori]) }));
  return parcaKarisimUygula(adaylar);
}

function teklifUret(kilitsiz) {
  const sh = sehir();
  let ag = ofisAgSec(kilitsiz);                            // açık sektör ağından gelen teklif
  if (ag && !kilitsiz && karisimAsildi(ag.parca)) ag = null;   // iş karışımı park payını aşıyorsa ağ teklifi yerine parka uygun teklif
  const ih = (ag || kilitsiz) ? null : ihracatSec();        // Dış ticaret: ihracat siparişi
  const fm = (!ag && !ih) ? fuarMusteriSec() : null;       // fuar etkisi: fuardan gelen yeni müşteri
  const p = ag ? ag.parca : parcaSec(kilitsiz || !!ih);
  karisimKayit(p); fuarTekSay();
  const temsil = !ag && !ih && temsilciVar() && sansli(DIS_HIZMET.temsilci.pay);
  const adetEk = (ag || ih) ? 0 : (temsilciVar() ? (temsil ? satisAdetEk() : 0) : satisAdetEk()) + fuarAdetEk();   // Satış: sipariş büyüklüğü
  const tasarimli = !ag && !ih && !p.sertifika && tasarimliSec();   // Proje tasarım: fikir getiren müşteri
  const adet = Math.round(rastgeleTam(p.adet[0], p.adet[1]) * (S.sanayi ? (osbAdetCarpan() || SANAYI_ADET_CARPAN[S.sanayi.kademe || 0]) : S.dokum ? dokumKampusDef().adet : 1) * (1 + adetEk) * (1 + 0.25 * tasinmaDestek()));
  const odeme = ih ? { gun: ih.def.vade, carpan: 1 } : odemeSec();
  const acil = !ih && sansli(ACIL_OLASILIK);
  const makGun = adet * p.cycle / REFERANS_HIZ / (AYAR.mesaiBit - AYAR.mesaiBas);   // makinede gereken iş günü
  const fiyat = Math.round(fuarFiyatCarpan() * kdFiyatCarpan() * adet * p.fiyat * osbBuyukFiyat(adet * p.fiyat) * (p.sav ? savFiyatCarpan() : 1) * rastgele(0.92, 1.12) * GENEL_FIYAT_CARPANI * kucukIsletmeCarpan() * sh.fiyatCarpan * ((sh.kategoriFiyat && sh.kategoriFiyat[p.kategori]) || 1) * odeme.carpan * (acil ? ACIL_FIYAT_CARPANI : 1) * sertifikaFiyat(p.kategori) * (ih ? ih.def.fiyat : 1) * (tasarimli ? TASARIMLI_IS.fiyat : 1) / 10) * 10;
  const gunSayisi = (acil ? Math.ceil(makGun * rastgele(1.1, 1.35)) + 1 : Math.ceil(makGun * rastgele(1.5, 2.2)) + 2) + (tasarimli ? TASARIMLI_IS.sure : 0);
  return {
    id: yeniId(), fuar: !!fm, musteri: fm ? fm : ih ? sec(ih.def.musteriler) : p.sav ? savMusteri() : musteriSec(ag ? p.musteriler : ((sh.musteriler && sh.musteriler[p.kategori]) || p.musteriler)), parca: (tasarimli ? 'Tasarımlı ' : '') + p.ad, malzeme: p.malzeme,
    kategori: p.kategori, sertifika: !!p.sertifika, eksenGerek: p.eksenGerek || 0, kopru: !!p.kopru, torna: p.torna || 0, sav: !!p.sav,
    adet, fiyat, vade: odeme.gun, sure: gunSayisi, acil,
    cycle: p.cycle, mat: p.mat, prog: p.prog + (tasarimli ? TASARIMLI_IS.prog : 0),
    geldi: S.gun, pazarlik: false,
    ihr: ih ? ih.id : null, nakliye: ih ? ihracatNakliye(ih.def) : 0, kur0: S.kur || KUR_BAZ, tasarimli, tasarimPay: tasarimli ? Math.round(fiyat - fiyat / TASARIMLI_IS.fiyat) : 0, temsil,
    ag: ag ? ag.id : null, satisPay: ag ? fiyat : (adetEk ? Math.round(fiyat * adetEk / (1 + adetEk)) : 0)
  };
}

// Tesis büyüklüğü: 8 makineden sonra her 3 makineye +1 teklif (20 makinede +4); eskiden teklif sayısı makine sayısıyla artmıyordu
const tesisTeklifEk = () => Math.max(0, Math.floor((S.makineler.length - 8) / 3)) + Math.round(2 * tasinmaDestek());
// Büyük tesiste (20+ makine) teklif havuzu gün içinde de doldurulur: sorumlu sabah havuzu tüketince öğleden sonra yeni iş gelsin (60 makine tek günlük teklifle doymaz)
function teklifTakviye() {
  if (S.makineler.length <= 20 || S.iflas) return;
  const ek = sehir().teklifEk + (S.sanayi ? SANAYI_TEKLIF_EK[S.sanayi.kademe || 0] + osbTeklifEk() : S.dokum ? dokumKampusDef().teklifEk : 0) + satisTeklifEk() + siraTeklifEk() + tesisTeklifEk() + savunmaTeklifEk();
  const hedef = Math.round((AYAR.minTeklif + ek) * fuarTeklifCarpan());
  // Havuzu dolduran kilitli (belge ister) ya da türü dolu teklifler sayılmaz: yeni işler için yer açılır
  const kullanilir = () => S.siparisler.teklif.filter(o => !sertifikaKilitli(o) && !o.turNot).length;
  let n = 0;
  while (kullanilir() < hedef && n++ < 40 && S.siparisler.teklif.length < AYAR.maxTeklif + ek + 12) S.siparisler.teklif.push(teklifUret(true));
}
function teklifleriYenile(ilk) {
  const t = S.siparisler.teklif;
  if (!ilk) S.siparisler.teklif = t.filter(o => o.geldi + AYAR.teklifOmru >= S.gun && !(dukkanMu() && o.sertifika));
  const ek = sehir().teklifEk + (S.sanayi ? SANAYI_TEKLIF_EK[S.sanayi.kademe || 0] + osbTeklifEk() : S.dokum ? dokumKampusDef().teklifEk : 0) + satisTeklifEk() + siraTeklifEk() + tesisTeklifEk() + savunmaTeklifEk();
  const hedef = Math.round(rastgeleTam(AYAR.minTeklif + ek, AYAR.maxTeklif + ek) * osbTeklifOran() * zTalepCarpan() * harcTeklifCarpan() * kdTalepCarpan() * fuarTeklifCarpan());
  // Hedef yalnız kilitsiz teklifle sayılır: belge ister diye kilitli kalan işler (Ankara'da savunma) havuzu doldurup iş miktarını yarıya indirmesin
  const kilitsiz = () => S.siparisler.teklif.filter(o => !sertifikaKilitli(o)).length, kilitli = () => S.siparisler.teklif.length - kilitsiz(), ust = Math.round((AYAR.maxTeklif + ek) * osbTeklifOran()), KILITLI_MAX = 3;
  let guv = 0;
  while (kilitsiz() < Math.max(hedef, ilk ? 4 + ek : 0) && guv++ < 80) {
    let o = teklifUret(), d = 0;
    while (sertifikaKilitli(o) && kilitli() >= KILITLI_MAX && d++ < 15) o = teklifUret();   // vitrinde en çok 3 kilitli iş görünür, gerisi kilitsiz
    S.siparisler.teklif.push(o);
  }
  if (S.siparisler.teklif.length > ust + KILITLI_MAX) S.siparisler.teklif.length = ust + KILITLI_MAX;
  // Sertifikalı işler kilitli kalsa bile en az birkaç kilitsiz teklif olsun
  const tk = S.siparisler.teklif;
  while (tk.filter(o => !o.sertifika).length < MIN_KILITSIZ_TEKLIF) {
    const i = tk.findIndex(o => o.sertifika);
    if (i >= 0) tk[i] = teklifUret(true); else tk.push(teklifUret(true));
  }
}

function siparisKabul(id, sessiz) {
  const t = S.siparisler.teklif.find(o => o.id === id);
  if (!t) return;
  if (CEVRIMDISI.aktif && !kararVerici('gunduz')) return;   // oyuncu yokken sorumlu/müdür yoksa yeni iş kabul edilmez
  if (kopruEngel(t)) { toast(kopruEngel(t), 'uyari'); return; }
  if (tornaEngel(t)) { toast(tornaEngel(t), 'uyari'); return; }
  if (sertifikaKilitli(t)) { toast(t.sav && savLisansAktif() && !savTesisBelge() ? 'Bu tesiste güvenlik belgesi yok (Ofis > Kalite > Savunma).' : 'Bu iş belge ister. Kalite bölümünden ilgili belgeyi al (Ofis > Kalite ve belgeler).', 'uyari'); return; }
  if (!t.ana && S.siparisler.aktif.filter(x => !x.projeId && !x.paket && !x.ana && !seriHazirBekler(x)).length >= aktifLimit()) { toast('Aktif iş sınırına ulaştın. Önce birini bitir.', 'uyari'); return; }
  if (!musteriDenetimi(t)) { kaydet(); return; }
  const kapUy = !sessiz && !kapOk(t);
  S.siparisler.teklif = S.siparisler.teklif.filter(o => o.id !== id);
  S.siparisler.aktif.push(Object.assign({}, t, {
    kabulGun: S.gun, sonGun: S.gun + (t.seri ? t.sure : teslimSuresiAyarla(t.sure)), programli: false, makineId: null, iyi: 0, hurda: 0, gecUyari: false
  }));
  if (t.seri) seriKabul(S.siparisler.aktif[S.siparisler.aktif.length - 1], t);
  S.istat.kabul++;
  if (!sessiz) {
    bildir(t.musteri + ' siparişi kabul edildi. Teslim: ' + t.sure + ' gün.', 'iyi', false);
    toast('Sipariş kabul edildi. Şimdi program yükle.', 'iyi'); ses('kabul');
    if (kapUy) bildir(t.musteri + ': ' + KAP_UYARI + ' (kabul ettin, teslim ' + t.sure + ' gün).', 'uyari');
  }
  kaydet();
}

function pazarlikYap(id) {
  const t = S.siparisler.teklif.find(o => o.id === id);
  if (!t || t.pazarlik) return;
  if (sertifikaKilitli(t)) { toast('Kilitli iş: önce belge gerekli (Ofis > Kalite).', 'uyari'); return; }
  t.pazarlik = true;
  let yuzde = rastgeleTam(10, 20);
  let yanlis = false;
  if (S.patron.enerji < 20 && sansli(0.5)) { yuzde = rastgeleTam(30, 50); yanlis = true; } // yorgun, yanlış hesap
  enerjiHarca(3);
  const ihtimal = sinirla(0.45 + S.itibar * 0.004 + sehir().pazarlik + satisPazarlikEk() - (yuzde - 15) * 0.02, 0.05, 0.9);
  if (sansli(ihtimal)) {
    t.fiyat = Math.round(t.fiyat * (1 + yuzde / 100) / 10) * 10;
    toast(t.musteri + ' %' + yuzde + ' fazlasını kabul etti.', 'iyi');
  } else if (sansli(0.35)) {
    S.siparisler.teklif = S.siparisler.teklif.filter(o => o.id !== id);
    toast(t.musteri + ' kalktı gitti, sipariş uçtu.' + (yanlis ? ' (Yorgunken yanlış hesap yaptın.)' : ''), 'kotu');
  } else {
    toast(t.musteri + ' kabul etmedi, eski fiyat geçerli.' + (yanlis ? ' (Yorgunken yanlış hesap yaptın.)' : ''), 'uyari');
  }
  kaydet();
}

function teslimEt(o, m) {
  if (o.montaj && o.montaj !== SUBE_CUR && montajaGonder(o, m)) return;   // paket iş: montaj şubesine gider
  if (o.projeId) { projeParti(o, m); return; }          // büyük proje partisi: ödeme proje planına göre
  if (o.ihr) { const f0 = o.fiyat; o.fiyat = Math.round(f0 * S.kur / o.kur0 / 10) * 10; o.kurFarki = o.fiyat - f0; }   // ihracat: euro teslim günkü kurla TL'ye çevrilir
  const gec = S.gun - o.sonGun;
  if (typeof basarimSeri === 'function') basarimSeri(gec > 0);
  savunmaTeslim(o, gec);
  musteriTeslim(o.musteri, gec > 0);
  let tutar = o.fiyat;
  if (gec > 0) {
    tutar = Math.round(o.fiyat * (o.ihr ? Math.max(IHRACAT_CEZA_MIN, 1 - IHRACAT_CEZA_GUNLUK * gec) : o.sav ? Math.max(SAV.gecCezaMin, 1 - SAV.gecCeza * gec) : Math.max(0.5, 1 - 0.1 * gec)) / 10) * 10;
    S.itibar = sinirla(S.itibar - (o.ihr ? IHRACAT_ITIBAR : o.sav ? SAV.gecItibar : 4), 0, 100);
    S.istat.gecikme++;
    bildir(o.musteri + ' işi ' + gec + ' gün geç teslim edildi. Ödeme ' + tl(tutar) + ', itibar düştü.', 'uyari');
  } else {
    S.itibar = sinirla(S.itibar + (o.sonGun - S.gun >= 2 ? 4 : 3) + sehir().itibarBonus, 0, 100);
  }
  tutar = kdTeslim(o, tutar);
  tutar = zorlukTeslim(disHizmetKes(tutar, o), o);
  ofisGelir(o.paket ? 'paket' : 'cnc', tutar, o);
  let teslimB = null;
  if (o.vade === 0) {
    paraEkle(tutar);
    teslimB = bildir('Sipariş teslim edildi: ' + o.musteri + ', ' + o.parca + '. ' + tl(tutar) + ' kasaya girdi.', 'iyi', { grup: 'teslim', tutar });
  } else {
    S.cekler.push({ id: yeniId(), tutar, vade: S.gun + o.vade + (o.nakliye || 0), musteri: o.musteri, ihr: !!o.ihr });
    bildir('Sipariş teslim edildi: ' + o.musteri + '. ' + tl(tutar) + ' çek aldın (' + o.vade + ' gün).', 'iyi', { grup: 'teslimcek', tutar });
  }
  if (o.vade === 0 && tutar > 0 && reklamKalan('cift') > 0) {   // peşin iş: pencere yok; kartta ve kutuda 1 gün geçerli "▶ 2x" düğmesi
    S.reklamTeslim = S.reklamTeslim || [];
    const rid = yeniId();
    S.reklamTeslim.push({ id: rid, tutar, musteri: o.musteri, parca: o.parca, gun: S.gun });
    if (S.reklamTeslim.length > 6) S.reklamTeslim.shift();
    if (teslimB) teslimB.rk = rid;
  }
  S.istat.teslim++; ses('kasa');
  S.siparisler.aktif = S.siparisler.aktif.filter(x => x.id !== o.id);
  if (m) { m.siparisId = null; m.ilerleme = 0; }
}

// Her yeni günde teslim tarihi geçen işleri kontrol et
function gecikmeKontrol() {
  for (const o of S.siparisler.aktif.slice()) {
    if (o.projeId) continue;                              // proje partilerinin gecikmesi proje düzeyinde izlenir
    const gec = S.gun - o.sonGun;
    if (gec <= 0) continue;
    if (!o.gecUyari) {
      o.gecUyari = true;
      if (typeof basarimSeri === 'function') basarimSeri(true);
      S.itibar = sinirla(S.itibar - 3, 0, 100);
      bildir(o.musteri + ' işinin teslim günü geçti! Her gün ödeme düşüyor.', 'kotu');
    }
    if (gec >= AYAR.gecikmeIptalGun) {
      S.siparisler.aktif = S.siparisler.aktif.filter(x => x.id !== o.id);
      const m = o.makineId ? makineBul(o.makineId) : null;
      if (m) { m.siparisId = null; m.ilerleme = 0; }
      if (S.patron.gorev && S.patron.gorev.siparisId === o.id) S.patron.gorev = null;
      S.itibar = sinirla(S.itibar - 6, 0, 100);
      if (o.sav) savunmaAskiya('savunma siparişi gecikmeden iptal edildi');
      bildir(o.musteri + ' siparişi iptal etti. Çok geciktin, itibar sarsıldı.', 'kotu');
    }
  }
}

// ---------------------------------------------------------------------
// Program yükleme (CAM masası)
// ---------------------------------------------------------------------
function programBaslat(makineId, siparisId) {
  const m = makineBul(makineId), o = aktifSiparis(siparisId);
  if (!m || !o) return;
  const camci = camciSec();                                // CAM programcısı boştaysa programı o yazar
  if (!camci && !patronBurada()) { toast('Patron bu şubede değil. Şubeye git ya da CAM programcısı al.', 'uyari'); return; }
  if (!camci && S.patron.gorev) { toast('Patron zaten CAM masasında meşgul.', 'uyari'); return; }
  if (!camci && patronTemizlikte()) { toast('Patron temizlikte, bir saat başka iş yapamaz.', 'uyari'); return; }
  if (m.atRezerve) { toast('Bu tezgâh Anadolu Tezgâh projesine ayrıldı.', 'uyari'); return; }
  if (m.siparisId) { toast('Bu makinede zaten bir iş var.', 'uyari'); return; }
  if (!makineUygunIs(m, o)) { toast(isUyumMesaj(m, o), 'uyari'); return; }
  if (m.arizaTur || S.gun < m.kurulumGunu) { toast('Makine şu an hazır değil.', 'uyari'); return; }
  { const se = seriFiksturEngeli(o); if (se) { toast(se + '. Siparişler > Aktif işler\'ten fikstür yaptır.', 'uyari'); return; } }
  if (!seriUretimGerek(o)) { toast('Parti stokta hazır, teslim gününü bekliyor.', 'bilgi'); return; }
  if (o.kesDur) { programAta(m, o, null); toast('İş kaldığı yerden devam ediyor.', 'bilgi'); kaydet(); return; }
  if (camci) { programAta(m, o, { kim: 'camci', c: camci }); toast('CAM programcısı programı yazıyor.', 'bilgi'); kaydet(); return; }
  const maliyet = programEnerji(o);
  if (S.patron.enerji < 3) { toast('Patron çok yorgun. Ofis\'ten eve gidip dinlen.', 'uyari'); return; }
  enerjiHarca(maliyet);
  m.siparisId = o.id; o.makineId = m.id; o.programli = false;
  const pk = progKutupCarpan(o), ars = progArsivVar(o), ps0 = o.prog * camCarpani() * pk * camYazCarpan(pk < 1), ps = ars ? Math.min(CAM_ARSIV_SAAT, ps0) : ps0;
  camYukEkle(ps);
  S.patron.gorev = { tip: 'program', saat: ps, toplam: ps, makineId: m.id, siparisId: o.id };
  toast('Program yazılıyor: yaklaşık ' + progYaz(ps) + (ars ? ' (arşivden yükleniyor)' : pk < 1 ? ' (program kütüphanesinde var)' : '') + '.', 'bilgi');
  kaydet();
}

function programBitti(g) {
  S.patron.gorev = null;
  const o = aktifSiparis(g.siparisId), m = makineBul(g.makineId);
  if (!o || !m) return;
  if (S.patron.enerji < 20 && sansli(0.4)) {              // yorgun patron hata yapar
    o.makineId = null; m.siparisId = null;
    bildir('Programda hata çıktı! Yorgunken yazdın, baştan yazman lazım.', 'kotu', 1);
    return;
  }
  o.programli = true; progArsivEkle(o);
  malzemeGecikme(m, o); tasarimRevizyon(m, o);
  bildir(o.parca + ' programı hazır. ' + m.ad + ' işe başlıyor.', 'iyi');
}

// ---------------------------------------------------------------------
// Makine işlemleri
// ---------------------------------------------------------------------
// ---- Otomatik uç değişimi ----
// Makinede çalışan operatör varsa (gündüz operatörü, gece operatörü) ve stokta uç varsa uç kırılmadan önce kendisi değiştirir:
// kısa duruş (1 saat), oyuncuya bildirim yok; yalnız gün sonu özetine yazılır. Makinede kimse yoksa ya da stok yoksa elle değişim/uyarı kalır.
// Robot hücresi (ayar operatörü/kardeş takım/nöbetçi) ve vardiya sorumlusu kendi yollarından değiştirir (seri.js, robotkadro.js, sorumlu.js).
const UC_OTO_ESIK = 12;                                  // operatör ucu bu % altında değiştirir
function ucSayac(tip) {
  const I = S.istat; if (!I) return;
  const B = I.ucBugun || (I.ucBugun = { elle: 0, op: 0, sor: 0, rob: 0 });
  B[tip] = (B[tip] || 0) + 1;
  const T = I.ucTop || (I.ucTop = { elle: 0, op: 0, sor: 0, rob: 0 });
  T[tip] = (T[tip] || 0) + 1;
}
function ucGunSonu() {
  const I = S.istat; if (!I || !I.ucBugun) return;
  const B = I.ucBugun, top = (B.elle || 0) + (B.op || 0) + (B.sor || 0) + (B.rob || 0);
  I.ucGun = I.ucGun || []; I.ucGun.push({ g: S.gun - 1, e: B.elle || 0, o: B.op || 0, s: B.sor || 0, r: B.rob || 0 }); if (I.ucGun.length > 30) I.ucGun.shift();
  I.ucBugun = null;
  if (top && ((B.op || 0) + (B.sor || 0) + (B.rob || 0))) bildir('Dün ' + top + ' uç değişimi: ' + (B.op ? B.op + ' operatör, ' : '') + (B.sor ? B.sor + ' sorumlu, ' : '') + (B.rob ? B.rob + ' robot hücresi, ' : '') + (B.elle ? B.elle + ' elle' : '0 elle') + '.', 'bilgi', { sev: 0, popup: false });
}
function ucOtoDene(m, gece) {
  if (S.ayarlar && S.ayarlar.ucOtoKapali) return false;   // gizli: eski davranış (karşılaştırma için)
  if (m.arizaTur === 'ariza' || m.durSaat > 0 || m.durdu || S.gun < m.kurulumGunu || robotModu(m)) return false;
  if (gece && !(geceAcikMi() && insanGeceVar())) return false;
  const q = personelBul(gece ? m.geceOperatorId : m.operatorId);
  if (!q || !operatorHazir(q) || operatorMesgul(q)) return false;
  const gerek = m.arizaTur === 'uc' || (m.siparisId && m.ucOmru <= UC_OTO_ESIK);
  if (!gerek) return false;
  const tur = S.stok[m.ucTur] > 0 ? m.ucTur : Object.keys(UCLAR).find(t => S.stok[t] > 0);
  if (!tur) {
    if (m.ucOtoUyari !== S.gun) { m.ucOtoUyari = S.gun; bildir(m.ad + ': uç bitiyor ama bu tesisin stoğunda uç yok. Mağaza\'dan uç al!', 'kotu', { sev: 1, git: { sekme: 'atolye', makine: m.id } }); }
    return false;
  }
  S.stok[tur]--; ucTuket(tur); ucSayac('op');
  m.ucOmru = 100; m.ucTur = tur; m.arizaTur = null; m.ucUyarildi = false;
  m.durSaat = 1; m.durSebep = 'Uç değişiyor';
  return true;
}
function ucDegistir(makineId, tur) {
  const m = makineBul(makineId);
  if (!m) return;
  if (patronTemizlikte()) { toast('Patron temizlikte, bir saat başka iş yapamaz.', 'uyari'); return; }
  if (m.arizaTur === 'ariza') { toast('Önce arızayı gider (Bakım yap).', 'uyari'); return; }
  if (m.durSaat > 0) { toast('Makine serviste.', 'uyari'); return; }
  if (!S.stok[tur]) { toast('Stokta ' + UCLAR[tur].ad.toLowerCase() + ' yok. Mağaza\'dan al.', 'uyari'); return; }
  if (S.patron.enerji < 3) { toast('Patron çok yorgun, dinlen.', 'uyari'); return; }
  S.stok[tur]--; ucTuket(tur); ucSayac('elle');
  m.ucOmru = 100; m.ucTur = tur; m.arizaTur = null; m.ucUyarildi = false;
  m.durSaat = 1; m.durSebep = 'Uç değişiyor';
  enerjiHarca(4);
  toast('Uç değiştirildi.', 'iyi');
  kaydet();
}

function bakimYap(makineId) {
  const m = makineBul(makineId);
  if (!m) return;
  if (patronTemizlikte()) { toast('Patron temizlikte, bir saat başka iş yapamaz.', 'uyari'); return; }
  const d = makineDef(m);
  const ariza = m.arizaTur === 'ariza';
  if (m.arizaTur === 'uc') { toast('Önce kırık ucu değiştir.', 'uyari'); return; }
  if (m.durSaat > 0) { toast('Makine zaten serviste.', 'uyari'); return; }
  if (S.patron.enerji < 3) { toast('Patron çok yorgun, dinlen.', 'uyari'); return; }
  if (ariza && typeof tamirKararIc === 'function') { UI.modal = { tip: 'tamirkarar', makineId: m.id }; return; }   // tamir kararı penceresi
  if (ariza && m.servisBitis) { toast('Ucuz servis yolda, bekle.', 'uyari'); return; }
  const ucret = ariza ? arizaUcret(m) : d.bakimUcret;
  paraEkle(-ucret);
  if (ariza) m.arizaDetay = null; else { m.sonBakim = S.gun; m.ekAsinma = 0; }
  m.arizaTur = null;
  m.durSaat = ariza ? 3 : 2; m.durSebep = ariza ? 'Onarılıyor' : 'Bakımda';
  enerjiHarca(ariza ? 10 : 8);
  toast((ariza ? 'Arıza giderildi: ' : 'Bakım yapıldı: ') + tl(ucret), 'iyi');
  kaydet();
}

// 5 eksen kursu: en az seviye 2 operatör, hassas işleme bölümü kurulu, 10 gün çalışamaz, ücret peşin
function kursEngeli(p) {
  if (!S.sanayi || !bolumVar('hassas')) return 'Önce hassas işleme bölümünü kur.';
  if (p.gorev === UZMAN_GOREV) return 'Zaten 5 eksen operatörü.';
  if (p.kursBitis) return 'Kursta.';
  if (p.seviye < UZMAN_KURS_MIN_SEVIYE) return 'En az seviye ' + UZMAN_KURS_MIN_SEVIYE + ' olmalı.';
  if (S.para < UZMAN_KURS_UCRET) return 'Kurs ücreti ' + tl(UZMAN_KURS_UCRET) + '.';
  return null;
}
function kursaGonder(id) {
  const p = personelBul(id);
  if (!p) return;
  const e = kursEngeli(p);
  if (e) { toast(e, 'uyari'); return; }
  paraEkle(-UZMAN_KURS_UCRET);
  p.kursBitis = S.gun + UZMAN_KURS_GUN; p.durum = 'kurs';
  bildir(p.ad + ' 5 eksen kursuna gitti: ' + UZMAN_KURS_GUN + ' gün çalışamaz (' + tl(UZMAN_KURS_UCRET) + ').', 'bilgi');
  kaydet();
}

function operatorAta(makineId, personelId, geceSlot) {
  const m = makineBul(makineId);
  if (!m) return;
  const pp = personelBul(personelId);
  if (personelId && !pp) { toast('Bu kişi talaşlı imalat personeli değil (dökümhane ekibi CNC tezgâhında çalışamaz).', 'uyari'); return; }
  if (pp && !opTornaUyum(pp, m)) { toast(makineDef(m).torna ? 'Torna tezgâhında yalnız torna operatörü çalışabilir.' : 'Torna operatörü frezede çalışamaz.', 'uyari'); return; }
  if (makineDef(m).uzman && pp && pp.gorev !== UZMAN_GOREV) { toast('5 eksen tezgâhı sadece 5 eksen operatörü kullanabilir.', 'uyari'); return; }
  if (pp) for (const x of S.makineler) { if (x.operatorId === personelId) x.operatorId = null; if (x.geceOperatorId === personelId) x.geceOperatorId = null; }   // başka makineden al
  const gece = pp ? pp.vardiya === 'gece' : !!geceSlot;
  if (gece) m.geceOperatorId = personelId; else m.operatorId = personelId;
  kaydet();
}

// Vardiya değiştir (Gündüz <-> Gece): makine ataması yeni vardiyaya taşınır; sayaç sıfırlanır (moral düşmesini önler)
function vardiyaDegistir(id) {
  const p = personelBul(id);
  if (!p) return;
  if (p.vardiya !== 'gece' && !S.sorumlu && !argeVar('isikkapali')) { toast('Gece vardiyası için önce vardiya sorumlusu lazım.', 'uyari'); return; }
  const yeni = p.vardiya === 'gece' ? 'gunduz' : 'gece';
  for (const m of S.makineler) {
    if (yeni === 'gece' && m.operatorId === id) { m.operatorId = null; if (!m.geceOperatorId) m.geceOperatorId = id; }
    else if (yeni === 'gunduz' && m.geceOperatorId === id) { m.geceOperatorId = null; if (!m.operatorId) m.operatorId = id; }
  }
  p.vardiya = yeni; p.vardiyaBas = S.gun;
  bildir(p.ad + ' artık ' + (yeni === 'gece' ? 'gece' : 'gündüz') + ' vardiyasında' + (yeni === 'gece' ? ' (maaş %25 fazla).' : '.'), 'bilgi');
  kaydet();
}

function geceDegistir() {
  if (S.mesai.gece) { S.mesai.gece = false; S.mesai.geceSorumlu = false; kaydet(); return; }
  if (!S.sorumlu && !argeVar('isikkapali')) { toast('Gece vardiyası için vardiya sorumlusu lazım.', 'uyari'); return; }
  if (!geceOperatorlar().length) { toast('En az 1 operatörü gece vardiyasına alıp bir makineye ata.', 'uyari'); return; }
  S.mesai.gece = true;
  bildir('Gece vardiyası açıldı: 22:00-06:00 gece operatörlerinin makineleri çalışır.', 'bilgi');
  kaydet();
}

function durdurBaslat(makineId) {
  const m = makineBul(makineId);
  if (m) { m.durdu = !m.durdu; kaydet(); }
}

function yukseltUcreti(m) { return makineDef(m).yukseltUcret * (m.yukselt + 1); }

function makineYukselt(makineId) {
  const m = makineBul(makineId);
  if (!m) return;
  const d = makineDef(m);
  if (m.yukselt >= d.maxYukselt) { toast('Bu makine en üst seviyede.', 'uyari'); return; }
  const u = yukseltUcreti(m);
  if (S.para < u) { toast('Yükseltme için ' + tl(u) + ' lazım.', 'uyari'); return; }
  paraEkle(-u); m.yukselt++;
  bildir(m.ad + ' yükseltildi (Seviye ' + m.yukselt + '): daha hızlı, daha hassas.', 'iyi');
  kaydet();
}

// ---------------------------------------------------------------------
// Talaş kovası
// ---------------------------------------------------------------------
// Kovaya talaş ekle; kapasite aşılırsa fazlası yere dökülür ve ziyan olur
function talasEkle(u) {
  if (osbTalasEmildi(u)) return;
  const kap = kovaKapasite();
  const onceki = S.kova;
  S.kova += u;
  if (S.kova > kap) {
    const fazla = S.kova - kap;
    S.kova = kap; talasTasmaKaydi();
    S.yer = Math.min(YER_MAX, (S.yer || 0) + fazla);
    S.dokulenBirikim = (S.dokulenBirikim || 0) + fazla * AYAR.kovaKgFiyat;
    S.istat.talasZiyan = (S.istat.talasZiyan || 0) + fazla * AYAR.kovaKgFiyat;
    if (S.dokulenBirikim >= TALAS_ZIYAN_BILDIRIM) {
      bildir('Talaş yere döküldü, ' + tl(Math.round(S.dokulenBirikim / 10) * 10) + ' hurda ziyan oldu.', 'uyari', S.dokulenToastGun !== S.gun);
      S.dokulenToastGun = S.gun; S.dokulenBirikim = 0;
    }
  } else if (S.kova >= 0.9 * kap && onceki < 0.9 * kap) {
    bildir('Talaş kovası dolmak üzere. Boşaltmazsan talaş yere dökülür.', 'uyari');
  }
}

function kovaSat() {
  if (S.kova < 0.1 * kovaKapasite()) { toast('Kova henüz çok boş, satmaya değmez.', 'uyari'); return; }
  const kazanc = Math.round(S.kova * AYAR.kovaKgFiyat);
  const r = kovaBosalt();
  bildir(r.kabul ? 'Talaş: ' + bosaltMetin(r) + '.' : 'Hurdacıya talaş satıldı: ' + tl(r.kazanc), 'iyi');
  kaydet();
}

// Zemin temizliği: 1 saat sürer, yapan kişi (patron ya da bir operatör) o saat başka iş yapamaz
function temizlikBaslat(kim) {
  if (S.temizlik) { toast('Temizlik zaten sürüyor.', 'uyari'); return; }
  if ((S.yer || 0) < 1) { toast('Zemin zaten temiz.', 'uyari'); return; }
  if (kim === 'patron') {
    if (!patronBurada()) { toast('Patron bu şubede değil.', 'uyari'); return; }
    if (S.patron.gorev) { toast('Patron CAM masasında meşgul.', 'uyari'); return; }
    if (S.patron.enerji < 3) { toast('Patron çok yorgun, dinlen.', 'uyari'); return; }
    enerjiHarca(TEMIZLIK_ENERJI);
    S.temizlik = { kim: 'patron', saat: 1 };
  } else {
    const p = personelBul(kim);
    if (!p || !operatorHazir(p)) { toast('Bu eleman şu an işbaşında değil.', 'uyari'); return; }
    S.temizlik = { kim: p.id, saat: 1 };
  }
  toast('Temizlik başladı: 1 saat sürecek.', 'bilgi');
  kaydet();
}

// Talaş ekipmanı (Mağaza)
function kovaYukselt(seviye) {
  if (seviye === 1) {
    if (S.kovaSeviye >= 1 || S.konteynerHazirGun) { toast('Zaten daha iyi bir ekipmanın var.', 'uyari'); return; }
    if (S.para < KOVA_BUYUK_FIYAT) { toast('Yetersiz bakiye.', 'uyari'); return; }
    paraEkle(-KOVA_BUYUK_FIYAT); S.kovaSeviye = 1;
    bildir('Büyük kova alındı: kapasite ' + kovaKapasite() + ' birim.', 'iyi');
  } else {
    if (S.kovaSeviye >= 2 || S.konteynerHazirGun) { toast('Konteyner zaten alındı.', 'uyari'); return; }
    if (S.para < KONTEYNER_FIYAT) { toast('Yetersiz bakiye.', 'uyari'); return; }
    paraEkle(-KONTEYNER_FIYAT); S.konteynerHazirGun = S.gun + KONTEYNER_KURULUM_GUN;
    bildir('Talaş konteyneri sipariş edildi. ' + KONTEYNER_KURULUM_GUN + ' gün sonra kurulacak.', 'iyi');
  }
  kaydet();
}

// Hurdacı anlaşması (Ofis)
function hurdaciDegistir() {
  S.hurdaci.aktif = !S.hurdaci.aktif;
  if (S.hurdaci.aktif) S.hurdaci.sonGel = S.gun;
  toast(S.hurdaci.aktif ? 'Hurdacıyla anlaştın: ' + HURDACI_GUN + ' günde bir gelecek.' : 'Hurdacı anlaşması bitti.', S.hurdaci.aktif ? 'iyi' : 'bilgi');
  kaydet();
}

// ---------------------------------------------------------------------
// Personel
// ---------------------------------------------------------------------
const tornaToplam = () => S.makineler.filter(m => makineDef(m).torna).length + S.yerler.filter(y => y.gelen && !y.gelen.ikinci && MAKINELER[y.gelen.tip].torna).length;
function adayUret() {
  let seviye = sec([1, 1, 2, 2, 3]);
  if (tzKotuAday() && sansli(0.5)) seviye = Math.max(1, seviye - 1);   // çok işten çıkarma: adaylar seni tercih etmiyor
  if (sansli(ikSeviyeEk())) seviye = Math.min(MAX_SEVIYE, seviye + 1);   // İK: daha kaliteli aday
  let maas = Math.round((SEVIYE_MAAS[seviye] + rastgeleTam(-400, 600)) * sehir().maasCarpan * (1 - ikEtki('maas')) / 100) * 100;   // İK: maaş pazarlığı
  if (S.sanayi && bolumVar('hassas') && sansli(UZMAN_ADAY_OLASILIK)) {   // 5 eksen operatörü: nadir ve pahalı
    maas = Math.round(maas * UZMAN_MAAS_CARPAN / 100) * 100;
    return { id: yeniId(), ad: sec(ISIMLER), gorev: UZMAN_GOREV, maas, seviye: Math.max(2, seviye), ozellik: sec(['usta', 'dakik', 'usta']) };
  }
  if (S.sanayi && tornaToplam() > 0 && sansli(tornaToplam() > S.personel.filter(p => p.gorev === TORNA_GOREV).length ? TORNA_ADAY_OLASILIK : 0.04)) {   // torna tezgâhı varsa torna operatörü adayları da çıkar
    maas = Math.round(maas * TORNA_MAAS_CARPAN / 100) * 100;
    return { id: yeniId(), ad: sec(ISIMLER), gorev: TORNA_GOREV, maas, seviye, ozellik: sec(Object.keys(OZELLIKLER)) };
  }
  if (S.sanayi && sansli(KALIPCI_ADAY_OLASILIK)) {          // Sanayi Sitesi'nde kalıpçı adayları çıkar
    maas = Math.round(maas * KALIPCI_MAAS_CARPAN / 100) * 100;
    return { id: yeniId(), ad: sec(ISIMLER), gorev: 'Kalıpçı', maas, seviye: Math.max(2, seviye), ozellik: sec(['usta', 'dakik', 'usta']) };
  }
  return { id: yeniId(), ad: sec(ISIMLER), gorev: 'Operatör', maas, seviye, ozellik: sec(Object.keys(OZELLIKLER)) };
}

function adaylariYenile() {
  S.adaylar = [];
  for (let i = 0; i < 3 + ikAdayEk(); i++) S.adaylar.push(adayUret());
  robotAdayEkle();
  S.adayGunu = S.gun;
}

function iseAl(adayId) {
  const a = S.adaylar.find(x => x.id === adayId);
  if (!a) return;
  S.adaylar = S.adaylar.filter(x => x.id !== adayId);
  S.personel.push(personelOlustur(a.ad, a.gorev, a.maas, a.seviye, a.ozellik, rastgeleTam(35, 65)));
  bildir(a.ad + ' işe alındı. Maaşı ' + tl(a.maas) + '.', 'iyi');
  kaydet();
}

// ---------------------------------------------------------------------
// Mağaza
// ---------------------------------------------------------------------
// Köprülü tezgâh 2 makine yeri kaplar (yeni alımda). 2. yer: gelen.ikinci (yolda) ya da aynı makineId (kurulu); eski kayıtlarda tek yerde kalabilir.
const KOPRU_YER = 2;
const yerGerek = d => (d && d.kopru) ? KOPRU_YER : 1;
const bosYerSayisi = () => S.yerler.filter(y => !y.makineId && !y.gelen).length;
const yerIkinci = y => !!((y.makineId && S.yerler.find(q => q.makineId === y.makineId) !== y) || (y.gelen && y.gelen.ikinci));
function makineSatinAl(tip, ikinciEl) {
  const d = MAKINELER[tip];
  if (d.sadece === 'sanayi' && !S.sanayi) { toast('Bu tezgâh sadece Sanayi Sitesi\'nde kurulur.', 'uyari'); return; }
  const fiyat = makineFiyat(d, ikinciEl);
  if (!yatirimYeter(fiyat)) { toast('Yetersiz bakiye. ' + tl(fiyat) + ' lazım.', 'uyari'); return; } if (maasAlimEngeli(fiyat, () => makineSatinAl(tip, ikinciEl))) return;
  const gerek = yerGerek(d), bosYerler = S.yerler.filter(y => !y.makineId && !y.gelen);
  const yer = bosYerler[0], yer2 = gerek > 1 ? bosYerler[1] : null;
  if (bosYerler.length < gerek) { toast(gerek > 1 ? d.ad + ' ' + gerek + ' makine yeri kaplar. Önce yer aç.' : 'Boş makine yeri yok. Önce yeni yer aç.', 'uyari'); return; }
  const engel = altyapiEngeli(d);
  if (engel) { toast(engel, 'uyari'); if (engel.indexOf('Kapasite yetmiyor') === 0) UI.modal = { tip: 'trafo' }; return; }
  yatirimOde(fiyat);
  yer.gelen = { tip, ikinciEl: !!ikinciEl, gun: S.gun + AYAR.teslimatGun };
  if (yer2) { yer.gelen.yer2 = yer2.id; yer2.gelen = { ikinci: true, tip, ikinciEl: !!ikinciEl, gun: yer.gelen.gun }; }
  ses('makine');
  bildir(d.ad + (ikinciEl ? ' (ikinci el)' : '') + ' sipariş edildi. ' + AYAR.teslimatGun + ' gün sonra gelecek.', 'iyi');
  kaydet();
}

function yerSatinAl() {
  if (S.yerler.length >= maxYer()) { toast('Atölyeye daha fazla makine sığmaz.', 'uyari'); return; }
  if (!yatirimYeter(AYAR.yerFiyati)) { toast('Yetersiz bakiye.', 'uyari'); return; }
  if (maasAlimEngeli(AYAR.yerFiyati, () => yerSatinAl())) return;
  yatirimOde(AYAR.yerFiyati);
  S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  bildir('Atölyeyi genişlettin: yeni makine yeri açıldı.', 'iyi');
  kaydet();
}

function ucSatinAl(tur, adet) {
  const u = UCLAR[tur], t = Math.round(satinAlmaFiyat(u.fiyat * adet) * (dikeyVar('bileme') ? 0.6 : 1));
  if (S.para < t) { toast('Yetersiz bakiye.', 'uyari'); return; }
  paraEkle(-t); S.stok[tur] += adet;
  toast(adet + ' adet ' + u.ad.toLowerCase() + ' alındı.', 'iyi');
  kaydet();
}

// ---------------------------------------------------------------------
// Yeni gün
// ---------------------------------------------------------------------
function yeniGun() {
  S.gun++; S.saat = AYAR.mesaiBas;
  ucGunSonu();
  S.patron.enerji = Math.min(100, S.patron.enerji + 45);
  S.gelir30 = S.gelir30 || []; S.gelir30.push(S.bugun.gelir || 0); if (S.gelir30.length > 90) S.gelir30.shift();   // gece vardiyası kazanç tahmini için son 30 gün geliri
  S.bugun = { gelir: 0, gider: 0 };
  if (typeof korumaGunluk === 'function') korumaGunluk();   // gider/kâr uyarısı

  moralGunluk();

  stajGunluk();
  sorumluGunluk();
  yonetimGunluk();
  projeGunluk();
  buyumeGunluk();
  dokumGunluk();
  ofisGunluk();
  kaliteGunluk();
  seriGunluk();
  siraGunluk();
  hediyeGunluk();
  tazminatGunluk();
  robotKadroGunluk();
  atGunluk();
  muzeGunluk();
  osbGunluk();
  if (S.raporlar && S.raporlar.length) raporGonder();

  personelOlaylari();

  zeminGunluk();

  if (S.yatirimBakiye > 0 && S.gun >= (S.yatirimBitis || 0)) yatirimBakiyeMahsup();
  // Çekler
  const vadesi = S.cekler.filter(c => c.vade <= S.gun);
  for (const c of vadesi) cekTahsil(c);
  S.cekler = S.cekler.filter(c => c.vade > S.gun);

  // Hacı Usta'nın borcu vadesi gelince geri ödenir
  for (const b of S.borclar.filter(x => x.tur === 'haci' && S.gun >= x.vade)) {
    // Maaş gününe denk gelip maaşı ödetmesin: ödeme sonrası kasa maaş+kira'ya yetmeyecekse Hacı Usta 10 gün bekler (en çok 3 kez)
    if (((S.gun - 1) % AYAR.odemeDongusu === 0 || maasaKalan() <= 5) && (b.ertelendi || 0) < 3 && S.para - b.tutar < odenecekToplam() - taksitToplami()) {
      b.vade = S.gun + 10; b.ertelendi = (b.ertelendi || 0) + 1;
      bildir("Hacı Usta borcunu bu ay istemedi: 'Önce maaşları öde, acelem yok.' (10 gün sonra tekrar)", 'bilgi');
      continue;
    }
    paraEkle(-b.tutar);
    bildir("Hacı Usta'nın borcu ödendi: " + tl(b.tutar) + '. Hakkını helal et dedi.', 'bilgi');
    S.borclar = S.borclar.filter(x => x.id !== b.id);
  }

  // Maaş, kira ve kredi taksiti (her ayın 1'i)
  if ((S.gun - 1) % AYAR.odemeDongusu === 0 && S.gun > 1) {
    const maas = S.personel.reduce((t, p) => t + maasEf(p), 0) + ekMaas();
    const mesai = S.personel.reduce((t, p) => t + biriken(p), 0);
    const tesvik = sanayiTesvik();
    const gerekliBrut = maas + mesai + kira() - tesvik;
    const gerekli = gerekliBrut - muhasebeTasarruf(gerekliBrut);   // muhasebe: vergi/ceza kaybı azalır
    haciErkenOdeme(gerekli);                             // ilk 180 gün: kasa yetmezse Hacı Usta
    nakitMaasKurtar(gerekli);                            // 180. günden sonra: çek, kredi, yatırım erteleme, acil makine satışı
    const yetmedi = S.para < gerekli;                    // kasa karşılayamadı mı?
    paraEkle(-gerekli);
    S.personel.forEach(p => { p.mesaiUcret = 0; });
    const taksit = krediOde();
    nakitOdenen(gerekli + taksit);
    ofisAyKapat();
    if (tesvik) { S.sanayi.tesvikSay = (S.sanayi.tesvikSay || 0) + 1; bildir('Yeni yer teşviki: kiradan ' + tl(tesvik) + ' indirim yapıldı.', 'iyi', { sev: 0, popup: false }); }
    ses('maas');
    bildir('Maaş günü: maaşlar ' + tl(maas) + (mesai ? ', mesai ' + tl(mesai) : '') + ', kira ' + tl(kira() - tesvik) + (taksit ? ', kredi taksiti ' + tl(taksit) : '') + ' ödendi.', 'bilgi');
    zamTopluGun();
    S.maasOdenemedi = yetmedi ? S.maasOdenemedi + 1 : 0;
    if (S.maasOdenemedi >= ISLAS_ARDISIK_MAAS) { iflasEt(); kaydet(); return; }
    if (yetmedi) bildir('Maaşı kasadan karşılayamadın! Bir sonraki maaş gününde de yetmezse atölye kapanır.', 'kotu', { onemli: true });
  }
  if (S.para < 0) { if (!S.eksiUyarildi) { S.eksiUyarildi = true; bildir('Dikkat! Kasa eksiye düştü: ' + tl(S.para), 'kotu', { onemli: true }); } }
  else S.eksiUyarildi = false;
  for (const m of S.makineler) {                         // bakım zamanı yaklaşıyor
    if (S.gun >= m.kurulumGunu && bakimKalan(m) === 2) bildir(m.ad + ': bakım zamanı yaklaşıyor (2 gün).', 'uyari');
  }

  // Erken uyarı: maaşa 5 gün kala kasa yetmiyorsa babanın defteri uyarır
  if (maasaKalan() === MAAS_UYARI_GUN && maasYetmiyor()) {
    // (Hacı Usta ve taksit ertelemesi teklifleri maaşa 1 gün kala: erkenKorumaGunluk)
    delete S.defter.gorulen.maasuyari;
    bildir("Babanın defteri: Maaşa para yetmeyecek, peşin iş al ya da çek kırdır.", 'kotu', { onemli: true });
  }

  if (maasaKalan() === 1) erkenKorumaGunluk();
  makineTeslimGunluk();
  maasEmniyetGunluk();

  gecikmeKontrol();
  daginikTeklifKacir();
  teklifleriYenile(false);
  if (S.gun - S.adayGunu >= AYAR.adayYenilemeGun) adaylariYenile();

  // Babadan yeni hatıra notu
  const acik = DEFTER_NOTLARI.filter(n => n.gun <= S.gun).length;
  if (acik > S.defter.notSayisi) {
    S.defter.notSayisi = acik;
    bildir("Babanın defterine yeni bir not düştü. CAM masasına bak.", 'bilgi', false);
  }
  eksiKontrol();
  kaydet();
}

// ---- yeniGun parçaları (şubeler de kullanır) ----
// Moral, istifa ve rakip teklifi
// Çevrimdışıyken (oyuncu yokken) personel koruması: moral düşüşü ve istifa ihtimali yarıya iner; müdürsüz şubede en çok 1 istifa
const offYarim = () => CEVRIMDISI.aktif ? 0.5 : 1;
const subeMudursuz = () => !!(S.subeler && SUBE_CUR !== 'ana' && !S.sorumlu);
function offIstifaIzin() {
  if (!CEVRIMDISI.aktif || !subeMudursuz()) return true;
  const r = CEVRIMDISI.rapor; return !((r.istifaSube && r.istifaSube[SUBE_CUR]) >= 1);
}
function offIstifaYaz(p, neden) {
  if (!CEVRIMDISI.aktif) return;
  const r = CEVRIMDISI.rapor; r.istifaSube = r.istifaSube || {}; r.istifalar = r.istifalar || [];
  r.istifaSube[SUBE_CUR] = (r.istifaSube[SUBE_CUR] || 0) + 1;
  r.istifalar.push({ ad: p.ad, sube: S.subeler ? subeAd(SUBE_CUR) : '', neden: neden + (subeMudursuz() ? ', müdür yok' : '') });
}
function istifaNeden(p) {
  if (geceCalisan(p) && S.makineler.some(m => m.geceOperatorId === p.id) && S.gun - (p.vardiyaBas || 0) >= GECE_ROTASYON_GUN) return 'uzun gece vardiyası';
  if (kirlilik() > 0.4) return 'kirli atölye';
  if (p.ardisikMesai > MORAL_ASIRI_MESAI_GUN) return 'aşırı mesai';
  return 'moral düşük';
}
function moralGunluk() {
  // Moral: dünkü mesaiye göre güncelle
  for (const p of S.personel) {
    if (p.hamza) { p.moral = 100; continue; }
    const once = moralDurum(p).ad;
    if (p.mesaiBugun) { p.ardisikMesai = (p.ardisikMesai || 0) + 1; p.mesaisizGun = 0; }
    else { p.ardisikMesai = 0; p.mesaisizGun = (p.mesaisizGun || 0) + 1; }
    let mo = moralDeger(p); const mo0 = mo;
    const geceYorgun = geceCalisan(p) && S.makineler.some(m => m.geceOperatorId === p.id) && S.gun - (p.vardiyaBas || 0) >= GECE_ROTASYON_GUN;   // haftadan uzun süredir aynı gece vardiyasında
    if (geceYorgun) mo -= GECE_MORAL_DUSUS * (p.ozellik === 'tembel' ? 1.3 : 1);
    if (p.hsBugun) { mo -= HS_MORAL_DUSUS * (p.ozellik === 'tembel' ? 1.3 : 1); p.hsBugun = false; }   // hafta sonu mesaisi
    if (p.ardisikMesai > MORAL_ASIRI_MESAI_GUN) mo -= MORAL_DUSUS * (p.ozellik === 'tembel' ? 1.3 : 1);
    else if (!geceYorgun && p.mesaisizGun >= MORAL_TOPARLANMA_GUN) mo += MORAL_TOPARLANMA * (1 - kirlilik());   // kirli ortamda moral zor toparlanır
    mo -= KIRLI_MORAL_DUSUS * kirlilik();                                                     // kirli zemin moral bozar
    if (mo < 100) mo += osbMoral();
    if (mo < 100 && typeof muzeMoral === 'function') mo += muzeMoral();                     // müze köşesi: kalıcı küçük moral
    if (CEVRIMDISI.aktif && mo < mo0) mo = mo0 + (mo - mo0) * offYarim();   // yokken moral düşüşü yarıya iner
    p.moral = sinirla(mo, 0, 100);
    p.mesaiBugun = false;
    const sonra = moralDurum(p).ad;
    if (sonra !== once) bildir(p.ad + ' artık ' + sonra.toLowerCase() + (sonra === 'İyi' ? ' ve toparlandı.' : (kirlilik() > 0.4 ? '. Atölye çok kirli.' : geceYorgun ? '. Aylardır gece çalışıyor, vardiya değişimi lazım.' : '. Mesai çok uzadı.')), sonra === 'İyi' ? 'iyi' : 'uyari');
  }

  // Bıkkın çalışan başka firmaya geçebilir (sadakat yüksekse çok düşük ihtimal)
  for (const p of S.personel.slice()) {
    if (p.hamza) continue;
    if (moralDurum(p).ad === 'Bıkkın' && S.personel.length > 1 && sansli((1 - sadakatDeger(p) / 100) * SADAKAT_AYRILMA * ikIstifaCarpan() * offYarim()) && offIstifaIzin()) {
      offIstifaYaz(p, istifaNeden(p));
      S.personel = S.personel.filter(x => x.id !== p.id);
      for (const m of S.makineler) if (m.operatorId === p.id) m.operatorId = null;
      for (const st of S.stajyerler) if (st.ustaId === p.id) st.ustaId = null;
      bildir(p.ad + ' bıkıp başka firmaya geçti. Moral ve sadakat önemli.', 'kotu');
    }
  }

  // Sadakatı düşük çalışana rakip atölye teklif eder; moralli çalışanın sadakati yavaşça toparlanır
  for (const p of S.personel.slice()) {
    if (p.hamza) continue;
    const sd = sadakatDeger(p);
    if (sd < SADAKAT_RAKIP_ESIK && S.personel.length > 1 && sansli((SADAKAT_RAKIP_ESIK - sd) / SADAKAT_RAKIP_ESIK * SADAKAT_RAKIP_OLASILIK * ikIstifaCarpan() * offYarim()) && offIstifaIzin()) {
      offIstifaYaz(p, 'sadakat düşük, rakip teklifi');
      S.personel = S.personel.filter(x => x.id !== p.id);
      for (const m of S.makineler) if (m.operatorId === p.id) m.operatorId = null;
      for (const st of S.stajyerler) if (st.ustaId === p.id) st.ustaId = null;
      S.olaylar = S.olaylar.filter(o => !(o.tip === 'zam' && o.id === p.id)); zamListe().splice(0, zamListe().length, ...zamListe().filter(z => z.id !== p.id));
      bildir('Rakip atölye ' + p.ad + "'e teklif yaptı, " + p.ad + ' ayrıldı. Sadakati düşüktü.', 'kotu');
    } else if (moralDeger(p) >= MORAL_IYI && sd < 90) p.sadakat = Math.min(90, sd + SADAKAT_TOPARLANMA);
  }
}
// Hasta / geç kalma / rapor / kurs bitişi
function personelOlaylari() {
  // Personel olayları (moral düştükçe geç kalma/hastalık artar)
  for (const p of S.personel) {
    if (p.kursBitis) {                                      // 5 eksen kursu
      if (S.gun < p.kursBitis) { p.durum = 'kurs'; continue; }
      if (p.kursTur === 'robot') { robotKursBitti(p); p.durum = 'ok'; continue; }
      p.kursBitis = 0; p.gorev = UZMAN_GOREV;
      bildir(p.ad + ' 5 eksen kursunu bitirdi: artık 5 eksen operatörü. Zam istiyor.', 'iyi');
      zamTalebi(p.id, true);
      kursSonrasiAta(p);
    }
    if (p.raporBitis && S.gun < p.raporBitis) { p.durum = 'rapor'; continue; }   // iş kazası raporu sürüyor
    p.raporBitis = 0;
    p.durum = 'ok';
    const oz = ozellikDef(p), mc = moralOlayCarpani(p);
    if (sansli(0.04 * oz.hasta * mc)) {
      p.durum = 'hasta';
      bildir(p.ad + ' hasta, bugün gelmeyecek.', 'uyari');
    } else if (sansli(0.08 * oz.gec * mc * osbServisCarpan())) {
      p.durum = 'gec'; p.gecSaat = AYAR.mesaiBas + 2;
      bildir(p.ad + ' servisi kaçırdı, 2 saat geç gelecek.', 'uyari');
    }
  }
}
// Kirli zemin aşınması, konteyner, hurdacı
function zeminGunluk() {
  // Kirli zemin makineleri biraz daha çabuk yıpratır
  for (const m of S.makineler) m.ekAsinma = (m.ekAsinma || 0) + KIRLI_BAKIM_HIZ * kirlilik();
  if (kirlilik() >= 0.5 && S.gun % 3 === 0) bildir('Zemin talaş içinde: moral, iş güvenliği ve makineler zarar görüyor. Temizle.', 'uyari');

  // Talaş konteyneri kurulumu
  if (S.konteynerHazirGun && S.gun >= S.konteynerHazirGun) {
    S.kovaSeviye = 2; S.konteynerHazirGun = 0;
    bildir('Talaş konteyneri kuruldu: kapasite ' + kovaKapasite() + ' birim.', 'iyi');
  }
  // Hurdacı anlaşması: haftalık ücret, kovayı boşaltıp hurdayı biraz düşük fiyata alır
  if (S.hurdaci.aktif && S.gun - S.hurdaci.sonGel >= HURDACI_GUN && S.kova >= 1 && briketHedef()) {
    const r = kovaBosalt(); paraEkle(-HURDACI_UCRET); S.hurdaci.sonGel = S.gun;
    bildir('Hurdacı geldi: ' + bosaltMetin(r) + ', ücret -' + tl(HURDACI_UCRET) + '.', 'bilgi');
  } else if (S.hurdaci.aktif && S.gun - S.hurdaci.sonGel >= HURDACI_GUN) {
    const gelir = Math.round(S.kova * AYAR.kovaKgFiyat * HURDACI_FIYAT_CARPANI);
    paraEkle(gelir - HURDACI_UCRET);
    S.kova = 0; S.hurdaci.sonGel = S.gun;
    bildir('Hurdacı geldi, kovayı boşalttı: +' + tl(gelir) + ', ücret -' + tl(HURDACI_UCRET) + '.', 'bilgi');
  }
}
// Makine teslimleri, servis, devreye alma
function makineTeslimGunluk() {
  // Teslimatlar ve devreye alma
  for (const y of S.yerler) {
    if (y.gelen && !y.gelen.ikinci && S.gun >= y.gelen.gun) {
      const y2 = y.gelen.yer2 ? S.yerler.find(q => q.id === y.gelen.yer2) : null;
      const kopyaMi = !!y.gelen.kopya, robotIste = !!y.gelen.robot;
      const m = y.gelen.tasi || makineOlustur(y.gelen.tip, y.id, y.gelen.ikinciEl);
      if (y.gelen.tasi) { m.yerId = y.id; m.operatorId = null; m.geceOperatorId = null; m.siparisId = null; }
      m.kurulumGunu = S.gun + (y.gelen.tasi ? 1 : AYAR.devreyeAlmaGun);
      S.makineler.push(m); y.makineId = m.id; y.gelen = null;
      if (y2) { y2.makineId = m.id; y2.gelen = null; }
      bildir(m.ad + ' teslim edildi ve kuruldu. 1 gün devreye alma sürecek.', 'iyi', kopyaMi ? { sev: 0, popup: false } : undefined);
      if (robotIste) robotKur(m.id, true); else if (kopyaMi) kopyaOperatorAta(m);
    }
  }
  if (typeof tamirGunluk === 'function') tamirGunluk();   // biten tamirler, karar süresi dolanlar, servis borçları
  for (const m of S.makineler) {                         // ucuz servis geldi mi?
    if (m.servisBitis && S.gun >= m.servisBitis) {
      m.servisBitis = 0;
      if (sansli(UCUZ_SERVIS_BASARISIZ)) bildir(kisaAd(m) + ': ucuz servis işi düzgün yapamadı, makine hâlâ arızalı.', 'kotu');
      else { m.arizaTur = null; m.arizaDetay = null; m.durSaat = 0; bildir(kisaAd(m) + ': ucuz servis arızayı giderdi.', 'iyi'); }
    }
  }
  for (const m of S.makineler) {
    if (m.kurulumGunu && S.gun === m.kurulumGunu) bildir(m.ad + ' devreye alındı, çalışmaya hazır.', 'iyi');
    if (m.durSaat > 0 && !m.tamir) m.durSaat = 0; // gece boyu servis biter (tamir günlerce sürer)
  }
}

// "Eve git, dinlen": günü bitirir, enerjiyi doldurur
function eveGit() {
  const g = S.gun;
  let guvenlik = 0;
  S.patron.evde = true;                    // patron evde: mesaiye kalmaz
  while (S.gun === g && guvenlik++ < 40) saatIlerlet();
  S.patron.evde = false;
  S.patron.enerji = 100;
  bildir('İyi bir uyku çektin. Enerjin tam, yeni gün başladı.', 'iyi');
  kaydet();
}

// ---------------------------------------------------------------------
// Akşam mesaisi
// ---------------------------------------------------------------------
function mesaiDegistir() {
  S.mesai.acik = !S.mesai.acik;
  if (!S.mesai.acik) S.mesai.patron = false;
  toast(S.mesai.acik ? 'Akşam mesaisi açıldı: ' + saatYaz(MESAI_BITIS) + '\'ye kadar.' : 'Akşam mesaisi kapandı.', S.mesai.acik ? 'iyi' : 'bilgi');
  kaydet();
}

function hsMesaiDegistir() {
  S.mesai.hsAcik = !S.mesai.hsAcik;
  toast(S.mesai.hsAcik ? 'Hafta sonu mesaisi açıldı: ücret ' + HS_UCRET_CARPANI + ' kat, moral düşer.' : 'Hafta sonu mesaisi kapandı.', S.mesai.hsAcik ? 'iyi' : 'bilgi');
  kaydet();
}

function patronMesaiDegistir() {
  if (!S.mesai.acik) { toast('Önce akşam mesaisini aç.', 'uyari'); return; }
  S.mesai.patron = !S.mesai.patron;
  toast(S.mesai.patron ? 'Patron da atölyede kalacak. Enerjin hızlı düşer.' : 'Patron akşam eve gidecek.', 'bilgi');
  kaydet();
}

// ---------------------------------------------------------------------
// Para sıkışıklığı: çek kırdırma, kredi, Hacı Usta, iflas
// ---------------------------------------------------------------------
const taksitToplami = () => S.borclar.filter(b => b.tur === 'kredi').reduce((t, b) => t + (b.ertele > 0 ? 0 : b.taksit), 0);
const odenecekToplam = () => S.personel.reduce((t, p) => t + maasEf(p) + biriken(p), 0) + ekMaas() + kira() + taksitToplami() + (typeof servisBorcuVadeli === 'function' ? servisBorcuVadeli() : 0);   // + maaş gününe kadar vadesi gelen servis borcu

// Maaş gününe kadar vadesi gelecek çekler dahil, kasa maaşı karşılamıyor mu?
function maasYetmiyor() {
  const odemeGunu = S.gun + maasaKalan();
  const gelecek = S.cekler.filter(c => c.vade <= odemeGunu).reduce((t, c) => t + c.tutar, 0);
  return S.para + gelecek < odenecekToplam();
}

// Çeki vadesinden önce bozdurma: vadeye kalan güne göre %10-15 kesinti
function cekKesintiOrani(c) {
  const kalan = Math.max(0, c.vade - S.gun);
  return Math.round(CEK_KESINTI.find(k => kalan <= k.gun).oran * cekKesintiCarpan() * 1000) / 1000;
}
function cekKirdir(id) {
  const c = S.cekler.find(x => x.id === id);
  if (!c) return;
  const oran = cekKesintiOrani(c);
  const net = Math.round(c.tutar * (1 - oran));
  if (S.ofis) S.ofis.ay.cekTasarruf += Math.round(c.tutar * (CEK_KESINTI.find(k => Math.max(0, c.vade - S.gun) <= k.gun).oran - oran));
  S.cekler = S.cekler.filter(x => x.id !== id);
  paraEkle(net);
  bildir('Çek bozdurdun: ' + c.musteri + ' ' + tl(c.tutar) + ' çekinden %' + +(oran * 100).toFixed(1) + ' kesintiyle ' + tl(net) + ' aldın.', 'bilgi');
  kaydet();
}

// Banka kredisi
function makineDegeri(m) {
  const d = makineDef(m), s = d.satin;
  const f = s ? ((m.ikinciEl && s.ikinciEl) ? s.ikinciEl.fiyat : (s.yeni ? s.yeni.fiyat : 0)) : 0;
  return Math.round((f || 20000) * MAKINE_DEGER_ORAN);
}
// Tüm tesislerin (ana + şubeler) verisi
const krediTesisleri = () => (S.subeler && S.subeler.liste.length > 1) ? S.subeler.liste.map(b => subeVeri(b)) : [S];
function dokumEkipmanDegeri(V) {
  let t = 0;
  if (V.dokum && V.dokum.ekipman) for (const id in V.dokum.ekipman) { const e = dokumEkipmanDef(id); if (e) t += e.ucret * V.dokum.ekipman[id] * MAKINE_DEGER_ORAN; }
  return t;
}
const krediBorcuAnapara = b => Math.round(b.tutar * b.kalanTaksit / (b.ay || Math.max(1, b.kalanTaksit))) + (b.geciken || 0);
const krediKullanilan = () => S.borclar.filter(b => b.tur === 'kredi').reduce((t, b) => t + krediBorcuAnapara(b), 0);
function krediVarlik() {
  let v = S.para + (S.yatirimBakiye || 0) + S.cekler.reduce((t, c) => t + c.tutar, 0);
  for (const V of krediTesisleri()) {
    for (const m of V.makineler) v += makineDegeri(m);
    for (const y of V.yerler) if (y.gelen && y.gelen.tip && MAKINELER[y.gelen.tip] && MAKINELER[y.gelen.tip].satin) { const s = MAKINELER[y.gelen.tip].satin; v += Math.round(((y.gelen.ikinciEl && s.ikinciEl ? s.ikinciEl.fiyat : (s.yeni ? s.yeni.fiyat : 0))) * MAKINE_DEGER_ORAN); }   // yoldaki makine de varlık
    v += dokumEkipmanDegeri(V);
  }
  return v;
}
const krediDigerBorc = () => S.borclar.filter(b => b.tur !== 'kredi').reduce((t, b) => t + b.tutar, 0);
const krediNetVarlik = () => krediVarlik() - krediKullanilan() - krediDigerBorc();
const krediBelgeSayisi = () => S.kalite ? Object.values(S.kalite.belge || {}).filter(b => b.durum === 'alindi').length : 0;
function krediLimitCarpan() { return 1 + (S.itibar >= 80 ? 0.2 : S.itibar >= 60 ? 0.1 : 0) + 0.05 * Math.min(3, krediBelgeSayisi()); }
function krediFaizOran(tur) {
  const itib = S.itibar >= 80 ? 0.85 : S.itibar >= 60 ? 0.93 : S.itibar < 30 ? 1.1 : 1;
  return KREDI_TURLERI[tur].faiz * krediFaizCarpan() * itib * (1 - 0.03 * Math.min(4, krediBelgeSayisi())) * (tur === 'yatirim' ? osbTesvikFaizCarpan() : 1);
}
const krediLimit = () => Math.max(0, Math.round(krediNetVarlik() * KREDI_LIMIT_ORAN * krediLimitCarpan() / 1000) * 1000);
const krediMusait = () => Math.max(0, krediLimit() - krediKullanilan());
const krediAdim = lim => lim < 200000 ? 5000 : lim < 1000000 ? 25000 : lim < 5000000 ? 100000 : 250000;
const krediTaksitHesap = (tur, tutar, ay) => Math.round(tutar * (1 + krediFaizOran(tur) * ay) / ay / 10) * 10;
function krediAl(tur, tutar, ay) {
  const T = KREDI_TURLERI[tur];
  if (!T || !T.vade.includes(ay)) return;
  tutar = Math.round(tutar / 1000) * 1000;
  if (tutar < KREDI_MIN) { toast('En az ' + tl(KREDI_MIN) + ' çekilir.', 'uyari'); return; }
  if (tutar > krediMusait()) { toast('Kredi limitini aşıyor. Müsait limit: ' + tl(krediMusait()), 'uyari'); return; }
  if (!krediNakitYeter(tutar, tur, ay)) { toast('Maaş gününe kadar nakit yetmeyecek: kasa + vadesi gelen çekler, maaş + kira + yeni taksiti karşılamıyor.', 'uyari'); return; }
  if (tutar > krediGucMax(tur, ay)) { toast('Geri ödeme gücü yetmiyor: toplam aylık taksit, aylık net kârın %' + Math.round(KREDI_TAKSIT_KAR_ORAN * 100) + "'sini geçemez (en çok " + tl(krediGucMax(tur, ay)) + ').', 'uyari'); return; }
  const taksit = krediTaksitHesap(tur, tutar, ay);
  if (tur === 'yatirim') { S.yatirimBakiye = (S.yatirimBakiye || 0) + tutar; S.yatirimBitis = S.gun + KREDI_YATIRIM_GUN; }
  else S.para += tutar;                                  // gelir sayılmaz
  S.borclar.push({ id: yeniId(), tur: 'kredi', alt: tur, ad: T.ad, tutar, ay, taksit, kalanTaksit: ay, gecikme: 0, geciken: 0 });
  bildir(T.ad + ' alındı: ' + tl(tutar) + '. ' + ay + ' ay boyunca aylık ' + tl(taksit) + ' taksit.' + (tur === 'yatirim' ? ' Makine/tesis alımında kullanılır.' : ''), 'iyi', { sev: 0 });
  kaydet();
}
function krediKapat(id) {
  const b = S.borclar.find(x => x.id === id && x.tur === 'kredi');
  if (!b) return;
  const tutar = b.taksit * Math.max(0, b.kalanTaksit) + (b.geciken || 0);
  if (S.para < tutar) { toast('Krediyi kapatmak için ' + tl(tutar) + ' lazım.', 'uyari'); return; }
  paraEkle(-tutar);
  S.borclar = S.borclar.filter(x => x.id !== id);
  bildir(b.ad + ' erken kapatıldı: ' + tl(tutar) + '.', 'iyi', { sev: 0 });
  kaydet();
}
// Kullanılmayan yatırım bakiyesi kasaya geçmez: yatırım kredisi borcundan düşülür (taksit küçülür)
function yatirimBakiyeMahsup() {
  let kalan = S.yatirimBakiye || 0, dusen = 0;
  for (const b of S.borclar.filter(x => x.tur === 'kredi' && x.alt === 'yatirim')) {
    if (kalan <= 0) break;
    const P = krediBorcuAnapara(b) - (b.geciken || 0);
    if (P <= 0) continue;
    const x = Math.min(P, kalan);
    if (x >= P) { S.borclar = S.borclar.filter(y => y !== b); }
    else { const oran = (P - x) / P; b.tutar = Math.round(b.tutar * oran); b.taksit = Math.round(b.taksit * oran / 10) * 10; }
    kalan -= x; dusen += x;
  }
  S.yatirimBakiye = kalan > 0 ? 0 : 0;                    // artan (borç kalmadıysa) kasaya
  if (kalan > 0) S.para += kalan;
  bildir('Kullanılmayan yatırım kredisi bakiyesi (' + tl(dusen + kalan) + ') ' + (dusen ? 'kredi borcundan düşüldü, taksitler küçüldü.' : 'kasaya geçti.'), 'bilgi', { sev: 0 });
}
// Yatırım kredisi bakiyesi önce makine/yer/ekipman alımında harcanır
const yatirimYeter = f => S.para + (S.yatirimBakiye || 0) >= f;
function yatirimOde(f) {
  const kul = Math.min(S.yatirimBakiye || 0, f);
  if (kul > 0) { S.yatirimBakiye -= kul; S.para += kul; }
  paraEkle(-f);
}
// Aylık taksit: kasa yetmezse gecikme faizi; 3 taksit ödenmezse banka makineye haciz koyar
function krediOde() {
  let odenen = 0;
  for (const b of S.borclar.filter(x => x.tur === 'kredi')) {
    if (b.ertele > 0) { b.ertele--; continue; }                // erken oyun: taksit ertelemesi
    const taksitVar = b.kalanTaksit > 0, borc = (taksitVar ? b.taksit : 0) + (b.geciken || 0);
    if (borc <= 0) continue;
    if (S.para >= borc) {
      paraEkle(-borc); odenen += borc; b.geciken = 0; b.gecikme = 0;
      if (taksitVar) b.kalanTaksit--;
    } else {
      if (taksitVar) b.kalanTaksit--;
      b.geciken = Math.round(((b.geciken || 0) + (taksitVar ? b.taksit : 0)) * (1 + KREDI_GECIKME_FAIZ));
      b.gecikme = (b.gecikme || 0) + 1;
      if (b.gecikme === 1 && (b.yapilandi || 0) < 2 && !S.olaylar.some(o => o.tip === 'kredirestruct' && o.kredi === b.id)) S.olaylar.push({ tip: 'kredirestruct', kredi: b.id });
      if (b.gecikme >= KREDI_HACIZ_TAKSIT) krediHaciz(b);
      else if (b.gecikme === KREDI_HACIZ_TAKSIT - 1 && !b.uyarildi) { b.uyarildi = true; S.olaylar.push({ tip: 'hacizuyari', kredi: b.id }); bildir(b.ad + ': haciz uyarısı! Bir taksit daha ödenmezse banka makineye haciz koyar.', 'kotu', { onemli: true }); }
      else bildir(b.ad + ' taksiti ödenemedi (' + b.gecikme + '/' + KREDI_HACIZ_TAKSIT + '): gecikme faiziyle ' + tl(b.geciken) + ' borç birikti. ' + (KREDI_HACIZ_TAKSIT - b.gecikme) + ' taksit daha ödenmezse banka makineye haciz koyar.', 'kotu', { onemli: true });
    }
  }
  S.borclar = S.borclar.filter(x => !(x.tur === 'kredi' && x.kalanTaksit <= 0 && !x.geciken));
  return odenen;
}
function krediHaciz(b) {
  const secilen = b.hacizMakine && S.makineler.find(m => m.id === b.hacizMakine && S.gun >= m.kurulumGunu);
  const aday = secilen || S.makineler.filter(m => S.gun >= m.kurulumGunu).sort((x, y) => makineDegeri(y) - makineDegeri(x))[0];
  b.gecikme = 0; b.hacizMakine = null; b.uyarildi = false;
  if (!aday) { bildir('Banka haciz koyacak makine bulamadı: borç ' + tl(b.geciken) + ' duruyor.', 'kotu', { onemli: true }); return; }
  const gelir = Math.round(makineDegeri(aday) * KREDI_HACIZ_DEGER / MAKINE_DEGER_ORAN * MAKINE_DEGER_ORAN / 100) * 100;
  const o = aday.siparisId ? aktifSiparis(aday.siparisId) : null;
  if (o) { o.makineId = null; o.programli = false; }
  for (const y of S.yerler) if (y.makineId === aday.id) y.makineId = null;
  S.makineler = S.makineler.filter(x => x !== aday);
  if (UI && UI.secili === aday.id) UI.secili = null;
  for (const sr of [S.sorumlu, S.sorumlu2, ...(S.camcilar || [])]) if (sr && sr.gorev && sr.gorev.makineId === aday.id) sr.gorev = null;
  let kalan = gelir;
  const gec = Math.min(b.geciken || 0, kalan); b.geciken = (b.geciken || 0) - gec; kalan -= gec;
  if (kalan > 0 && b.taksit) { const n = Math.min(b.kalanTaksit, Math.floor(kalan / b.taksit)); b.kalanTaksit -= n; kalan -= n * b.taksit; }
  if (kalan > 0) S.para += kalan;                         // artan para kasaya döner
  bildir('Banka haciz koydu: ' + aday.ad + ' ' + tl(gelir) + "'ye satıldı, " + b.ad + ' borcundan düşüldü.', 'kotu', { onemli: true });
}

// Kasa eksiye düşünce: ilk kez Hacı Usta, sonra günde bir uyarı penceresi
function eksiKontrol() {
  if (S.para >= 0 || S.iflas) return;
  if (!S.haci.verildi) {
    S.haci.verildi = true;                               // oyun boyunca sadece bir kez
    S.para += HACI_TUTAR;
    S.borclar.push({ id: yeniId(), tur: 'haci', ad: 'Hacı Usta (faizsiz)', tutar: HACI_TUTAR, vade: S.gun + HACI_GUN });
    S.olaylar.push({ tip: 'haci', vade: S.gun + HACI_GUN });
    bildir("Babanın eski dostu Hacı Usta uğradı: " + tl(HACI_TUTAR) + ' faizsiz borç verdi. ' + HACI_GUN + ' gün sonra geri ödeyeceksin.', 'iyi', false);
  } else if (S.eksiUyariGunu !== S.gun) {
    S.eksiUyariGunu = S.gun;
    S.olaylar.push({ tip: 'eksi' });
  }
}

function iflasEt() {
  S.iflas = { gun: S.gun, teslim: S.istat.teslim, parca: S.istat.parca, hurda: S.istat.hurda, gecikme: S.istat.gecikme, itibar: S.itibar, enYuksek: Math.round(S.istat.maxPara || 0), makine: S.makineler.length, personel: S.personel.length };
  S.hiz = 0;
  clearTimeout(zamanlayici);
  S.olaylar = [];
  bildir('Atölye kapandı. Üst üste ' + ISLAS_ARDISIK_MAAS + ' maaş günü ödeme yapılamadı.', 'kotu', { popup: false });
}

// ---------------------------------------------------------------------
// Ödüllü reklam: haklar, ödüller (reklamın kendisi js/ads.js içinde)
// ---------------------------------------------------------------------
function bugunTarih() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function reklamKontrol() {                               // gerçek takvim günü değişince haklar sıfırlanır
  if (!S.reklam || S.reklam.tarih !== bugunTarih()) S.reklam = { tarih: bugunTarih(), sayac: {} };
}
function reklamKalan(tip) { reklamKontrol(); return Math.max(0, REKLAM_LIMIT[tip] - (S.reklam.sayac[tip] || 0)) + ((S.hediye && S.hediye.reklamEk && S.hediye.reklamEk[tip]) || 0); }   // hediye ile gelen ek haklar günlük sınırın üstüne eklenir
// Atölye büyüdükçe (makine, personel) ödüller artar
const reklamOlcek = () => 1 + 0.5 * (S.makineler.length - 1) + 0.25 * (S.personel.length - 1);
const reklamPara = tip => Math.round((tip === 'acil' ? REKLAM_ACIL_PARA : REKLAM_PARA) * reklamOlcek() / 100) * 100;

// Reklam izlendi: hakkı düş, ödülü ver
function reklamOdulVer(tip, ekstra) {
  if (reklamKalan(tip) <= 0) return;
  if (Math.max(0, REKLAM_LIMIT[tip] - (S.reklam.sayac[tip] || 0)) > 0) S.reklam.sayac[tip] = (S.reklam.sayac[tip] || 0) + 1; else if (S.hediye && S.hediye.reklamEk && S.hediye.reklamEk[tip] > 0) S.hediye.reklamEk[tip]--;   // önce günlük hak, bitince hediye hakkı
  if (tip === 'uc') { S.stok.ucuz++; bildir('Reklam ödülü: 1 bedava ucuz freze ucu.', 'iyi'); }
  else if (tip === 'cift') { paraEkle(ekstra); bildir('Reklam ödülü: ödeme 2 katına çıktı, ekstra ' + tl(ekstra) + '.', 'iyi'); }
  else { const t = reklamPara(tip); paraEkle(t); bildir('Reklam ödülü: ' + tl(t) + ' kasaya girdi.', 'iyi'); }
  kaydet();
}

// ---------------------------------------------------------------------
// Takvim ve stajyerler
// ---------------------------------------------------------------------
const ayIndex = () => (TAKVIM_BASLANGIC_AY + Math.floor((S.gun - 1) / 30)) % 12;
const ayAdi = () => AYLAR[ayIndex()];
const yazMi = () => YAZ_AYLARI.includes(ayIndex());
const sadakatDeger = p => p.sadakat === undefined ? 60 : p.sadakat;
const sadakatAd = p => { const v = sadakatDeger(p); return v >= 75 ? 'Yüksek' : v >= 45 ? 'Orta' : 'Düşük'; };

const stajyerMaasBrut = () => (S.stajyerler || []).reduce((t, s) => t + s.maas, 0);
const stajDestegi = () => (S.okul && S.okul.protokol && !(typeof subedeMi === 'function' && subedeMi())) ? Math.round(stajyerMaasBrut() * STAJ_DESTEK) : 0;   // okul protokolü: devlet desteği
const stajyerMaas = () => stajyerMaasBrut() - stajDestegi();
const stajOkulda = st => st.tur === 'lise' && ((S.gun - 1) % STAJ_HAFTA) >= (STAJ_HAFTA - STAJ_OKUL_GUN);   // haftada 2 gün okul
const stajIsbasi = st => !st.mezun && !stajOkulda(st) && S.saat >= AYAR.mesaiBas && S.saat < AYAR.mesaiBit;
const stajSeviye = st => { let s = 1; while (s < 4 && st.xp >= SEVIYE_XP[s + 1]) s++; return s; };
const stajOz = st => STAJYER_OZELLIKLERI[st.ozellik];
const stajKalanGun = st => Math.max(0, st.bitis - S.gun);

// Üniversite stajyeri atölyedeyse CAM yazma süresi kısalır
const camCarpani = () => S.stajyerler.some(st => st.tur === 'universite' && stajIsbasi(st)) ? STAJ_UNI_CAM : 1;

// Makinenin operatörüne bağlı stajyer etkileri: malzeme görevi hızlandırır, usta yanında ustayı yavaşlatır
function stajyerYardimOrani() {   // işbaşındaki stajyerlerin yardımcı işleri: stajyer başına +%3, en fazla +%15
  let y = 0;
  for (const st of S.stajyerler) if (stajIsbasi(st) && st.gorev !== 'cam') y += STAJ_YARDIM * stajOz(st).etki * (st.gorev === 'usta' ? STAJ_USTA_YARDIM : 1);   // usta yanındakiler yarım yardım eder
  const h = hamzaKadroda() ? HAMZA_YARDIM : 1;   // Hamza yardımcı işleri verimli organize eder
  return Math.min(STAJ_YARDIM_MAX * h, y * h);
}
function stajyerHizCarpani(m) {
  let c = 1;
  for (const st of S.stajyerler) {
    if (!stajIsbasi(st)) continue;
    if (st.gorev === 'usta' && st.ustaId && st.ustaId === m.operatorId && S.gun - st.baslangic < STAJ_USTA_GUN) c *= STAJ_USTA_YAVASLAMA;   // yalnızca ilk 2 ay
  }
  { const o = m.siparisId ? aktifSiparis(m.siparisId) : null; if (o && o.sav) return 1; }   // savunma işinde stajyer çalışamaz
  return c * (1 + stajyerYardimOrani());
}

// Meslek lisesi iş birliği protokolü: okul itibarı arttıkça hevesli/meraklı aday çıkma şansı yükselir
const okul = () => S.okul || (S.okul = { protokol: false, itibar: 0 });
const okulGider = () => (!subedeMi() && okul().protokol) ? OKUL_AYLIK : 0;
function stajKontenjanDetay() {
  const n = S.makineler.length, p = !!okul().protokol, h = hamzaKadroda();
  const oran = p ? STAJ_MAKINE_ORAN_PROTOKOL : STAJ_MAKINE_ORAN, bolum = Math.floor(n / oran);
  const taban = p ? Math.max(bolum, STAJ_PROTOKOL_MIN) : Math.max(bolum, 1);
  return { n, oran, bolum, taban, p, h, toplam: taban + (h ? STAJ_HAMZA_EK : 0) };
}
const stajKontenjan = () => stajKontenjanDetay().toplam;
function stajKontenjanYazi() {
  const d = stajKontenjanDetay();
  return d.n + ' makine / ' + d.oran + ' = ' + d.bolum + (d.p ? ', protokol en az ' + STAJ_PROTOKOL_MIN : ', en az 1') + (d.h ? ', Hamza +' + STAJ_HAMZA_EK : '') + ' → ' + d.toplam;
}
const stajSay = () => S.stajyerler.filter(s => !s.mezun).length;
const stajMudurYonetir = () => !!(fabrikaMuduru() && S.pYetki.acik);
function stajOzellikSec() {
  const o = okul();
  const iyiSans = (o.protokol ? OKUL_IYI_TABAN + OKUL_IYI_ITIBAR * o.itibar / 100 : 0) + (hamzaKadroda() ? HAMZA_IYI_ARTI : 0);
  if (iyiSans > 0 && sansli(iyiSans)) return sec(['hevesli', 'merakli']);
  return sec(Object.keys(STAJYER_OZELLIKLERI));
}
function okulProtokol() {
  const o = okul();
  if (o.protokol) { o.protokol = false; bildir('Meslek lisesi iş birliği protokolü sona erdi. Okul itibarın korunur (%' + Math.round(o.itibar) + ').', 'bilgi'); kaydet(); return; }
  if (S.para < OKUL_KURULUM) { toast('Protokol için ' + tl(OKUL_KURULUM) + ' gerekli.', 'uyari'); return; }
  paraEkle(-OKUL_KURULUM); o.protokol = true;
  hamzaKontrol();
  stajAdaylariYenile(true);
  bildir('Meslek lisesiyle iş birliği protokolü imzalandı. Her dönem daha fazla aday gelir; aylık destek ' + tl(OKUL_AYLIK) + '.', 'iyi');
  kaydet();
}

function stajAdayUret(tur) {
  const ozellik = sec(Object.keys(STAJYER_OZELLIKLERI));
  const taban = SEVIYE_MAAS[1] * sehir().maasCarpan;
  const maas = Math.round(taban * (tur === 'lise' ? STAJ_UCRET_LISE : STAJ_UCRET_UNI) / 100) * 100;
  return { id: yeniId(), ad: sec(ISIMLER), tur, bolum: STAJ_BOLUM[tur], ozellik: tur === 'lise' ? stajOzellikSec() : ozellik, maas };
}

function stajAdaylariYenile(zorla) {
  if (zorla || S.gun - S.stajAdayGunu >= STAJ_ADAY_YENILE_GUN) {
    S.stajAdaylari = S.stajAdaylari.filter(a => a.tur === 'universite');
    const adet = okul().protokol ? OKUL_ADAY_TABAN + Math.floor(okul().itibar / 40) : rastgeleTam(1, 2);
    for (let i = adet; i > 0; i--) S.stajAdaylari.push(stajAdayUret('lise'));
    S.stajAdayGunu = S.gun;
  }
  if (!yazMi()) S.stajAdaylari = S.stajAdaylari.filter(a => a.tur !== 'universite');
  else if (!S.stajAdaylari.some(a => a.tur === 'universite') && !S.stajyerler.some(s => s.tur === 'universite') && sansli(STAJ_UNI_OLASILIK)) {
    S.stajAdaylari.push(stajAdayUret('universite'));
    bildir('Yaz stajı için bir makine mühendisliği öğrencisi başvurdu. Personel ekranına bak.', 'bilgi');
  }
}

function stajAl(id) {
  const a = S.stajAdaylari.find(x => x.id === id);
  if (!a) return;
  if (stajSay() >= stajKontenjan()) { toast('Stajyer kontenjanı dolu (' + stajKontenjan() + '). ' + stajKontenjanYazi() + '.', 'uyari'); return; }
  S.stajAdaylari = S.stajAdaylari.filter(x => x.id !== id);
  S.stajyerler.push({
    id: a.id, ad: a.ad, tur: a.tur, bolum: a.bolum, ozellik: a.ozellik, maas: a.maas,
    baslangic: S.gun, bitis: S.gun + (a.tur === 'lise' ? STAJ_SURE_LISE : rastgeleTam(STAJ_SURE_UNI[0], STAJ_SURE_UNI[1])),
    xp: 0, gorev: a.tur === 'lise' ? 'temizlik' : 'cam', ustaId: null, mezun: false
  });
  bildir('Stajyer ' + a.ad + ' başladı (' + (a.tur === 'lise' ? '6 ay' : 'yaz stajı') + '). Aylık ' + tl(a.maas) + '.', 'iyi');
  hamzaKontrol();
  kaydet();
}

function stajGorev(id, gorev, ustaId) {
  const st = S.stajyerler.find(x => x.id === id);
  if (!st || st.tur !== 'lise' || !STAJ_GOREVLERI[gorev]) return;
  st.gorev = gorev;
  st.ustaId = gorev === 'usta' ? (ustaId || null) : null;
  if (gorev === 'usta' && !st.ustaId) { st.gorev = 'temizlik'; toast('Usta olarak bir operatör seç.', 'uyari'); }
  kaydet();
}

function stajSonlandir(id) {
  const st = S.stajyerler.find(x => x.id === id);
  if (!st) return;
  S.stajyerler = S.stajyerler.filter(x => x.id !== id);
  S.olaylar = S.olaylar.filter(o => !(o.tip === 'mezun' && o.id === id));
  bildir(st.ad + ' stajı bıraktı.', 'bilgi');
  kaydet();
}

// Her çalışma saatinde stajyerlerin görevi ve acemilikleri
function stajyerSaat() {
  for (const st of S.stajyerler) {
    if (!stajIsbasi(st)) continue;
    const oz = stajOz(st);
    // tecrübe: saat başına (gün başına ~10 saat)
    const usta = st.gorev === 'usta' && st.ustaId && personelBul(st.ustaId);
    st.xp += (usta ? STAJ_XP_USTA : STAJ_XP_NORMAL) * oz.ogren * hamzaXpCarpani();
    if (st.gorev === 'temizlik') {
      S.yer = Math.max(0, (S.yer || 0) - STAJ_TEMIZLIK_HIZ * oz.etki);
      if (S.kova >= STAJ_KOVA_ESIK * kovaKapasite()) {                    // kovayı boşaltıp hurdacıya satar
        const kazanc = Math.round(S.kova * AYAR.kovaKgFiyat);
        paraEkle(kazanc); S.kova = 0;
        bildir('Stajyer ' + st.ad + ' kovayı boşalttı: ' + tl(kazanc) + ' hurda geliri.', 'iyi', false);
      }
    }
    if (st.tur === 'lise' && sansli(STAJ_ACEMILIK * oz.hata * hamzaHataCarpani())) stajAcemilik(st);
  }
}

// Acemilik: yanlış malzeme (makine 1 saat durur), parça düşürme (hurda), nadiren uç kırma
function stajAcemilik(st) {
  const calisan = S.makineler.filter(m => makineDurum(m).k === 'calisiyor');
  const doldur = (metin, o) => {
    const digerleri = Object.values(MATERYALLER).map(x => x.ad.toLowerCase());
    const dogru = o ? MATERYALLER[o.malzeme].ad.toLowerCase() : 'çelik';
    const yanlis = sec(digerleri.filter(x => x !== dogru));
    return metin.replace('{ad}', st.ad).replace('{dogru}', dogru).replace('{yanlis}', yanlis);
  };
  if (!calisan.length) { bildir(doldur(sec(STAJ_MESAJLARI.bos)), 'bilgi'); return; }
  const m = sec(calisan), o = aktifSiparis(m.siparisId);
  const r = Math.random() * 100;
  if (r < 55) {                                          // yanlış malzeme
    m.durSaat = 1; m.durSebep = 'Yanlış malzeme';
    bildir(doldur(sec(STAJ_MESAJLARI.malzeme), o) + ' (' + m.ad + ' 1 saat bekledi)', 'uyari', 0);
  } else if (r < 93) {                                   // parça düştü
    if (o && o.projeId) {                                // dev kalıp düşmez: sadece zaman kaybı
      m.durSaat = 4; m.durSebep = 'Kalıp yeniden hizalanıyor';
      bildir(st.ad + ' kalıbı yanlış bağladı, ' + m.ad + ' 4 saat bekledi.', 'uyari', 0);
    } else if (o.iyi > 0) {
      o.iyi--; o.hurda++; S.istat.hurda++; paraEkle(-o.mat); kaliteCezasi(o); talasEkle(KOVA_HURDA_PARCA);
      bildir(doldur(sec(STAJ_MESAJLARI.dusme), o), 'uyari', 0);
    } else bildir(doldur(sec(STAJ_MESAJLARI.bos), o), 'bilgi');
  } else {                                               // nadiren uç kırdı
    m.arizaTur = 'uc'; m.ucOmru = 0; m.ilerleme = 0;
    bildir(doldur(sec(STAJ_MESAJLARI.uc), o) + ' (' + m.ad + ' durdu)', 'kotu', 0);
  }
}

// Yeni gün: stajı biten stajyerler, aday yenileme
function stajGunluk() {
  for (const st of S.stajyerler.slice()) {
    if (S.gun < st.bitis || st.mezun) continue;
    if (st.tur === 'lise') {
      st.mezun = true; st.gorev = null;
      S.olaylar.push({ tip: 'mezun', id: st.id });
      hamzaMezunMesaj(st);
      fmMezun(st);
    } else {
      S.stajyerler = S.stajyerler.filter(x => x.id !== st.id);
      bildir(st.ad + ' yaz stajını tamamladı, teşekkür edip okula döndü.', 'bilgi');
    }
  }
  if (okul().protokol) okul().itibar = Math.min(100, okul().itibar + OKUL_ITIBAR_GUN * hamzaItibarCarpani());
  stajAdaylariYenile(false);
  fmStajYonet();
  hamzaGunluk();
  savunmaGunluk();
  dikeyGunluk();
  harcGunluk();
  zorlukGunluk();
  progKutupTemizle();
  camGunluk();
  nakitGunluk();
}

// ---- Fabrika müdürü (personel yetkisi açıksa): stajyer alımı, görev dağılımı, mezun kararı ----
// Hamza Usta kadrodaysa mezunlar bir seviye yüksek başlar
const stajMezunSeviye = st => Math.min(MAX_SEVIYE, stajSeviye(st) + (hamzaKadroda() ? 1 : 0));
function stajMezunMaas(st) { return Math.round(SEVIYE_MAAS[stajMezunSeviye(st)] * sehir().maasCarpan * STAJ_MEZUN_INDIRIM / 100) * 100; }
function fmMezun(st) {
  const fmu = fabrikaMuduru(); if (!fmu) return false;
  const kim = kararVerici('gunduz'); if (!kim) return false;
  const mm = stajMezunMaas(st);
  if (!S.pYetki.acik) { kararLog(kim, kim.unvan + ' ' + kim.ad + ' öneriyor: ' + st.ad + ' mezun oldu, önce yedek operatör olarak (' + tl(mm) + '/ay) alın. Karar sende.', 'bilgi'); return false; }
  yetkiButceKalan();
  if ((S.pYetki.max && kadroToplamMevcut() >= yetkiMax()) || mm > yetkiButceKalan()) { kararLog(kim, kim.unvan + ' ' + kim.ad + ': ' + st.ad + " mezun oldu, yedek operatör olarak almak istiyorum ama kadro/bütçe sınırı dolu. Karar sende.", 'bilgi'); return false; }
  S.olaylar = S.olaylar.filter(o => !(o.tip === 'mezun' && o.id === st.id));
  S.pYetki.harcanan += mm;
  mezunKarar(st.id, true);
  kararLog(kim, kim.unvan + ' ' + kim.ad + ', mezun ' + st.ad + "'i yedek operatör olarak işe aldı (" + tl(mm) + '/ay).', 'iyi');
  return true;
}
function fmStajYonet() {
  const mudur = stajMudurYonetir(), hamza = hamzaKadroda();
  if (!mudur && !hamza) return;
  const kim = mudur ? kararVerici('gunduz') : null;
  if (mudur && !kim) return;
  const temizOran = n => Math.max(1, Math.ceil(n * 0.4));          // stajyerlerin ~%40'ı temizlik/talaş
  const gerekTemiz = temizOran(stajKontenjan());
  const puan = a => { const o = STAJYER_OZELLIKLERI[a.ozellik]; return o.ogren * 2 - o.hata + o.etki; };
  // alım: boş kontenjanı doldur (kötü özellikli yalnızca temizlik kadrosu için)
  let alinan = 0;
  while (mudur && stajSay() < stajKontenjan()) {
    yetkiButceKalan();
    if (typeof giderRiskli === 'function' && S.stajAdaylari.length && giderRiskli(giderDurumu(S.stajAdaylari[0].maas))) break;   // gider riskliyse müdür stajyer almaz
    const a = S.stajAdaylari.filter(x => x.maas <= yetkiButceKalan() && (stajSay() < gerekTemiz || !['dalgin', 'tembel'].includes(x.ozellik))).sort((p, q) => puan(q) - puan(p))[0];
    if (!a) break;
    S.pYetki.harcanan += a.maas; stajAl(a.id); alinan++;
  }
  if (alinan && kim) kararLog(kim, kim.unvan + ' ' + kim.ad + ' ' + alinan + ' stajyer aldı (kontenjan ' + stajSay() + '/' + stajKontenjan() + ').', 'bilgi');
  // görev: en zayıflar temizlik/talaş, hevesli ve meraklılar usta yanına, kalanlar malzeme
  const L = S.stajyerler.filter(s => s.tur === 'lise' && !s.mezun);
  if (!L.length) return;
  const temizN = Math.min(L.length, temizOran(L.length));
  const sirali = L.slice().sort((a, b) => stajOz(b).ogren * 2 - stajOz(b).hata - (stajOz(a).ogren * 2 - stajOz(a).hata) || b.xp - a.xp);
  const ustalar = S.personel.filter(p => S.makineler.some(m => m.operatorId === p.id)).sort((a, b) => b.seviye - a.seviye);
  let degisen = 0;
  sirali.forEach((st, i) => {
    let g = 'temizlik', usta = null;
    if (i < sirali.length - temizN) {
      if (['hevesli', 'merakli'].includes(st.ozellik)) {
        usta = ustalar[0] || null;
        g = usta ? 'usta' : 'malzeme';
      } else g = 'malzeme';
    }
    if (g === 'usta') { const k = ustalar.indexOf(usta); ustalar.splice(k, 1); }
    const uid = usta ? usta.id : null;
    if (st.gorev !== g || (st.ustaId || null) !== uid) { st.gorev = g; st.ustaId = uid; degisen++; }
  });
  if (degisen) {
    const ozet = ' stajyer görevlerini dağıttı (' + temizN + ' temizlik/talaş, ' + L.filter(s => s.gorev === 'usta').length + ' usta yanında, ' + L.filter(s => s.gorev === 'malzeme').length + ' malzeme).';
    if (hamza) hamzaLog('Hamza Usta:' + ozet); else kararLog(kim, kim.unvan + ' ' + kim.ad + ozet, 'bilgi');
  }
}

// Mezuniyet kararı: işe al (tecrübesiyle operatör, yüksek sadakat) ya da uğurla
function mezunKarar(id, ise) {
  const st = S.stajyerler.find(x => x.id === id);
  if (!st) return;
  S.stajyerler = S.stajyerler.filter(x => x.id !== id);
  if (!ise) { bildir(st.ad + ' mezun oldu, başka işe girdi. Hakkını helal etti.', 'bilgi'); kaydet(); return; }
  const seviye = stajMezunSeviye(st);
  const maas = stajMezunMaas(st);
  const p = personelOlustur(st.ad, 'Operatör', maas, seviye, stajOz(st).personel, SADAKAT_MEZUN);
  p.xp = Math.max(Math.floor(st.xp), SEVIYE_XP[seviye]);          // staj tecrübesi korunur
  S.personel.push(p);
  S.istat.mezun = (S.istat.mezun || 0) + 1;
  okul().itibar = Math.min(100, okul().itibar + OKUL_ITIBAR_MEZUN * hamzaItibarCarpani());
  bildir(st.ad + ' operatör olarak işe alındı (Seviye ' + seviye + ', ' + tl(maas) + '/ay). Sadakati yüksek.', 'iyi');
  kaydet();
}

// ---------------------------------------------------------------------
// Zam talebi: seviye atlayan çalışan zam ister
// ---------------------------------------------------------------------
// Zam talepleri tek tek pencere açmaz: ayda bir (maaş gününde) "Bu ayın zam talepleri" ekranında toplu karar verilir.
// Yetkili bir sorumlu/müdür varsa bütçesi içinde kendisi "biraz zam" verir; kalanlar toplu ekrana düşer.
const zamListe = () => S.zamBekle || (S.zamBekle = []);
function zamTalebi(id, kurs) {
  const L = zamListe(), v = L.find(z => z.id === id);
  if (v) { if (kurs) v.kurs = true; return; }
  L.push({ id, kurs: !!kurs, sube: SUBE_CUR });
}
function zamIcinde(z, fn) { return (z.sube && z.sube !== SUBE_CUR && S.subeler && subeBul(z.sube)) ? subeIcinde(z.sube, fn) : fn(); }
const zamBilgi = z => zamIcinde(z, () => { const p = personelBul(z.id); return p ? { ad: p.ad, seviye: p.seviye, maas: p.maas, kurs: z.kurs } : null; });
function zamTopluGun() {
  S.zamBekle = zamListe().filter(z => zamIcinde(z, () => !!personelBul(z.id)));
  for (const z of S.zamBekle.slice()) {
    const r = zamIcinde(z, () => {
      const p = personelBul(z.id), kim = (typeof kararVerici === 'function') ? kararVerici('gunduz') : null;
      if (!kim || !S.pYetki || !S.pYetki.acik) return false;
      const c = Math.round(p.maas * ZAM_AZ);
      if (yetkiButceKalan() < c) return false;
      zamKarar(p.id, 'az'); S.pYetki.harcanan += c;
      kararLog(kim, kim.ad + ': ' + p.ad + ' zam talebine bütçe içinde %' + Math.round(ZAM_AZ * 100) + ' zam verdi.');
      return true;
    });
    if (r) S.zamBekle = S.zamBekle.filter(x => x !== z);
  }
  if (S.zamBekle.length && !S.olaylar.some(o => o.tip === 'zamtoplu')) S.olaylar.push({ tip: 'zamtoplu' });
}
function zamTopluUygula(secimler) {                              // secimler: { id: 'tam'|'az'|'red' }
  for (const z of zamListe().slice()) zamIcinde(z, () => { if (personelBul(z.id)) zamKarar(z.id, secimler[z.id] || 'az'); });
  S.zamBekle = [];
}
function zamKarar(id, secim) {                                   // secim: 'tam' | 'az' | 'red'
  const p = personelBul(id);
  if (!p) return;
  if (secim === 'red') {
    p.moral = sinirla(moralDeger(p) - ZAM_RED_MORAL, 0, 100);
    p.sadakat = Math.max(0, sadakatDeger(p) - ZAM_RED_SADAKAT);
    bildir(p.ad + ' zam talebin reddedilince küstü: moral ve sadakat düştü.' + (p.sadakat < SADAKAT_RAKIP_ESIK ? ' Rakip atölyeler göz koyabilir.' : ''), 'uyari');
  } else {
    const oran = secim === 'tam' ? ZAM_TAM : ZAM_AZ;
    p.maas = Math.round(p.maas * (1 + oran) / 100) * 100;
    const ikikna = secim === 'az' && ikEtki('zam') && sansli(OFIS_ETKI.ik.zam[ofisSeviye('ik')] * ofisEtkiCarpan('ik'));   // İK uzmanı düşük zama razı etti
    p.sadakat = Math.min(100, sadakatDeger(p) + (secim === 'tam' || ikikna ? ZAM_VER_SADAKAT : ZAM_AZ_SADAKAT));
    if (ikikna) bildir('İK uzmanı ' + p.ad + "'i düşük zamla ikna etti: memnun kaldı.", 'iyi');
    bildir(p.ad + ' %' + Math.round(oran * 100) + ' zam aldı. Yeni maaşı ' + tl(p.maas) + '.', 'iyi');
  }
  kaydet();
}
