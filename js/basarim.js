'use strict';
/* =====================================================================
   basarim.js — Başarımlar (v111, aşama 3)
   S.basarim = { ac: {id: gün}, seri: gecikmesiz teslim serisi }; toplam ciro ayrı sayaçta: S.toplamCiro (ofis.js ofisGelir)
   Her başarım küçük bir ödül verir (para ya da uç), açılınca ekranın üstünde kısa bir bant çıkar (pencere değil).
   Eski kayıtlarda zaten hak edilmiş olanlar ödülsüz ve bildirimsiz açılır (basarimSessiz).
   ===================================================================== */
const BASARIM_KONTROL_ARA = 700;       // ms: kontrol en sık bu aralıkla yapılır

const bsBelge = () => !!(S.kalite && S.kalite.belge && Object.values(S.kalite.belge).some(b => b && b.durum === 'alindi'));
const bsMuze = () => !!(S.at && S.at.muze && (S.at.muze.konuldu || S.at.muze.durum === 'sergi'));
const bsEksen5 = () => S.makineler.some(m => makineDef(m).eksen === 5);
const bsCiroYaz = (n, hedef) => tl(Math.min(n, hedef)) + ' / ' + tl(hedef);

// odul: {para} ya da {uc:{ucuz, pahali}}; ilerleme(): kapalıyken "şu an" bilgisi
const BASARIMLAR = [
  { id: 'savunmatedarik', ad: 'Savunma sanayi tedarikçisi oldun', ne: 'Savunma Sanayi Tedarikçisi lisansını al.', sart: () => typeof savunmaAcik === 'function' && S.sav && S.sav.durum !== 'yok' && !S.sav.eski, odul: { para: 25000 } },
  { id: 'ilkis', ad: 'İlk iş', ne: 'Bir sipariş kabul et.', sart: () => S.istat.kabul >= 1, odul: { para: 1000 } },
  { id: 'ilkteslim', ad: 'İlk teslimat', ne: 'Bir siparişi müşteriye teslim et.', sart: () => S.istat.teslim >= 1, odul: { uc: { ucuz: 5 } } },
  { id: 'ilkoperator', ad: 'İlk operatör', ne: 'Babandan kalan ustanın yanına bir operatör işe al.', sart: () => S.personel.length > ILK_PERSONEL.length, odul: { para: 2000 } },
  { id: 'ilkstaj', ad: 'Çırak yetiştir', ne: 'Bir stajyer al.', sart: () => S.stajyerler.length > 0 || !!S.hamza, odul: { uc: { ucuz: 3 } } },
  { id: 'ikinci', ad: 'İkinci tezgâh', ne: 'İkinci bir makine kur.', sart: () => S.makineler.length >= 2, odul: { para: 3000 } },
  { id: 'teslim10', ad: '10 teslimat', ne: '10 sipariş teslim et.', sart: () => S.istat.teslim >= 10, odul: { uc: { pahali: 3 } }, ilerleme: () => S.istat.teslim + '/10' },
  { id: 'teslim100', ad: '100 teslimat', ne: '100 sipariş teslim et.', sart: () => S.istat.teslim >= 100, odul: { para: 15000 }, ilerleme: () => S.istat.teslim + '/100' },
  { id: 'teslim500', ad: '500 teslimat', ne: '500 sipariş teslim et.', sart: () => S.istat.teslim >= 500, odul: { para: 60000 }, ilerleme: () => S.istat.teslim + '/500' },
  { id: 'gecikmesiz', ad: 'Sözünün eri', ne: 'Hiç geciktirmeden üst üste 50 teslimat yap. Geciken ya da iptal olan iş seriyi sıfırlar.', sart: () => S.basarim.seri >= 50, odul: { para: 25000 }, ilerleme: () => S.basarim.seri + '/50' },
  { id: 'eksen5', ad: 'İlk 5 eksen', ne: 'Bir 5 eksen tezgâh kur.', sart: bsEksen5, odul: { para: 10000 } },
  { id: 'robot', ad: 'İlk robot', ne: 'Bir robot hücresi kur.', sart: () => typeof robotSayisiTum === 'function' && robotSayisiTum() > 0, odul: { para: 20000 } },
  { id: 'sorumlu', ad: 'Vardiya sorumlusu', ne: 'Bir vardiya sorumlusu al.', sart: () => !!S.sorumlu, odul: { para: 5000 } },
  { id: 'gece', ad: 'Gece vardiyası', ne: 'Gece vardiyasını çalıştır.', sart: () => geceAcikMi(), odul: { para: 8000 } },
  { id: 'belge', ad: 'İlk belge', ne: 'Bir kalite belgesi al (Ofis > Kalite ve belgeler).', sart: bsBelge, odul: { para: 20000 } },
  { id: 'sanayi', ad: 'Sanayiye geçiş', ne: 'Sanayi Sitesi\'ne taşın.', sart: () => !!S.sanayi, odul: { para: 25000 } },
  { id: 'dokum', ad: 'Dökümhane', ne: 'Dökümhaneyi kur.', sart: () => !!S.dokum, odul: { para: 25000 } },
  { id: 'fm', ad: 'Fabrika müdürü', ne: 'Bir fabrika müdürü işe al.', sart: () => !!S.fm, odul: { para: 15000 } },
  { id: 'dikey', ad: 'Dikey büyüme', ne: 'Ölçüm, ısıl işlem, kaplama ve bileme tesislerinin dördünü kur.', sart: () => typeof dikeyVar === 'function' && ['cmm', 'isil', 'kaplama', 'bileme'].every(dikeyVar), odul: { para: 200000 } },
  { id: 'babaokul', ad: 'Babanın adı okulda', ne: 'Babanın adına teknik lise atölyesini aç.', sart: () => typeof harcVar === 'function' && harcVar('baba'), odul: { para: 150000 } },
  { id: 'hayirsever', ad: 'Hayırsever sanayici', ne: 'Dört büyüme/yardım yatırımı yap (Ofis > Büyüme ve yardım).', sart: () => typeof harcSay === 'function' && harcSay() >= 4, odul: { para: 200000 } },
  { id: 'vakif', ad: 'Meslek vakfı', ne: 'Meslek eğitim vakfını kur.', sart: () => !!S.vakif, odul: { para: 100000 } },
  { id: 'osb', ad: 'OSB fabrikası', ne: 'OSB fabrikasına taşın.', sart: () => typeof osbAktif === 'function' && osbAktif(), odul: { para: 150000 } },
  { id: 'sube', ad: 'İlk şube', ne: 'İlk şubeni aç.', sart: () => subeVar(), odul: { para: 50000 } },
  { id: 'muze', ad: 'Babanın tezgâhı müzede', ne: 'Babanın VM-600 tezgâhını müzeye koy.', sart: bsMuze, odul: { para: 30000 } },
  { id: 'anadolu', ad: 'Anadolu Tezgâh', ne: 'Kendi tezgâh markanı kur ve ilk tezgâhı üret.', sart: () => !!(S.at && S.at.tamam), odul: { para: 200000 } },
  { id: 'makine10', ad: '10 makine', ne: 'Atölyende 10 makine çalıştır.', sart: () => S.makineler.length >= 10, odul: { para: 30000 }, ilerleme: () => S.makineler.length + '/10' },
  { id: 'makine25', ad: '25 makine', ne: 'Atölyende 25 makine çalıştır.', sart: () => S.makineler.length >= 25, odul: { para: 120000 }, ilerleme: () => S.makineler.length + '/25' },
  { id: 'kasa100', ad: 'İlk 100 bin', ne: 'Kasada bir an ₺100.000\'e ulaş.', sart: () => (S.istat.maxPara || 0) >= 100000, odul: { uc: { pahali: 5 } } },
  { id: 'ciro1', ad: '1 milyon ciro', ne: 'Toplam cirona ₺1.000.000 ulaş.', sart: () => (S.toplamCiro || 0) >= 1e6, odul: { para: 30000 }, ilerleme: () => bsCiroYaz(S.toplamCiro || 0, 1e6) },
  { id: 'ciro10', ad: '10 milyon ciro', ne: 'Toplam cirona ₺10.000.000 ulaş.', sart: () => (S.toplamCiro || 0) >= 1e7, odul: { para: 200000 }, ilerleme: () => bsCiroYaz(S.toplamCiro || 0, 1e7) },
  { id: 'yildiz5', ad: 'Beş yıldız', ne: 'İtibarını 5 yıldıza çıkar.', sart: () => S.itibar >= 99.5, odul: { para: 25000 }, ilerleme: () => (S.itibar / 20).toFixed(1).replace('.', ',') + '/5 yıldız' },
  { id: 'yil1', ad: 'Bir yıl ayakta', ne: 'Atölyeyi batırmadan 365. güne ulaş.', sart: () => S.gun >= 365, odul: { para: 20000 }, ilerleme: () => 'Gün ' + S.gun + '/365' },
  { id: 'yil2', ad: 'İki yıl ayakta', ne: 'Atölyeyi batırmadan 730. güne ulaş.', sart: () => S.gun >= 730, odul: { para: 50000 }, ilerleme: () => 'Gün ' + S.gun + '/730' }
];

function basarimVarsayilan() { return { ac: {}, seri: 0 }; }

function basarimOdulMetin(od) {
  if (od.para) return tl(od.para);
  const p = [];
  if (od.uc && od.uc.ucuz) p.push(od.uc.ucuz + ' ucuz uç');
  if (od.uc && od.uc.pahali) p.push(od.uc.pahali + ' pahalı uç');
  return p.join(' + ');
}
function basarimOdulVer(od) {
  if (od.para) S.para += od.para;                         // gelir istatistiğine (kredi/gece hesapları) karışmasın
  if (od.uc) { S.stok.ucuz += od.uc.ucuz || 0; S.stok.pahali += od.uc.pahali || 0; }
}

function basarimKontrol(sessiz) {
  if (!S || !S.basarim || S.iflas) return 0;
  if (typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana') return 0;     // şube içindeyken ana tesis durumu bozulmasın
  if (typeof SUBE_ICERDE !== 'undefined' && SUBE_ICERDE) return 0;
  let n = 0;
  for (const b of BASARIMLAR) {
    if (S.basarim.ac[b.id]) continue;
    let ok = false;
    try { ok = !!b.sart(); } catch (e) { ok = false; }
    if (!ok) continue;
    S.basarim.ac[b.id] = S.gun; n++;
    if (sessiz) continue;
    basarimOdulVer(b.odul); ses('basarim');
    bildir('Başarım açıldı: ' + b.ad + ' (+' + basarimOdulMetin(b.odul) + ')', 'iyi', { sev: 0, popup: false });
    basarimBandi(b.ad, basarimOdulMetin(b.odul));
    if (typeof kutla === 'function') kutla();
  }
  return n;
}
// Eski kayıt: hak edilmiş olanlar ödülsüz açılır; seri tahmini kurulur. Toplam ciro sayacı 0'dan başlar (kasadan tahmin edilmez)
function basarimSessiz() {
  S.basarim = basarimVarsayilan();
  S.basarim.seri = (S.istat.gecikme || 0) === 0 ? (S.istat.teslim || 0) : 0;
  basarimKontrol(true);
}
// Teslim serisi sayacı (game.js teslimEt / gecikmeKontrol)
function basarimSeri(gecikti) { if (S.basarim) S.basarim.seri = gecikti ? 0 : S.basarim.seri + 1; }

// Kısa bant (pencere değil): sırayla 3,2 sn gösterilir
const BASARIM_BAND = { kuyruk: [], acik: false };
function basarimBandi(ad, odul) {
  BASARIM_BAND.kuyruk.push([ad, odul]);
  if (!BASARIM_BAND.acik) basarimBandSira();
}
function basarimBandSira() {
  const t = document.getElementById('telefon');
  const x = BASARIM_BAND.kuyruk.shift();
  if (!x || !t) { BASARIM_BAND.acik = false; return; }
  BASARIM_BAND.acik = true;
  let el = document.getElementById('basarimband');
  if (!el) { el = document.createElement('div'); el.id = 'basarimband'; t.appendChild(el); }
  const ust = document.getElementById('ust');
  el.style.top = (ust ? ust.getBoundingClientRect().bottom - t.getBoundingClientRect().top + 8 : 70) + 'px';
  el.innerHTML = '<span class="bb-ik">★</span><span class="bb-ic"><small>Başarım açıldı</small><b>' + x[0] + '</b></span><span class="bb-odul">+' + x[1] + '</span>';
  el.className = 'goster';
  setTimeout(() => { el.className = ''; setTimeout(basarimBandSira, 350); }, 3200);
}

function basarimEkrani() {
  const ac = BASARIMLAR.filter(b => S.basarim.ac[b.id]), kapali = BASARIMLAR.filter(b => !S.basarim.ac[b.id]);
  const yuzde = Math.round(ac.length / BASARIMLAR.length * 100);
  return '<div class="alt">' + ac.length + ' / ' + BASARIMLAR.length + ' başarım açıldı</div><div class="cubuk iyi"><i style="width:' + yuzde + '%"></i></div>' +
    (ac.length ? '<div class="alt-baslik">Açılanlar</div>' + ac.map(b => '<div class="basarim acik"><span class="bs-ik">★</span><div><b>' + b.ad + '</b><small>' + b.ne + '</small><em>Ödül: ' + basarimOdulMetin(b.odul) + ' · Gün ' + S.basarim.ac[b.id] + '</em></div></div>').join('') : '') +
    (kapali.length ? '<div class="alt-baslik">Kapalılar</div>' + kapali.map(b => '<div class="basarim"><span class="bs-ik">○</span><div><b>' + b.ad + '</b><small>' + b.ne + '</small><em>' + (b.ilerleme ? 'Şu an: ' + b.ilerleme() + ' · ' : '') + 'Ödül: ' + basarimOdulMetin(b.odul) + '</em></div></div>').join('') : '');
}

const BASARIM_EYLEM = { basarimac: () => { UI.modal = { tip: 'basarimlar' }; } };
