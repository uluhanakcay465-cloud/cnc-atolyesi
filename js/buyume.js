'use strict';
/* =====================================================================
   buyume.js — Büyüme kararı (Sanayi Sitesi / Dökümhane) ve Yol 1: Sanayi Sitesi.
   Karar kalıcıdır; seçilmeyen yol kasa ve itibar yeterince yükselince sonradan açılabilir.
   Yol 2 (Dökümhane) dokum.js içindedir.
   ===================================================================== */

const BUYUME_YOLLAR = {
  sanayi: {
    ad: 'Sanayi Sitesi',
    artilar: ['8 makine yeri, geniş ve aydınlık atölye', 'Köprülü tezgâh: dev kalıp projeleri', 'Kalıp projeleri daha kazançlı', 'Kalıpçı personel'],
    eksiler: ['Kira çok yüksek (x' + SANAYI_KIRA_CARPAN + ')', 'Taşınma ' + SANAYI_TASINMA_GUN + ' gün üretimi durdurur', 'Elektrik ve vinç altyapısı ayrıca para ister'],
    usta: 'Ustan der ki: "Büyük işi büyük çatı kaldırır oğlum. Ama kirayı ödeyemezsen çatı da seni kaldırmaz."'
  },
  dokum: {
    ad: 'Dökümhane',
    artilar: ['Mevcut dükkân yerinde kalır, yanına dökümhane kurulur', 'Ham parçayı kendin dökersin: ucuz, boşluk kontrolü sende', 'Dışarıya döküm satarsın, döküm + işleme paketi en kârlısı'],
    eksiler: ['Elektrik çok pahalı (ocak yanınca fatura uçar)', 'İş güvenliği riski: kaza olabilir', 'Döküm hatasını öğrenmek zor, ilk aylar zayıf geçer'],
    usta: 'Ustan der ki: "Ateşle oynayan kazanır ya da yanar. Önce adam bul, sonra ocak al."'
  }
};

// ---------------------------------------------------------------------
// Karar şartı ve ekranı
// ---------------------------------------------------------------------
function buyumeGunluk() {
  const b = S.buyume;
  if (!b.secim && !b.bekliyor && S.gun >= BUYUME_MIN_GUN && S.para >= BUYUME_PARA && S.itibar >= BUYUME_ITIBAR) {
    b.bekliyor = true; b.goruldu = false;
    bildir('Babanın defterinde yeni bir sayfa açıldı: büyüme kararı. Ofis\'ten de açabilirsin.', 'iyi');
  }
  sanayiNakitUyari();
  if (b.secim && !b.ikinciAcik && b.yapilan.length < 2 && S.para >= BUYUME_IKINCI_PARA && S.itibar >= BUYUME_IKINCI_ITIBAR) {
    b.ikinciAcik = true;
    bildir('Atölye öyle büyüdü ki seçmediğin yol da açılabilir. Ofis\'te yeni bir kart var.', 'iyi');
  }
}

// Ekranda hangi yollar seçilebilir?
function buyumeSecilebilir() {
  const b = S.buyume;
  if (b.bekliyor) return ['sanayi', 'dokum'];
  if (b.ikinciAcik && b.yapilan.length < 2) return ['sanayi', 'dokum'].filter(y => !b.yapilan.includes(y));
  return [];
}

// Karar bekleyen oyun varsa ve ekran daha önce açılmadıysa aç (arayuzCiz çağırır)
function buyumeEkraniKontrol() {
  const b = S.buyume;
  if (b.bekliyor && !b.goruldu && !UI.buyume && !S.iflas && !UI.acilis && !UI.sehirSecimi) {
    b.goruldu = true;
    UI.buyume = true; UI.buyumeOnay = null; UI.buyumeHiz = S.hiz;
    if (S.hiz) hizAyarla(0);
  }
}

function buyumeKapat() {
  UI.buyume = false; UI.buyumeOnay = null;
  if (UI.buyumeHiz) { const h = UI.buyumeHiz; UI.buyumeHiz = 0; hizAyarla(h); }
}

// Seçim: önce onay ekranı (kalıcı karar), sonra uygula
function buyumeSec(yol) {
  if (!buyumeSecilebilir().includes(yol)) return;
  UI.buyumeOnay = yol;
}

function buyumeOnayla() {
  const yol = UI.buyumeOnay;
  if (!yol || !buyumeSecilebilir().includes(yol)) return;
  let ok = false;
  if (yol === 'sanayi') ok = sanayiTasin();
  else if (yol === 'dokum') ok = typeof dokumKur === 'function' ? dokumKur() : (toast('Dökümhane yolu henüz hazır değil.', 'uyari'), false);
  if (!ok) return;
  guvenlikAc();
  const b = S.buyume;
  b.bekliyor = false; b.yapilan.push(yol); if (!b.secim) b.secim = yol; b.ikinciAcik = false;
  buyumeKapat();
  kaydet();
}

// Sanayi Sitesi'ne geçilirse aylık giderin tahmini (şimdiki ekiple). S.sanayi geçici olarak takılıp geri alınır.
function sanayiGiderOnizleme() {
  const eski = S.sanayi;
  try {
    S.sanayi = { tasinmaBitis: 0, trafo: 0, kompresor: false, vinc: false, kademe: 0, bolumler: {} };
    const k = kira(), diger = ekMaas(), maas = S.personel.reduce((t, p) => t + maasEf(p), 0), taksit = taksitToplami();
    return { kira: k, maas, diger, taksit, toplam: k + maas + diger + taksit, tesvik: Math.round(k * SANAYI_TESVIK[0]) };
  } finally { S.sanayi = eski; }
}
// Yeni yer teşviki: taşınmadan sonraki ilk 3 maaş gününde kira indirimi (1. ay %50, 2. %35, 3. %15)
function sanayiTesvik() {
  const sy = S.sanayi;
  if (!sy || osbAktif() || (sy.tesvikSay || 0) >= SANAYI_TESVIK.length) return 0;
  return Math.round(kira() * SANAYI_TESVIK[sy.tesvikSay || 0]);
}
// Taşınmadan sonraki SANAYI_ISTEK_GUN gün: ek teklif ve büyük sipariş (zamanla sönen destek), boş kapasite kalmasın
function tasinmaDestek() {
  const sy = S && S.sanayi;
  if (!sy || osbAktif() || sy.tasinmaBitis == null) return 0;
  const r = (S.gun - sy.tasinmaBitis) / SANAYI_ISTEK_GUN;
  return r < 0 ? 1 : r >= 1 ? 0 : 1 - r;
}
// Taşınma sonrası nakit sıkışırsa erken uyarı (babanın defteri / müdür)
function sanayiNakitUyari() {
  const sy = S.sanayi;
  if (!sy || osbAktif() || tasiniyor() || S.gun - sy.tasinmaBitis > 150) return;
  if (S.gun < (sy.nakitUyariGun || 0)) return;
  const gider = kira() + S.personel.reduce((t, p) => t + maasEf(p), 0) + ekMaas() + taksitToplami();
  if (S.para >= gider * 1.5) return;
  sy.nakitUyariGun = S.gun + 10;
  const kim = kararVerici('gunduz');
  const kaynak = kim && kim.unvan ? kim.unvan + ' ' + kim.ad : 'Babanın defteri';
  bildir(kaynak + ': Yeni yerde nakit sıkışıyor (kasa ' + tl(S.para) + ', aylık gider ~' + tl(gider) + '). Çek kırdırıp peşin iş al, gerekirse kredi çek, işe alımı yavaşlat, kâr etmeyen uzun işi alma.', 'uyari', { sev: 1, popup: false });
}

// Onay ekranında gösterilecek ücret / uyarılar
function buyumeOnayBilgi(yol) {
  if (yol === 'sanayi') {
    const uyar = [];
    if (S.proje) uyar.push('Devam eden kalıp projesi var: ' + SANAYI_TASINMA_GUN + ' günlük duruş teslimde gecikme riski yaratır.');
    if (S.siparisler.aktif.some(o => !o.projeId && o.sonGun - S.gun <= SANAYI_TASINMA_GUN + 1)) uyar.push('Teslimi yaklaşan siparişler var: duruş bunları geciktirebilir.');
    const g = sanayiGiderOnizleme(), oner = g.toplam * SANAYI_NAKIT_AY, kalan = S.para - SANAYI_TASINMA_UCRET;
    if (kalan < oner) uyar.push('Taşındıktan sonra kasada ' + tl(Math.max(0, kalan)) + ' kalır; ' + SANAYI_NAKIT_AY + ' aylık gider ' + tl(oner) + ' eder. Biraz daha beklemek güvenli olur.');
    return { ucret: SANAYI_TASINMA_UCRET, kira: g.kira, gider: g, oner, yeterli: kalan >= oner, kalan, uyar };
  }
  return typeof dokumOnayBilgi === 'function' ? dokumOnayBilgi() : { ucret: 0, uyar: [] };
}

// ---------------------------------------------------------------------
// Yol 1: Sanayi Sitesi
// ---------------------------------------------------------------------
function sanayiTasin() {
  if (S.para < SANAYI_TASINMA_UCRET) { toast('Taşınma için ' + tl(SANAYI_TASINMA_UCRET) + ' lazım.', 'uyari'); return false; }
  paraEkle(-SANAYI_TASINMA_UCRET);
  S.sanayi = { tasinmaBitis: S.gun + SANAYI_TASINMA_GUN, tesvikSay: 0, trafo: 0, kompresor: false, vinc: false, kademe: 0, bolumler: {} };
  while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  bildir('Sanayi Sitesi\'ne taşınıyoruz: ' + SANAYI_TASINMA_GUN + ' gün üretim durur. Yeni atölyede 8 makine yeri var.', 'iyi');
  if (S.proje) bildir('Dikkat: devam eden ' + S.proje.parca + ' projesi taşınma yüzünden gecikebilir.', 'uyari');
  adaylariYenile();
  return true;
}

const ekTrafolar = () => (S.sanayi && S.sanayi.ekTrafo) || [];
const ekTrafoKw = () => ekTrafolar().filter(t => t.asama === 'bitti').reduce((s, t) => s + t.kw, 0);
const kwKapasite = () => S.sanayi ? SANAYI_TRAFO[S.sanayi.trafo].kw + ekTrafoKw() + osbTrafoKw() : Infinity;
const kwYuzde = () => S.sanayi ? Math.min(100, Math.round(kwKullanim() / kwKapasite() * 100)) : 0;
const kompVar = () => !!(S.sanayi && S.sanayi.komp);
const jenVar = () => !!(S.sanayi && S.sanayi.jen);
const kompIndirim = () => kompVar() ? KOMP_INDIRIM : 0;
// reaktif güç cezası (aylık): kompanzasyon panosu yoksa büyük tesisler ceza öder
const elektrikGider = () => (S && S.sanayi && !S.sanayi.komp && kwKullanim() >= REAKTIF_ESIK_KW) ? Math.round(kwKullanim() * REAKTIF_CEZA_KW) : 0;
const elektrikYok = () => !!(S && S.sanayi && S.sanayi.kesinti && !S.sanayi.jen);
function dokumKw() {
  const D = S.dokum;
  if (!D || !D.ekipman) return 0;
  return DOKUM_YARDIMCI_KW + (D.ekipman.ocak > 0 ? dokumOcakKw() : 0) + (D.ekipman.ocak2 > 0 ? DOKUM_BUYUK_EKIPMAN.ocak2.kw : 0) + (D.ekipman.otokalip > 0 ? DOKUM_BUYUK_EKIPMAN.otokalip.kw : 0);
}
function kwKullanim() {
  let t = 0;
  for (const m of S.makineler) t += (makineDef(m).kw || 0) + (m.robot ? ROBOT_KW : 0);
  for (const y of S.yerler) if (y.gelen && !y.gelen.ikinci) t += MAKINELER[y.gelen.tip].kw || 0;
  if (S.sanayi) for (const id in TESIS_BOLUMLERI) if (bolumVar(id)) t += TESIS_BOLUMLERI[id].kw || 0;   // iklimlendirme vb.
  if (S.sanayi && S.sanayi.kompresor) t += KOMPRESOR_KW * osbKompKwCarpan();
  t += osbAltKw();
  if (S.sanayi && S.sanayi.vinc) t += VINC_KW;
  t += Math.round(dokumKw());
  return t;
}
const makineSayisiToplam = () => S.makineler.length + S.yerler.filter(y => y.gelen && !y.gelen.ikinci).length;

// Yeni makine kurulumunu engelleyen altyapı eksiği (yoksa null). Sadece Sanayi Sitesi'nde geçerli.
function altyapiEngeli(d) {
  if (!S.sanayi) return null;
  if (d.bolum && !bolumVar(d.bolum)) return d.ad + ' için ' + TESIS_BOLUMLERI[d.bolum].ad + ' kurulmalı. Mağaza > Altyapı.';
  if (d.vinc && !S.sanayi.vinc) return 'Köprülü tezgâh için tavan vinci şart. Mağaza > Altyapı.';
  if (kwKullanim() + (d.kw || 0) > kwKapasite()) return 'Kapasite yetmiyor, ek trafo gerekli (' + kwKullanim() + '+' + d.kw + ' > ' + kwKapasite() + ' kW).';
  if (makineSayisiToplam() + 1 > SANAYI_KOMPRESOR_ESIK && !S.sanayi.kompresor) return SANAYI_KOMPRESOR_ESIK + '\'ten fazla makine için kompresör odası lazım. Mağaza > Altyapı.';
  return null;
}

function altyapiAl(tur) {
  const sy = S.sanayi;
  if (!sy) return;
  let ucret = 0, mesaj = '';
  if (tur === 'trafo') {
    const sonraki = SANAYI_TRAFO[sy.trafo + 1];
    if (!sonraki) { toast('Trafo zaten en büyük kapasitede.', 'bilgi'); return; }
    ucret = sonraki.ucret; mesaj = 'Trafo yükseltildi: ' + sonraki.kw + ' kW kapasite.';
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; } if (maasAlimEngeli(ucret, () => altyapiAl(tur))) return;
    sy.trafo++;
  } else if (tur === 'kompresor') {
    if (sy.kompresor) return;
    ucret = SANAYI_KOMPRESOR_UCRET; mesaj = 'Kompresör odası kuruldu.';
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; } if (maasAlimEngeli(ucret, () => altyapiAl(tur))) return;
    sy.kompresor = true;
  } else if (tur === 'komp') {
    if (sy.komp) return;
    ucret = KOMP_PANO_UCRET; mesaj = 'Kompanzasyon panosu kuruldu: reaktif güç cezası biter, dökümhane elektrik faturası %' + (KOMP_INDIRIM * 100).toString().replace('.', ',') + ' düşer.';
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; } if (maasAlimEngeli(ucret, () => altyapiAl(tur))) return;
    sy.komp = true;
  } else if (tur === 'jen') {
    if (sy.jen) return;
    ucret = JEN_UCRET; mesaj = 'Jeneratör kuruldu: elektrik kesintisinde üretim durmaz (yakıt masrafı var).';
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; } if (maasAlimEngeli(ucret, () => altyapiAl(tur))) return;
    sy.jen = true;
  } else if (tur === 'vinc') {
    if (sy.vinc) return;
    ucret = SANAYI_VINC_UCRET; mesaj = 'Tavan vinci kuruldu: köprülü tezgâh alınabilir.';
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; } if (maasAlimEngeli(ucret, () => altyapiAl(tur))) return;
    sy.vinc = true;
  } else return;
  paraEkle(-ucret);
  bildir(mesaj + ' (' + tl(ucret) + ')', 'iyi');
  kaydet();
}

// ---- Ek trafo: başvuru -> onay -> kurulum ----
const ekTrafoBekleyen = () => ekTrafolar().find(t => t.asama !== 'bitti');
function ekTrafoBasvur(i) {
  const sy = S.sanayi, k = EK_TRAFO[i];
  if (!sy || !k) return;
  sy.ekTrafo = sy.ekTrafo || [];
  if (ekTrafoBekleyen()) { toast('Önce devam eden trafo başvurusunu tamamla.', 'uyari'); return; }
  if (sy.ekTrafo.length >= EK_TRAFO_MAX) { toast('En çok ' + EK_TRAFO_MAX + ' ek trafo kurulabilir.', 'bilgi'); return; }
  const on = Math.round(k.ucret * EK_TRAFO_BASVURU_ORAN);
  if (S.para < on) { toast('Başvuru ücreti ' + tl(on) + ' lazım.', 'uyari'); return; }
  paraEkle(-on);
  sy.ekTrafo.push({ id: yeniId(), kva: k.kva, kw: k.kw, ucret: k.ucret, asama: 'basvuru', bitis: S.gun + rastgeleTam(EK_TRAFO_ONAY_GUN[0], EK_TRAFO_ONAY_GUN[1]) });
  bildir('Elektrik dağıtım şirketine ' + k.kva + ' kVA ek trafo için başvuruldu (' + tl(on) + '). Onay 5-10 gün sürer.', 'bilgi');
  kaydet();
}
function ekTrafoKurulum() {
  const t = ekTrafoBekleyen();
  if (!t || t.asama !== 'onay') return;
  const kalan = t.ucret - Math.round(t.ucret * EK_TRAFO_BASVURU_ORAN);
  if (S.para < kalan) { toast('Kurulum için ' + tl(kalan) + ' lazım.', 'uyari'); return; }
  paraEkle(-kalan);
  t.asama = 'kurulum'; t.bitis = S.gun + rastgeleTam(EK_TRAFO_KURULUM_GUN[0], EK_TRAFO_KURULUM_GUN[1]);
  bildir(t.kva + ' kVA trafo kurulumu başladı (' + tl(kalan) + '). Bitene kadar kapasite artmaz.', 'bilgi');
  kaydet();
}
function ekTrafoGunluk() {
  const t = ekTrafoBekleyen();
  if (!t || S.gun < t.bitis) return;
  if (t.asama === 'basvuru') { t.asama = 'onay'; bildir(t.kva + ' kVA ek trafo başvurusu onaylandı. Kurulumu başlatabilirsin (Mağaza > Elektrik).', 'iyi', { sev: 1, popup: false, git: { sekme: 'magaza' } }); }
  else if (t.asama === 'kurulum') { t.asama = 'bitti'; bildir('Ek trafo devrede: +' + t.kw + ' kW. Toplam kapasite ' + kwKapasite() + ' kW.', 'iyi'); }
}
// Hizmet kesintisi ve jeneratör yakıtı (saatte bir)
function elektrikSaat() {
  const sy = S.sanayi;
  if (!sy || sy.hsE === hsNow()) return;
  sy.hsE = hsNow();
  if (sy.kesinti && hsNow() >= sy.kesinti.bitis) { sy.kesinti = null; bildir('Elektrik geri geldi.', 'iyi', { sev: 0, popup: false }); }
  if (!sy.kesinti && !tasiniyor() && sansli(KESINTI_SAAT_OLASILIK)) {
    const sure = rastgeleTam(KESINTI_SURE[0], KESINTI_SURE[1]);
    sy.kesinti = { bitis: hsNow() + sure, sure };
    bildir('Elektrik kesintisi: yaklaşık ' + sure + ' saat. ' + (sy.jen ? 'Jeneratör devrede, üretim sürüyor.' : 'Jeneratör yok, üretim duruyor.'), sy.jen ? 'bilgi' : 'uyari', { sev: sy.jen ? 0 : 1, popup: false });
  }
  if (sy.kesinti && sy.jen) { const y = Math.round(kwKullanim() * JEN_YAKIT_KW); paraEkle(-y); sy.yakitAy = (sy.yakitAy || 0) + y; }
}
// Fabrika müdürü: kapasite %85'i geçince trafo önerir
function fmTrafoOneri() {
  const fmu = fabrikaMuduru();
  if (!fmu || !S.sanayi || ekTrafoBekleyen() || kwYuzde() < 85) return;
  if (S.gun < (S.sanayi.trafoOneriGun || 0)) return;
  S.sanayi.trafoOneriGun = S.gun + 15;
  const gerek = kwKullanim() * 1.2 - kwKapasite();
  const k = EK_TRAFO.find(x => x.kw >= Math.max(gerek, 0.2 * kwKapasite())) || EK_TRAFO[EK_TRAFO.length - 1];
  const kim = kararVerici('gunduz');
  const metin = (kim ? kim.unvan + ' ' + kim.ad : 'Müdür') + ' öneriyor: elektrik kapasitesi %' + kwYuzde() + ' dolu, ' + k.kva + ' kVA ek trafo için başvurulsun (' + tl(k.ucret) + ').';
  bildir(metin, 'uyari', { sev: 1, popup: false, git: { sekme: 'magaza' } });
}

// ---------------------------------------------------------------------
// Sanayi Sitesi: kapasite kademeleri ve bölümler (hassas işleme bölümü; ileride tesviye/montaj/seri hattı)
// ---------------------------------------------------------------------
const bolumVar = id => !!(S && S.sanayi && S.sanayi.bolumler && S.sanayi.bolumler[id]);
const sanayiKademe = () => (S && S.sanayi && S.sanayi.kademe) || 0;
// Kiraya binen ek çarpan: kademe + kurulu bölümler
function sanayiKiraEk() {
  if (osbAktif()) return osbKiraEk();
  let c = SANAYI_KADEMELER[sanayiKademe()].kira;
  for (const id in TESIS_BOLUMLERI) if (bolumVar(id)) c *= TESIS_BOLUMLERI[id].kira || 1;
  return c;
}
function sanayiGenislet() {
  const sy = S.sanayi;
  if (!sy) return;
  const sonraki = SANAYI_KADEMELER[sanayiKademe() + 1];
  if (!sonraki) { toast('Sanayi Sitesi zaten tam kapasitede.', 'bilgi'); return; }
  if (tasiniyor()) { toast('Taşınma bitmeden genişletilemez.', 'uyari'); return; }
  if (S.para < sonraki.ucret) { toast('Yetersiz bakiye. ' + tl(sonraki.ucret) + ' lazım.', 'uyari'); return; }
  if (maasAlimEngeli(sonraki.ucret, () => sanayiGenislet())) return;
  paraEkle(-sonraki.ucret);
  sy.kademe = sanayiKademe() + 1;
  while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  bildir(sonraki.ad + ' kiralandı: artık ' + sonraki.yer + ' makine yeri var. Kira ' + tl(kira()) + '/ay oldu.', 'iyi');
  kaydet();
}
function bolumKur(id) {
  const b = TESIS_BOLUMLERI[id];
  if (!S.sanayi || !b || !b.hazir || bolumVar(id)) return;
  if (sanayiKademe() < (b.minKademe || 0)) { toast(b.ad + ' için önce ' + SANAYI_KADEMELER[b.minKademe].ad.toLowerCase() + ' kiralanmalı (ayrı alan).', 'uyari'); return; }
  if (kwKullanim() + (b.kw || 0) > kwKapasite()) { toast('Kapasite yetmiyor, ek trafo gerekli.', 'uyari'); UI.modal = { tip: 'trafo' }; return; }
  if (S.para < b.ucret) { toast('Yetersiz bakiye. ' + tl(b.ucret) + ' lazım.', 'uyari'); return; }
  if (maasAlimEngeli(b.ucret, () => bolumKur(id))) return;
  paraEkle(-b.ucret);
  S.sanayi.bolumler = S.sanayi.bolumler || {};
  S.sanayi.bolumler[id] = true;
  bildir(b.ad + ' kuruldu (' + tl(b.ucret) + '). Kira ' + tl(kira()) + '/ay oldu.', 'iyi');
  kaydet();
}

// Kalıpçı: kalıp işlerinde daha hızlı
const kalipciHiz = (p, o) => (p && o && p.gorev === 'Kalıpçı' && o.kategori === 'kalip') ? KALIPCI_HIZ * (1 + kalipSorEtki('hiz')) : 1;
