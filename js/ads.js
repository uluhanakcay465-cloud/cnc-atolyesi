'use strict';
/* =====================================================================
   ads.js — Ödüllü reklam (ŞİMDİLİK SAHTE / placeholder).

   showRewardedAd(onReward, onClose)
     onReward : reklam bitince oyuncu "Ödülü al"a basarsa çağrılır
     onClose  : (isteğe bağlı) pencere her durumda kapanınca çağrılır
                (oyun hızını geri yüklemek için kullanılıyor)

   İLERİDE: Gerçek AdMob reklamını bağlarken sadece bu fonksiyonun içini değiştir.
   Reklam başarıyla izlenirse onReward(), her durumda sonunda onClose() çağır.
   Oyunun geri kalanı bu iki çağrıdan başka bir şeye bağlı değildir.
   ===================================================================== */

// ---- İzin adımları (YER TUTUCU) ----
// Gerçek reklam bağlanırken sırayla doldurulacak:
//  1. Avrupa (EEA/UK) rıza penceresi: Google UMP SDK ya da onaylı bir CMP. Rıza yoksa kişiselleştirilmemiş reklam ya da reklam yok.
//  2. iOS 14.5+ izleme izni (App Tracking Transparency): NSUserTrackingUsageDescription metni + requestTrackingAuthorization.
//  3. Reklam SDK'sı ancak izin adımlarından sonra başlatılır; çocuklara yönelik etiket / yaş derecelendirmesi ile uyumlu olmalı.
let REKLAM_IZIN_HAZIR = false;
const REKLAM_IZIN = { riza: 'bilinmiyor', izleme: 'bilinmiyor' };      // 'bilinmiyor' | 'verildi' | 'reddedildi' | 'gerekmiyor'
function reklamRizaGerekli() { return false; }                          // TODO: UMP sonucu (Avrupa'da true)
function reklamIzlemeGerekli() { return false; }                        // TODO: yalnız iOS'ta true
function reklamRizaIste() { REKLAM_IZIN.riza = 'gerekmiyor'; return Promise.resolve(REKLAM_IZIN.riza); }     // TODO: UMP penceresi
function reklamIzlemeIste() { REKLAM_IZIN.izleme = 'gerekmiyor'; return Promise.resolve(REKLAM_IZIN.izleme); } // TODO: ATT penceresi
function reklamIzinleri() {
  const a = reklamRizaGerekli() ? reklamRizaIste() : Promise.resolve('gerekmiyor');
  return a.then(() => reklamIzlemeGerekli() ? reklamIzlemeIste() : 'gerekmiyor');
}
// Reklam sunulabilir mi? Yayın modunda yalnız gerçek reklam varsa; test kayıtlarında sahte reklam çalışır.
const reklamSunulur = () => !YAYIN_MODU || REKLAM_GERCEK;

function showRewardedAd(onReward, onClose) {
  if (!reklamSunulur()) { if (typeof onClose === 'function') onClose(); return; }      // yayın modu: sahte reklam yok
  if (!REKLAM_IZIN_HAZIR) { REKLAM_IZIN_HAZIR = true; reklamIzinleri().then(() => showRewardedAd(onReward, onClose)); return; }
  const kap = document.getElementById('telefon') || document.body;
  const el = document.createElement('div');
  el.className = 'reklam';
  el.innerHTML =
    '<div class="reklam-etiket">REKLAM (TEST)</div>' +
    '<div class="reklam-icerik"><div class="reklam-ad">Reklam oynatılıyor...</div>' +
    '<div class="reklam-sayac" id="reklamSayac">' + REKLAM_SURE + '</div>' +
    '<div class="reklam-not">Bu sahte bir reklamdır. Gerçek reklam daha sonra eklenecek.</div></div>' +
    '<button class="reklam-btn" id="reklamAl" style="display:none">Ödülü al</button>' +
    '<button class="reklam-kapat" id="reklamKapat">Kapat (ödül yok)</button>';
  kap.appendChild(el);

  let kalan = REKLAM_SURE, bitti = false, odulAlindi = false;
  const kapat = () => {
    if (bitti) return;
    bitti = true;
    clearInterval(zaman);
    el.remove();
    if (typeof onClose === 'function') onClose();
  };
  const zaman = setInterval(() => {
    kalan--;
    const sayac = el.querySelector('#reklamSayac');
    if (kalan > 0) { sayac.textContent = kalan; return; }
    clearInterval(zaman);
    sayac.textContent = '✓';
    el.querySelector('.reklam-ad').textContent = 'Reklam bitti';
    el.querySelector('#reklamAl').style.display = 'flex';
    el.querySelector('#reklamKapat').style.display = 'none';
  }, 1000);

  // pointerup: sayfadaki çift dokunma engelleyicisiyle çakışmasın
  el.querySelector('#reklamAl').addEventListener('pointerup', () => {
    if (odulAlindi || kalan > 0) return;
    odulAlindi = true;
    if (typeof onReward === 'function') onReward();
    kapat();
  });
  el.querySelector('#reklamKapat').addEventListener('pointerup', kapat);
}
