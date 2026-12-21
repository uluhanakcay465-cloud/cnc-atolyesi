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
  const b = S.buyume;
  b.bekliyor = false; b.yapilan.push(yol); if (!b.secim) b.secim = yol; b.ikinciAcik = false;
  buyumeKapat();
  kaydet();
}

// Onay ekranında gösterilecek ücret / uyarılar
function buyumeOnayBilgi(yol) {
  if (yol === 'sanayi') {
    const uyar = [];
    if (S.proje) uyar.push('Devam eden kalıp projesi var: ' + SANAYI_TASINMA_GUN + ' günlük duruş teslimde gecikme riski yaratır.');
    if (S.siparisler.aktif.some(o => !o.projeId && o.sonGun - S.gun <= SANAYI_TASINMA_GUN + 1)) uyar.push('Teslimi yaklaşan siparişler var: duruş bunları geciktirebilir.');
    return { ucret: SANAYI_TASINMA_UCRET, kira: Math.round(AYAR.kira * sehir().kiraCarpan * SANAYI_KIRA_CARPAN / 50) * 50, uyar };
  }
  return typeof dokumOnayBilgi === 'function' ? dokumOnayBilgi() : { ucret: 0, uyar: [] };
}

// ---------------------------------------------------------------------
// Yol 1: Sanayi Sitesi
// ---------------------------------------------------------------------
function sanayiTasin() {
  if (S.para < SANAYI_TASINMA_UCRET) { toast('Taşınma için ' + tl(SANAYI_TASINMA_UCRET) + ' lazım.', 'uyari'); return false; }
  paraEkle(-SANAYI_TASINMA_UCRET);
  S.sanayi = { tasinmaBitis: S.gun + SANAYI_TASINMA_GUN, trafo: 0, kompresor: false, vinc: false, kademe: 0, bolumler: {} };
  while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  bildir('Sanayi Sitesi\'ne taşınıyoruz: ' + SANAYI_TASINMA_GUN + ' gün üretim durur. Yeni atölyede 8 makine yeri var.', 'iyi');
  if (S.proje) bildir('Dikkat: devam eden ' + S.proje.parca + ' projesi taşınma yüzünden gecikebilir.', 'uyari');
  adaylariYenile();
  return true;
}

const kwKapasite = () => S.sanayi ? SANAYI_TRAFO[S.sanayi.trafo].kw : Infinity;
function kwKullanim() {
  let t = 0;
  for (const m of S.makineler) t += makineDef(m).kw || 0;
  for (const y of S.yerler) if (y.gelen) t += MAKINELER[y.gelen.tip].kw || 0;
  if (S.sanayi) for (const id in TESIS_BOLUMLERI) if (bolumVar(id)) t += TESIS_BOLUMLERI[id].kw || 0;   // iklimlendirme vb.
  return t;
}
const makineSayisiToplam = () => S.makineler.length + S.yerler.filter(y => y.gelen).length;

// Yeni makine kurulumunu engelleyen altyapı eksiği (yoksa null). Sadece Sanayi Sitesi'nde geçerli.
function altyapiEngeli(d) {
  if (!S.sanayi) return null;
  if (d.bolum && !bolumVar(d.bolum)) return d.ad + ' için ' + TESIS_BOLUMLERI[d.bolum].ad + ' kurulmalı. Mağaza > Altyapı.';
  if (d.vinc && !S.sanayi.vinc) return 'Köprülü tezgâh için tavan vinci şart. Mağaza > Altyapı.';
  if (kwKullanim() + (d.kw || 0) > kwKapasite()) return 'Elektrik kapasitesi yetmiyor (' + kwKullanim() + '+' + d.kw + ' > ' + kwKapasite() + ' kW). Trafoyu yükselt.';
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
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; }
    sy.trafo++;
  } else if (tur === 'kompresor') {
    if (sy.kompresor) return;
    ucret = SANAYI_KOMPRESOR_UCRET; mesaj = 'Kompresör odası kuruldu.';
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; }
    sy.kompresor = true;
  } else if (tur === 'vinc') {
    if (sy.vinc) return;
    ucret = SANAYI_VINC_UCRET; mesaj = 'Tavan vinci kuruldu: köprülü tezgâh alınabilir.';
    if (S.para < ucret) { toast('Yetersiz bakiye. ' + tl(ucret) + ' lazım.', 'uyari'); return; }
    sy.vinc = true;
  } else return;
  paraEkle(-ucret);
  bildir(mesaj + ' (' + tl(ucret) + ')', 'iyi');
  kaydet();
}

// ---------------------------------------------------------------------
// Sanayi Sitesi: kapasite kademeleri ve bölümler (hassas işleme bölümü; ileride tesviye/montaj/seri hattı)
// ---------------------------------------------------------------------
const bolumVar = id => !!(S && S.sanayi && S.sanayi.bolumler && S.sanayi.bolumler[id]);
const sanayiKademe = () => (S && S.sanayi && S.sanayi.kademe) || 0;
// Kiraya binen ek çarpan: kademe + kurulu bölümler
function sanayiKiraEk() {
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
  if (kwKullanim() + (b.kw || 0) > kwKapasite()) { toast('Elektrik kapasitesi yetmiyor. Önce trafoyu yükselt.', 'uyari'); return; }
  if (S.para < b.ucret) { toast('Yetersiz bakiye. ' + tl(b.ucret) + ' lazım.', 'uyari'); return; }
  paraEkle(-b.ucret);
  S.sanayi.bolumler = S.sanayi.bolumler || {};
  S.sanayi.bolumler[id] = true;
  bildir(b.ad + ' kuruldu (' + tl(b.ucret) + '). Kira ' + tl(kira()) + '/ay oldu.', 'iyi');
  kaydet();
}

// Kalıpçı: kalıp işlerinde daha hızlı
const kalipciHiz = (p, o) => (p && o && p.gorev === 'Kalıpçı' && o.kategori === 'kalip') ? KALIPCI_HIZ * (1 + kalipSorEtki('hiz')) : 1;
