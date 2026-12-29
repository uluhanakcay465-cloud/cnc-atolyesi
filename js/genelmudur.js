'use strict';
/* =====================================================================
   genelmudur.js — Genel müdür (holding düzeyi yönetici). En az 2 tesis (ana + 1 şube) olunca alınır.
   Yaptıkları: şubeler arası iş dengesi (nakliye maliyetini hesaplar), paket (işleme + montaj) planı,
   fabrika/şube müdürlerine bütçe dağıtımı ve aylık performans puanı, patrona strateji ÖNERİLERİ
   (makine/trafo, yeni şube, kredi, borç kapatma, belge, yeni sektör). Büyük kararları hiç vermez:
   önerir, patron "Uygula" der. Personel ve makine taşımayı da yalnızca önerir.
   Genel müdür yokken her şey eskisi gibi çalışır. Veri: S.gm (tesislerden bağımsız, kökte).
   ===================================================================== */

const GM_MAAS_CARPAN = 4.2;                 // operatör maaşı tabanının katı (fabrika müdüründen yüksek)
const GM_ADAY_GUN = 7;
const GM_REZERV_ORAN = 0.15;                // şirket bütçesinin bu kısmı genel müdürün işletme rezervi (nakliye, paket)
const GM_BUTCE_VARSAYILAN = 300000, GM_BUTCE_ADIM = 50000;
const GM_ONERI_OMUR = 20, GM_RED_GUN = 30, GM_ONERI_ARALIK = 7, GM_ONERI_MAX = 4;
const GM_AKTAR_GUNLUK = 2, GM_NAKLIYE_ORAN = 0.06, GM_PAKET_ORAN = 0.04, GM_PAKET_MIN_FIYAT = 60000;
const GM_KARAKTERLER = {
  buyumeci: { ad: 'Büyümeci', aciklama: 'Yatırım sever, hızlı büyütür; öneriler riskli olabilir.', yatirim: 1.6, kredi: 1.4, kapat: 0.5, tasarruf: 0, moral: 0 },
  temkinli: { ad: 'Temkinli', aciklama: 'Nakit biriktirir, borcu erken kapatır; yavaş büyütür.', yatirim: 0.5, kredi: 0.4, kapat: 1.8, tasarruf: 0, moral: 0 },
  maliyetci: { ad: 'Maliyetçi', aciklama: 'Giderleri kısar (aylık ~%1,5 tasarruf); personelin morali biraz düşer.', yatirim: 0.8, kredi: 0.8, kapat: 1.3, tasarruf: 0.015, moral: -0.15 }
};
const GM_PRIM_PUAN = 75, GM_UYARI_PUAN = 40;

const gmVar = () => !!(S && S.gm);
const gmMaas = () => (S && S.gm && !(typeof subedeMi === 'function' && subedeMi())) ? S.gm.maas : 0;
const gmAcik = () => subeVar() && !S.gm;
const gmK = () => GM_KARAKTERLER[S.gm.karakter];
const gmButceRezerv = () => Math.round(S.gm.yetki.butce * GM_REZERV_ORAN);

function gmLog(metin) { const G = S.gm; G.log.unshift({ gun: S.gun, metin }); if (G.log.length > 40) G.log.length = 40; }

function gmAdayUret() {
  const seviye = sec([4, 4, 5]);
  const maas = Math.round(SEVIYE_MAAS[seviye] * GM_MAAS_CARPAN * anaSehirMaas() / 100) * 100;
  return { id: yeniId(), ad: sec(ISIMLER), seviye, karakter: sec(Object.keys(GM_KARAKTERLER)), maas };
}
const anaSehirMaas = () => { const a = S.subeler && subeBul('ana'); const C = a ? subeVeri(a) : S; return (SEHIRLER[C.sehir] || { maasCarpan: 1 }).maasCarpan; };
function gmAdaylariYenile(zorla) {
  if (S.gm || !subeVar()) { S.gmAdaylari = []; return; }
  if (zorla || (S.gmAdaylari || []).length < 2 || S.gun - (S.gmAdayGunu || 0) >= GM_ADAY_GUN) {
    S.gmAdaylari = Array.from({ length: rastgeleTam(2, 3) }, gmAdayUret);
    S.gmAdayGunu = S.gun;
  }
}
function gmAl(id) {
  const a = (S.gmAdaylari || []).find(x => x.id === id);
  if (!a || !gmAcik()) return;
  S.gm = { id: a.id, ad: a.ad, seviye: a.seviye, xp: SEVIYE_XP[a.seviye], karakter: a.karakter, maas: a.maas, unvan: 'Genel müdür',
    log: [], oneriler: [], red: {}, yetki: { butce: GM_BUTCE_VARSAYILAN, aktar: true }, harcanan: 0, ay: personelAyi(), dagit: {}, perf: {}, sonOneri: 0, istat: { aktar: 0, paket: 0, tasarruf: 0 }, ozetAy: -1, uyar: {} };
  S.gmAdaylari = [];
  bildir('Genel müdür ' + a.ad + ' işe başladı (' + GM_KARAKTERLER[a.karakter].ad + ', seviye ' + a.seviye + '). Aylık ' + tl(a.maas) + '. Şubeler arası dengeyi kurar, bütçeyi dağıtır, strateji önerir; büyük kararlar sende.', 'iyi');
  gmDagit(true);
  kaydet();
}
function gmCikar() {
  if (!S.gm) return;
  const g = S.gm; S.gm = null;
  bildir('Genel müdür ' + g.ad + ' ayrıldı. Şubelerarası iş aktarımı ve bütçe dağıtımı yeniden sende.', 'bilgi', { sev: 0 });
  gmAdaylariYenile(true);
  kaydet();
}
function gmButceAyar(d) { const G = S.gm; if (!G) return; G.yetki.butce = sinirla(G.yetki.butce + d, 50000, 5000000); gmDagit(true); kaydet(); }
function gmAktarAyar() { const G = S.gm; if (!G) return; G.yetki.aktar = !G.yetki.aktar; kaydet(); }

// ---- Tesis ölçümleri (tesisin kendi verisiyle) ----
function gmTesisMetrik(sid) {
  return subeIcinde(sid, () => {
    const kuyruk = S.siparisler.aktif.filter(o => !o.makineId && !o.projeId && !o.paket && !o.programli && !o.bitti);
    const mk = S.makineler.filter(m => S.gun >= m.kurulumGunu);
    return { kuyruk, bos: mk.filter(m => makineMusait(m)).length, mak: mk.length, yerBos: S.yerler.filter(y => !y.makineId && !y.gelen).length, personel: S.personel.length,
      mudur: sid === 'ana' ? S.fm : (S.sorumlu && S.sorumlu.unvan === 'Şube müdürü' ? S.sorumlu : null), sanayi: !!S.sanayi, kwY: S.sanayi ? kwYuzde() : 0, trafoBek: S.sanayi ? !!ekTrafoBekleyen() : false,
      fazla: personelFazlasi() };
  });
}
// Kadro fazlası (yedek) kaç kişi: mevcut − gereken (gündüz+gece); yoksa 0
function personelFazlasi() {
  try { const kg = kadroGerek(), km = kadroMevcut(); return Math.max(0, (km.gunduz + km.gece) - (kg.gunduz + kg.gece)); } catch (e) { return 0; }
}
const gmMuh = b => (b.muh.gecen.ciro || b.muh.gecen.gider || b.muh.gecen.maas) ? b.muh.gecen : b.muh.ay;

// ---- Performans puanı (fabrika/şube müdürleri) ----
function gmPerfHesap(b) {
  const m = gmMuh(b);
  if (!m.ciro && !m.gider) return null;
  const net = m.ciro - m.gider - m.maas, marj = m.ciro ? net / m.ciro : -0.2;
  const dolu = m.dolT ? m.dolS / m.dolT : 0.5, hurda = (m.parca + m.hurda) ? m.hurda / (m.parca + m.hurda) : 0.05;
  const puan = Math.round(sinirla(50 + sinirla(marj * 100 * 0.5, -25, 25) + (dolu - 0.6) * 40 + sinirla((0.05 - hurda) * 200, -10, 10), 0, 100));
  return { puan, ciro: m.ciro, net, dolu: Math.round(dolu * 100), hurda: Math.round(hurda * 1000) / 10 };
}

// ---- Aylık: bütçe dağıtımı, performans, tasarruf, özet ----
function gmDagit(sessiz) {
  const G = S.gm; if (!G) return;
  const havuz = G.yetki.butce - gmButceRezerv();
  const L = S.subeler.liste;
  const w = L.map(b => { const C = subeVeri(b); return 4 + C.makineler.length * 2 + C.personel.length + (C.siparisler ? Math.min(6, C.siparisler.aktif.length) : 0); });
  const top = w.reduce((a, c) => a + c, 0);
  L.forEach((b, i) => {
    const pay = Math.max(15000, Math.round(havuz * w[i] / top / 5000) * 5000);
    subeIcinde(b.id, () => { S.pYetki.butce = pay; });
    G.dagit[b.id] = pay;
  });
  if (!sessiz) gmLog('Bütçe dağıtıldı: ' + L.map(b => subeAd(b.id) + ' ' + tlKisa(G.dagit[b.id])).join(', ') + '.');
}
function gmAyDevri() {
  const G = S.gm;
  G.ay = personelAyi(); G.harcanan = 0;
  gmDagit(false);
  let top = { ciro: 0, net: 0 };
  for (const b of S.subeler.liste) {
    const m = gmMuh(b); top.ciro += m.ciro; top.net += m.ciro - m.gider - m.maas;
    const mdr = gmTesisMetrik(b.id).mudur, p = gmPerfHesap(b);
    if (!p) continue;
    G.perf[b.id] = Object.assign(p, { ay: G.ay, mudur: mdr ? mdr.ad : null });
    if (!mdr) continue;
    if (p.puan < GM_UYARI_PUAN) {
      G.uyar[b.id] = (G.uyar[b.id] || 0) + 1;
      const metin = subeAd(b.id) + ' müdürü ' + mdr.ad + ' kötü gidiyor (performans %' + p.puan + ', net ' + tlKisa(p.net) + '). Genel müdür uyardı' + (G.uyar[b.id] >= 2 ? ' (ikinci uyarı: değişiklik düşünülebilir)' : '') + '.';
      bildir(metin, 'uyari', { sev: 1, popup: false, git: { sekme: 'ofis' } }); gmLog(metin);
    } else if (p.puan >= GM_PRIM_PUAN) {
      G.uyar[b.id] = 0;
      gmOneriEkle({ tip: 'prim', sube: b.id, metin: subeAd(b.id) + ' müdürü ' + mdr.ad + ' için prim', gerekce: 'Performans %' + p.puan + ', geçen ay net ' + tlKisa(p.net) + '.', getiri: 'moral ve sadakat', maliyet: SUBE.primUcret });
    } else G.uyar[b.id] = 0;
  }
  const k = gmK();
  if (k.tasarruf) {
    let gider = 0; for (const b of S.subeler.liste) gider += gmMuh(b).gider;
    const t = Math.round(gider * k.tasarruf / 100) * 100;
    if (t > 0) { paraEkle(t); G.istat.tasarruf += t; gmLog('Gider kısıtlamasıyla ' + tl(t) + ' tasarruf sağladı.'); for (const b of S.subeler.liste) subeIcinde(b.id, () => { for (const p of S.personel) p.moral = Math.max(0, moralDeger(p) - 1); }); }
  }
  if (G.ozetAy !== G.ay) {
    G.ozetAy = G.ay;
    bildir('Genel müdür aylık özeti: şirket cirosu ' + tlKisa(top.ciro) + ', net ' + tlKisa(top.net) + ', nakit ' + tlKisa(S.para) + '. ' + (siraDegisimYazi() ? siraDegisimYazi() + '. ' : '') + G.oneriler.length + ' öneri seni bekliyor. (Ofis > Genel müdür)', 'bilgi', { sev: 0, git: { sekme: 'ofis' } });
  }
}

// ---- Günlük görevler ----
function gmGunluk() {
  gmAdaylariYenile(false);
  const G = S.gm;
  if (!G || !subeVar()) return;
  G.xp += 1;
  if (G.seviye < MAX_SEVIYE && G.xp >= SEVIYE_XP[G.seviye + 1]) { G.seviye++; bildir('Genel müdür ' + G.ad + ' seviye atladı (Seviye ' + G.seviye + ').', 'iyi', { sev: 0 }); }
  if (G.ay !== personelAyi()) gmAyDevri();
  G.oneriler = G.oneriler.filter(o => S.gun - o.gun <= GM_ONERI_OMUR);
  const k = gmK();
  if (k.moral) for (const b of S.subeler.liste) subeIcinde(b.id, () => { for (const p of S.personel) p.moral = Math.max(0, moralDeger(p) + k.moral); });
  gmPatronsuz();
  if (G.yetki.aktar) { gmDenge(); gmPaket(); }
  if (S.gun - G.sonOneri >= GM_ONERI_ARALIK) { G.sonOneri = S.gun; gmOneriUret(); }
}

// Patronun bulunmadığı tesislerde programı ve bakımı sorumlu yürütsün: işler aksamaz
function gmPatronsuz() {
  const G = S.gm, A = S.subeler;
  for (const b of A.liste) {
    if (b.id === A.patron) continue;
    subeIcinde(b.id, () => {
      if (!S.kurallar) return;
      if (S.kurallar.programSorumlu === false || S.kurallar.bakimSorumlu === false) {
        S.kurallar.programSorumlu = true; S.kurallar.bakimSorumlu = true;
        gmLog(subeAd(b.id) + ': patron yokken program ve bakım sorumluya devredildi.');
      }
      for (const o of S.siparisler.aktif) if (o.onayBekler) o.onayBekler = false;      // patron onayı beklenen programlar yürütülsün
    });
  }
}

// Şubeler arası denge: kuyruk birikip diğerinde makine boşsa iş aktar (nakliye kârı yemeyecekse)
function gmDenge() {
  const G = S.gm, L = S.subeler.liste;
  const M = {}; for (const b of L) M[b.id] = gmTesisMetrik(b.id);
  let yapilan = 0;
  for (const a of L) for (const b of L) {
    if (a.id === b.id || yapilan >= GM_AKTAR_GUNLUK) continue;
    const ma = M[a.id], mb = M[b.id];
    if (ma.kuyruk.length < 2 || mb.bos < 1 || mb.bos <= mb.kuyruk.length) continue;
    const gun = nakliyeGun(a.id, b.id);
    const aday = ma.kuyruk.filter(o => !o.gmAktar && o.sonGun - S.gun >= gun + 2 && nakliyeUcret(o.fiyat) <= o.fiyat * GM_NAKLIYE_ORAN).sort((x, y) => y.fiyat - x.fiyat);
    for (const o of aday) {
      const ucret = nakliyeUcret(o.fiyat);
      if (G.harcanan + ucret > gmButceRezerv()) { continue; }
      if (subeIcinde(a.id, () => isAktarEngeli(o, b.id))) continue;
      o.gmAktar = true;
      const para0 = S.para;
      subeIcinde(a.id, () => isAktar(o.id, b.id));
      if (S.para === para0) { o.gmAktar = false; continue; }
      G.harcanan += ucret; G.istat.aktar++; yapilan++;
      mb.bos--; ma.kuyruk = ma.kuyruk.filter(x => x !== o);
      gmLog(subeAd(a.id) + ' kuyruğundan ' + o.parca + ' işini boş makinesi olan ' + subeAd(b.id) + ' tesisine aktardı (' + gun + ' gün, nakliye ' + tl(ucret) + ').');
      break;
    }
  }
}
// Paket iş: işleme bir tesiste, montaj ve teslim diğerinde (+%12 fiyat) — kârlıysa kendisi planlar
function gmPaket() {
  const G = S.gm, L = S.subeler.liste;
  for (const a of L) {
    const M = gmTesisMetrik(a.id);
    for (const b of L) {
      if (a.id === b.id) continue;
      if (!subeVeri(b).sorumlu) continue;
      const gun = nakliyeGun(a.id, b.id);
      const o = subeIcinde(a.id, () => S.siparisler.aktif.filter(x => !x.projeId && !x.paket && !x.montaj && !x.gmAktar && !x.gmPaket && !x.bitti && x.fiyat >= GM_PAKET_MIN_FIYAT && x.sonGun - S.gun >= 8 + gun && nakliyeUcret(x.fiyat) <= x.fiyat * GM_PAKET_ORAN).sort((p, q) => q.fiyat - p.fiyat)[0]);
      if (!o) continue;
      const ucret = nakliyeUcret(o.fiyat);
      if (G.harcanan + ucret > gmButceRezerv()) continue;
      o.gmPaket = true;
      subeIcinde(a.id, () => montajAyarla(o.id, b.id));
      G.harcanan += ucret; G.istat.paket++;
      gmLog(o.parca + ' işini paket iş olarak planladı: ' + subeAd(a.id) + ' işler, ' + subeAd(b.id) + ' montaj ve teslim eder (+%' + Math.round((SUBE.montajPrim - 1) * 100) + ' fiyat).');
      return;
    }
  }
}

// ---- Öneriler (karar patronda) ----
function gmOneriEkle(o) {
  const G = S.gm;
  if (G.oneriler.length >= GM_ONERI_MAX) return false;
  if (G.oneriler.some(x => x.tip === o.tip && x.sube === o.sube && (x.ek || '') === (o.ek || ''))) return false;
  const kr = G.red[o.tip + ':' + (o.sube || '') + ':' + (o.ek || '')];
  if (kr && S.gun < kr) return false;
  G.oneriler.push(Object.assign({ id: yeniId(), gun: S.gun }, o));
  bildir('Genel müdür ' + G.ad + ' öneriyor: ' + o.metin + '. (Ofis > Genel müdür)', 'bilgi', { sev: 0, popup: false });
  return true;
}
function gmOneriUret() {
  const G = S.gm, k = gmK(), L = S.subeler.liste, adaylar = [];
  const ciroOrt = b => { const m = gmMuh(b); const C = subeVeri(b); return m.ciro ? m.ciro / Math.max(1, C.makineler.length) : 28000; };
  const ay = x => '₺' + Math.round(x / 1000) + ' bin/ay';
  const M = {}; for (const b of L) M[b.id] = gmTesisMetrik(b.id);
  // taşıma önerileri (genel müdür yapmaz, sorar)
  for (const a of L) for (const b of L) {
    if (a.id === b.id) continue;
    const ma = M[a.id], mb = M[b.id];
    if (ma.bos >= 2 && ma.kuyruk.length === 0 && mb.kuyruk.length >= 3 && mb.bos === 0 && mb.yerBos > 0) {
      const m = subeIcinde(a.id, () => S.makineler.filter(x => !makineTasiEngeli(x, b.id)).sort((x, y) => makineDef(y).hiz - makineDef(x).hiz)[0]);
      if (m) adaylar.push({ skor: 2.6, o: { tip: 'makinetasi', sube: a.id, ek: b.id + ':' + m.id, hedef: b.id, makine: m.id, metin: kisaAd(m) + ' tezgâhını ' + subeAd(a.id) + ' → ' + subeAd(b.id) + ' taşı', gerekce: subeAd(a.id) + ' tesisinde ' + ma.bos + ' makine boş ve iş yok; ' + subeAd(b.id) + ' tesisinde ' + mb.kuyruk.length + ' iş kuyrukta, boş makine yok.', getiri: '≈ ' + ay(ciroOrt(a) * 0.7), maliyet: subeIcinde(a.id, () => makineTasimaUcret(m)) } });
    }
    if (ma.fazla >= 2 && mb.personel < mb.mak * 1.5 + 1 && mb.fazla === 0) {
      const p = subeIcinde(a.id, () => S.personel.filter(x => x.gorev === 'Operatör' && !S.makineler.some(m => m.operatorId === x.id || m.geceOperatorId === x.id) && tasimaDurumu(x).tip !== 'red').sort((x, y) => y.seviye - x.seviye)[0]);
      if (p) adaylar.push({ skor: 2.2, o: { tip: 'personeltasi', sube: a.id, ek: b.id + ':' + p.id, hedef: b.id, personel: p.id, metin: p.ad + ' operatörünü ' + subeAd(a.id) + ' → ' + subeAd(b.id) + ' taşı', gerekce: subeAd(a.id) + ' kadrosunda ' + ma.fazla + ' kişi fazla; ' + subeAd(b.id) + ' tesisinde operatör eksik.', getiri: 'maaş boşa gitmez, iş aksamaz', maliyet: 0 } });
    }
  }
  // makine parkı kopyalama: kapasitesi yetmeyen tesise, iyi kazanan tesisin parkının yarısı
  for (const a of L) for (const b of L) {
    if (a.id === b.id || typeof kopyaKaynak !== 'function') continue;
    const pa = gmPerfHesap(a), ma = M[a.id], mb = M[b.id];
    if (!pa || pa.net <= 0 || pa.puan < 55 || ma.mak < 4 || mb.kuyruk.length < 3 || mb.bos > 0) continue;
    if (kopyaListe().some(p => p.hedef === b.id)) continue;
    const kay = kopyaKaynak(a.id), liste = kopyaModeller(kay, kopyaAdetHesap({ mod: 'yari' }, kay));
    if (!liste.length) continue;
    const AN = kopyaAnaliz(b.id, liste);
    if (AN.engel.length || AN.toplam > S.para + (S.yatirimBakiye || 0) + krediMusait()) continue;
    adaylar.push({ skor: 2.9 * k.yatirim, o: { tip: 'kopya', sube: b.id, ek: a.id, hedef: b.id, kaynak: a.id, metin: yonelme(subeAd(b.id)) + ' ' + subeAd(a.id) + ' parkının yarısı kadar makine alalım (' + liste.length + ' makine)', gerekce: subeAd(b.id) + ' tesisinde ' + mb.kuyruk.length + ' iş kuyrukta, boş makine yok; ' + subeAd(a.id) + ' tesisi kârlı (performans ' + pa.puan + ', aylık net ' + tlKisa(pa.net) + ').', getiri: '≈ ' + ay(ciroOrt(a) * liste.length * 0.35) + ' · ' + Math.max(1, Math.round(AN.toplam / Math.max(1, ciroOrt(a) * liste.length * 0.35))) + ' ayda geri döner (tahmin)', maliyet: AN.toplam } });
  }
  for (const b of L) {   // az kullanılan makine: ikinci ele satılabilir
    const sa = subeIcinde(b.id, () => { const l = makineSatAdaylari(); return l.length ? { id: l[0].id, ad: kisaAd(l[0]), n: l.length, deger: makineDeger(l[0]).toplam, oran: Math.round(makineKullanim(l[0]).oran * 100) } : null; });
    if (sa) adaylar.push({ skor: 2.2, o: { tip: 'makinesat', sube: b.id, ek: String(sa.id), makine: sa.id, metin: subeAd(b.id) + ': ' + sa.ad + ' tezgâhını ikinci ele sat (' + tlKisa(sa.deger) + ')', gerekce: 'Son 30 günde %' + sa.oran + ' çalıştı (eşik %30)' + (sa.n > 1 ? '; benzer ' + (sa.n - 1) + ' makine daha var' : '') + '. Satış bedeli kasaya girer, yer boşalır.' } });
  }
  for (const b of L) {   // robot: yalnız seri iş hacminin gerektirdiği kadar
    if (!argeVar('robot')) break;
    const r = subeIcinde(b.id, () => { const I = robotIhtiyac(), say = robotSayisiTum(), mk = robotAdayMakine(); return { gerek: I.gerek, say, lim: robotLimit(), mk: mk ? mk.id : 0, ad: mk ? kisaAd(mk) : '', ok: S.para >= ROBOT_HUCRE_UCRET * 1.5 }; });
    if (r.mk && r.ok && r.gerek > r.say && r.say < r.lim) adaylar.push({ skor: 2.5 * k.yatirim, o: { tip: 'robot', sube: b.id, ek: String(r.mk), makine: r.mk, metin: subeAd(b.id) + ': ' + r.ad + ' tezgâhına robot hücresi kur', gerekce: 'Seri işler 7/24 çalışırsa ' + r.gerek + ' robotlu makine ister, ' + r.say + ' var; ' + r.gerek + '. robottan fazlası boşta kalır, o yüzden yalnız bir robot öneriyorum.', getiri: 'seri işlerde operatörsüz 7/24 üretim', maliyet: ROBOT_HUCRE_UCRET } });
  }
  for (const b of L) {   // yıllık seri sözleşme (robot hücreli tesis)
    const soz = subeIcinde(b.id, () => robotlar().length ? S.siparisler.teklif.find(t => t.seri && t.sozlesme) : null);
    const kon = soz ? subeIcinde(b.id, () => seriKabulOn(soz)) : null;
    if (soz) adaylar.push({ skor: 2.7 * k.yatirim * (kon.risk.length ? 0.9 : 1), o: { uyari: kon.engel, risk: kon.risk, tip: 'sozlesme', sube: b.id, ek: String(soz.id), teklif: soz.id, metin: subeAd(b.id) + ' için ' + soz.musteri + ' yıllık seri sözleşmesi (' + soz.parca + ', ayda ' + soz.adet + ' adet)', gerekce: 'Robot hücreli makineler seri işi operatörsüz yapar; her ay yenilenen düzenli iş. Aylık ' + tlKisa(soz.fiyat) + ', ' + SERI_SOZLESME_AY + ' ay.', getiri: '≈ ' + tlKisa(soz.fiyat * 0.35) + '/ay net (tahmin)', maliyet: soz.seri.fiks } });
  }
  for (const b of L) {
    const mt = M[b.id], bg = subeVeri(b);
    // yeni makine
    if (mt.kuyruk.length >= 3 && mt.bos === 0 && mt.yerBos > 0) {
      const fiyat = MAKINELER.formosa850.satin.yeni.fiyat, gt = ciroOrt(b) * 0.35;
      if (S.para >= fiyat * 1.3) adaylar.push({ skor: 3 * k.yatirim, o: { tip: 'makine', sube: b.id, metin: subeAd(b.id) + ' için yeni tezgâh (Formosa VMC 850)', gerekce: mt.kuyruk.length + ' iş kuyrukta, boş makine yok, ' + mt.yerBos + ' boş yer var.', getiri: '≈ ' + ay(gt) + ' · ' + Math.max(1, Math.round(fiyat / gt)) + ' ayda geri döner', maliyet: fiyat } });
    }
    // trafo
    if (mt.sanayi && mt.kwY >= 85 && !mt.trafoBek) adaylar.push({ skor: 2.5 * Math.max(0.6, k.yatirim), o: { tip: 'trafo', sube: b.id, metin: subeAd(b.id) + ' için ek trafo (400 kVA)', gerekce: 'Elektrik kapasitesi %' + mt.kwY + ' dolu; yeni makine kurulamaz hale geliyor.', getiri: 'yeni makine yatırımının önünü açar', maliyet: EK_TRAFO[1].ucret } });
  }
  // yeni şube
  if (S.subeler.liste.length - 1 < SUBE.max) {
    const sid = Object.keys(SEHIRLER).find(x => !subeAcmaEngeli(x));
    const ucret = sid ? subeAcilisUcret(sid) : 0;
    if (sid && S.para >= ucret * 2.5) {
      const ort = Math.round(L.filter(b => b.id !== 'ana').reduce((t, b) => t + Math.max(0, gmMuh(b).ciro - gmMuh(b).gider - gmMuh(b).maas), 0) / Math.max(1, L.length - 1)) || 40000;
      adaylar.push({ skor: 2.2 * k.yatirim, o: { tip: 'sube', ek: sid, metin: SEHIRLER[sid].ad + ' şehrinde yeni şube aç', gerekce: 'Kasa yeterli (' + tlKisa(S.para) + '), şube sayısı ' + (L.length - 1) + '/' + SUBE.max + '.', getiri: '≈ ' + ay(ort) + ' · ' + Math.max(1, Math.round(ucret / Math.max(1, ort))) + ' ayda geri döner (tahmin)', maliyet: ucret } });
    }
  }
  // kredi çekme / borç kapatma
  const mus = krediMusait();
  if (mus >= 500000 && adaylar.some(x => x.o.tip === 'makine' || x.o.tip === 'sube' || x.o.tip === 'trafo')) {
    const tutar = Math.floor(mus * 0.4 / 50000) * 50000;
    if (tutar >= 200000) adaylar.push({ skor: 1.6 * k.kredi, o: { tip: 'kredi', metin: tl(tutar) + ' yatırım kredisi çek (24 ay)', gerekce: 'Yukarıdaki yatırımlar nakitten karşılanmak yerine krediyle yapılabilir; faiz %' + (krediFaizOran('yatirim') * 100).toFixed(1).replace('.', ',') + '/ay.', getiri: 'nakit korunur; aylık taksit ' + tlKisa(krediTaksitHesap('yatirim', tutar, 24)), maliyet: 0, tutar } });
  }
  const gider6 = aylikGider() * 6;
  for (const b of S.borclar.filter(x => x.tur === 'kredi')) {
    const kapat = b.taksit * Math.max(0, b.kalanTaksit) + (b.geciken || 0);
    if (S.para >= kapat + gider6) adaylar.push({ skor: 2.4 * k.kapat, o: { tip: 'borc', ek: String(b.id), metin: b.ad + ' erken kapat (' + tl(kapat) + ')', gerekce: 'Kasa borcu ve 6 aylık gideri karşılıyor; kalan taksitlerdeki faiz boşa gider.', getiri: '≈ ' + tlKisa(Math.max(0, kapat - b.tutar)) + ' faiz tasarrufu', maliyet: kapat, kredi: b.id } });
  }
  // belge ve yeni sektör
  for (const id of Object.keys(BELGELER)) {
    if (!kaliteBasvurEngeli(id)) adaylar.push({ skor: 2.1, o: { tip: 'belge', ek: id, metin: BELGELER[id].ad + ' belgesi için başvur', gerekce: 'El kitabı hazır, ön koşullar tamam. ' + BELGELER[id].kategoriler.join(', ') + ' işlerinde fiyat %' + Math.round((BELGELER[id].fiyat - 1) * 100) + ' daha yüksek.', getiri: 'o sektörde fiyat +%' + Math.round((BELGELER[id].fiyat - 1) * 100), maliyet: BELGELER[id].basvuru, belge: id } });
  }
  for (const id of Object.keys(SEKTOR_AGLARI)) {
    if (!agEngeli(id)) adaylar.push({ skor: 1.8 * Math.max(0.7, k.yatirim), o: { tip: 'sektor', ek: id, metin: SEKTOR_AGLARI[id].ad + ' sektörüne gir (müşteri ağı)', gerekce: 'Satış uzmanı yeterli; yeni sektörden teklifler gelir, teklif çeşitliliği artar.', getiri: 'teklif payı +%' + Math.round(SEKTOR_AG_PAYI * 100), maliyet: SEKTOR_AGLARI[id].ucret, sektor: id } });
  }
  adaylar.sort((a, b) => b.skor - a.skor);
  let n = 0;
  for (const a of adaylar) { if (n >= 2) break; if (gmOneriEkle(a.o)) n++; }
}

function gmOneriUygula(id) {
  const G = S.gm; if (!G) return;
  const o = G.oneriler.find(x => x.id === id); if (!o) return;
  const para0 = S.para;
  let ok = true;
  try {
    switch (o.tip) {
      case 'makine': subeIcinde(o.sube, () => makineSatinAl('formosa850', false)); ok = S.para < para0; break;
      case 'robot': subeIcinde(o.sube, () => robotKur(o.makine)); ok = S.para < para0; break;
      case 'makinesat': ok = !!subeIcinde(o.sube, () => makineSat(o.makine)); break;
      case 'trafo': subeIcinde(o.sube, () => ekTrafoBasvur(1)); ok = S.para < para0; break;
      case 'sube': subeAc(o.ek); ok = S.para < para0; break;
      case 'kredi': krediAl('yatirim', o.tutar, 24); ok = S.para > para0; break;
      case 'borc': krediKapat(o.kredi); ok = S.para < para0; break;
      case 'belge': kaliteEylem('basvur', o.belge); ok = S.para < para0; break;
      case 'sektor': agAc(o.sektor); ok = S.para < para0; break;
      case 'sozlesme': { const on = subeIcinde(o.sube, () => seriKabulOn(S.siparisler.teklif.find(t => t.id === o.teklif))); if (on.engel.length) { toast(on.engel[0], 'uyari'); if (on.engel[0].indexOf('Teklif artık yok') === 0) G.oneriler = G.oneriler.filter(x => x.id !== id); kaydet(); return; } } subeIcinde(o.sube, () => siparisKabul(o.teklif)); ok = !subeIcinde(o.sube, () => S.siparisler.teklif.some(t => t.id === o.teklif)); break;
      case 'kopya': kopyaAc(o.hedef, o.kaynak); ok = false; break;   // özet ekranında patron onaylar
      case 'makinetasi': subeIcinde(o.sube, () => makineTasi(o.makine, o.hedef)); ok = S.para < para0; break;
      case 'personeltasi': subeIcinde(o.sube, () => personelTasi(o.personel, o.hedef)); ok = true; break;
      case 'prim': if (o.sube === 'ana') { if (S.para < SUBE.primUcret) { toast('Prim ' + tl(SUBE.primUcret), 'uyari'); ok = false; } else { paraEkle(-SUBE.primUcret); if (S.fm) S.fm.xp += 25; bildir('Fabrika müdürü prim aldı.', 'iyi', { sev: 0 }); } } else { subePrimVer(o.sube); ok = S.para < para0; } break;
    }
  } catch (e) { ok = false; }
  if (ok) { G.oneriler = G.oneriler.filter(x => x.id !== id); gmLog('Öneri uygulandı: ' + o.metin + '.'); }
  kaydet();
}
function gmOneriRed(id) {
  const G = S.gm; if (!G) return;
  const o = G.oneriler.find(x => x.id === id); if (!o) return;
  G.red[o.tip + ':' + (o.sube || '') + ':' + (o.ek || '')] = S.gun + GM_RED_GUN;
  G.oneriler = G.oneriler.filter(x => x.id !== id);
  kaydet();
}

// ---- Arayüz ----
function gmAdayKartlari() {
  return iaYonDugme('gm', 'Genel müdür adayları Personel > İşe al > Yöneticiler ekranında.');
  const A = S.gmAdaylari || [];
  if (!A.length) return '<div class="bos-mesaj">Şu an genel müdür adayı yok. Birkaç güne yenisi gelir.</div>';
  return A.map(a => { const k = GM_KARAKTERLER[a.karakter];
    return '<div class="kart"><div class="kart-ust"><div><h3>' + a.ad + '</h3><div class="alt">Genel müdür adayı</div></div><div class="fiyat" style="font-size:15px">' + tl(a.maas) + '/ay</div></div>' +
      '<div class="etiketler"><span class="et sari">Seviye ' + a.seviye + '</span><span class="et">' + k.ad + '</span></div><div class="alt">' + k.aciklama + '</div>' +
      '<div class="butonlar"><button class="btn birincil" data-act="gmal" data-id="' + a.id + '">Genel müdür al</button></div></div>'; }).join('');
}
function gmOneriKartlari() {
  const G = S.gm;
  if (!G.oneriler.length) return '<div class="alt">Bekleyen öneri yok. Genel müdür haftada bir yeni öneri çıkarır.</div>';
  return G.oneriler.map(o => { if (o.tip === 'sozlesme') { const on = subeIcinde(o.sube, () => seriKabulOn(S.siparisler.teklif.find(t => t.id === o.teklif))); o.uyari = on.engel; o.risk = on.risk; }   // kabul koşulları güncel gösterilir
    return '<div class="kart"><div class="kart-ust"><div><h3 style="font-size:14px">' + o.metin + '</h3><div class="alt">' + o.gerekce + '</div></div></div>' +
    (o.uyari || []).map(u => '<div class="alt" style="color:var(--kotu,#e5614f)"><b>Uygulanamaz: ' + u + '.</b></div>').join('') + (o.risk || []).map(u => '<div class="alt" style="color:var(--uyari)"><b>Risk: ' + u + '.</b></div>').join('') + '<div class="satir"><span>Tahmini getiri</span><b class="iyi">' + o.getiri + '</b></div>' + (o.maliyet ? '<div class="satir"><span>Maliyet</span><b>' + tl(o.maliyet) + '</b></div>' : '') +
    '<div class="butonlar"><button class="btn birincil" style="flex:1" data-act="gmoneri" data-id="' + o.id + '">Uygula</button><button class="btn" style="flex:1" data-act="gmred" data-id="' + o.id + '">Reddet</button></div></div>'; }).join('');
}
function gmRaporKarti() {
  const G = S.gm, L = S.subeler.liste;
  let ciro = 0, net = 0;
  const satir = L.map(b => { const m = gmMuh(b), n = m.ciro - m.gider - m.maas, p = G.perf[b.id]; ciro += m.ciro; net += n;
    return '<tr><td style="text-align:left;overflow:hidden;text-overflow:ellipsis">' + b.ad + '</td><td>' + tlKisa(m.ciro) + '</td><td class="' + (n >= 0 ? 'iyi' : 'kotu') + '">' + tlKisa(n) + '</td><td>' + (p ? '%' + p.puan : '—') + '</td></tr>'; }).join('');
  const borc = krediKullanilan() + S.borclar.filter(x => x.tur !== 'kredi').reduce((t, x) => t + (x.tutar || 0), 0);
  const olay = G.log.filter(l => S.gun - l.gun <= 30).slice(0, 6);
  const satirKV = (a, d, s) => '<div class="satir"><span>' + a + '</span><b class="' + (s || '') + '">' + d + '</b></div>';
  return '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Genel müdür raporu</h3><span class="et">son ay</span></div><div class="alt" style="color:' + firmaRenk() + '">' + firmaEsc(firmaTamAd()) + '</div>' +
    satirKV('Şirket cirosu', tl(ciro)) + satirKV('Şirket kârı (net)', tl(net), net >= 0 ? 'iyi' : 'kotu') + satirKV('Nakit', tl(S.para)) + satirKV('Borç (kredi + diğer)', tl(borc), borc ? 'sari' : '') +
    '<table style="width:100%;table-layout:fixed;font-size:12px;text-align:right;border-collapse:collapse;margin-top:6px"><thead><tr><th style="width:34%;text-align:left">Tesis</th><th>Ciro</th><th>Net</th><th>Puan</th></tr></thead><tbody>' + satir + '</tbody></table>' +
    '<div class="alt">Puan = müdürün aylık performansı (kâr, doluluk, hurda). ' + L.map(b => { const p = G.perf[b.id]; return p && p.mudur ? b.ad + ': ' + p.mudur : ''; }).filter(Boolean).join(' · ') + '</div>' +
    (siraDegisimYazi() ? '<div class="satir"><span>Sıralama</span><b>' + siraDegisimYazi() + '</b></div>' : '') + '<div class="alt-baslik">Bu ayın önemli olayları</div>' + (olay.length ? olay.map(l => '<div class="alt">Gün ' + l.gun + ': ' + l.metin + '</div>').join('') : '<div class="alt">Henüz kayıt yok.</div>') +
    '<div class="alt-baslik">Bekleyen öneriler (' + G.oneriler.length + ')</div>' + gmOneriKartlari() + '</div>';
}
function gmOfisKarti() {
  if (!subeVar()) return '';
  if (!S.gm) return '<div class="kart"><div class="kart-ust"><h3>Genel müdür</h3></div><div class="alt">Birden çok tesisi senin yerine yönetir: şubeler arası iş dengesi, paket işler, bütçe dağıtımı, müdür değerlendirmesi ve strateji önerileri. Büyük kararları (makine, şube, kredi, işten çıkarma, büyük proje) asla kendisi vermez.</div></div>' + gmAdayKartlari();
  const G = S.gm, k = gmK();
  return '<div class="kart vurgulu"><div class="kart-ust"><div><h3>' + G.ad + '</h3><div class="alt">Genel müdür · ' + k.ad + ' · seviye ' + G.seviye + '</div></div><div class="fiyat" style="font-size:15px">' + tl(G.maas) + '/ay</div></div>' +
    '<div class="alt">' + k.aciklama + '</div>' +
    '<div class="alt-baslik" style="margin:4px 0 2px">Yetki sınırları</div>' +
    '<div class="satir"><span>Aylık şirket bütçesi</span><div style="display:flex;gap:6px;align-items:center"><button class="btn kucuk" data-act="gmbutce" data-d="-' + GM_BUTCE_ADIM + '">−</button><b>' + tlKisa(G.yetki.butce) + '</b><button class="btn kucuk" data-act="gmbutce" data-d="' + GM_BUTCE_ADIM + '">+</button></div></div>' +
    '<div class="alt">Bu ay genel müdür harcaması: ' + tl(G.harcanan) + ' / ' + tl(gmButceRezerv()) + ' (rezerv). Kalan ' + tlKisa(G.yetki.butce - gmButceRezerv()) + ' müdürlere dağıtılır: ' + S.subeler.liste.map(b => b.ad + ' ' + tlKisa(G.dagit[b.id] || 0)).join(', ') + '.</div>' +
    '<div class="butonlar"><button class="btn kucuk ' + (G.yetki.aktar ? 'birincil' : '') + '" style="flex:1" data-act="gmaktar">İş aktarımı: ' + (G.yetki.aktar ? 'açık' : 'kapalı') + '</button><button class="btn kucuk tehlike" style="flex:1" data-act="gmcikar">İşten çıkar</button></div>' +
    '<div class="alt">Büyük kararlar (makine alımı, şube açma, kredi, büyük proje, işten çıkarma) ve personel/makine taşıma her zaman sana sorulur. Yapılanlar: ' + G.istat.aktar + ' iş aktarımı, ' + G.istat.paket + ' paket iş' + (G.istat.tasarruf ? ', ' + tlKisa(G.istat.tasarruf) + ' tasarruf' : '') + '.</div></div>' + gmRaporKarti();
}
