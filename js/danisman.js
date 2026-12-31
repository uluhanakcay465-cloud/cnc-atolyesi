'use strict';
/* =====================================================================
   danisman.js — Yatırım danışmanı (Ofis üstü kart). Görünür tesisin darboğazlarına bakar, en çok 3 öneri verir;
   her öneri maliyet + tahmini etkiyle yazılır, onay penceresiyle tek dokunuşla uygulanır.
   Öneri türleri: CAM beklemesi (CAM'ci / yazılım), dolu makine türü (makine / yer), kalite puanı (kadro / cihaz / kalibrasyon),
   iş az (fuar / satış uzmanı).
   Kural: işlem sonrası kasa 2 aylık gider yedeğinin altına inecekse öneri gösterilmez.
   Genel müdür varsa "Genel müdür uygulasın" ayarı: haftada en çok bir öneri, kasanın %X'ini (varsayılan %20) aşmayan.
   Durum: S.ayarlar.danGm (bool), S.ayarlar.danOran (0.1-0.3), S.danisman { gmSon, log }. Eski kayıtlarda alan yoksa varsayılan.
   ===================================================================== */

const DAN = { BEKLE: 21, MAX: 3, YEDEK_AY: 2, DOLULUK: 85, KUYRUK: 1.5, KALITE_ALT: 65, GM_ARALIK: 7, ORANLAR: [0.1, 0.2, 0.3] };
const DAN_MAKINE = { eks3: 'formosa850', eks32: 'takumi32', eks5: 'takumi5', kopru: 'ponte3020' };
const danGmAcik = () => !!(S.ayarlar && S.ayarlar.danGm) && typeof gmVar === 'function' && gmVar();
const danOran = () => (S.ayarlar && S.ayarlar.danOran) || 0.2;
const danYedekOk = maliyet => S.para - maliyet >= DAN.YEDEK_AY * aylikGider();
const danOn = x => Math.round(x * 100);

let DAN_ONB = null;
function danOneriler() {
  const k = S.gun * 100 + S.saat + ':' + (typeof SUBE_CUR !== 'undefined' ? SUBE_CUR : '') + ':' + Math.round(S.para / 1000) + ':' + S.makineler.length;
  if (DAN_ONB && DAN_ONB.k === k && DAN_ONB.s === S) return DAN_ONB.v;
  const L = [];
  try { danCam(L); danMakine(L); danKalite(L); danIsAz(L); } catch (e) { /* danışman oyunu asla bozmasın */ }
  const D = S.danisman, sb = typeof SUBE_CUR !== 'undefined' ? SUBE_CUR : 'ana';
  const yeni = o => !(D && D.log.some(l => l.id === o.id && l.sube === sb && S.gun - l.gun < DAN.BEKLE));   // aynı öneri uygulandıktan sonra 21 gün tekrar sunulmaz (etki görünsün)
  const v = L.filter(o => yeni(o) && danYedekOk(o.maliyet)).sort((a, b) => b.skor - a.skor).slice(0, DAN.MAX);
  DAN_ONB = { k, s: S, v };
  return v;
}

// ---- 1) CAM beklemesi ----
// Saatlik sayaç (makineKulSaat'ten): her tür için "program bekleyen makine payı" (pb) ve "iş makine bekliyor" payı (mb), ~30 günlük üstel ortalama.
// pb: türün makinelerinden programı yazılan ya da (boş + uygun iş sırada) olanların oranı; mb: sırada iş var ve hiçbir makine programı/işi beklemiyor (hepsi çalışıyor/serviste).
function danSay() {
  const D = S.danisman = S.danisman || { gmSon: 0, log: [] };
  D.mb = D.mb || {};
  const sb = (typeof SUBE_CUR !== 'undefined' && SUBE_CUR) || 'ana', T = D.mb[sb] = D.mb[sb] || {};
  const sirada = S.siparisler.aktif.filter(o => !o.makineId && !o.bitti && !o.projeId && !seriHazirBekler(o));
  for (const t of ['eks3', 'kopru', 'eks32', 'eks5']) {
    const mk = turMakineleri(t).filter(m => !m.atRezerve && S.gun >= m.kurulumGunu);
    if (!mk.length) continue;
    let prog = 0;
    for (const m of mk) {
      if (m.siparisId) { const o = aktifSiparis(m.siparisId); if (o && !o.programli && !o.bitti) prog++; }
      else if (makineMusait(m) && sirada.some(o => makineUygunIs(m, o))) prog++;
    }
    const sr = sirada.some(o => etkinTur(o) === t);
    const r = T[t] = T[t] || { pb: 0, mb: 0, n: 0 }, a = Math.max(1 / 240, 1 / (r.n + 1));
    r.pb += (prog / mk.length - r.pb) * a; r.mb += ((sr && prog === 0 ? 1 : 0) - r.mb) * a; r.n++;
  }
}
const danTur = t => { const D = S.danisman, sb = (typeof SUBE_CUR !== 'undefined' && SUBE_CUR) || 'ana'; return (D && D.mb && D.mb[sb] && D.mb[sb][t]) || null; };
const DAN_PB = 0.15, DAN_MB = 0.3, DAN_MIN_SAAT = 120;      // CAM'e bağlı sayılma eşiği, makine beklemesi eşiği, en az gözlem (saat)
function danCamTur() { let e = null; for (const t of ['eks3', 'kopru', 'eks32', 'eks5']) { const r = danTur(t); if (r && r.n >= DAN_MIN_SAAT && r.pb >= DAN_PB && (!e || r.pb > e.pb)) e = { t, pb: r.pb }; } return e; }
function danCam(L) {
  if (typeof camYukluMu !== 'function') return;
  const ct = danCamTur();
  if (!camYukluMu() && !ct) return;
  const b = Math.max(camBekOran() || 0, ct ? ct.pb : 0), n = camcilar().length, sy = camYazSev();
  const skor = 60 + b * 100;
  const adaylar = (S.camciAdaylari || []).slice().sort((a, c) => c.cam - a.cam || a.maas - c.maas);
  if (adaylar.length && !camFazla()) {
    const a = adaylar[0], art = n ? 1 / (n + 1) : 1, az = Math.round(100 * art * 0.8);
    L.push({ id: 'cam-camci', skor, baslik: 'CAM programcısı al: ' + a.ad + ' (CAM ' + a.cam + '/5)', neden: ct && !camYukluMu() ? TUR_AD[ct.t] + ' makinelerinin %' + danOn(ct.pb) + '\'i program bekliyor: sorun makine değil CAM.' : 'Makine saatinin %' + danOn(b) + '\'i programcı beklemekle kaybediliyor.',
      maliyet: a.maas, maliyetYaz: 'aylık ' + tl(a.maas), etki: 'program beklemesi ≈ -%' + az + ', doluluk ≈ +' + Math.max(1, Math.round(b * 100 * art * 0.8)) + ' puan', yap: () => camciAl(a.id), ok: () => !camFazla() && S.camciAdaylari.some(x => x.id === a.id) });
  }
  if (sy < CAM_YAZ.length - 1 && !camYazEngel(sy + 1)) {
    const y = CAM_YAZ[sy + 1], red = Math.round(100 * (1 - CAM_YAZ[sy].hiz / y.hiz));
    L.push({ id: 'cam-yaz', skor: skor - 5, baslik: 'CAM yazılımını yükselt: ' + y.ad, neden: 'Programcı yetişmiyor; yazılım program yazma süresini kısaltır.',
      maliyet: y.lisans, maliyetYaz: tl(y.lisans) + ' / yıl', etki: 'program süresi -%' + red + ', program beklemesi ≈ -%' + Math.round(red * 0.8), yap: () => camYazAl(sy + 1), ok: () => !camYazEngel(sy + 1) && camYazSev() === sy });
  }
}

// ---- 2) Dolu makine türü ----
function danMakine(L) {
  if (S.makineler.length < 4 || typeof dagilimDoluluk !== 'function') return;
  const q = turKuyruk();
  let en = null;
  for (const t of ['eks3', 'kopru', 'eks32', 'eks5']) {
    const dol = dagilimDoluluk(t), kq = q[t];
    if (dol === null || kq === undefined || dol < DAN.DOLULUK || kq <= DAN.KUYRUK) continue;
    const r = danTur(t);
    if (!r || r.n < DAN_MIN_SAAT || r.pb >= DAN_PB || r.mb < DAN_MB) continue;     // işler program bekliyorsa (CAM) ya da makine beklemiyorsa makine önerilmez
    if (!en || kq > en.kq) en = { t, dol, kq };
  }
  if (!en) return;
  en.mb = danTur(en.t).mb;
  if (S.yerler.some(y => y.gelen && !y.gelen.ikinci && MAKINELER[y.gelen.tip] && makineDefTur(MAKINELER[y.gelen.tip]) === en.t)) return;   // aynı türden makine zaten yolda
  const tip = DAN_MAKINE[en.t], d = MAKINELER[tip], say = turMakineleri(en.t).length || 1;
  const fiyat = makineFiyat(d, false), gerek = yerGerek(d), bos = S.yerler.filter(y => !y.makineId && !y.gelen).length;
  const N = Math.max(1, S.makineler.filter(m => !m.atRezerve).length), ciro = Math.round(100 * en.mb * (1 / (say + 1)) * (say / N) * 0.7 * 10) / 10;     // ek kapasitenin yalnız makine bekleyen iş payı kadarı, o türün tesis içindeki payıyla
  const etki = 'o türün kapasitesi +%' + Math.round(100 / say) + ' · işler saatlerin %' + danOn(en.mb) + '\'inde makine bekliyor · tesis cirosu ≈ ' + (ciro < 1 ? '<+%1' : '+%' + String(ciro).replace('.', ','));
  const neden = TUR_AD[en.t] + ' makineleri %' + en.dol + ' dolu, işler ' + String(Math.round(en.kq * 10) / 10).replace('.', ',') + ' gün kuyrukta; programı hazır işler makine bekliyor.';
  const skor = 70 + (en.dol - 85) + en.kq * 4;
  if (d.sadece === 'sanayi' && !S.sanayi) return;
  if (bos >= gerek) {
    if (altyapiEngeli(d)) return;
    L.push({ id: 'mak-' + en.t, skor, baslik: 'Makine al: ' + d.ad + ' (' + TUR_AD[en.t] + ')', neden, maliyet: fiyat, maliyetYaz: tl(fiyat) + ' + operatör maaşı', etki,
      yap: () => makineSatinAl(tip, false), ok: () => S.yerler.filter(y => !y.makineId && !y.gelen).length >= gerek && yatirimYeter(fiyat) && !altyapiEngeli(d) });
  } else if (S.yerler.length + (gerek - bos) <= maxYer()) {
    const n = gerek - bos, ucret = AYAR.yerFiyati * n;
    L.push({ id: 'yer', skor: skor - 3, baslik: 'Yeni makine yeri aç (' + n + ' yer)', neden: neden + ' Yeni makine için boş yer yok.', maliyet: ucret, maliyetYaz: tl(ucret), etki: 'ardından ' + d.ad + ' alınabilir: ' + etki,
      yap: () => { for (let i = 0; i < n; i++) yerSatinAl(); }, ok: () => S.yerler.length + n <= maxYer() && yatirimYeter(ucret) });
  } else {
    L.push({ id: 'yer-sinir', skor: skor - 6, baslik: 'Yer sınırına dayandın: atölyeyi büyüt', neden: neden + ' Makine yeri sınırı dolu.', maliyet: 0, maliyetYaz: 'Mağaza / büyüme ekranına git', etki: 'daha büyük tesiste yeni makine ve doluluk artışı', git: 'magaza', yap: null });
  }
}

// ---- 3) Kalite puanı ----
function danKalite(L) {
  if (typeof kdAktif !== 'function' || !kdAktif() || typeof kdPuan !== 'function') return;
  const p = Math.round(kdPuan());
  if (p >= DAN.KALITE_ALT || S.makineler.length < 4) return;
  const d = kdS(), K = S.kalite, skor = 50 + (DAN.KALITE_ALT - p);
  const gec = Object.keys(d.cihaz).filter(id => kdKalanGun(id) <= 0);
  if (gec.length) {
    const t = gec.reduce((a, id) => a + KD_CIHAZ[id].kal, 0);
    L.push({ id: 'kal-kalibre', skor: skor + 5, baslik: 'Süresi dolan ' + gec.length + ' cihazı kalibre et', neden: 'Kalite puanı ' + p + ': kalibrasyonu biten cihaz sayılmıyor.', maliyet: t, maliyetYaz: tl(t), etki: 'kalite puanı ≈ +' + Math.min(15, Math.round(gec.length * 2.5)),
      yap: () => kdKalibreHepsi(0), ok: () => kdKalibreGerek(0).length > 0 });
    return;
  }
  if (!K.kadro.sorumlu && kdKadroMakine(KALITE_KADRO.sorumlu) >= KALITE_KADRO.sorumlu.on) {
    const m = KALITE_KADRO.sorumlu.maas, kon = kdKontrolKap(), mk = kdMakine(), pay = mk.tum ? mk.bu / mk.tum : 1, yeni = sinirla((KDEP.TABAN_KAP * pay + (kdKadroKap() + KD_KAP.sorumlu) * pay) / Math.max(1, mk.bu), 0.1, 1);
    L.push({ id: 'kal-sorumlu', skor, baslik: 'Kalite sorumlusu al', neden: 'Kalite puanı ' + p + ' (eşik ' + DAN.KALITE_ALT + '): kontrol kapasitesi yetersiz.', maliyet: m, maliyetYaz: 'aylık ' + tl(m), etki: 'kalite puanı ≈ +' + Math.max(1, Math.round(25 * (yeni - kon))) + ', iade ve hurda azalır',
      yap: () => kaliteKadroAl('sorumlu'), ok: () => !S.kalite.kadro.sorumlu });
    return;
  }
  const eksik = KD_TEMEL.filter(id => !d.cihaz[id]);
  if (eksik.length) {
    const t = eksik.length === KD_TEMEL.length ? KDEP.TEMEL_PAKET : Math.round(eksik.reduce((a, id) => a + KD_CIHAZ[id].fiyat, 0) * 0.8), ozet = kdOzet();
    L.push({ id: 'kal-temel', skor: skor - 2, baslik: 'Temel ölçüm setini tamamla (' + eksik.length + ' cihaz)', neden: 'Kalite puanı ' + p + ': ölçüm cihazı eksik, hurda ve iade artıyor.', maliyet: t, maliyetYaz: tl(t), etki: 'kalite puanı ≈ +' + Math.max(2, Math.round(40 * Math.max(0, KDEP.AZ_TEMEL / KDEP.HURDA_AZALMA - ozet.kap))),
      yap: () => kdTemelPaket(), ok: () => KD_TEMEL.some(id => !kdS().cihaz[id]) });
    return;
  }
  if (kdKontrolKap() < 0.8) {
    const rol = Object.keys(KD_KAP).find(r => r.indexOf('teknisyen') === 0 && !K.kadro[r] && KALITE_KADRO[r] && (!KALITE_KADRO[r].once || K.kadro[KALITE_KADRO[r].once]) && kdKadroMakine(KALITE_KADRO[r]) >= KALITE_KADRO[r].on);
    if (rol) {
      const m = KALITE_KADRO[rol].maas, kon = kdKontrolKap(), mk = kdMakine(), pay = mk.tum ? mk.bu / mk.tum : 1, yeni = sinirla((KDEP.TABAN_KAP * pay + (kdKadroKap() + KD_KAP[rol]) * pay) / Math.max(1, mk.bu), 0.1, 1);
      L.push({ id: 'kal-' + rol, skor: skor - 4, baslik: KALITE_KADRO[rol].ad + ' al', neden: 'Kalite puanı ' + p + ': kontrol kapasitesi %' + danOn(kon) + '.', maliyet: m, maliyetYaz: 'aylık ' + tl(m), etki: 'kontrol kapasitesi %' + danOn(kon) + ' → %' + danOn(yeni) + ', kalite puanı ≈ +' + Math.max(1, Math.round(25 * (yeni - kon))),
        yap: () => kaliteKadroAl(rol), ok: () => !S.kalite.kadro[rol] });
    }
  }
}

// ---- 4) İş az geliyor ----
function danIsAz(L) {
  const a = typeof isAzDurum === 'function' ? isAzDurum() : null;
  if (!a || !a.az) return;
  const neden = 'Son 7 günde doluluk %' + danOn(a.dol) + ', boş makinelerin %' + danOn(a.azPay) + '\'i uygun teklif bulamadı.';
  if (typeof fuarMusait === 'function' && fuarMusait() && typeof fuarSonraki === 'function') {
    const f = fuarSonraki();
    let en = null;
    if (f) for (const t of FUAR_SIRA) {
      if (fuarEngel(t)) continue;
      const u = FUAR_TUR[t].ucret(), tah = fuarTahmin(t);
      if (u > 0 && tah.gelir < u * 2) continue;
      const deger = tah.gelir - u;
      if (!en || deger > en.deger) en = { t, u, tah, deger };
    }
    if (en) {
      L.push({ id: 'az-fuar', skor: 55 + (0.7 - a.dol) * 40, baslik: f.ad + ': ' + FUAR_TUR[en.t].ad, neden, maliyet: en.u, maliyetYaz: en.u ? tl(en.u) : 'ücretsiz',
        etki: 'tahmini ek teklif +' + en.tah.ek + ', ek gelir ≈ ' + tl(en.tah.gelir), yap: () => fuarKatil(en.t), ok: () => !fuarEngel(en.t) });
    }
  }
  const sv = (typeof ofisKurulu === 'function' && ofisKurulu()) ? ofisSeviye('satis') : 0;
  if (!sv || sv < 3) L.push({ id: 'az-satis', skor: 50 + (0.7 - a.dol) * 30, baslik: sv ? 'Satış uzmanını geliştir (seviye ' + sv + '/5)' : 'Ofis kur, satış uzmanı al', neden, maliyet: 0, maliyetYaz: 'Ofis > Departmanlar', etki: 'günlük ek teklif ve daha büyük siparişler', git: 'ofis.dept', yap: null });
}

// ---- Uygulama ----
function danBul(id) { return danOneriler().find(o => o.id === id) || null; }
function danUygula(id, kim) {
  const o = danBul(id);
  if (!o) { toast('Öneri artık geçerli değil.', 'uyari'); return false; }
  if (!o.yap) { danGit(o); return true; }
  if (o.ok && !o.ok()) { toast('Öneri artık uygulanamaz.', 'uyari'); return false; }
  const para0 = S.para, yer0 = S.yerler.length, kad0 = S.kalite ? JSON.stringify(S.kalite.kadro) : '', cam0 = (S.camcilar || []).length, yaz0 = S.camYaz;
  o.yap();
  DAN_ONB = null;
  const ok = S.para < para0 || S.yerler.length > yer0 || (S.kalite && JSON.stringify(S.kalite.kadro) !== kad0) || (S.camcilar || []).length > cam0 || S.camYaz !== yaz0;
  if (ok) {
    const D = S.danisman = S.danisman || { gmSon: 0, log: [] };
    D.log.unshift({ gun: S.gun, sube: typeof SUBE_CUR !== 'undefined' ? SUBE_CUR : 'ana', id, kim: kim || 'patron', baslik: o.baslik, maliyet: o.maliyet }); if (D.log.length > 30) D.log.length = 30;
    S.istat.danUygula = (S.istat.danUygula || 0) + 1;
  }
  return ok;
}
function danGit(o) {
  UI.modal = null;
  if (o.git === 'magaza') { UI.sekme = 'magaza'; return; }
  UI.sekme = 'ofis'; UI.secili = null; S.ayarlar.akor = S.ayarlar.akor || {}; S.ayarlar.akor['ofis.dept'] = true;
}
// Genel müdür: haftada bir, her tesiste kasanın %X'ini aşmayan ilk uygulanabilir öneriyi uygular
function danGmGunluk() {
  if (!danGmAcik() || !S.subeler) return;
  const D = S.danisman = S.danisman || { gmSon: 0, log: [] };
  if (S.gun - D.gmSon < DAN.GM_ARALIK) return;
  D.gmSon = S.gun;
  const oran = danOran();
  for (const b of S.subeler.liste) {
    let yapildi = false;
    subeIcinde(b.id, () => {
      DAN_ONB = null;
      const o = danOneriler().find(x => x.yap && x.maliyet <= S.para * oran && (!x.ok || x.ok()));
      if (o && danUygula(o.id, 'gm')) { yapildi = true; gmLog('Yatırım danışmanı önerisini uyguladı (' + subeAd(b.id) + '): ' + o.baslik + ' · ' + o.maliyetYaz + '.'); bildir('Genel müdür ' + S.gm.ad + ' danışman önerisini uyguladı (' + subeAd(b.id) + '): ' + o.baslik + '.', 'iyi', { sev: 0, popup: false }); }
    });
    DAN_ONB = null;
    if (yapildi) break;          // haftada bir yatırım
  }
}

// ---- Arayüz ----
function danKarti() {
  const L = danOneriler();
  const gm = typeof gmVar === 'function' && gmVar();
  if (!L.length && !gm) return '';
  let h = '<div class="kart bolum-ofis"><div class="kart-ust"><div><h3>Yatırım danışmanı</h3><div class="alt">' + (L.length ? 'Darboğazlara göre ' + L.length + ' öneri' : 'Şu an öneri yok') + ' · kasa 2 aylık gider yedeğinin altına inmez</div></div><span class="et sari">Tahmini</span></div>';
  h += L.map((o, i) => '<div class="satir" style="flex-wrap:wrap"><span>' + (i + 1) + ') ' + o.baslik + '<br><small style="color:var(--yazi2)">' + o.neden + '<br>Maliyet: ' + o.maliyetYaz + ' · Tahmini etki: ' + o.etki + '</small></span><button class="btn kucuk birincil" data-act="danac" data-id="' + o.id + '">' + (o.yap ? 'Uygula' : 'Git') + '</button></div>').join('');
  if (gm) {
    const ac = danGmAcik(), or = danOran();
    h += '<div class="satir" style="flex-wrap:wrap"><span>Genel müdür uygulasın<br><small style="color:var(--yazi2)">Haftada en çok bir öneri; maliyeti kasanın %' + danOn(or) + '\'ini geçmez</small></span><span><button class="btn kucuk ' + (ac ? 'birincil' : '') + '" data-act="dangm">' + (ac ? 'Açık' : 'Kapalı') + '</button></span></div>';
    if (ac) h += '<div class="satir" style="flex-wrap:wrap"><span>Bütçe sınırı (kasanın yüzdesi)</span><span>' + DAN.ORANLAR.map(v => '<button class="btn kucuk ' + (Math.abs(or - v) < 0.001 ? 'birincil' : '') + '" data-act="dangmoran" data-v="' + v + '">%' + danOn(v) + '</button>').join(' ') + '</span></div>';
  }
  return h + '</div>';
}
function danModal() {
  const md = UI.modal || {}, o = danBul(md.id);
  if (!o) return { baslik: 'Yatırım danışmanı', ic: '<div class="bos-mesaj">Öneri artık geçerli değil.</div><div class="butonlar"><button class="btn" data-act="modalkapat">Kapat</button></div>' };
  return { baslik: 'Öneriyi uygula', ic: '<div class="defter-ip"><b>' + o.baslik + '</b>' + o.neden + '</div>' +
    '<div class="satir"><span>Maliyet</span><b>' + o.maliyetYaz + '</b></div><div class="satir"><span>Tahmini etki</span><b style="text-align:right">' + o.etki + '</b></div><div class="satir"><span>Kasa</span><b>' + tl(S.para) + '</b></div>' +
    '<div class="alt">Etki tahmindir; gerçek sonuç iş akışına bağlıdır.</div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="danuygula" data-id="' + o.id + '">Onayla</button><button class="btn" data-act="modalkapat">Vazgeç</button></div>' };
}
const DAN_EYLEM = {
  danac: d => { const o = danBul(d.id); if (!o) return; if (!o.yap) { danGit(o); return; } UI.modal = { tip: 'danonay', id: d.id }; },
  danuygula: d => { danUygula(d.id); UI.modal = null; kaydet(); },
  dangm: () => { S.ayarlar.danGm = !S.ayarlar.danGm; kaydet(); },
  dangmoran: d => { S.ayarlar.danOran = +d.v; kaydet(); }
};
