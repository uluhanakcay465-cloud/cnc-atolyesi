// =====================================================================
// MAKİNE PARKI KOPYALAMA: başka tesisin makinelerini hedef tesise sipariş et
// Kaynak tesisin makineleri türe göre listelenir; "hepsi / yarısı / seçerek" alınır.
// Ön şartlar (genişletme, yer, trafo, hassas bölüm, vinç, kompresör) eksikse plana eklenir ve doğru sırayla kurulur.
// Makineler partiler halinde gelir; makineler gelirken fabrika/şube müdürü (yetkisi açıksa) operatör alır.
// =====================================================================
const KOPYA_PARTI = 2;          // bir seferde en çok kaç makine sipariş edilir
const KOPYA_ARALIK = 2;         // partiler arası gün
const KOPYA_ONCE_GUN = 3;       // makine gelmeden kaç gün önce kadroya sayılır (operatör alımı başlar)
const KOPYA_EKTRAFO_GUN = 16;   // özet ekranında ek trafo için tahmini süre

const kopyaListe = () => (S.kopyalar = S.kopyalar || []);
const defTur = d => d.torna ? (d.torna >= 2 ? 'tornac' : 'torna') : d.kopru ? 'kopru' : (d.eksenSeviye || 0) >= 2 ? 'eks5' : (d.eksenSeviye || 0) === 1 ? 'eks32' : 'eks3';
const satilikMi = tip => !!(MAKINELER[tip] && MAKINELER[tip].satin && MAKINELER[tip].satin.yeni);
// Mağazada satılmayan model (ör. babadan kalma tezgâh) aynı türdeki en ucuz satılık modelle karşılanır
function kopyaSatilik(tip) {
  if (satilikMi(tip)) return tip;
  const t = defTur(MAKINELER[tip]);
  return Object.keys(MAKINELER).filter(k => satilikMi(k) && defTur(MAKINELER[k]) === t).sort((a, b) => MAKINELER[a].satin.yeni.fiyat - MAKINELER[b].satin.yeni.fiyat)[0] || null;
}
// Kaynak tesisin makineleri: { tür: { n, tipler: { tip: adet } } }
function kopyaKaynak(sid) {
  return subeIcinde(sid, () => {
    const r = {};
    for (const m of S.makineler) { const t = makineTur(m), x = (r[t] = r[t] || { n: 0, robot: 0, tipler: {} }); x.n++; if (m.robot) x.robot++; x.tipler[m.tip] = (x.tipler[m.tip] || 0) + 1; }
    return r;
  });
}
const kopyaYaz = (kay, adet) => TUR_SIRA.filter(t => kay[t] && (adet[t] || 0) > 0).map(t => TUR_AD[t] + ' x' + adet[t]).join(', ');
const kopyaTurYaz = kay => TUR_SIRA.filter(t => kay[t]).map(t => TUR_AD[t] + ' x' + kay[t].n).join(', ');
// "Robot hücreleriyle birlikte al": alınan makine sayısı kadar (türe göre kaynaktaki robot sayısıyla sınırlı) robot hücresi
const kopyaRobotVar = kay => TUR_SIRA.some(t => kay[t] && kay[t].robot);
const kopyaRobotToplam = kay => TUR_SIRA.reduce((s, t) => s + (kay[t] ? kay[t].robot : 0), 0);
function kopyaRobotSayi(K, kay, adet) {
  if (!K.robot) return 0;
  return TUR_SIRA.reduce((s, t) => s + (kay[t] ? Math.min(adet[t] || 0, kay[t].robot) : 0), 0);
}
function kopyaAdetHesap(K, kay) {
  const a = {};
  for (const t of TUR_SIRA) {
    if (!kay[t]) continue;
    const n = kay[t].n;
    if (K.mod === 'hepsi') a[t] = n;
    else if (K.mod === 'yari') a[t] = Math.ceil(n / 2);
    else a[t] = Math.max(0, Math.min(n, (K.adet && K.adet[t]) || 0));
  }
  return a;
}
// Seçilen türlerden sipariş edilecek model listesi (sipariş sırası: türe göre)
function kopyaModeller(kay, adet) {
  const out = [];
  for (const t of TUR_SIRA) {
    let q = adet[t] || 0;
    if (!kay[t]) continue;
    for (const [tip, n] of Object.entries(kay[t].tipler).sort((a, b) => b[1] - a[1])) {
      const al = Math.min(q, n); q -= al;
      const sat = kopyaSatilik(tip);
      for (let i = 0; i < al; i++) if (sat) out.push(sat);
    }
  }
  return out;
}

// ---- Hedef tesis analizi (okuma): fiyat, ön şartlar, elektrik, kadro ----
function kopyaAnaliz(hedef, liste, robotN) {
  robotN = Math.min(robotN || 0, liste.length);
  return subeIcinde(hedef, () => {
    const b = subeBul(hedef), ana = hedef === 'ana', N = liste.length;
    const A = { n: N, robotN, robot: 0, makine: 0, adimlar: [], engel: [], kadro: null, kw: null, yer: null, toplam: 0 };
    if (!N) { A.engel.push('Alınacak makine seçilmedi'); return A; }
    const defs = liste.map(t => MAKINELER[t]);
    A.makine = defs.reduce((s, d) => s + d.satin.yeni.fiyat, 0);
    if (robotN) {
      A.robot = robotN * ROBOT_HUCRE_UCRET;
      if (!argeVar('robot')) A.engel.push('Robot hücresi için AR-GE "Robot kol" araştırması gerekli');
    }
    const toplamM = S.makineler.length + S.yerler.filter(y => y.gelen).length + N;
    const adim = x => { A.adimlar.push(x); };
    let sanayi = !!S.sanayi, donusum = false, sk = sanayi ? sanayiKademe() : -1;
    const needSan = defs.some(d => d.sadece === 'sanayi');
    // 1) tesis türü ve genişletme
    if (!sanayi) {
      const atolyeCap = ana ? AYAR.maxYer : SUBE.kademeler[1].yer;
      if (needSan || toplamM > atolyeCap) {
        if (ana) A.engel.push('Ana tesis Sanayi Sitesi\'ne taşınmadan ' + (needSan ? 'köprülü/hassas tezgâh' : toplamM + ' makine') + ' kurulamaz');
        else {
          for (let k = b.kademe + 1; k <= 2; k++) adim({ tur: 'genislet', k, ucret: SUBE.kademeler[k].ucret, ad: SUBE.kademeler[k].sanayi ? 'Sanayi tesisine dönüştür' : SUBE.kademeler[k].ad + ' (' + SUBE.kademeler[k].yer + ' yer)' });
          sanayi = true; donusum = true; sk = 0;
        }
      } else {
        let cap = ana ? AYAR.maxYer : S.subeYer;
        if (!ana) for (let k = b.kademe; cap < toplamM && k < 1; ) { k++; cap = SUBE.kademeler[k].yer; adim({ tur: 'genislet', k, ucret: SUBE.kademeler[k].ucret, ad: SUBE.kademeler[k].ad + ' (' + cap + ' yer)' }); }
        if (toplamM > cap) A.engel.push('Atölyeye ' + toplamM + ' makine sığmaz (en çok ' + cap + ')');
        else if (S.yerler.length < toplamM) { const n = toplamM - S.yerler.length; adim({ tur: 'yer', hedefYer: toplamM, n, ucret: n * AYAR.yerFiyati, ad: n + ' makine yeri aç' }); }
      }
    }
    if (sanayi) {
      const needHassas = defs.some(d => d.bolum === 'hassas');
      let need = toplamM <= SANAYI_KADEMELER[0].yer ? 0 : toplamM <= SANAYI_KADEMELER[1].yer ? 1 : toplamM <= SANAYI_KADEMELER[2].yer ? 2 : -1;
      if (need < 0) A.engel.push('Sanayi tesisine en çok ' + SANAYI_KADEMELER[2].yer + ' makine sığar');
      else {
        if (needHassas) need = Math.max(need, SANAYI_HASSAS_KADEME);
        for (let k = sk + 1; k <= need; k++) adim({ tur: 'sanayigen', k, ucret: SANAYI_KADEMELER[k].ucret, ad: SANAYI_KADEMELER[k].ad + ' kirala (' + SANAYI_KADEMELER[k].yer + ' yer)' });
      }
      const sy = donusum ? {} : S.sanayi;
      const hassasVar = !donusum && bolumVar('hassas'), vincVar = !!sy.vinc, kompVar2 = !!sy.kompresor;
      const eklenenKw = (needHassas && !hassasVar ? SANAYI_HASSAS_KW : 0) + (defs.some(d => d.vinc) && !vincVar ? VINC_KW : 0) + (toplamM > SANAYI_KOMPRESOR_ESIK && !kompVar2 ? KOMPRESOR_KW : 0);
      const gerekKw = kwKullanim() + defs.reduce((s, d) => s + (d.kw || 0), 0) + robotN * ROBOT_KW + eklenenKw;
      let cap = donusum ? SANAYI_TRAFO[0].kw : kwKapasite(), lvl = donusum ? 0 : sy.trafo, ek = donusum ? 0 : ekTrafoKw(), ekSay = donusum ? 0 : ekTrafolar().length;
      A.kw = { gerek: gerekKw, kapasite: cap, ekTrafo: [] };
      while (cap < gerekKw && lvl + 1 < SANAYI_TRAFO.length) { lvl++; cap = SANAYI_TRAFO[lvl].kw + ek; adim({ tur: 'trafo', l: lvl, ucret: SANAYI_TRAFO[lvl].ucret, ad: 'Ana trafo ' + SANAYI_TRAFO[lvl].kw + ' kW\'a yükselt' }); }
      while (cap < gerekKw) {
        if (ekSay >= EK_TRAFO_MAX) { A.engel.push('Elektrik kapasitesi yetmiyor (ek trafo sınırı doldu)'); break; }
        const i0 = EK_TRAFO.findIndex(x => x.kw >= gerekKw - cap), i = i0 < 0 ? EK_TRAFO.length - 1 : i0, k = EK_TRAFO[i];
        cap += k.kw; ekSay++; A.kw.ekTrafo.push(k.kva);
        adim({ tur: 'ektrafo', i, ucret: k.ucret, gun: KOPYA_EKTRAFO_GUN, ad: k.kva + ' kVA ek trafo (başvuru + kurulum ~' + KOPYA_EKTRAFO_GUN + ' gün)' });
      }
      A.kw.yeniKapasite = cap;
      if (toplamM > SANAYI_KOMPRESOR_ESIK && !kompVar2) adim({ tur: 'kompresor', ucret: SANAYI_KOMPRESOR_UCRET, ad: 'Kompresör odası' });
      if (defs.some(d => d.vinc) && !vincVar) adim({ tur: 'vinc', ucret: SANAYI_VINC_UCRET, ad: 'Tavan vinci' });
      if (needHassas && !hassasVar) adim({ tur: 'bolum', ucret: SANAYI_HASSAS_UCRET, ad: 'Hassas işleme bölümü' });
    }
    A.yer = { bos: S.yerler.filter(y => !y.makineId && !y.gelen).length, gerek: N };
    // 2) kadro (kadro kuralı: makine + her 10 makineye 1 yedek, her açık vardiya; CAM her 10 makineye 1)
    const robotTop = S.makineler.filter(m => m.robot).length + robotN, opM = Math.max(0, toplamM - robotTop), vs = S.mesai.gece ? 2 : 1, op = (opM + yedekGerek(opM)) * vs, cam = Math.ceil(toplamM / CAM_MAKINE_ORAN) * vs;
    A.kadro = { op, yedek: yedekGerek(opM) * vs, tek: robotN ? Math.ceil(robotTop / ROBOT_TEKNISYEN_ORAN) : 0, tekMevcut: S.personel.filter(p => p.gorev === ROBOT_GOREV).length, cam, opMevcut: S.personel.length, camMevcut: camcilar().length, uzman: defs.filter(d => d.uzman).length, torna: defs.filter(d => d.torna).length };
    A.kadro.opEksik = Math.max(0, op - A.kadro.opMevcut); A.kadro.camEksik = Math.max(0, cam - A.kadro.camMevcut);
    const fm = typeof fabrikaMuduru === 'function' ? fabrikaMuduru() : null;
    A.mudur = fm ? { ad: fm.ad, yetki: !!S.pYetki.acik } : null;
    A.adimUcret = A.adimlar.reduce((s, x) => s + x.ucret, 0);
    A.toplam = A.makine + A.robot + A.adimUcret;
    A.kasa = S.para + (S.yatirimBakiye || 0);
    A.eksik = Math.max(0, A.toplam - A.kasa);
    return A;
  });
}

// ---- Plan yürütme (hedef tesiste, her yeni gün) ----
// Bekleyen ön şartların (kompresör, vinç, hassas bölüm) elektrik yükü: makineler bunu yutmasın
const KOPYA_ON_KW = { kompresor: KOMPRESOR_KW, vinc: VINC_KW, bolum: SANAYI_HASSAS_KW };
const kopyaRezervKw = p => p ? p.adimlar.reduce((s, a) => s + (KOPYA_ON_KW[a.tur] || 0), 0) : 0;
function kopyaMakineEngeli(tip, p) {
  const d = MAKINELER[tip];
  if (d.sadece === 'sanayi' && !S.sanayi) return 'Sanayi tesisi gerekli';
  if (!S.yerler.some(y => !y.makineId && !y.gelen)) return 'Boş makine yeri yok';
  const e = altyapiEngeli(d);
  if (e) return e;
  if (S.sanayi && p && kwKullanim() + (d.kw || 0) + (p.robotKalan > 0 ? ROBOT_KW : 0) + kopyaRezervKw(p) > kwKapasite()) return 'Kapasite ön şartlara ayrıldı, ek trafo bekleniyor';
  return null;
}
// Bir ön şart adımı: 'bitti' | 'bekle'
function kopyaAdim(a) {
  const para = c => S.para >= c;
  switch (a.tur) {
    case 'genislet': { const b = subeBul(SUBE_CUR); if (b.kademe >= a.k) return 'bitti'; if (b.kademe < a.k - 1 || !para(a.ucret)) return 'bekle'; subeGenislet(SUBE_CUR); return b.kademe >= a.k ? 'bitti' : 'bekle'; }
    case 'yer': {
      while (S.yerler.length < a.hedefYer && S.yerler.length < maxYer()) { if (!yatirimYeter(AYAR.yerFiyati)) return 'bekle'; yerSatinAl(); }
      return S.yerler.length >= a.hedefYer ? 'bitti' : 'bekle';
    }
    case 'sanayigen': { if (!S.sanayi) return 'bekle'; if (sanayiKademe() >= a.k) return 'bitti'; if (sanayiKademe() < a.k - 1 || !para(a.ucret)) return 'bekle'; sanayiGenislet(); return sanayiKademe() >= a.k ? 'bitti' : 'bekle'; }
    case 'trafo': { if (!S.sanayi) return 'bekle'; if (S.sanayi.trafo >= a.l) return 'bitti'; if (S.sanayi.trafo < a.l - 1) return 'bekle'; if (!para(SANAYI_TRAFO[S.sanayi.trafo + 1].ucret)) return 'bekle'; altyapiAl('trafo'); return S.sanayi.trafo >= a.l ? 'bitti' : 'bekle'; }
    case 'ektrafo': {
      if (!S.sanayi) return 'bekle';
      if (!a.id) {
        if (ekTrafoBekleyen()) return 'bekle';
        const k = EK_TRAFO[a.i];
        if (!para(Math.round(k.ucret * EK_TRAFO_BASVURU_ORAN))) return 'bekle';
        ekTrafoBasvur(a.i);
        const l = ekTrafolar(); a.id = l.length ? l[l.length - 1].id : null;
        return 'bekle';
      }
      const t = ekTrafolar().find(x => x.id === a.id);
      if (!t || t.asama === 'bitti') return 'bitti';
      if (t.asama === 'onay' && para(t.ucret - Math.round(t.ucret * EK_TRAFO_BASVURU_ORAN))) ekTrafoKurulum();
      return 'bekle';
    }
    case 'bolum': { if (!S.sanayi) return 'bekle'; if (bolumVar('hassas')) return 'bitti'; if (!para(a.ucret) || kwKullanim() + SANAYI_HASSAS_KW > kwKapasite() || sanayiKademe() < SANAYI_HASSAS_KADEME) return 'bekle'; bolumKur('hassas'); return bolumVar('hassas') ? 'bitti' : 'bekle'; }
    case 'vinc': { if (!S.sanayi) return 'bekle'; if (S.sanayi.vinc) return 'bitti'; if (!para(a.ucret) || kwKullanim() + VINC_KW > kwKapasite()) return 'bekle'; altyapiAl('vinc'); return S.sanayi.vinc ? 'bitti' : 'bekle'; }
    case 'kompresor': { if (!S.sanayi) return 'bekle'; if (S.sanayi.kompresor) return 'bitti'; if (!para(a.ucret) || kwKullanim() + KOMPRESOR_KW > kwKapasite()) return 'bekle'; altyapiAl('kompresor'); return S.sanayi.kompresor ? 'bitti' : 'bekle'; }
  }
  return 'bitti';
}
function kopyaIsle(p) {
  // ön şartlar birbirini beklemez: her biri kendi şartı (yapı, kW payı) hazır olunca ilerler; zincirler aynı gün içinde birkaç tur döner
  for (let tur = 0; tur < 4 && p.adimlar.length; tur++) {
    const once = p.adimlar.length;
    p.adimlar = p.adimlar.filter(a => kopyaAdim(a) !== 'bitti');
    if (p.adimlar.length === once && tur > 0) break;
  }
  // makineler partiler halinde
  if (!p.kuyruk.length || S.gun < p.sonSip + KOPYA_ARALIK) return;
  let verilen = 0;
  for (let i = 0; i < p.kuyruk.length && verilen < KOPYA_PARTI; ) {
    const tip = p.kuyruk[i], d = MAKINELER[tip];
    if (kopyaMakineEngeli(tip, p)) { i++; continue; }           // bu makinenin şartı henüz yok: sıradakini dene
    const robotlu = p.robotKalan > 0, fiyat = d.satin.yeni.fiyat + (robotlu ? ROBOT_HUCRE_UCRET : 0);
    if (!yatirimYeter(fiyat)) break;
    const yer = S.yerler.find(y => !y.makineId && !y.gelen);
    yatirimOde(fiyat);
    yer.gelen = { tip, ikinciEl: false, gun: S.gun + AYAR.teslimatGun, kopya: p.id, robot: robotlu };
    if (robotlu) p.robotKalan--;
    p.kuyruk.splice(i, 1); p.siparis++; verilen++;
  }
  if (verilen) {
    p.sonSip = S.gun;
    bildir(subeAd(p.kaynak) + ' parkından ' + verilen + ' makine sipariş edildi (' + p.siparis + '/' + p.toplam + '). ' + AYAR.teslimatGun + ' gün sonra gelir.', 'iyi', { sev: 0, popup: false });
  } else if (S.gun - (p.sonUyari || 0) >= 7) {
    p.sonUyari = S.gun;
    const neden = p.adimlar.length ? p.adimlar.map(a => a.ad).join(', ') + ' bekleniyor' : (kopyaMakineEngeli(p.kuyruk[0], p) || 'kasa yetmiyor');
    bildir('Makine parkı planı (' + subeAd(p.kaynak) + ' → ' + subeAd(p.hedef) + ') bekliyor: ' + neden + '.', 'uyari', { sev: 1, popup: false });
  }
}
function kopyaGunluk() {
  const L = kopyaListe();
  if (!L.length) return;
  for (const p of L) {
    if (!subeBul(p.hedef)) { p.bitti = true; continue; }
    subeIcinde(p.hedef, () => kopyaIsle(p));
    if (!p.kuyruk.length && !p.adimlar.length) {
      p.bitti = true;
      subeIcinde(p.hedef, () => bildir('Makine parkı planı tamamlandı: ' + p.toplam + ' makine ' + subeAd(p.kaynak) + ' parkından ' + subeAd(p.hedef) + ' tesisine sipariş edildi.', 'iyi', { sev: 1, popup: false }));
    }
  }
  S.kopyalar = L.filter(p => !p.bitti);
}
// Makine gelince: kadroda hazır bekleyen boşta operatörü hemen ata
function kopyaOperatorAta(m) {
  const uz = makineDef(m).uzman;
  const p = S.personel.filter(q => (q.vardiya !== 'gece') && !atanmisMi(q, false) && (makineDef(m).torna ? q.gorev === TORNA_GOREV : uz ? q.gorev === UZMAN_GOREV : q.gorev === 'Operatör')).sort((a, b) => b.seviye - a.seviye)[0];
  if (p) operatorAta(m.id, p.id, false);
}

// ---- Onay ----
function kopyaAc(hedef, kaynak) {
  if (!subeVar()) return;
  const dig = S.subeler.liste.filter(b => b.id !== hedef);
  UI.kopya = { hedef, kaynak: kaynak && dig.some(b => b.id === kaynak) ? kaynak : (dig[0] && dig[0].id), mod: kaynak ? 'yari' : 'hepsi', adet: null };
  UI.modal = { tip: 'kopya' };
}
function kopyaDurum() {
  const K = UI.kopya;
  if (!K || !subeBul(K.hedef) || !subeBul(K.kaynak)) return null;
  const kay = kopyaKaynak(K.kaynak), adet = kopyaAdetHesap(K, kay), liste = kopyaModeller(kay, adet);
  const robotN = kopyaRobotSayi(K, kay, adet);
  return { K, kay, adet, liste, robotN, A: kopyaAnaliz(K.hedef, liste, robotN) };
}
function kopyaRobot() { const D = kopyaDurum(); if (D) D.K.robot = !D.K.robot; }
function kopyaMod(m) { const D = kopyaDurum(); if (!D) return; if (m === 'sec') D.K.adet = D.adet; D.K.mod = m; }
function kopyaAdetDegis(t, d) {
  const D = kopyaDurum(); if (!D || !D.kay[t]) return;
  const a = Object.assign({}, D.adet); a[t] = Math.max(0, Math.min(D.kay[t].n, (a[t] || 0) + d));
  D.K.adet = a; D.K.mod = 'sec';
}
function kopyaOnayla() {
  const D = kopyaDurum(); if (!D) return;
  const A = D.A;
  if (A.engel.length) { toast(A.engel[0], 'uyari'); return; }
  if (A.eksik > 0) { toast('Kasa ' + tl(A.eksik) + ' yetmiyor. Yatırım kredisi çekebilirsin.', 'uyari'); return; }
  const p = { id: yeniId(), kaynak: D.K.kaynak, hedef: D.K.hedef, kuyruk: D.liste.slice(), adimlar: A.adimlar.map(x => Object.assign({}, x)), sonSip: -99, toplam: D.liste.length, siparis: 0, gun: S.gun, robotKalan: D.robotN, robotToplam: D.robotN };
  kopyaListe().push(p);
  if (S.gm) S.gm.oneriler = S.gm.oneriler.filter(o => !(o.tip === 'kopya' && o.sube === p.hedef));
  bildir(subeAd(p.kaynak) + ' parkından ' + p.toplam + ' makine ' + subeAd(p.hedef) + ' tesisi için planlandı' + (p.robotToplam ? ', ' + p.robotToplam + ' robot hücresi' : '') + (p.adimlar.length ? ' (' + p.adimlar.length + ' ön şart dahil)' : '') + '. Makineler partiler halinde gelecek.', 'iyi');
  UI.modal = null; UI.kopya = null;
  subeIcinde(p.hedef, () => kopyaIsle(p));
  kaydet();
}
function kopyaKredi() {
  const D = kopyaDurum(); if (!D || D.A.eksik <= 0) return;
  const tutar = Math.ceil(D.A.eksik / 1000) * 1000;
  if (tutar > krediMusait()) { toast('Kredi limiti yetmiyor. Müsait: ' + tl(krediMusait()), 'uyari'); return; }
  krediAl('yatirim', Math.max(KREDI_MIN, tutar), 24);
}
function kopyaIptal(id) {
  const p = kopyaListe().find(x => x.id === id); if (!p) return;
  S.kopyalar = kopyaListe().filter(x => x.id !== id);
  bildir('Makine parkı planı iptal edildi: ' + (p.toplam - p.kuyruk.length) + ' makine zaten sipariş edilmişti, kalan ' + p.kuyruk.length + ' sipariş verilmeyecek.', 'bilgi');
  kaydet();
}

// ---- Arayüz ----
function kopyaPlanKarti(hedef) {
  const l = kopyaListe().filter(p => !hedef || p.hedef === hedef);
  if (!l.length) return '';
  return l.map(p => '<div class="kart vurgulu"><div class="kart-ust"><div><h3 style="font-size:14px">Makine parkı planı</h3><div class="alt">' + subeAd(p.kaynak) + ' → ' + subeAd(p.hedef) + '</div></div><span class="et sari">' + p.siparis + '/' + p.toplam + '</span></div>' +
    (p.adimlar.length ? '<div class="alt">Yürüyen ön şartlar: ' + p.adimlar.map(a => a.ad).join(', ') + '</div>' : '<div class="alt">Ön şartlar tamam; makineler partiler halinde sipariş ediliyor.</div>') +
    '<div class="butonlar"><button class="btn kucuk" data-act="kopyaiptal" data-id="' + p.id + '">Planı iptal et</button></div></div>').join('');
}
function kopyaKartDugmesi(hedef) {
  if (!subeVar()) return '';
  return kopyaPlanKarti(hedef) + '<div class="kart"><div class="kart-ust"><div><h3>Başka şubenin makinelerini al</h3><div class="alt">Bir tesisin makine parkını türüne göre kopyala: hepsi, yarısı ya da seçerek.</div></div></div><div class="butonlar"><button class="btn birincil" data-act="kopyaac" data-s="' + hedef + '">Makine parkı kopyala</button></div></div>';
}
function kopyaModalIc() {
  const D = kopyaDurum();
  if (!D) return '<div class="bos-mesaj">Kaynak tesis seçilemedi.</div>';
  const K = D.K, A = D.A, kay = D.kay;
  const dig = S.subeler.liste.filter(b => b.id !== K.hedef);
  let h = '<div class="alt">Hedef tesis: <b>' + subeAd(K.hedef) + '</b>. Kaynak tesis:</div>' +
    '<div class="segment">' + dig.map(b => '<button data-act="kopyakaynak" data-id="' + b.id + '" class="' + (b.id === K.kaynak ? 'secili' : '') + '">' + b.ad + '</button>').join('') + '</div>';
  h += '<div class="kart"><div class="alt">' + subeAd(K.kaynak) + ' parkı: <b>' + (kopyaTurYaz(kay) || 'makine yok') + '</b></div></div>';
  if (!Object.keys(kay).length) return h;
  h += '<div class="segment">' + [['hepsi', 'Hepsini al'], ['yari', 'Yarısını al'], ['sec', 'Seçerek al']].map(([k, a]) => '<button data-act="kopyamod" data-m="' + k + '" class="' + (K.mod === k ? 'secili' : '') + '">' + a + '</button>').join('') + '</div>';
  if (kopyaRobotVar(kay)) h += '<div class="kart"><div class="satir"><span>Robot hücreleriyle birlikte al <small class="alt">(kaynakta ' + kopyaRobotToplam(kay) + ' robot hücresi' + (K.robot ? ', ' + A.robotN + ' tanesi kurulacak' : '') + ')</small></span><button class="btn kucuk ' + (K.robot ? 'birincil' : '') + '" data-act="kopyarobot">' + (K.robot ? 'Evet ✓' : 'Hayır') + '</button></div>' + (K.robot ? '<div class="alt">Her robot hücresi ' + tl(ROBOT_HUCRE_UCRET) + '; makine gelince kurulur, operatör gerekmez, palet standart başlar.</div>' : '') + '</div>';
  if (K.mod === 'sec') h += '<div class="kart">' + TUR_SIRA.filter(t => kay[t]).map(t => '<div class="satir"><span>' + TUR_AD[t] + ' (en çok ' + kay[t].n + ')</span><span style="display:flex;gap:8px;align-items:center"><button class="btn kucuk" data-act="kopyaadet" data-t="' + t + '" data-d="-1">-</button><b>' + (D.adet[t] || 0) + '</b><button class="btn kucuk" data-act="kopyaadet" data-t="' + t + '" data-d="1">+</button></span></div>').join('') + '</div>';
  h += '<div class="alt">Alınacak: <b>' + (kopyaYaz(kay, D.adet) || 'yok') + '</b> (' + A.n + ' makine)' + (D.liste.length && Object.keys(kay).some(t => Object.keys(kay[t].tipler).some(x => !satilikMi(x))) ? '. Mağazada satılmayan model aynı türdeki satılık modelle karşılanır.' : '') + '</div>';
  // özet
  const sat = (a, b, sn) => '<div class="satir" style="flex-wrap:wrap"><span>' + a + '</span><b' + (sn ? ' class="' + sn + '"' : '') + '>' + b + '</b></div>';
  h += '<div class="kart bolum-ofis"><div class="kart-ust"><h3>Onay özeti</h3></div>';
  h += sat(A.n + ' makine (sıfır)', tl(A.makine));
  if (A.robotN) h += sat(A.robotN + ' robot hücresi', tl(A.robot), 'sari');
  for (const x of A.adimlar) h += sat('Ön şart: ' + x.ad, tl(x.ucret), 'sari');
  h += sat('Toplam', tl(A.toplam));
  h += sat('Kasa + yatırım bakiyesi', tl(A.kasa), A.eksik > 0 ? 'kotu' : 'iyi');
  if (A.eksik > 0) h += '<div class="alt">' + tl(A.eksik) + ' eksik.</div><div class="butonlar"><button class="btn ' + (krediMusait() >= A.eksik ? 'birincil' : 'pasif') + '" data-act="kopyakredi">Yatırım kredisi çek · ' + tl(Math.max(KREDI_MIN, Math.ceil(A.eksik / 1000) * 1000)) + ' (24 ay)</button></div>';
  if (A.yer) h += sat('Boş makine yeri', A.yer.bos + ' / ' + A.yer.gerek + ' gerekli', A.yer.bos >= A.yer.gerek ? 'iyi' : 'sari');
  if (A.kw) h += sat('Elektrik', A.kw.gerek + ' kW gerekli / ' + A.kw.kapasite + ' kW', A.kw.gerek > A.kw.kapasite ? 'sari' : 'iyi') + (A.kw.ekTrafo.length ? '<div class="alt">Gereken ek trafo: ' + A.kw.ekTrafo.join(' + ') + ' kVA (başvuru 5-10 gün, kurulum 3-5 gün).</div>' : '');
  const KD = A.kadro;
  h += sat('Operatör (yedek dahil)', KD.op + ' gerekli, ' + KD.opMevcut + ' var' + (KD.opEksik ? ' → ' + KD.opEksik + ' alım' : ''), KD.opEksik ? 'sari' : 'iyi');
  h += sat('CAM programcısı', KD.cam + ' gerekli, ' + KD.camMevcut + ' var' + (KD.camEksik ? ' → ' + KD.camEksik + ' alım' : ''), KD.camEksik ? 'sari' : 'iyi');
  if (A.robotN) h += sat('Robot teknisyeni', KD.tek + ' gerekli, ' + KD.tekMevcut + ' var' + (KD.tek > KD.tekMevcut ? ' → ' + (KD.tek - KD.tekMevcut) + ' alım' : ''), KD.tek > KD.tekMevcut ? 'sari' : 'iyi');
  if (KD.uzman) h += sat('5 eksen operatörü', KD.uzman + ' kişi (uzman)', 'sari');
  if (KD.torna) h += sat('Torna operatörü', KD.torna + ' kişi (yalnız torna tezgâhında çalışır)', 'sari');
  h += '<div class="alt">' + (A.mudur ? (A.mudur.yetki ? 'Müdür ' + A.mudur.ad + ' yetkisi açık: makineler gelirken operatörleri kendisi almaya başlar (bütçe aşılırsa sana sorar).' : 'Müdür ' + A.mudur.ad + ' var ama personel yetkisi kapalı: işe alımları sen yaparsın (müdür öneri yapar).') : 'Bu tesiste müdür yok: işe alımları sen yaparsın.') + '</div>';
  for (const e of A.engel) h += '<div class="alt" style="color:var(--kotu,#e5614f)"><b>' + e + '</b></div>';
  h += '<div class="alt">Makineler ' + KOPYA_PARTI + ' adetlik partiler halinde, ' + KOPYA_ARALIK + ' günde bir sipariş edilir (teslimat ' + AYAR.teslimatGun + ', devreye alma ' + AYAR.devreyeAlmaGun + ' gün).</div>';
  const kapali = A.engel.length || A.eksik > 0;
  h += '<div class="butonlar"><button class="btn ' + (kapali ? 'pasif' : 'birincil') + '" data-act="kopyaonay">' + (A.adimlar.length ? 'Ön şartları da ekle ve onayla' : 'Siparişleri onayla') + '</button></div></div>';
  return h;
}
