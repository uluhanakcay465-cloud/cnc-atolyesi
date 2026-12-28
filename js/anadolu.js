'use strict';
/* =====================================================================
   anadolu.js — Final hedef: "Anadolu Tezgâh".
   1. PARÇA: markayı geri al (ihale) + ilk tezgâhı geliştir (çok aşamalı proje) + tören.
   Durum: S.at (kök düzeyde, tesislerle paylaşılır; tembel kurulur).
   Babanın VM-600'ünü yapan Anadolu Tezgâh markası kapanmıştı; hedef onu geri almak.
   ===================================================================== */

const AT_ADI = 'Anadolu Tezgâh', AT_MODEL = 'vm600yn', AT_MODEL_AD = 'Anadolu Tezgâh VM-600 Yeni Nesil';
const AT_MONTAJCI = 'Montajcı', AT_MONTAJCI_MAAS = 1.2;
const AT_SURE_CARPAN = 4;                                           // aşamalar uzun sürer (ilk tezgâh yaklaşık 1100-1400. günlerde)
const AT_TR_ESIK = 70;                                            // Türkiye sıralamasında ilk 100
const AT_IHALE = { baslangic: 300000, adim: 50000, maxTur: 6, sureGun: 40, yenidenGun: 360 };
const AT_NOT_BABA = "Bu VM-600'ü Anadolu Tezgâh yapmıştı. Markası kapandı ama ustaları hâlâ bu sokaklarda. Bir gün kendi tezgâhımızı yapacağız. — Baban";
const AT_NOT_SON = "Evladım, bunu okuyorsan o tezgâh çalışıyordur. Ben hayal ettim, sen yaptın. Adını hep 'Anadolu' bırak. — Baban";

// Geliştirme aşamaları (sırayla). secenek: iki yoldan biri seçilir.
const AT_ASAMALAR = [
  { id: 'kavram', ad: 'Kavram tasarımı', kisa: 'Kavram', gerek: 'AR-GE uzmanı ve Proje tasarım departmanı',
    bilgi: () => ({ ucret: 150000, gun: Math.round(20 * (atS().cizim ? 0.6 : 1)) }) },
  { id: 'govde', ad: 'Gövde dökümü', kisa: 'Döküm', gerek: 'Kendi dökümhanen (ucuz, hızlı) ya da dışarıdan döküm (pahalı, boşluk riski)',
    secenek: { own: 'Kendi dökümhanende dök', dis: 'Dışarıdan döktür' },
    bilgi: s => s === 'dis' ? { ucret: 300000, gun: 20 } : { ucret: 120000, gun: 12 } },
  { id: 'isleme', ad: 'Hassas parça işleme', kisa: 'İşleme', gerek: 'Hassas işleme bölümü ve boşta bir 5 eksen tezgâh (iş süresince normal işe verilmez)',
    bilgi: () => ({ ucret: 200000, gun: 18 }) },
  { id: 'kontrol', ad: 'Kontrol ünitesi', kisa: 'Kontrol', gerek: 'Yabancı Nordtakt (pahalı, güvenilir) ya da yerli AT-Kontrol (uzun AR-GE, ileride avantaj)',
    secenek: { nordtakt: 'Nordtakt (yabancı)', atkontrol: 'AT-Kontrol (yerli)' },
    bilgi: s => s === 'atkontrol' ? { ucret: 250000, gun: 35 } : { ucret: 350000, gun: 8 } },
  { id: 'montaj', ad: 'Montaj', kisa: 'Montaj', gerek: 'Montaj hattı bölümü ve en az 1 montajcı',
    bilgi: () => ({ ucret: 100000, gun: 10 }) },
  { id: 'test', ad: 'Test ve hassasiyet ölçümü', kisa: 'Test', gerek: 'Kalite odası + CMM (kalibrasyonu geçerli)',
    bilgi: () => ({ ucret: 60000, gun: 8 }) },
  { id: 'ce', ad: 'CE belgesi denetimi', kisa: 'CE', gerek: 'Geçerli ISO 9001',
    bilgi: () => ({ ucret: 80000, gun: 10 }) }
];
const AT_GOVDE_RISK = { own: 0.08, dis: 0.25 }, AT_GOVDE_EK = { own: 40000, dis: 120000 };
const AT_TITRESIM_RISK = 0.35, AT_REV_UCRET = 40000, AT_REV_GUN = 6;
const AT_CE_ESIK = 60, AT_CE_TEKRAR_UCRET = 40000, AT_CE_TEKRAR_GUN = 12;

const atGercek = g => Math.round(g * AT_SURE_CARPAN);   // aşamanın gerçek süresi (tabloda yazan değer x AT_SURE_CARPAN)
function atS() {
  if (!S.at) S.at = { marka: false, cizim: false, haber: false, ihale: null, sonKayip: -9999, kazanan: '', proje: null, tamam: false, torenBekle: false, defterSon: false, protoBekle: false, atKontrol: false, ozet: null, model: {}, depo: 0 };
  return S.at;
}
const atAktif = () => !!(S && S.at && (S.at.marka || S.at.ihale));

// ---- Koşullar ----
function atKosul() {
  const r = typeof siraTrSira === 'function' ? siraTrSira() : null;
  const iso = !!(S.kalite && S.kalite.belge && typeof belgeGecerli === 'function' && belgeGecerli('iso9001'));
  return [
    { ad: 'Sanayi tesisi', ok: !!S.sanayi, not: S.sanayi ? '' : 'Büyüme kararında Sanayi Sitesi' },
    { ad: 'ISO 9001 belgesi', ok: iso, not: iso ? '' : 'Ofis > Kalite ve belgeler' },
    { ad: 'Türkiye sıralamasında ilk ' + AT_TR_ESIK, ok: r !== null && r <= AT_TR_ESIK, not: r ? 'Şu an ' + r + '. sıradasın' : 'Henüz sıralamada yoksun' },
    { ad: 'AR-GE: "Kendi tezgâhını tasarla"', ok: argeVar('anadolu'), not: argeVar('anadolu') ? '' : 'Ofis > Departmanlar > AR-GE (önce Robot kol ve Kalite yazılımı)' }
  ];
}
const atKosulTamam = () => atKosul().every(k => k.ok);

// ---- Marka ihalesi ----
function atRakipSec() {
  let adlar = [];
  try { siraKur(); adlar = siraAktif('TR').slice().sort((a, b) => b.v - a.v).slice(0, 8).map(r => r.a); } catch (e) { adlar = []; }
  if (adlar.length < 2) adlar = ['Marmara Takım Tezgâhları', 'Ege Makina Holding'];
  adlar = adlar.slice().sort(() => Math.random() - 0.5).slice(0, 2);
  return adlar.map(ad => ({ ad, tavan: rastgeleTam(55, 115) * 10000 }));
}
function atIhaleAc() {
  const A = atS();
  if (A.marka || A.ihale) return;
  A.haber = true;
  const riv = atRakipSec();
  A.ihale = { tur: 1, fiyat: AT_IHALE.baslangic, lider: riv[0].ad, riv, log: [riv[0].ad + ': ' + tl(AT_IHALE.baslangic)], bitis: S.gun + AT_IHALE.sureGun };
  bildir(AT_ADI + ' markası ve eski çizimleri satışa çıktı. Ofis > ' + AT_ADI + ' bölümünden ihaleye katılabilirsin.', 'iyi', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
  kaydet();
}
function atIhaleKaybet(neden) {
  const A = atS(), I = A.ihale;
  if (!I) return;
  A.kazanan = I.lider === 'sen' ? I.riv[0].ad : I.lider;
  A.ihale = null; A.sonKayip = S.gun;
  bildir(AT_ADI + ' markasını ' + A.kazanan + ' aldı' + (neden ? ' (' + neden + ')' : '') + '. Marka bir yıl sonra yeniden satışa çıkabilir.', 'uyari', { sev: 1, onemli: true });
  kaydet();
}
function atIhaleKazan(fiyat) {
  const A = atS();
  paraEkle(-fiyat);
  A.marka = true; A.cizim = true; A.ihale = null; A.kazanan = '';
  A.proje = { no: 0, durum: 'bekle', secim: {}, hata: {}, rev: 0, ce: 0, kalan: 0, toplam: 0, harcanan: fiyat, gun0: S.gun, makineId: null, durak: false };
  S.itibar = sinirla(S.itibar + 3, 0, 100);
  bildir(AT_ADI + ' markası ' + tl(fiyat) + ' karşılığında senin! Babanın tezgâhının eski çizimleri de elinde: geliştirme daha kısa sürecek.', 'iyi', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
  kaydet();
}
function atTeklif(k) {
  const A = atS(), I = A.ihale;
  if (!I) return;
  const yeni = I.fiyat + AT_IHALE.adim * k;
  if (I.tur > AT_IHALE.maxTur) { toast('İhale bitti.', 'uyari'); return; }
  if (S.para < yeni) { toast('Kasa yetmiyor: ' + tl(yeni) + ' lazım.', 'uyari'); return; }
  I.log.push('Sen: ' + tl(yeni));
  const cevap = I.riv.filter(r => r.tavan >= yeni + AT_IHALE.adim).sort(() => Math.random() - 0.5);
  if (!cevap.length) { atIhaleKazan(yeni); return; }
  const r = cevap[0], art = (r.tavan >= yeni + AT_IHALE.adim * 2 && sansli(0.4)) ? 2 : 1;
  I.fiyat = yeni + AT_IHALE.adim * art; I.lider = r.ad; I.tur++;
  I.log.push(r.ad + ': ' + tl(I.fiyat));
  if (I.tur > AT_IHALE.maxTur) { atIhaleKaybet('son turda'); return; }
  kaydet();
}
const atVazgec = () => { if (atS().ihale) atIhaleKaybet('vazgeçtin'); };

// ---- Geliştirme projesi ----
const atMontajcilar = () => S.personel.filter(p => p.gorev === AT_MONTAJCI && p.durum === 'ok');
function atAsama() { const P = atS().proje; return P ? AT_ASAMALAR[P.no] : null; }
function atRezerveAdayi() { return S.makineler.find(m => (makineDef(m).eksenSeviye || 0) >= 2 && !m.siparisId && !m.arizaTur && !m.durSaat && S.gun >= m.kurulumGunu && !m.atRezerve) || null; }
function atRezerveEt(ac) {
  const P = atS().proje;
  S.makineler.forEach(m => { delete m.atRezerve; });
  if (!ac || !P) { if (P) P.makineId = null; return; }
  let m = P.makineId && S.makineler.find(x => x.id === P.makineId);
  if (!m) m = atRezerveAdayi();
  if (m) { m.atRezerve = true; P.makineId = m.id; }
}
function atAsamaEngel(no, secim) {
  const A = atS(), a = AT_ASAMALAR[no];
  if (!a) return 'Aşama yok';
  const b = a.bilgi(secim);
  if (a.secenek && !a.secenek[secim]) return 'Bir yol seç';
  switch (a.id) {
    case 'kavram': if (!ofisUzman('arge')) return 'AR-GE uzmanı gerekir'; if (!ofisSeviye('tasarim')) return 'Proje tasarım departmanı gerekir'; break;
    case 'govde': if (secim === 'own') { if (!S.dokum) return 'Dökümhane kurulu değil'; const h = dokumHazir(); if (!h.ok) return 'Dökümhane hazır değil: ' + h.eksik[0]; } break;
    case 'isleme': if (!bolumVar('hassas')) return 'Hassas işleme bölümü gerekir'; if (!S.makineler.some(m => (makineDef(m).eksenSeviye || 0) >= 2)) return '5 eksen tezgâh gerekir'; if (!atRezerveAdayi()) return 'Boşta 5 eksen tezgâh yok (işi bitsin ya da başka tezgâh al)'; break;
    case 'montaj': if (!bolumVar('montaj')) return 'Montaj hattı kurulmalı'; if (!atMontajcilar().length) return 'Montajcı gerekir (Personel > adaylar)'; break;
    case 'test': { const e = kdAnadoluEngel(); if (e) return e; } break;
    case 'ce': if (!belgeGecerli('iso9001')) return 'Geçerli ISO 9001 gerekir'; break;
  }
  if (S.para < b.ucret) return 'Kasa yetmiyor (' + tl(b.ucret) + ')';
  return null;
}
function atAsamaBaslat(secim) {
  const A = atS(), P = A.proje;
  if (!P || P.durum !== 'bekle') return;
  const a = AT_ASAMALAR[P.no], e = atAsamaEngel(P.no, secim);
  if (e) { toast(e, 'uyari'); return; }
  const b = a.bilgi(secim);
  paraEkle(-b.ucret); P.harcanan += b.ucret;
  P.secim[a.id] = secim || ''; P.toplam = P.kalan = Math.round(b.gun * AT_SURE_CARPAN); P.durum = 'surer'; P.durak = false;
  if (a.id === 'isleme') atRezerveEt(true);
  bildir(AT_ADI + ': ' + a.ad + ' başladı (' + tl(b.ucret) + ', ~' + atGercek(b.gun) + ' gün).', 'bilgi');
  kaydet();
}
// günlük ilerleme hızı ve engel sebebi
function atHiz(a, P) {
  switch (a.id) {
    case 'kavram': { if (!ofisUzman('arge')) return { h: 0, s: 'AR-GE uzmanı yok' }; if (!ofisSeviye('tasarim')) return { h: 0, s: 'Proje tasarım departmanı yok' }; return { h: 1 + tasarimEtki('hiz'), s: '' }; }
    case 'govde': { if (P.secim.govde === 'own') { if (!S.dokum) return { h: 0, s: 'Dökümhane yok' }; const d = dokumHazir(); if (!d.ok) return { h: 0, s: 'Dökümhane: ' + d.eksik[0] }; } return { h: 1, s: '' }; }
    case 'isleme': {
      if (!bolumVar('hassas')) return { h: 0, s: 'Hassas işleme bölümü yok' };
      let m = P.makineId && S.makineler.find(x => x.id === P.makineId);
      if (!m) { atRezerveEt(true); m = P.makineId && S.makineler.find(x => x.id === P.makineId); }
      if (!m) return { h: 0, s: 'Ayrılmış 5 eksen tezgâh yok' };
      if (m.arizaTur || m.durSaat > 0) return { h: 0, s: m.ad + ' arızalı' };
      return { h: 1, s: '' };
    }
    case 'kontrol': return { h: 1, s: '' };
    case 'montaj': { if (!bolumVar('montaj')) return { h: 0, s: 'Montaj hattı yok' }; const n = atMontajcilar().length; if (!n) return { h: 0, s: 'Montajcı yok' }; return { h: [0, 1, 1.6, 2][Math.min(n, 3)], s: '' }; }
    case 'test': { { const e = kdAnadoluEngel(); if (e) return { h: 0, s: e }; } return { h: 1, s: '' }; }
    default: return { h: 1, s: '' };
  }
}
function atAsamaBitir() {
  const A = atS(), P = A.proje, a = AT_ASAMALAR[P.no];
  if (a.id === 'govde' && !P.hata.govde) {
    const risk = AT_GOVDE_RISK[P.secim.govde] * (argeVar('dokumsim') ? 0.8 : 1);
    if (sansli(risk)) {
      P.hata.govde = 1; const ek = AT_GOVDE_EK[P.secim.govde]; paraEkle(-ek); P.harcanan += ek;
      P.toplam = P.kalan = Math.ceil(P.toplam * 0.6);
      bildir(AT_ADI + ': gövde dökümünde boşluk çıktı! Yeniden dökülüyor (' + tl(ek) + ', ~' + P.toplam + ' gün).', 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
      return;
    }
  }
  if (a.id === 'test' && !P.hata.test) {
    const risk = sinirla(AT_TITRESIM_RISK - (argeVar('titresim') ? 0.15 : 0) - (P.secim.kontrol === 'nordtakt' ? 0.05 : 0) - (A.cizim ? 0.1 : 0), 0.05, 0.5);
    if (sansli(risk)) {
      P.hata.test = 1; P.rev = 1; paraEkle(-AT_REV_UCRET); P.harcanan += AT_REV_UCRET;
      P.toplam = P.kalan = AT_REV_GUN;
      bildir(AT_ADI + ': prototip yüksek devirde titreşim yaptı. Gövde ayağı ve yatak ayarı revize ediliyor (' + tl(AT_REV_UCRET) + ', ' + AT_REV_GUN + ' gün).', 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
      return;
    }
  }
  if (a.id === 'ce') {
    const h = kaliteHazirlik('iso9001');
    const skor = h.puan + rastgeleTam(-8, 8) + (P.secim.kontrol === 'nordtakt' ? 4 : 0) - (P.rev ? 3 : 0) + (argeVar('kaliteyon') ? 3 : 0);
    if (skor < AT_CE_ESIK) {
      P.ce++; paraEkle(-AT_CE_TEKRAR_UCRET); P.harcanan += AT_CE_TEKRAR_UCRET;
      P.toplam = P.kalan = AT_CE_TEKRAR_GUN;
      const b = bulguListesi(h, 0.9);
      bildir('CE denetimi geçilemedi (puan ' + skor + '/' + AT_CE_ESIK + '). ' + (b.length ? 'Denetçi: ' + b[0] + '. ' : '') + 'Yeniden başvuru ' + tl(AT_CE_TEKRAR_UCRET) + ', ' + AT_CE_TEKRAR_GUN + ' gün.', 'uyari', { sev: 1, onemli: true, git: { sekme: 'ofis' } });
      return;
    }
    bildir('CE belgesi alındı (denetim puanı ' + skor + ').', 'iyi', { sev: 1, onemli: true });
  }
  if (a.id === 'isleme') atRezerveEt(false);
  if (a.id === 'kontrol' && P.secim.kontrol === 'atkontrol') A.atKontrol = true;
  P.no++; P.durum = 'bekle'; P.durak = false;
  if (P.no >= AT_ASAMALAR.length) { atPrototipBitir(); return; }
  bildir(AT_ADI + ': ' + a.ad + ' tamamlandı. Sıradaki: ' + AT_ASAMALAR[P.no].ad + '.', 'iyi', { sev: 1, git: { sekme: 'ofis' } });
}
function atPrototipYerles() {
  const A = atS();
  const yer = S.yerler.find(y => !y.makineId && !y.gelen);
  if (!yer) return false;
  const m = makineOlustur(AT_MODEL, yer.id, false);
  m.kurulumGunu = 0; m.sonBakim = S.gun;
  S.makineler.push(m); yer.makineId = m.id;
  A.protoBekle = false;
  return true;
}
function atPrototipKur() {
  const A = atS();
  if (!A.protoBekle) return;
  if (!atPrototipYerles()) { toast('Boş makine yeri yok.', 'uyari'); return; }
  bildir(AT_MODEL_AD + ' atölyeye kuruldu.', 'iyi'); kaydet();
}
function atPrototipBitir() {
  const A = atS(), P = A.proje;
  A.ozet = { harcanan: P.harcanan, gun: S.gun - P.gun0, rev: P.rev, ce: P.ce, kontrol: P.secim.kontrol, govde: P.secim.govde };
  A.tamam = true; A.proje = null; A.torenBekle = true; A.defterSon = true;
  if (typeof kutla === 'function') kutla('İlk tezgâhın hazır', 'Anadolu Tezgâh');
  A.model[AT_MODEL] = { gun: S.gun };
  S.itibar = sinirla(S.itibar + 5, 0, 100);
  A.protoBekle = true; atPrototipYerles();
  bildir('İlk ' + AT_MODEL_AD + ' prototipi hazır!', 'iyi', { sev: 1, onemli: true });
  kaydet();
}
function atProjeGunluk() {
  const A = atS(), P = A.proje;
  if (!P || P.durum !== 'surer') return;
  const a = AT_ASAMALAR[P.no], { h, s } = atHiz(a, P);
  if (h <= 0) {
    P.neden = s;
    if (!P.durak) { P.durak = true; bildir(AT_ADI + ' – ' + a.ad + ' durdu: ' + s + '.', 'uyari', { sev: 1, git: { sekme: 'ofis' } }); }
    return;
  }
  P.neden = ''; P.durak = false;
  P.kalan -= h;
  if (P.kalan <= 0) atAsamaBitir();
}
function atMontajAday() {
  const A = atS();
  if (!A.marka) return;
  const hatta = bolumVar('montaj') || (A.proje && AT_ASAMALAR[A.proje.no].id === 'montaj');
  if (!hatta || S.adaylar.some(a => a.gorev === AT_MONTAJCI) || S.personel.filter(p => p.gorev === AT_MONTAJCI).length >= 4 || !sansli(0.5)) return;
  const sv = sec([2, 2, 3]);
  S.adaylar.push({ id: yeniId(), ad: sec(ISIMLER), gorev: AT_MONTAJCI, maas: Math.round(SEVIYE_MAAS[sv] * AT_MONTAJCI_MAAS * sehir().maasCarpan / 100) * 100, seviye: sv, ozellik: sec(['usta', 'dakik', 'usta']) });
}
function atGunluk() {
  if (typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana') return;
  const A = atS();
  if (!A.marka) {
    if (A.ihale) { if (S.gun > A.ihale.bitis) atIhaleKaybet('süre doldu'); }
    else if (atKosulTamam() && S.gun - A.sonKayip >= AT_IHALE.yenidenGun) atIhaleAc();
  }
  atMontajAday();
  if (A.proje) atProjeGunluk();
  if (A.protoBekle && S.gun % 5 === 0) atPrototipYerles();
  if (typeof at2Gunluk === 'function') at2Gunluk();
}

// Babanın defteri: final notu
const atDefterEk = () => (S && S.at && S.at.defterSon) ? [{ metin: AT_NOT_SON, son: true }] : [];

// ---- Arayüz ----
const atPct = P => P && P.toplam ? Math.max(0, Math.min(100, Math.round((1 - P.kalan / P.toplam) * 100))) : 0;
function atKosulHtml() {
  return atKosul().map(k => '<div class="satir"><span>' + (k.ok ? '<b class="iyi">✓</b> ' : '○ ') + k.ad + '</span><b style="font-size:11px;text-align:right;' + (k.ok ? '' : 'color:var(--yazi2)') + '">' + (k.ok ? 'Tamam' : k.not) + '</b></div>').join('');
}
function atIhaleHtml() {
  const A = atS(), I = A.ihale;
  const kalan = Math.max(0, I.bitis - S.gun);
  let h = '<div class="kart vurgulu"><div class="kart-ust"><div><h3>Marka ihalesi</h3><div class="alt">' + AT_ADI + ' markası ve eski çizimleri · ' + kalan + ' gün kaldı</div></div><span class="et sari">Tur ' + Math.min(I.tur, AT_IHALE.maxTur) + '/' + AT_IHALE.maxTur + '</span></div>' +
    '<div class="satir"><span>Rakipler</span><b style="text-align:right">' + I.riv.map(r => r.ad).join(', ') + '</b></div>' +
    '<div class="satir"><span>Güncel teklif</span><b>' + tl(I.fiyat) + ' · ' + I.lider + '</b></div>';
  h += '<div class="alt" style="margin:4px 0">' + I.log.slice(-4).join(' → ') + '</div>';
  h += '<div class="butonlar"><button class="btn birincil ' + (S.para < I.fiyat + AT_IHALE.adim ? 'pasif' : '') + '" data-act="atteklif" data-k="1">+' + tlKisa(AT_IHALE.adim) + ' ver</button>' +
    '<button class="btn ' + (S.para < I.fiyat + AT_IHALE.adim * 2 ? 'pasif' : '') + '" data-act="atteklif" data-k="2">+' + tlKisa(AT_IHALE.adim * 2) + ' ver</button>' +
    '<button class="btn" data-act="atvazgec">Vazgeç</button></div>' +
    '<div class="alt">Kazanırsan teklifin kadar ödersin. Rakipler büyük sıralama firmalarıdır; tavanlarını bilmezsin.</div></div>';
  return h;
}
function atProjeHtml() {
  const A = atS(), P = A.proje;
  let h = '';
  // aşama listesi
  h += '<div class="kart"><div class="kart-ust"><div><h3>' + AT_MODEL_AD + '</h3><div class="alt">Geliştirme projesi · harcanan ' + tl(P.harcanan) + '</div></div>' + (A.cizim ? '<span class="et iyi">Eski çizimler</span>' : '') + '</div>';
  h += '<div class="at-hat">' + AT_ASAMALAR.map((a, i) => '<div class="at-ad ' + (i < P.no ? 'bitti' : i === P.no ? 'simdi' : '') + '"><i>' + (i < P.no ? '✓' : i + 1) + '</i><span>' + a.kisa + '</span></div>').join('') + '</div></div>';
  const a = AT_ASAMALAR[P.no];
  h += '<div class="kart vurgulu"><div class="kart-ust"><div><h3>' + (P.no + 1) + '. ' + a.ad + '</h3><div class="alt">' + a.gerek + '</div></div></div>';
  if (P.durum === 'surer') {
    h += '<div class="satir"><span>İlerleme</span><b>%' + atPct(P) + ' · ~' + Math.max(1, Math.ceil(P.kalan)) + ' gün</b></div><div class="cubuk"><i style="width:' + atPct(P) + '%"></i></div>';
    if (P.neden) h += '<div class="alt" style="color:var(--uyari);margin-top:4px">Durdu: ' + P.neden + '</div>';
    if (a.id === 'isleme' && P.makineId) { const m = S.makineler.find(x => x.id === P.makineId); if (m) h += '<div class="alt">Ayrılan tezgâh: ' + m.ad + '</div>'; }
    if (a.id === 'montaj') h += '<div class="alt">Montajcı: ' + atMontajcilar().length + ' · ' + (atMontajcilar().length >= 2 ? 'ekip hızlı çalışıyor' : '2-3 kişiyle daha hızlı biter') + '</div>';
  } else {
    const secs = a.secenek ? Object.keys(a.secenek) : [''];
    h += secs.map(s => { const b = a.bilgi(s), e = atAsamaEngel(P.no, s);
      return '<button class="secenek ' + (e ? 'pasif' : '') + '" data-act="atbasla" data-s="' + s + '"><div><b>' + (s ? a.secenek[s] : 'Aşamayı başlat') + '</b><small>' + tl(b.ucret) + ' · ~' + atGercek(b.gun) + ' gün' + (e ? ' · ' + e : '') + '</small></div><b>Başlat</b></button>'; }).join('');
    if (a.id === 'montaj' && !bolumVar('montaj')) {
      const b = TESIS_BOLUMLERI.montaj;
      h += '<div class="butonlar"><button class="btn ' + (S.sanayi ? 'birincil' : 'pasif') + '" data-act="atmontajkur">Montaj hattını kur · ' + tl(b.ucret) + '</button></div>';
    }
    if (a.id === 'montaj') { const ad = S.adaylar.find(x => x.gorev === AT_MONTAJCI); if (ad && atMontajcilar().length < 3) h += '<button class="secenek" data-act="iseal" data-id="' + ad.id + '"><div><b>' + ad.ad + ' · Montajcı</b><small>Seviye ' + ad.seviye + ' · ' + tl(ad.maas) + '/ay</small></div><b>İşe al</b></button>'; }
  }
  h += '</div>';
  return h;
}
function atOfisKarti() {
  const A = atS();
  let h = '<div class="kart vurgulu at-not"><div class="alt-baslik" style="margin:0 0 4px">Babanın defterinden</div><div style="font-style:italic;line-height:1.45">"' + AT_NOT_BABA.replace(' — Baban', '') + '"</div><div class="alt" style="text-align:right;margin-top:4px">— Baban</div></div>';
  if (A.tamam || A.marka) h += '<div style="margin:6px 0">' + ART.atProtoSvg(!!A.tamam) + '</div>';
  if (!A.tamam) h += '<div class="butonlar" style="margin:0 0 6px"><button class="btn kucuk ' + (A.takip ? 'birincil' : '') + '" data-act="attakip">' + (A.takip ? '✓ Takip ediliyor (bırak)' : 'Bu hedefi takip et') + '</button></div>';
  if (!A.marka) {
    if (A.ihale) h += atIhaleHtml();
    else {
      h += '<div class="kart"><div class="kart-ust"><div><h3>Hedef: ' + AT_ADI + '</h3><div class="alt">Markayı geri al, kendi tezgâhımızı yapalım.</div></div></div>' + atKosulHtml();
      if (atKosulTamam()) {
        const g = A.sonKayip > -9000 ? Math.max(0, AT_IHALE.yenidenGun - (S.gun - A.sonKayip)) : 0;
        h += '<div class="alt" style="margin-top:6px">' + (g ? 'Marka ' + A.kazanan + ' tarafından alındı. Yeniden satışa çıkması için ~' + g + ' gün.' : 'Koşullar tamam; marka satışa çıkınca haber gelir.') + '</div>';
      } else h += '<div class="alt" style="margin-top:6px">Koşullar tamamlanınca marka satışa çıkar. Botlarla denemede ilk tezgâh 3. oyun yılı dolaylarında (2,8-3,4. yıl) hazır oldu; şartlar çoğunlukla 2-2,6. yılda tamamlandı. 1 oyun yılı = 360 gün (1x hızda gün başına 2 dk).</div>';
      h += '</div>';
    }
  } else if (A.proje) {
    h += atProjeHtml();
  } else if (A.tamam) {
    const o = A.ozet || {};
    h += atMuzeKarti();
    h += '<div class="kart vurgulu"><div class="kart-ust"><div><h3>' + AT_MODEL_AD + '</h3><div class="alt">İlk prototip hazır · ' + (o.gun || 0) + ' günde, ' + tl(o.harcanan || 0) + ' yatırımla</div></div><span class="et iyi">CE</span></div>' +
      '<div class="satir"><span>Kontrol ünitesi</span><b>' + (o.kontrol === 'atkontrol' ? 'AT-Kontrol (yerli)' : 'Nordtakt') + '</b></div>' +
      '<div class="satir"><span>Revizyon / CE tekrarı</span><b>' + (o.rev || 0) + ' / ' + (o.ce || 0) + '</b></div>' +
      (A.protoBekle ? '<div class="butonlar"><button class="btn birincil" data-act="atprotokur">Prototipi atölyeye kur</button></div>' : '') +
      '<div class="butonlar"><button class="btn" data-act="attoren">Töreni yeniden gör</button></div></div>';
  }
  if (!A.tamam) h += atYolHtml();
  return h;
}
// Üst barda küçük ilerleme göstergesi (yalnız takip edilirken)
function atTakipOzet(kisa) {
  try {
    const A = S && S.at; if (!A || !A.takip || A.tamam) return '';
    if (A.proje) return kisa ? (A.proje.no + 1) + '/' + AT_ASAMALAR.length : 'Anadolu: aşama ' + (A.proje.no + 1) + '/' + AT_ASAMALAR.length;
    if (A.ihale) return kisa ? 'ihale' : 'Anadolu: ihale açık';
    if (A.marka) return kisa ? 'proje' : 'Anadolu: proje';
    return kisa ? atKosul().filter(k => k.ok).length + '/4' : 'Anadolu: ' + atKosul().filter(k => k.ok).length + '/4 şart';
  } catch (e) { return ''; }
}

// Tüm yol: şartlar, önkoşullar, ihale, 7 aşama ve her aşamanın yatırımları (tamamlananlar ✓, sıradaki ▶)
const AT_ARGE_ZINCIR = ['yhi', 'robot', 'cmm', 'kaliteyon', 'anadolu'];
function atYolHtml() {
  const A = atS(), P = A.proje, rows = [], say = new Set();
  let eksikMal = 0, arGun = 0;
  const bas = ad => rows.push({ bas: ad });
  const ust = (ok, ad) => rows.push({ ust: true, ok, ad });
  const yap = (ok, ad, sag, extra) => rows.push(Object.assign({ ok, ad, sag: sag || '' }, extra));
  const gerek = (anahtar, ok, ad, sag, mal) => { yap(ok, ad, sag, { alt: true }); if (!ok && mal && !say.has(anahtar)) { say.add(anahtar); eksikMal += mal; } };
  const iso = !!(S.kalite && S.kalite.belge && belgeGecerli('iso9001'));
  const olcumOk = !kdAnadoluEngel();
  const r = typeof siraTrSira === 'function' ? siraTrSira() : null;
  const kademe = (S.sanayi && S.sanayi.kademe) || 0;
  bas('Şartlar (4)');
  ust(!!S.sanayi, 'Sanayi tesisi');
  gerek('sanayi', !!S.sanayi, 'Büyüme kararı: Sanayi Sitesi', tlKisa(SANAYI_TASINMA_UCRET) + ' taşınma', SANAYI_TASINMA_UCRET);
  ust(iso, 'ISO 9001 belgesi');
  gerek('olcum', iso || olcumOk, 'Ölçüm aletleri (kalibre)', tlKisa(KALITE_FIYAT.olcum), KALITE_FIYAT.olcum);   // belge alınmışsa bu şart için tamam sayılır; test aşaması ayrıca ister
  gerek('kdoda', !!kdS().oda, 'Kalite odası (test aşaması için)', tlKisa(KDEP.ODA_UCRET), KDEP.ODA_UCRET);
  gerek('kdcmm', kdGecerli('cmm'), 'CMM köprü tipi (test aşaması için)', tlKisa(KD_CIHAZ.cmm.fiyat), KD_CIHAZ.cmm.fiyat);
  gerek('iso', iso, 'Başvuru, kalite kitabı, denetim', tlKisa(BELGELER.iso9001.basvuru + BELGELER.iso9001.kitap[0]), BELGELER.iso9001.basvuru + BELGELER.iso9001.kitap[0]);
  ust(r !== null && r <= AT_TR_ESIK, 'Türkiye sıralaması');
  gerek('sira', r !== null && r <= AT_TR_ESIK, 'İlk ' + AT_TR_ESIK + ' (' + (r ? 'şu an ' + r + '.' : 'henüz yok') + ')', '', 0);
  ust(argeVar('anadolu'), 'AR-GE: Kendi tezgâhını tasarla');
  gerek('ofis', ofisKurulu(), 'Ofis bölümü', tlKisa(OFIS_KURULUM_UCRET), OFIS_KURULUM_UCRET);
  gerek('arge', atDepAcik('arge'), 'AR-GE departmanı', tlKisa(OFIS_DEPARTMANLARI.arge.ucret), OFIS_DEPARTMANLARI.arge.ucret);
  gerek('tasarim', atDepAcik('tasarim'), 'Proje tasarım departmanı', tlKisa(OFIS_DEPARTMANLARI.tasarim.ucret), OFIS_DEPARTMANLARI.tasarim.ucret);
  for (const id of AT_ARGE_ZINCIR) {
    const a = ARGE_ARASTIRMALAR[id], ok = argeVar(id);
    gerek('arge-' + id, ok, a.ad + (a.on.length ? ' (önce: ' + a.on.map(o => ARGE_ARASTIRMALAR[o].ad).join(', ') + ')' : ''), tlKisa(a.ucret) + ' · ' + a.sure + ' uzman-günü', a.ucret);
    if (!ok) arGun += a.sure;
  }
  bas('Marka ihalesi');
  yap(!!A.marka, 'İhaleyi kazan', '₺0,3-1,2 Mn · ' + AT_IHALE.sureGun + ' gün');
  bas('Geliştirme projesi (7 aşama)');
  let ucMin = 0, ucMax = 0, gnMin = 0, gnMax = 0;
  AT_ASAMALAR.forEach((a, i) => {
    const bit = !!A.tamam || !!(P && i < P.no), cur = !!(P && P.no === i);
    const bl = (a.secenek ? Object.keys(a.secenek) : ['']).map(s => { const b = a.bilgi(s); return { u: b.ucret, g: atGercek(a.id === 'kavram' && !A.cizim ? Math.round(20 * 0.6) : b.gun) }; });
    const u0 = Math.min(...bl.map(x => x.u)), u1 = Math.max(...bl.map(x => x.u)), g0 = Math.min(...bl.map(x => x.g)), g1 = Math.max(...bl.map(x => x.g));
    let sag = (u0 === u1 ? tlKisa(u0) : tlKisa(u0) + '-' + tlKisa(u1)) + ' · ~' + (g0 === g1 ? g0 : g0 + '-' + g1) + ' gün';
    if (cur && P.durum === 'surer') sag = '%' + atPct(P) + ' · ~' + Math.max(1, Math.ceil(P.kalan)) + ' gün kaldı';
    yap(bit, (i + 1) + '. ' + a.ad, sag);
    if (!bit) {
      if (cur && P.durum === 'surer') { gnMin += Math.max(1, Math.ceil(P.kalan)); gnMax += Math.max(1, Math.ceil(P.kalan)); }
      else { ucMin += u0; ucMax += u1; gnMin += g0; gnMax += g1; }
    }
    const kayit = (anahtar, ok, ad, s2, mal) => { yap(bit || ok, ad, s2, { alt: true }); if (!bit && !ok && mal && !say.has(anahtar)) { say.add(anahtar); eksikMal += mal; } };
    switch (a.id) {
      case 'kavram': kayit('k1', !!(ofisUzman('arge') && ofisSeviye('tasarim')), 'AR-GE uzmanı + proje tasarım uzmanı', 'şart 4', 0); break;
      case 'govde': kayit('k2', !!(S.dokum && dokumHazir().ok), 'Kendi dökümhane (ya da dışarıdan döktür)', 'isteğe bağlı', 0); break;
      case 'isleme':
        kayit('hassas', bolumVar('hassas'), 'Hassas işleme bölümü', tlKisa(SANAYI_HASSAS_UCRET) + (kademe < SANAYI_HASSAS_KADEME ? ' + yan bölme ' + tlKisa(SANAYI_KADEMELER[1].ucret) : ''), SANAYI_HASSAS_UCRET + (kademe < SANAYI_HASSAS_KADEME ? SANAYI_KADEMELER[1].ucret : 0));
        kayit('bes', atBesEksen(), 'Boşta 5 eksen tezgâh', 'örn. Krone ' + tlKisa(MAKINELER.krone5.satin.yeni.fiyat), MAKINELER.krone5.satin.yeni.fiyat); break;
      case 'montaj':
        kayit('montaj', bolumVar('montaj'), 'Montaj hattı', tlKisa(TESIS_BOLUMLERI.montaj.ucret), TESIS_BOLUMLERI.montaj.ucret);
        kayit('montajci', atMontajcilar().length > 0, 'Montajcı (işe al)', 'maaşlı', 0); break;
      case 'test': kayit('kdoda', !!kdS().oda, 'Kalite odası (klimalı)', tlKisa(KDEP.ODA_UCRET), KDEP.ODA_UCRET); kayit('kdcmm', kdGecerli('cmm'), 'CMM köprü tipi (kalibre)', tlKisa(KD_CIHAZ.cmm.fiyat), KD_CIHAZ.cmm.fiyat); break;
      case 'ce': kayit('iso', iso, 'Geçerli ISO 9001', 'şart 2', 0); break;
    }
  });
  const arG = Math.ceil(arGun / 1.2);   // seviye 3 uzman günde 1,2 uzman-günü
  const ihMin = A.marka ? 0 : 300000, ihMax = A.marka ? 0 : 1200000;
  const sa = g => { const h = g * gunSuresiMs() / 3600000; return h < 10 ? h.toFixed(1).replace('.', ',') : String(Math.round(h)); };
  const tg0 = arG + gnMin, tg1 = arG + gnMax;
  const toplam = '<div class="alt-baslik" style="margin:10px 0 2px">Toplam (tahmini)</div>' +
    '<div class="satir"><span>Kalan aşama ücretleri</span><b>' + (ucMin === ucMax ? tlKisa(ucMin) : tlKisa(ucMin) + '-' + tlKisa(ucMax)) + '</b></div>' +
    '<div class="satir"><span>Eksik ön yatırımlar' + (ihMax ? ' + ihale' : '') + '</span><b>' + tlKisa(eksikMal + ihMin) + (ihMax ? '-' + tlKisa(eksikMal + ihMax) : '') + '</b></div>' +
    '<div class="satir"><span><b>Toplam maliyet</b></span><b>' + tlKisa(ucMin + eksikMal + ihMin) + '-' + tlKisa(ucMax + eksikMal + ihMax) + '</b></div>' +
    '<div class="satir"><span><b>Toplam süre</b></span><b>~' + (tg0 === tg1 ? tg0 : tg0 + '-' + tg1) + ' gün · ' + sa(tg0) + '-' + sa(tg1) + ' sa</b></div>' +
    '<div class="alt">Süre aşama süreleri ve AR-GE araştırmalarının toplamıdır (tek uzmanla); saat, bugünkü gün süresi ayarında 1x hızdadır. Hazırlıklar paralel yürütülebilir, bu yüzden gerçek toplam daha kısa olabilir. Gövde hatası, titreşim revizyonu ve CE tekrarı dahil değil; maliyete tezgâh ve bölüm kirası, maaşlar girmez.</div>';
  let bulundu = false;
  const liste = rows.map(x => {
    if (x.bas) return '<div class="alt-baslik" style="margin:10px 0 2px">' + x.bas + '</div>';
    let simdi = false;
    if (!x.ust && !x.ok && !bulundu) { simdi = true; bulundu = true; }
    return '<div class="satir at-yol' + (x.alt ? ' at-alt' : '') + (x.ust ? ' at-ust' : '') + (simdi ? ' simdi' : '') + '"><span>' + (x.ok ? '<b class="iyi">✓</b> ' : simdi ? '<b style="color:var(--vurgu)">▶</b> ' : '○ ') + x.ad + '</span>' + (x.sag ? '<b>' + x.sag + '</b>' : '') + '</div>';
  }).join('');
  return '<div class="kart"><div class="kart-ust"><div><h3>Tüm yol</h3><div class="alt">Şartlardan prototipe kadar; sıradaki adım ▶ ile işaretli.</div></div></div>' + liste + toplam + '</div>';
}
const atDepAcik = id => !!(S.ofis && S.ofis.dep && S.ofis.dep[id] && S.ofis.dep[id].acik);
const atBesEksen = () => S.makineler.some(m => (makineDef(m).eksenSeviye || 0) >= 2);
const atOfisOzet = () => { const A = atS(); return A.tamam ? 'Prototip hazır' : A.proje ? (A.proje.no + 1) + '/' + AT_ASAMALAR.length + ' · ' + AT_ASAMALAR[A.proje.no].kisa : A.ihale ? 'İhale açık' : A.marka ? 'Marka senin' : atKosulTamam() ? 'Satış bekleniyor' : atKosul().filter(k => k.ok).length + '/4 koşul'; };
function atTorenIc() {
  const A = atS();
  return '<div class="at-sahne">' + ART.atTorenSvg() + '</div>' +
    '<div class="alt-baslik" style="margin:8px 0 4px">1987 ve bugün</div>' +
    '<div class="alt" style="line-height:1.5">Solda babanın VM-600\'ü, sağda ' + AT_MODEL_AD + '. Aynı ad, aynı sokaklar; bu kez senin ellerinde.</div>' +
    '<div class="kart vurgulu" style="margin-top:8px"><div class="alt-baslik" style="margin:0 0 4px">Defterin son sayfası</div><div style="font-style:italic;line-height:1.5">"' + AT_NOT_SON.replace(' — Baban', '') + '"</div><div class="alt" style="text-align:right;margin-top:4px">— Baban</div></div>' +
    '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Devam</button></div>';
}

const ANADOLU_EYLEM = {
  attakip: () => { const A = atS(); A.takip = !A.takip; },
  atgit: () => { UI.modal = null; UI.sekme = 'ofis'; UI.secili = null; S.ayarlar.akor = S.ayarlar.akor || {}; S.ayarlar.akor['ofis.anadolu'] = true; },
  defterbolum: d => { UI.modal = null; UI.sekme = 'ofis'; UI.secili = null; S.ayarlar.akor = S.ayarlar.akor || {}; S.ayarlar.akor['ofis.' + (d.k || 'anadolu')] = true; },
  atteklif: d => atTeklif(+d.k || 1),
  atvazgec: () => atVazgec(),
  atbasla: d => atAsamaBaslat(d.s || ''),
  atmontajkur: () => { bolumKur('montaj'); },
  atprotokur: () => atPrototipKur(),
  attoren: () => { UI.modal = { tip: 'attoren' }; }
};

// Test senaryosu: Anadolu Tezgâh aşamasından başla
function atTestKur() {
  S.para = 30000000; S.itibar = 90;
  S.kalite.belge.iso9001 = { durum: 'alindi', alis: S.gun, sonGozetim: S.gun }; S.kalite.kitap.iso9001 = { bitis: S.gun };
  kdTestKur();
  S.ofis = ofisDurumBos();
  const kar = Object.keys(OFIS_KARAKTERLER)[0];
  for (const id of ['arge', 'tasarim']) {
    const d = S.ofis.dep[id]; d.acik = true;
    const u = { id: yeniId(), ad: id === 'arge' ? 'Dr. Aylin' : 'Mert', seviye: 3, xp: SEVIYE_XP[3], karakter: kar, maas: 40000, basGun: S.gun };
    if (id === 'arge') d.ekip.push(u); else d.uzman = u;
  }
  ['yhi', 'kaplama', 'titresim', 'robot', 'cmm', 'kaliteyon', 'anadolu'].forEach(id => { S.ofis.arge.biten[id] = S.gun; });
  S.sanayi.kademe = 2; S.sanayi.trafo = Math.max(S.sanayi.trafo, 3);
  while (S.yerler.length < maxYer()) S.yerler.push({ id: yeniId(), makineId: null, gelen: null });
  S.sanayi.bolumler = S.sanayi.bolumler || {}; S.sanayi.bolumler.hassas = true;
  const yer = S.yerler.find(y => !y.makineId && !y.gelen);
  if (yer) testMakine('krone5', yer);
  try { siraKur(); } catch (e) { }
}
