'use strict';
/* =====================================================================
   hamza.js — Sabit karakter: Stajyer sorumlusu "Hamza Yiğit" (usta öğretici).
   Her oyunda, her şehirde, her kayıtta aynı kişi: rastgele aday olarak ÇIKMAZ.
   Veri: S.hamza (tesislerden bağımsız, kökte; şubeler SUBE_ALANLAR dışı).
     null                      : henüz gelmedi
     { durum:'teklif' }        : "Hamza Usta seninle çalışmak istiyor" penceresi bekliyor
     { durum:'kadro', ... }    : kadroda (kalıcı: çıkarılamaz, ayrılmaz, emekli olmaz)
   Tetik: ilk stajyer alınınca ya da okul protokolü kurulunca; eski kayıtta stajyer/protokol varsa
   bir sonraki açılışta. Etkiler tüm tesislerin stajyerlerine geçer, maaşı ana tesisten ödenir.
   ===================================================================== */

const HAMZA_AD = 'Hamza Yiğit';
const HAMZA_UNVAN = 'Stajyer sorumlusu';
const HAMZA_SEVIYE = 4;
const HAMZA_MAAS_ORAN = 0.425;       // seviye 4 maaşı x şehir çarpanı x bu (usta öğretici, makul)
const HAMZA_XP = 1.3;                // stajyerler +%30 daha hızlı tecrübe kazanır
const HAMZA_YARDIM = 1.35;           // stajyerlerin yardımcı iş verimi x1,35 (tavan +%15 -> +%20)
const HAMZA_HATA = 0.5;              // acemi hataları -%50
const HAMZA_ITIBAR = 1.5;            // okul itibarı 1,5 kat hızlı artar
const HAMZA_IYI_ARTI = 0.15;         // hevesli/meraklı aday çıkma şansına eklenen
const HAMZA_YENIDEN_GUN = 30;        // "Şimdi değil" denirse bir kez daha sorulana kadar geçen gün; ikinci reddden sonra bir daha kendiliğinden sorulmaz (Stajyerler bölümünden elle çağrılır)
const HAMZA_SORU_MAX = 2;            // kendiliğinden açılan teklif penceresi en fazla kaç kez
const HAMZA_ZAM_ARALIK = 120;        // zam isteme aralığı (gün)
const HAMZA_ZAM_ORAN = 0.1;
const HAMZA_MESAJ_ARALIK = 5;
const HAMZA_HIKAYE = 'Babanın eski arkadaşı, emekli. Para için değil, gençlere zanaat öğretmek için geliyor.';
const HAMZA_TANITIM = 'Otuz yıl tezgâh başında yaşlandı, bin çırak yetiştirdi. "Çırağı ezerek değil, eline ölçü aleti vererek yetiştirirsin" der.';

const hamzaDurum = () => (S && S.hamza && S.hamza.durum) || 'yok';
const hamzaKadroda = () => hamzaDurum() === 'kadro';
const hamzaXpCarpani = () => hamzaKadroda() ? HAMZA_XP : 1;
const hamzaHataCarpani = () => hamzaKadroda() ? HAMZA_HATA : 1;
const hamzaItibarCarpani = () => hamzaKadroda() ? HAMZA_ITIBAR : 1;
const hamzaMaasTeklif = () => Math.round(SEVIYE_MAAS[HAMZA_SEVIYE] * sehir().maasCarpan * HAMZA_MAAS_ORAN / 100) * 100;
const hamzaMaas = () => (hamzaKadroda() && !(typeof subedeMi === 'function' && subedeMi())) ? S.hamza.maas : 0;
function hamzaLog(metin) { bildir(metin, 'bilgi', { sev: 0, popup: false }); }

// Tüm tesislerdeki stajyerler (ana + şubeler)
function hamzaTumStajyerler() {
  const out = [];
  if (S.subeler) for (const b of S.subeler.liste) for (const st of (subeVeri(b).stajyerler || [])) out.push(st);
  else for (const st of S.stajyerler) out.push(st);
  return out;
}
// Teklif yalnızca okul protokolü varken ve en az 3 stajyer varken gelir
const HAMZA_TETIK_STAJ = 3;
const HAMZA_YAVAS_ESIK = 4, HAMZA_YAVAS = 0.8;   // stajyer sayısı 4'ü geçerse Hamza makinede %20 yavaş
const hamzaTetikVar = () => !!(S.okul && S.okul.protokol) && hamzaTumStajyerler().filter(s => !s.mezun).length >= HAMZA_TETIK_STAJ;
const hamzaOperator = () => S.personel.find(p => p.hamza);
// Hamza aynı zamanda gündüz vardiyasında usta operatör: kayıtlı bir operatör olarak kadroya ve makine atamasına girer (maaşı ayrıca S.hamza.maas'tan ödenir)
function hamzaOperatorKur() {
  if (!S || hamzaDurum() !== 'kadro' || (typeof subedeMi === 'function' && subedeMi()) || hamzaOperator()) return;
  const p = personelOlustur(HAMZA_AD, 'Operatör', 0, HAMZA_SEVIYE, 'dakik', 100);
  p.hamza = true; p.moral = 100;
  S.personel.push(p);
}
const hamzaMakine = () => { const p = hamzaOperator(); return p ? S.makineler.find(m => m.operatorId === p.id || m.geceOperatorId === p.id) || null : null; };
const hamzaHizCarpani = p => (p && p.hamza && stajSay() > HAMZA_YAVAS_ESIK) ? HAMZA_YAVAS : 1;

// Tetik: ilk stajyer / okul protokolü / eski kayıt. Günde bir kez de çağrılır.
function hamzaKontrol() {
  if (!S || S.hamza || !hamzaTetikVar()) return;
  S.hamza = { durum: 'teklif', gosterGun: -99 };
}
// Teklif önerisi: son 90 günlük gelir bu eşiğin altındaysa "atölye henüz küçük" uyarısı; "Şimdilik hayır"dan 60 gün sonra ya da gelir eşiği geçilince yeniden sorulur
const HAMZA_GELIR_ESIK = 600000, HAMZA_HAYIR_GUN = 60;
const hamzaGelir90 = () => Math.round((S.gelir30 || []).reduce((t, x) => t + x, 0));
const hamzaDogruZaman = () => hamzaGelir90() >= HAMZA_GELIR_ESIK;
function hamzaModalGerek() {
  const H = S && S.hamza; if (!H) return false;
  if (H.durum === 'teklif') {
    const son = H.hayirGun !== undefined ? H.hayirGun : (H.gosterGun > -99 && H.gosterGun !== undefined ? H.gosterGun : undefined);   // eski kayıtlar: son gösterim
    if (son === undefined) return true;                                       // ilk teklif
    return S.gun - son >= HAMZA_HAYIR_GUN || (hamzaDogruZaman() && !H.esikSoru);
  }
  if (S.gun - (H.gosterGun === undefined ? -99 : H.gosterGun) < 3) return false;
  return H.durum === 'kadro' && !!H.zamBekleyen;
}
function hamzaModalAc(elle) {
  const H = S.hamza;
  if (!elle && H.durum === 'teklif') { H.soru = (H.soru || 0) + 1; H.hayirGun = S.gun; if (hamzaDogruZaman()) H.esikSoru = true; }   // açılıp kabul edilmezse "şimdilik hayır" sayılır
  H.gosterGun = S.gun; UI.modal = { tip: 'hamza' };
}

function hamzaKabul() {
  if (hamzaDurum() !== 'teklif') return;
  const H = S.hamza;
  Object.assign(H, { durum: 'kadro', ad: HAMZA_AD, seviye: HAMZA_SEVIYE, maas: hamzaMaasTeklif(), moral: 90, ise: S.gun, zamSon: S.gun, mesajSon: S.gun, zamBekleyen: false, gunSon: 0 });
  hamzaOperatorKur();
  bildir('Hamza Usta kadroya katıldı: Stajyer sorumlusu ve gündüz vardiyasında usta operatör. Stajyerler daha hızlı öğrenecek, acemi hataları azalacak. Aylık ' + tl(H.maas) + '.', 'iyi');
  kaydet();
}
function hamzaZamKarar(ver) {
  const H = S.hamza; if (!hamzaKadroda() || !H.zamBekleyen) return;
  H.zamBekleyen = false; H.zamSon = S.gun;
  if (ver) {
    H.maas = Math.round(H.maas * (1 + HAMZA_ZAM_ORAN) / 100) * 100; H.moral = Math.min(100, H.moral + 10);
    hamzaLog('Hamza Usta: Sağ ol patron, bu güveni boşa çıkarmam. Çırakları ayağa kaldıracağım.');
  } else {
    H.moral = Math.max(35, H.moral - 8);
    hamzaLog('Hamza Usta: Peki patron, ben işime bakarım. Çırakların hatırı var, bırakıp gitmem.');
  }
  kaydet();
}

const HAMZA_MESAJLARI = [
  'Hamza Usta: {ad} bugün ilk parçasını hatasız çıkardı.',
  'Hamza Usta: {ad} artık talaşı süpürürken bile ölçü alıyor. Bu çocuktan usta olur.',
  'Hamza Usta: {ad} uç değiştirmeyi bugün gözümün içine baka baka öğrendi.',
  'Hamza Usta: {ad} mikrometre okumayı bugün öğrendi, bir daha sormadı.',
  'Hamza Usta: {ad} bugün erken geldi, çayı da o demledi. İyi işaret.',
  'Hamza Usta: {ad} soğutma sıvısının kokusundan makinenin sıkıştığını anladı. Elinde sezgi var.'
];
const HAMZA_GENEL = [
  'Hamza Usta: Çırak yetiştirmek de tezgâh gibidir patron, sabır ister, ayarı bozulursa iş çıkmaz.',
  'Hamza Usta: Genç kan lazım bu sanayiye. Okulun kapısı bize hep açık olsun.',
  'Hamza Usta: Bugün çaylar benden. Atölyede huzur varsa iş kendiliğinden döner.',
  'Hamza Usta: İlk gün el titrer, üçüncü ayda tezgâh konuşur. Acele yok.'
];
const HAMZA_KUSGUN = ['Hamza Usta: Ben işime bakarım patron, hatır meselesi yok.', 'Hamza Usta: Çocuklar sağ olsun, onlar olmasa çoktan sıkılırdım.'];

function hamzaGunluk() {
  const H = S.hamza;
  if (!H) { hamzaKontrol(); return; }
  if (H.durum !== 'kadro' || H.gunSon === S.gun) return;       // günde bir kez (tesis döngüsünden bağımsız)
  H.gunSon = S.gun;
  hamzaOperatorKur();     // eski kayıtlarda Hamza varsa operatör kaydı yoksa kurulur; makineye atama otomatik/elle yapılır
  // Emekli usta: zam istemez, ayrılmaz (sadakat sabit yüksek); eski kayıtta maaş yeni değere iner
  H.zamBekleyen = false; H.moral = 100;
  if (!H.emekli) { H.emekli = true; H.maas = Math.min(H.maas, hamzaMaasTeklif()); }
  if (S.gun - H.mesajSon >= HAMZA_MESAJ_ARALIK && Math.random() < 0.5) {
    H.mesajSon = S.gun;
    const L = hamzaTumStajyerler().filter(s => !s.mezun);
    if (H.moral < 55 && Math.random() < 0.5) hamzaLog(sec(HAMZA_KUSGUN));
    else if (L.length) hamzaLog(sec(HAMZA_MESAJLARI).replace('{ad}', sec(L).ad));
    else hamzaLog(sec(HAMZA_GENEL));
  }
}
function hamzaMezunMesaj(st) {
  if (hamzaKadroda()) hamzaLog('Hamza Usta: ' + st.ad + ' mezun oldu. Çırağı uğurlarken insanın gözü doluyor.');
}

// ---- Görünüm ----
function hamzaKart() {
  const D = hamzaDurum(), H = S.hamza;
  if (D === 'yok') return '';
  const baslik = HAMZA_UNVAN + ' · ' + HAMZA_AD;
  if (D === 'teklif') return '<div class="kart hamza-kart"><div class="hamza-ust">' + ART.hamza(56) + '<div><h3>' + baslik + '</h3><div class="etiketler"><span class="et hamza-rozet">Efsane usta</span></div></div></div>' +
    '<div class="alt">Hamza Usta seninle çalışmak istiyor.</div><div class="butonlar"><button class="btn birincil" data-act="hamzaac">Hamza Usta\'yı dinle</button></div></div>';
  return '<div class="kart hamza-kart"><div class="hamza-ust">' + ART.hamza(56) + '<div><h3>' + baslik + '</h3><div class="etiketler"><span class="et hamza-rozet">Efsane usta</span><span class="et iyi">Emekli usta</span><span class="et">Seviye ' + H.seviye + '</span></div></div></div>' +
    '<div class="alt">' + HAMZA_HIKAYE + '</div><div class="alt">' + HAMZA_TANITIM + '</div>' +
    '<div class="satir"><span>Stajyer tecrübesi</span><b>+%30</b></div><div class="satir"><span>Acemi hataları</span><b>-%50</b></div>' +
    '<div class="satir"><span>Mezunlar</span><b>1 seviye yüksek başlar</b></div><div class="satir"><span>Okul itibarı</span><b>daha hızlı artar</b></div>' +
    '<div class="satir"><span>Maaş</span><b>' + tl(H.maas) + '/ay</b></div><div class="satir"><span>Moral</span><b>%' + Math.round(H.moral) + '</b></div>' +
    '<div class="satir"><span>Makinesi</span><b>' + (hamzaMakine() ? hamzaMakine().ad + ' · gündüz' : 'atanmadı') + '</b></div>' +
    '<div class="alt">Gündüz vardiyasında usta operatör olarak üretim yapar (stajyer sayısı ' + HAMZA_YAVAS_ESIK + '\'ü geçerse makinede %20 yavaşlar). Stajyer görevlerini kendisi dağıtır. Yalnız gündüz çalışır (gece ve hafta sonu yok), zam istemez. Kadrodan çıkarılamaz, ayrılmaz; tüm tesislerin stajyerlerine etkisi vardır.</div></div>';
}
function hamzaModalIc() {
  const H = S.hamza;
  if (!H) return '<div class="bos-mesaj">Hamza Usta yok.</div>';
  if (H.durum === 'teklif') return '<div class="hamza-ust">' + ART.hamza(72) + '<div><h3>Hamza Usta seninle çalışmak istiyor</h3><div class="etiketler"><span class="et hamza-rozet">Efsane usta</span></div></div></div>' +
    '<div class="defter-ip"><b>' + HAMZA_UNVAN + ' · ' + HAMZA_AD + '</b><span class="et iyi">Emekli usta</span> ' + HAMZA_HIKAYE + ' ' + HAMZA_TANITIM + '</div>' +
    '<div class="satir"><span>Seviye</span><b>' + HAMZA_SEVIYE + '</b></div><div class="satir"><span>Maaş</span><b>' + tl(hamzaMaasTeklif()) + '/ay</b></div>' +
    '<div class="alt">Gündüz vardiyasında usta operatör olarak bir makinede üretim yapar (kadroda operatör yerine geçer). Stajyerlerin tecrübesi +%30, acemi hataları -%50, yardımcı iş verimi x1,35; kontenjan +' + STAJ_HAMZA_EK + '. Mezunlar bir seviye yüksek başlar. Görevleri kendisi dağıtır. Kadrodan çıkarılamaz.</div>' + giderOzet(hamzaMaasTeklif()) +
    (hamzaDogruZaman() ? '<div class="alt"><span class="et iyi">Doğru zaman</span> Son 90 günlük gelir ' + tl(hamzaGelir90()) + ' (eşik ' + tl(HAMZA_GELIR_ESIK) + ').</div>' :
      '<div class="hamza-uyari">Atölye henüz küçük, Hamza\'nın maaşı ağır gelebilir. Gelir ' + tl(HAMZA_GELIR_ESIK) + ' üstüne çıkınca tekrar teklif gelecek.<small>Son 90 günlük gelir ' + tl(hamzaGelir90()) + ' / ' + tl(HAMZA_GELIR_ESIK) + '</small></div>') +
    '<div class="butonlar"><button class="btn" data-act="hamzahayir">Şimdilik hayır</button><button class="btn ' + (hamzaDogruZaman() ? 'birincil' : '') + '" data-act="hamzakabul">' + (hamzaDogruZaman() ? 'Kadroya al' : 'Yine de al') + '</button></div>';
  if (H.zamBekleyen) {
    const yeni = Math.round(H.maas * (1 + HAMZA_ZAM_ORAN) / 100) * 100;
    return '<div class="hamza-ust">' + ART.hamza(72) + '<div><h3>Hamza Usta zam istiyor</h3></div></div>' +
      '<div class="defter-ip"><b>Hamza Yiğit</b>Patron, çıraklara emek verdim; hayat da pahalı. Hakkımı helal etmen için küçük bir zam rica ederim.</div>' +
      '<div class="satir"><span>Şimdiki maaş</span><b>' + tl(H.maas) + '/ay</b></div><div class="satir"><span>İstediği (%' + Math.round(HAMZA_ZAM_ORAN * 100) + ')</span><b>' + tl(yeni) + '/ay</b></div>' +
      '<div class="alt">Reddedersen ayrılmaz; sadece morali biraz düşer.</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="hamzazam" data-s="ver">Zam ver</button><button class="btn" data-act="hamzazam" data-s="red">Reddet</button></div>';
  }
  return '<div class="bos-mesaj">Konuşacak bir şey yok.</div>';
}
// İşe alım ekranı (Yöneticiler grubu): yokken kilitli/özel, teklifteyken özel aday
function iaHamza(add) {
  const D = hamzaDurum();
  if (D === 'kadro') return;
  if (D === 'teklif') add({ rol: 'hamza', grup: 'yon', id: 'hamza', ad: HAMZA_AD, rolAd: HAMZA_UNVAN, seviye: HAMZA_SEVIYE, maas: hamzaMaasTeklif(), hemen: true,
    oz: { ad: 'Efsane usta', aciklama: HAMZA_TANITIM + ' Stajyer tecrübesi +%30, acemi hatası -%50, mezunlar +1 seviye.' }, etiket2: 'Emekli usta', hire: () => hamzaKabul(), var: () => hamzaDurum() === 'teklif' });
  else add({ rol: 'hamza', grup: 'yon', id: 'kilit-hamza', ad: HAMZA_AD, rolAd: HAMZA_UNVAN, maas: 0, etiket2: 'Efsane usta', kilit: 'Stajyer sorumlusu Hamza Yiğit: okul protokolü varken ve en az ' + HAMZA_TETIK_STAJ + ' stajyer çalışırken kendisi gelir', hire: () => {}, var: () => true });
}
const HAMZA_EYLEM = {
  hamzaac: () => { if (hamzaDurum() === 'teklif') hamzaModalAc(true); },
  hamzakabul: () => { hamzaKabul(); UI.modal = null; },
  hamzahayir: () => { if (S.hamza && S.hamza.durum === 'teklif') { S.hamza.hayirGun = S.gun; if (hamzaDogruZaman()) S.hamza.esikSoru = true; kaydet(); } UI.modal = null; },
  hamzazam: d => { hamzaZamKarar(d.s === 'ver'); UI.modal = null; }
};
