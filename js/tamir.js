'use strict';
/* =====================================================================
   tamir.js — Arıza tamiri: otomatik başlatma, büyük tamirde karar, servis borcu (v117)
   - ₺25.000'e kadar: arıza anında tamir kendiliğinden başlar, tutar kasadan düşer (kasa yetmezse servise 30 gün vadeli borç).
   - ₺25.000 üstü: kritik bildirim + atölyede rozet + karar ekranı (Tamir et / Makineyi sat); 1 gün içinde karar çıkmazsa tamir kendiliğinden başlar.
   - Makine tamirdeyken m.tamir = {bitis, ad, ucret} ve m.durSaat = TAMIR_DUR (üretim, atama ve sorumlu mantığı durSaat'e zaten bakar).
   - 30 günde 3. arıza: "büyük bakım ya da sat" önerisi (olay 'cokariza').
   ===================================================================== */
const KUCUK_ARIZA_LIMIT = 2000, KUCUK_ARIZA_PARCA = 0.30, KUCUK_ARIZA_SAAT = 5;   // ≤₺2.000: sorumlu/ayar operatörü kendisi onarır, yalnız parça parası, yarım gün
const TAMIR_OTO_LIMIT = 25000;         // bu tutara kadar tamir kendiliğinden başlar
const TAMIR_KARAR_GUN = 1;             // limit üstünde karar süresi
const SERVIS_BORC_VADE = 30;           // kasa yetmezse servise borç vadesi
const ARIZA_SIK_GUN = 30, ARIZA_SIK_SAYI = 3;
const BUYUK_BAKIM_CARPAN = 4, BUYUK_BAKIM_GUN = 3, BUYUK_BAKIM_ETKI_GUN = 120, BUYUK_BAKIM_ORAN = 0.4;
const TAMIR_DUR = 9999;                // makineSaat saat başına 1 azaltır; gün sonu temizliği m.tamir olanı atlar

const arizaVarsayilanDetay = m => ({ ad: 'Arıza', buyuk: false, ucret: Math.round(makineDef(m).onarimUcret * ARIZA_KUCUK_UCRET / 10) * 10 });
// Tamir süresi (gün): küçük arıza 1, büyük arıza 2, limit üstü 3
const tamirSure = det => det.buyuk ? (det.ucret > TAMIR_OTO_LIMIT ? 3 : 2) : 1;
const tamirdeMi = m => !!(m && m.tamir);
const tamirKararBekleyen = () => S.makineler.filter(m => m.arizaTur === 'ariza' && m.arizaBekle);

// Ücreti öder; kasa yetmezse servise borç yazar. {borc:true|false}
// Küçük arızayı kendisi onarabilecek biri var mı: vardiya sorumlusu ya da hazır ayar operatörü
// Günlük özet (Mesai bitti bildirimine eklenir)
const kucukOnarimOzet = () => S.kucukBugun && S.kucukBugun.gun === S.gun && S.kucukBugun.n ? ' Bugün ' + S.kucukBugun.n + ' küçük arıza ' + (S.kucukBugun.kim ? S.kucukBugun.kim + ' tarafından ' : 'kendi kendine ') + 'onarıldı (parça ' + tl(S.kucukBugun.tutar) + ').' : '';
const kucukOnarimYapan = () => S.sorumlu || (S.personel || []).find(p => p.ayar && typeof operatorHazir === 'function' && operatorHazir(p)) || null;
function kucukOnarim(m, det) {
  if (det.ucret > KUCUK_ARIZA_LIMIT || !kucukOnarimYapan()) return false;
  const parca = Math.round(det.ucret * KUCUK_ARIZA_PARCA / 10) * 10;
  if (S.para < parca) return false;
  paraEkle(-parca);
  m.arizaTur = null; m.arizaDetay = null; m.arizaBekle = 0; m.servisBitis = 0; m.farkSaat = 0; m.ilerleme = 0;
  m.durSaat = KUCUK_ARIZA_SAAT; m.durSebep = 'Küçük arıza onarılıyor';
  if (!S.kucukBugun || S.kucukBugun.gun !== S.gun) S.kucukBugun = { gun: S.gun, n: 0, tutar: 0, kim: '' };
  S.kucukBugun.n++; S.kucukBugun.tutar += parca; S.kucukBugun.kim = (kucukOnarimYapan().ad || '').split(' ')[0];
  S.istat.kucukOnarim = (S.istat.kucukOnarim || 0) + 1; S.istat.kucukTutar = (S.istat.kucukTutar || 0) + parca;
  S.istat.tamirSay = (S.istat.tamirSay || 0) + 1; S.istat.tamirGun = (S.istat.tamirGun || 0) + 0.5;
  S.istat.tamirTutar = (S.istat.tamirTutar || 0) + parca;
  if (S.vard) { const v = suVardiya(); if (S.vard.devir[v]) S.vard.devir[v].onarim = (S.vard.devir[v].onarim || 0) + 1; }
  return true;
}
function tamirOde(m, ucret, ad) {
  S.istat.tamirTutar = (S.istat.tamirTutar || 0) + ucret;
  if (S.para >= ucret) { paraEkle(-ucret); return false; }
  S.borclar.push({ id: yeniId(), tur: 'servis', ad: 'Servis borcu · ' + kisaAd(m), tutar: ucret, vade: S.gun + SERVIS_BORC_VADE, makineId: m.id, neden: ad });
  S.istat.servisBorc = (S.istat.servisBorc || 0) + 1;
  return true;
}

// Tamiri başlatır (arıza ya da büyük bakım). sec: {ad, ucret, sure, oto, neden}
function tamirBaslat(m, sec) {
  const det = m.arizaDetay || arizaVarsayilanDetay(m);
  const ad = sec && sec.ad || det.ad, ucret = sec && sec.ucret != null ? sec.ucret : det.ucret, sure = sec && sec.sure || tamirSure(det);
  const borc = tamirOde(m, ucret, ad);
  const bekledi = m.arizaBas != null ? Math.max(0, S.gun - m.arizaBas) : 0;
  m.arizaTur = null; m.arizaDetay = null; m.arizaBekle = 0; m.servisBitis = 0; m.farkSaat = 0; m.ilerleme = 0;
  m.tamir = { bitis: S.gun + sure, ad, ucret };
  m.durSaat = TAMIR_DUR; m.durSebep = 'Tamirde · gün ' + (S.gun + sure) + '\'e kadar';
  S.istat.tamirSay = (S.istat.tamirSay || 0) + 1;
  S.istat.tamirGun = (S.istat.tamirGun || 0) + sure + bekledi;      // arızanın başından tamirin sonuna makinenin durduğu gün
  if (ucret > TAMIR_OTO_LIMIT) S.istat.ariza25 = (S.istat.ariza25 || 0) + 1;
  S.olaylar = S.olaylar.filter(o => !(o.tip === 'servis' && o.makineId === m.id));
  if (UI && UI.modal && UI.modal.tip === 'tamirkarar' && UI.modal.makineId === m.id) UI.modal = null;
  bildir(m.ad + ' ' + (sec && sec.neden ? sec.neden : 'arızalandı,') + ' ' + (sec && sec.ad === 'Büyük bakım' ? 'bakım' : 'tamir') + ' ' + tl(ucret) + ', ' + sure + ' gün sürecek.' + (borc ? ' Kasada para yok: tutar servise borç yazıldı (' + SERVIS_BORC_VADE + ' gün vadeli).' : ''),
    borc ? 'uyari' : 'bilgi', { sev: borc ? 1 : 0, popup: false, git: { sekme: 'atolye', makine: m.id } });
}

// Yeni arıza (game.js arizaUret çağırır): küçükse hemen tamir, limit üstündeyse karar bekler
function arizaKarar(m, tasima) {
  const det = m.arizaDetay || (m.arizaDetay = arizaVarsayilanDetay(m));
  if (!tasima) {
    m.arizaGun = (m.arizaGun || []).filter(g => S.gun - g < ARIZA_SIK_GUN); m.arizaGun.push(S.gun);
    m.arizaBas = S.gun;
  }
  if (kucukOnarim(m, det)) { /* sessiz: yalnız vardiya özetine yazılır */ }
  else if (det.ucret <= TAMIR_OTO_LIMIT) tamirBaslat(m);
  else {
    m.arizaBekle = S.gun + TAMIR_KARAR_GUN;
    bildir(m.ad + ' arızalandı: ' + det.ad + '. Tamir ' + tl(det.ucret) + ' (' + tamirSure(det) + ' gün). Karar ver: tamir et ya da makineyi sat. Karar vermezsen gün ' + m.arizaBekle + '\'de tamir kendiliğinden başlar.', 'kotu',
      { sev: 2, onemli: true, git: { sekme: 'atolye', makine: m.id, modal: 'tamirkarar' } });
  }
  if (!tasima && m.arizaGun.length >= ARIZA_SIK_SAYI && S.gun >= (m.sikSor || 0) && !S.olaylar.some(o => o.tip === 'cokariza' && o.makineId === m.id)) {
    m.sikSor = S.gun + ARIZA_SIK_GUN;
    S.olaylar.push({ tip: 'cokariza', makineId: m.id });
  }
}

// Eski kayıttan kalan, kararsız arıza / ucuz servis: yeni kurala göre işlenir
function tamirEskiKayit(m) {
  if (m.arizaTur !== 'ariza' || m.arizaBekle || m.tamir) return;
  if (m.servisBitis) { m.tamir = { bitis: m.servisBitis, ad: 'Servis', ucret: 0 }; m.arizaTur = null; m.arizaDetay = null; m.servisBitis = 0; m.durSaat = TAMIR_DUR; m.durSebep = 'Tamirde'; }
  else arizaKarar(m, true);
}
function tamirYukle() { for (const m of S.makineler) tamirEskiKayit(m); S.olaylar = S.olaylar.filter(o => o.tip !== 'servis'); }

// Günlük: biten tamirler, süresi dolan kararlar, servis borçları, eski kayıttan kalan arızalar
function tamirGunluk() {
  for (const m of S.makineler) {
    tamirEskiKayit(m);
    if (m.tamir && S.gun >= m.tamir.bitis) {
      m.tamir = null; m.durSaat = 0; m.durSebep = '';
      if (CEVRIMDISI.aktif) CEVRIMDISI.rapor.tamir++;
      bildir(kisaAd(m) + ': tamir bitti, makine çalışmaya hazır.', 'iyi', { sev: 0, popup: false });
    }
    if (m.arizaTur === 'ariza' && m.arizaBekle && S.gun >= m.arizaBekle) {
      tamirBaslat(m, { neden: 'için karar verilmediğinden tamir kendiliğinden başlatıldı,', oto: true });
    }
  }
  S.olaylar = S.olaylar.filter(o => o.tip !== 'servis');
  for (const b of S.borclar.filter(x => x.tur === 'servis' && S.gun >= x.vade)) {
    paraEkle(-b.tutar);
    S.borclar = S.borclar.filter(x => x.id !== b.id);
    bildir('Servis borcu ödendi: ' + b.ad.replace('Servis borcu · ', '') + ' ' + tl(b.tutar) + '.', 'bilgi', { sev: 0, popup: false });
  }
}
// Maaş gününe kadar vadesi gelecek servis borçları (maaş günü emniyeti odenecekToplam'a ekler)
const servisBorcuVadeli = (sonGun = S.gun + maasaKalan()) => S.borclar.filter(b => b.tur === 'servis' && b.vade <= sonGun).reduce((t, b) => t + b.tutar, 0);
const servisBorcuToplam = () => S.borclar.filter(b => b.tur === 'servis').reduce((t, b) => t + b.tutar, 0);

// Makineyi satar: üstündeki iş bekleyen işe döner
function tamirSat(m) {
  if (!m) return false;
  if (makineBabaMi(m)) { toast('Babanın tezgâhı satılamaz.', 'uyari'); return false; }
  if (S.makineler.length <= 1) { toast('Son tezgâhı satamazsın.', 'uyari'); return false; }
  if (!makineAlisFiyat(m)) { toast('Bu tezgâh ikinci el piyasasında satılmaz.', 'uyari'); return false; }
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  if (o) { o.makineId = null; o.programli = false; }
  m.siparisId = null; m.ilerleme = 0; m.tamir = null; m.durSaat = 0; m.arizaBekle = 0;
  S.olaylar = S.olaylar.filter(x => !(x.makineId === m.id && (x.tip === 'cokariza' || x.tip === 'servis')));
  return makineSat(m.id, true);
}

function buyukBakim(m) {
  if (!m) return;
  const ucret = Math.round(makineDef(m).bakimUcret * BUYUK_BAKIM_CARPAN / 10) * 10;
  m.bbGun = S.gun; m.arizaGun = []; m.sonBakim = S.gun; m.ekAsinma = 0;
  if (m.tamir) {                                              // zaten tamirde: tamir uzar
    const borc = tamirOde(m, ucret, 'Büyük bakım');
    m.tamir.bitis += BUYUK_BAKIM_GUN; m.durSebep = 'Büyük bakım · gün ' + m.tamir.bitis + '\'e kadar';
    bildir(m.ad + ' büyük bakıma alındı: ' + tl(ucret) + ', ' + BUYUK_BAKIM_GUN + ' gün daha sürecek. Önümüzdeki ' + BUYUK_BAKIM_ETKI_GUN + ' gün arıza ihtimali belirgin azalır.' + (borc ? ' Tutar servise borç yazıldı.' : ''), 'bilgi', { sev: 0, popup: false });
  } else tamirBaslat(m, { ad: 'Büyük bakım', ucret, sure: BUYUK_BAKIM_GUN, neden: 'büyük bakıma alındı,' });
}

// ---- Arayüz parçaları ----
const tamirDurumMetin = m => m.tamir ? 'Tamirde · ' + Math.max(0, m.tamir.bitis - S.gun) + ' gün kaldı' : 'Tamir kararı bekliyor';
function tamirKararKarti() {
  const L = tamirKararBekleyen();
  if (!L.length) return '';
  return '<div class="kart proje-kart tamir-kart"><div class="kart-ust"><h3>Tamir kararı bekliyor</h3><span class="et uyari">' + L.length + ' makine</span></div>' +
    L.map(m => '<div class="satir"><span>' + m.ad + ' · ' + tl(m.arizaDetay.ucret) + ' · gün ' + m.arizaBekle + '\'de otomatik</span><button class="btn kucuk birincil" data-act="tamirkararac" data-id="' + m.id + '">Karar ver</button></div>').join('') + '</div>';
}
function tamirKararIc(m) {
  if (!m || m.arizaTur !== 'ariza' || !m.arizaDetay) return '<div class="bos-mesaj">Bu makine için bekleyen tamir kararı yok.</div>';
  const det = m.arizaDetay, v = makineDeger(m);
  const satEngel = makineBabaMi(m) ? 'Babanın tezgâhı satılamaz.' : S.makineler.length <= 1 ? 'Son tezgâhı satamazsın.' : !makineAlisFiyat(m) ? 'Bu tezgâh ikinci el piyasasında satılmaz.' : '';
  return '<div class="defter-ip"><b>' + m.ad + ' arızalandı</b>' + det.ad + '. Tamir ' + tl(det.ucret) + ', ' + tamirSure(det) + ' gün sürer. Karar vermezsen gün ' + m.arizaBekle + '\'de tamir kendiliğinden başlar.</div>' +
    '<div class="satir"><span>Kasa</span><b>' + tl(S.para) + '</b></div>' +
    '<button class="secenek" data-act="tamirkarar" data-s="tamir" data-id="' + m.id + '"><div><b>Tamir et · ' + tl(det.ucret) + '</b><small>' + (S.para >= det.ucret ? 'Tutar kasadan düşer' : 'Kasada yeterli para yok: tutar servise borç yazılır, ' + SERVIS_BORC_VADE + ' gün vadeli') + '</small></div></button>' +
    '<button class="secenek' + (satEngel ? ' pasif' : '') + '" data-act="tamirkarar" data-s="sat" data-id="' + m.id + '"><div><b>Makineyi sat · ' + tl(v.toplam) + '</b><small>' + (satEngel || 'İkinci el piyasasına gider; üstündeki iş sıraya döner') + '</small></div></button>' +
    '<div class="alt">Pencereyi kapatmak kararı ertelemek sayılır; süre dolunca tamir otomatik başlar.</div>';
}
function cokArizaIc(o) {
  const m = makineBul(o.makineId);
  if (!m) return '<div class="bos-mesaj">Makine artık yok.</div>';
  const ucret = Math.round(makineDef(m).bakimUcret * BUYUK_BAKIM_CARPAN / 10) * 10, v = makineDeger(m);
  const satEngel = makineBabaMi(m) ? 'Babanın tezgâhı satılamaz.' : S.makineler.length <= 1 ? 'Son tezgâhı satamazsın.' : !makineAlisFiyat(m) ? 'Bu tezgâh ikinci el piyasasında satılmaz.' : '';
  return '<div class="defter-ip"><b>Bu makine çok arıza yapıyor</b>' + m.ad + ' son ' + ARIZA_SIK_GUN + ' günde ' + (m.arizaGun || []).length + ' kez arızalandı. Büyük bakım ya da satış düşün.</div>' +
    '<button class="secenek" data-act="cokariza" data-s="bakim" data-id="' + m.id + '"><div><b>Büyük bakım · ' + tl(ucret) + '</b><small>' + BUYUK_BAKIM_GUN + ' gün durur; sonraki ' + BUYUK_BAKIM_ETKI_GUN + ' gün arıza ihtimali %' + Math.round((1 - BUYUK_BAKIM_ORAN) * 100) + ' azalır</small></div></button>' +
    '<button class="secenek' + (satEngel ? ' pasif' : '') + '" data-act="cokariza" data-s="sat" data-id="' + m.id + '"><div><b>Makineyi sat · ' + tl(v.toplam) + '</b><small>' + (satEngel || 'İkinci el piyasasına gider; üstündeki iş sıraya döner') + '</small></div></button>' +
    '<button class="secenek" data-act="cokariza" data-s="devam" data-id="' + m.id + '"><div><b>Böyle devam</b><small>Bir ay boyunca bu öneri tekrar sorulmaz</small></div></button>';
}

const TAMIR_EYLEM = {
  tamirkararac: d => { UI.modal = { tip: 'tamirkarar', makineId: +d.id }; },
  tamirkarar: d => {
    const m = makineBul(+d.id);
    if (!m || m.arizaTur !== 'ariza') { UI.modal = null; return; }
    if (d.s === 'tamir') { tamirBaslat(m, { neden: 'tamire alındı,' }); UI.modal = null; }
    else if (d.s === 'sat') { if (tamirSat(m)) UI.modal = null; }
  },
  cokariza: d => {
    const m = makineBul(+d.id);
    S.olaylar = S.olaylar.filter(o => !(o.tip === 'cokariza' && o.makineId === +d.id)); UI.modal = null;
    if (!m) return;
    if (d.s === 'bakim') buyukBakim(m);
    else if (d.s === 'sat') tamirSat(m);
  }
};
