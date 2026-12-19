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

function showRewardedAd(onReward, onClose) {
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
