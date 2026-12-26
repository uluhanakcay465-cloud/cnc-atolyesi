// =====================================================================
// İŞ SAĞLIĞI VE GÜVENLİĞİ (İSG): puan, ekipman, eğitim, ekip, müfettiş denetimi
// Veri: S.isg (tesis başına). Puan kaza ihtimalini, denetim hazırlığını, moral ve belge şartını etkiler.
// =====================================================================
// agirlik: puandaki pay (uygun olanlar toplamı 100'e normalize edilir). omur: gün (0 = tek seferlik)
const ISG_MADDELER = {
  kkd:      { ad: 'Kişisel koruyucu donanım', agirlik: 20, omur: 180, kisi: 1400, aciklama: 'İş ayakkabısı, gözlük, eldiven, kulaklık. Kişi başı 1.400 ₺; 180 günde yenilenir.' },
  makine:   { ad: 'Makine koruma kontrolü', agirlik: 12, omur: 365, makine: 1200, aciklama: 'Kapı kilidi ve acil durdurma butonları kontrolü. Makine başı 1.200 ₺, yılda bir.' },
  tup:      { ad: 'Yangın tüpleri', agirlik: 6, omur: 0, ucret: 5000, makine: 250, aciklama: 'Her bölüme tüp. 5.000 ₺ + makine başı 250 ₺.' },
  alg:      { ad: 'Yangın algılama sistemi', agirlik: 6, omur: 0, ucret: 32000, aciklama: 'Duman ve ısı dedektörleri, alarm.' },
  dolap:    { ad: 'İlk yardım dolabı', agirlik: 8, omur: 0, ucret: 4000, aciklama: 'Dolap ve malzemeler.' },
  tatbikat: { ad: 'Acil durum planı ve tatbikat', agirlik: 6, omur: 365, ucret: 8000, aciklama: 'Tahliye planı ve yıllık tatbikat.' },
  hava:     { ad: 'Havalandırma ve toz/duman emme', agirlik: 10, omur: 0, ucret: 38000, dokum: true, aciklama: 'Dökümhanede şart: duman ve toz emme hattı.' },
  elbise:   { ad: 'Isıya dayanıklı elbise ve yüz siperi', agirlik: 6, omur: 365, ucret: 16000, dokum: true, aciklama: 'Dökümhane ekibi için koruyucu elbise ve yüz siperi.' },
  vinc:     { ad: 'Vinç ve forklift operatör belgesi', agirlik: 6, omur: 0, ucret: 12000, vinc: true, aciklama: 'Tavan vinci için operatör belgesi eğitimi.' },
  levha:    { ad: 'Yer işaretleme ve uyarı levhaları', agirlik: 4, omur: 0, ucret: 6000, aciklama: 'Yaya yolu, tehlike ve acil çıkış işaretleri.' }
};
const ISG_EGITIM_AGIRLIK = 10, ISG_ORYANT_AGIRLIK = 6;
const ISG_EGITIM_OMUR = 365, ISG_EGITIM_KISI = 700, ISG_ORYANT_KISI = 400;
const ISG_EKIP = {
  osgb:  { ad: 'İSG hizmeti (OSGB)', sabit: 5000, kisi: 150, bonus: 8, aciklama: 'Dış hizmet: aylık ücret, uzman ziyareti. Küçük işletme için.' },
  uzman: { ad: 'İş güvenliği uzmanı', maas: 30000, bonus: 12, minMakine: 8, aciklama: 'Kadrolu uzman (Ofis). Eğitim maliyeti yarıya iner, denetime hazırlık güçlenir. En az 8 makine.' },
  hekim: { ad: 'İşyeri hekimi', maas: 18000, bonus: 3, minPersonel: 15, aciklama: 'Sağlık gözetimi; moral yükselir. En az 15 personel.' }
};
const ISG_EKIP_BONUS_PAY = 0.85;           // ekipman puanı bu orana ölçeklenir, ekip bonusu üstüne eklenir (en çok 100)
const ISG_DENETIM_GUN = 365, ISG_KAZA_DENETIM = [3, 8], ISG_KAZA_DENETIM_OLASILIK = 0.5;
const ISG_DENETIM_ARA_GUN = 30;        // iki İSG denetimi arası en az bu kadar gün
const ISG_ILK_SURE_GUN = 30;          // ilk denetimde eksikleri düzeltme süresi
const ISG_HAZIRLIK_GUN = 90;           // sanayi/dökümhane geçişinden sonra denetimsiz hazırlık süresi
const ISG_CEZA_EKSIK = 5000, ISG_CEZA_MAX = 150000, ISG_CEZA_KISI_TAVAN = 3500, ISG_DURDURMA_GUN = 3;
const ISG_AGIR_PUAN = 30;               // bu puanın altı ağır ihlal: uyarı süresi verilmeden ceza
const ISG_RISK_TABAN = 6, ISG_RISK_DOKUM = 32;   // dökümhanede risk tabanı yüksek: yatırımla ancak 'orta'ya iner
const ISG_MORAL_YUKSEK = 75, ISG_MORAL_DUSUK = 35;

function isg() {
  if (!S.isg) S.isg = { ekipman: {}, ekip: {}, baslangic: false, sonraki: 0, son: null, durdur: {}, fmOneri: 0 };
  if (!S.isg.sonraki) S.isg.sonraki = S.gun + rastgeleTam(150, 330);
  return S.isg;
}
const isgKisi = () => S.personel.length;
const isgGecerli = (id, omur) => { const e = isg().ekipman[id]; return !!e && (!omur || S.gun - e.gun < omur); };

// Bir maddenin uygun olup olmadığı (dökümhane/vinç yoksa puana girmez)
function isgUygun(id) {
  const m = ISG_MADDELER[id];
  if (m.dokum) return !!S.dokum;
  if (m.vinc) return !!(S.sanayi && S.sanayi.vinc);
  return true;
}
// Bir maddenin kazanılan oranı (0-1)
function isgOran(id) {
  const m = ISG_MADDELER[id], e = isg().ekipman[id];
  if (!e) return 0;
  const sure = !m.omur || S.gun - e.gun < m.omur;
  if (id === 'kkd') return Math.min(1, (e.kisi || 0) / Math.max(1, isgKisi())) * (sure ? 1 : 0.2);
  return sure ? 1 : 0.2;
}
function isgEgitimOrani() { const n = isgKisi(); return n ? S.personel.filter(p => p.isgEgit && S.gun - p.isgEgit < ISG_EGITIM_OMUR).length / n : 1; }
function isgOryantOrani() { const n = isgKisi(); return n ? S.personel.filter(p => p.isgOr || (p.isgEgit && S.gun - p.isgEgit < ISG_EGITIM_OMUR)).length / n : 1; }

// Madde listesi: [{k, ad, agirlik, oran}]
function isgKalemler() {
  const l = Object.keys(ISG_MADDELER).filter(isgUygun).map(k => ({ k, ad: ISG_MADDELER[k].ad, agirlik: ISG_MADDELER[k].agirlik, oran: isgOran(k) }));
  l.push({ k: 'egitim', ad: 'İSG eğitimi (yılda bir)', agirlik: ISG_EGITIM_AGIRLIK, oran: isgEgitimOrani() });
  l.push({ k: 'oryant', ad: 'Yeni personele oryantasyon', agirlik: ISG_ORYANT_AGIRLIK, oran: isgOryantOrani() });
  return l;
}
function isgEkipBonus() {
  const E = isg().ekip;
  let b = 0;
  if (E.uzman) b += ISG_EKIP.uzman.bonus; else if (E.osgb) b += ISG_EKIP.osgb.bonus;
  if (E.hekim) b += ISG_EKIP.hekim.bonus;
  return b;
}
const isgEkipVar = () => !!(isg().ekip.uzman || isg().ekip.osgb);
function isgPuan() {
  const l = isgKalemler(), top = l.reduce((t, x) => t + x.agirlik, 0);
  const eq = top ? l.reduce((t, x) => t + x.agirlik * x.oran, 0) / top * 100 : 0;
  return Math.max(0, Math.min(100, Math.round(eq * ISG_EKIP_BONUS_PAY + isgEkipBonus())));
}
// Kaza ihtimali çarpanı: puan 0 ≈ x1,4 (ekip yoksa), puan 100 ≈ x0,4
const isgKazaCarpan = () => Math.max(0.35, Math.min(1.5, 1.3 - 0.9 * isgPuan() / 100 + (isgEkipVar() ? 0 : 0.1)));
const isgDokumRisk = () => (S.dokum && (isgOran('hava') < 0.5 || isgOran('elbise') < 0.5)) ? 1.5 : 1;
const isgDurdu = m => !!(S.isg && S.isg.durdur && S.isg.durdur.hassas > 0 && isgOran('makine') < 0.5 && makineDef(m).bolum === 'hassas');
const isgDokumDurdu = () => !!(S.isg && S.isg.durdur && S.isg.durdur.dokum > 0 && (isgOran('hava') < 0.5 || isgOran('elbise') < 0.5));
const isgGider = () => {
  if (!S || !S.isg || typeof subedeMi === 'function' && subedeMi()) return 0;
  const E = S.isg.ekip;
  return (E.uzman ? ISG_EKIP.uzman.maas : E.osgb ? ISG_EKIP.osgb.sabit + ISG_EKIP.osgb.kisi * isgKisi() : 0) + (E.hekim ? ISG_EKIP.hekim.maas : 0);
};
const isgGorselKkd = () => !!(S && S.isg && isgOran('kkd') >= 0.6);

// ---- Satın alma ve işlemler ----
function isgMaliyet(id) {
  const m = ISG_MADDELER[id];
  if (id === 'kkd') return m.kisi * isgKisi();
  if (id === 'makine') return m.makine * Math.max(1, S.makineler.length);
  if (id === 'tup') return m.ucret + m.makine * S.makineler.length;
  return m.ucret;
}
function isgAl(id, sessiz) {
  const m = ISG_MADDELER[id];
  if (!m || !isgUygun(id)) return false;
  const c = isgMaliyet(id);
  if (S.para < c) { if (!sessiz) toast('Yetersiz bakiye. ' + tl(c) + ' lazım.', 'uyari'); return false; }
  paraEkle(-c);
  const I = isg(); I.baslangic = true;
  I.ekipman[id] = { gun: S.gun, kisi: id === 'kkd' ? isgKisi() : 0 };
  if (!sessiz) bildir(m.ad + ' tamamlandı (' + tl(c) + '). İSG puanı %' + isgPuan() + '.', 'iyi', { sev: 0, popup: false });
  kaydet();
  return true;
}
const isgEgitimMaliyet = () => Math.round(S.personel.filter(p => !(p.isgEgit && S.gun - p.isgEgit < ISG_EGITIM_OMUR)).length * ISG_EGITIM_KISI * (isg().ekip.uzman ? 0.5 : 1));
function isgEgitimVer(sessiz) {
  const eksik = S.personel.filter(p => !(p.isgEgit && S.gun - p.isgEgit < ISG_EGITIM_OMUR));
  if (!eksik.length) { if (!sessiz) toast('Herkes güncel İSG eğitimi almış.', 'bilgi'); return false; }
  const c = isgEgitimMaliyet();
  if (S.para < c) { if (!sessiz) toast('Eğitim için ' + tl(c) + ' lazım.', 'uyari'); return false; }
  paraEkle(-c); isg().baslangic = true;
  for (const p of eksik) { p.isgEgit = S.gun; p.isgOr = true; }
  if (!sessiz) bildir(eksik.length + ' kişi İSG eğitimi aldı (' + tl(c) + ').', 'iyi', { sev: 0, popup: false });
  kaydet();
  return c;
}
const isgOryantMaliyet = () => S.personel.filter(p => !p.isgOr && !(p.isgEgit && S.gun - p.isgEgit < ISG_EGITIM_OMUR)).length * ISG_ORYANT_KISI;
function isgOryantVer(sessiz) {
  const eksik = S.personel.filter(p => !p.isgOr && !(p.isgEgit && S.gun - p.isgEgit < ISG_EGITIM_OMUR));
  if (!eksik.length) { if (!sessiz) toast('Oryantasyonu eksik personel yok.', 'bilgi'); return false; }
  const c = eksik.length * ISG_ORYANT_KISI;
  if (S.para < c) { if (!sessiz) toast('Oryantasyon için ' + tl(c) + ' lazım.', 'uyari'); return false; }
  paraEkle(-c); isg().baslangic = true;
  for (const p of eksik) p.isgOr = true;
  if (!sessiz) bildir(eksik.length + ' kişiye işe giriş oryantasyonu verildi (' + tl(c) + ').', 'iyi', { sev: 0, popup: false });
  kaydet();
  return c;
}
function isgEkipAyar(k) {
  const I = isg(), E = I.ekip, d = ISG_EKIP[k];
  if (!d) return;
  if (E[k]) { delete E[k]; bildir(d.ad + ' sona erdi.', 'bilgi', { sev: 0, popup: false }); kaydet(); return; }
  if (k === 'uzman' && S.makineler.length < d.minMakine) { toast('Kadrolu uzman için en az ' + d.minMakine + ' makine gerekir.', 'uyari'); return; }
  if (k === 'hekim' && S.personel.length < d.minPersonel) { toast('İşyeri hekimi için en az ' + d.minPersonel + ' personel gerekir.', 'uyari'); return; }
  E[k] = k === 'uzman' ? { ad: sec(ISIMLER) } : true;
  if (k === 'uzman') delete E.osgb;
  I.baslangic = true;
  bildir(d.ad + ' başladı. İSG puanı %' + isgPuan() + '.', 'iyi', { sev: 0, popup: false });
  kaydet();
}

// ---- Günlük: yenileme hatırlatma, fabrika müdürü, moral, denetim ----
function isgKazaHaberi() {
  if (dukkanMu()) return;
  const I = isg();
  if (I.hazirBitis && S.gun < I.hazirBitis) return;   // hazırlık süresinde kaza denetimi gelmez
  if (S.gun < I.sonraki - 30 && sansli(Math.max(0.15, Math.min(0.9, ISG_KAZA_DENETIM_OLASILIK * isgRisk() / 45)))) {
    I.sonraki = Math.max(S.gun + rastgeleTam(ISG_KAZA_DENETIM[0], ISG_KAZA_DENETIM[1]), (I.son ? I.son.gun : -9999) + ISG_DENETIM_ARA_GUN);   // iki denetim arası en az 30 gün
    bildir('Kaza sonrası iş müfettişi denetime gelecek (' + (I.sonraki - S.gun) + ' gün içinde). İSG puanı %' + isgPuan() + '.', 'uyari', { sev: 1, popup: false, git: { sekme: 'ofis' } });
  }
}
function isgFmYonet() {
  const fmu = fabrikaMuduru();
  if (!fmu || !S.pYetki.acik || !I_BASLANDI()) return;
  const kim = kararVerici('gunduz'); if (!kim) return;
  const harca = (c, ad) => { yetkiButceKalan(); if (c > yetkiButceKalan()) return false; S.pYetki.harcanan += c; kararLog(kim, kim.unvan + ' ' + kim.ad + ' ' + ad + ' (' + tl(c) + ').', 'bilgi'); return true; };
  const e = isg().ekipman.kkd;
  const kkdGerek = !e || S.gun - e.gun >= ISG_MADDELER.kkd.omur - 14 || (e.kisi || 0) < isgKisi();
  if (kkdGerek && S.personel.length) { const c = isgMaliyet('kkd'); if (S.para >= c && harca(c, 'KKD yenilemesini yaptı')) { isgAl('kkd', true); } }
  if (isgOryantOrani() < 1) { const c = isgOryantMaliyet(); if (c && S.para >= c && harca(c, 'yeni personele İSG oryantasyonu verdi')) { isgOryantVer(true); } }
  if (isgEgitimOrani() < 0.9) { const c = isgEgitimMaliyet(); if (c && S.para >= c && harca(c, 'İSG eğitimini yaptırdı')) { isgEgitimVer(true); } }
}
const I_BASLANDI = () => !!(S.isg && S.isg.baslangic);

// Dükkândan çıkış (Sanayi Sitesi / Dökümhane): İSG ve kalite açılır, 90 gün hazırlık süresi (denetim ve ceza yok)
function guvenlikAc() {
  const I = isg();
  I.hazirBitis = S.gun + ISG_HAZIRLIK_GUN; I.hazirIpucu = 0;
  I.sonraki = Math.max(I.sonraki || 0, I.hazirBitis + rastgeleTam(30, 120));
  bildir('Babanın defteri: "Artık büyük işletmesin; iş güvenliği ve kalite belgeleri seni bekliyor." Ofis\'te İş güvenliği ve Kalite kartları açıldı, ' + ISG_HAZIRLIK_GUN + ' gün hazırlık süren var.', 'iyi', { sev: 1, popup: false, git: { sekme: 'ofis' } });
}
const isgHazirlikta = () => !!(S.isg && S.isg.hazirBitis && S.gun < S.isg.hazirBitis);
function isgHazirlikIpucu() {
  const I = isg();
  if (!isgHazirlikta()) return;
  const gec = S.gun - (I.hazirBitis - ISG_HAZIRLIK_GUN), esik = [3, 30, 60];
  if (I.hazirIpucu >= esik.length || gec < esik[I.hazirIpucu]) return;
  const metin = ['İlk adım: İSG hizmeti (OSGB) al, KKD ve yangın tüpü sağla (Ofis > İş güvenliği, Mağaza).', 'Hazırlık süren bitmeden eğitim ve oryantasyonu tamamla; ISO 9001 hazırlığına Ofis > Kalite ve belgeler\'den başla.', 'Hazırlık ' + (I.hazirBitis - S.gun) + ' gün sonra bitiyor: denetimde ceza yememek için İSG puanını %80 üstüne çıkar.'][I.hazirIpucu];
  I.hazirIpucu++;
  const kim = typeof fabrikaMuduru === 'function' && fabrikaMuduru() && kararVerici('gunduz');
  bildir((kim ? kim.unvan + ' ' + kim.ad : 'Babanın defteri') + ': ' + metin, 'bilgi', { sev: 1, popup: false, git: { sekme: 'ofis' } });
}
function isgGunluk() {
  if (dukkanMu()) return;                                  // dükkânda İSG sistemi kapalı
  if (!S.personel.length && !S.makineler.length) return;
  isgHazirlikIpucu();
  const I = isg();
  if (!I.baslangic && S.gun < 20) return;                  // ilk günlerde denetim/hatırlatma yok
  isgFmYonet();
  isgDurdurmaKontrol();
  // moral: iyi İSG moral kazandırır, kötü İSG düşürür
  const puan = isgPuan(), dm = puan >= ISG_MORAL_YUKSEK ? 0.4 : puan < ISG_MORAL_DUSUK ? -0.5 : 0;
  if (dm) for (const p of S.personel) p.moral = Math.max(0, Math.min(100, moralDeger(p) + dm + (isg().ekip.hekim && dm > 0 ? 0.2 : 0)));
  // KKD / eğitim süresi dolmak üzere
  const e = I.ekipman.kkd;
  if (e && S.gun - e.gun === ISG_MADDELER.kkd.omur - 7) bildir('KKD yenileme zamanı yaklaşıyor (7 gün). Mağaza > İş güvenliği.', 'uyari', { sev: 0, popup: false, git: { sekme: 'magaza' } });
  if (S.gun >= I.sonraki && !isgHazirlikta() && (!I.son || S.gun - I.son.gun >= ISG_DENETIM_ARA_GUN)) isgDenetim();
}

// Ceza çalışan sayısına göre ölçeklenir: küçük firmaya düşük, büyük firmaya yüksek
const isgCezaOlcek = () => Math.max(0.35, Math.min(4, S.personel.length / 12));
const isgCezaTavan = () => Math.max(15000, Math.min(ISG_CEZA_MAX, S.personel.length * ISG_CEZA_KISI_TAVAN));
// İSG risk puanı (0-100, düşük iyi): puan eksikliği + sektör tabanı (dökümhane yüksek) + uzman/hizmet yokluğu
function isgRisk() {
  const taban = S.dokum ? ISG_RISK_DOKUM : ISG_RISK_TABAN;
  return Math.max(0, Math.min(100, Math.round((100 - isgPuan()) * 0.8 + taban + (isgEkipVar() ? 0 : 8))));
}
const isgRiskEt = r => r <= 30 ? 'düşük' : r <= 55 ? 'orta' : 'yüksek';
// Denetim aralığı riske bağlı: risk düştükçe müfettiş daha seyrek gelir
const isgDenetimAra = () => Math.round(ISG_DENETIM_GUN * (1.4 - isgRisk() / 100));
function isgDenetim() {
  muzeZiyaret();
  const I = isg(), puan = isgPuan(), kal = isgKalemler();
  const eksik = kal.filter(x => x.oran < 0.5);
  const kontrol = !!I.sure;                               // düzeltme süresi sonundaki kontrol
  I.sure = null; I.ilkTamam = true;
  const agir = puan < ISG_AGIR_PUAN;
  // Önce uyarı: eksik var ama ihlal ağır değil -> ceza yok, 30 gün düzeltme süresi
  if (!kontrol && !agir && puan < 80 && eksik.length) {
    const bitis = S.gun + ISG_ILK_SURE_GUN, adlar = eksik.map(x => x.ad);
    I.sure = { bitis, eksik: adlar };
    I.son = { gun: S.gun, puan, ceza: 0, eksik: adlar, durdur: [], sonuc: 'sure', bitis };
    I.sonraki = bitis;
    S.olaylar.push({ tip: 'isgdenetim', puan, ceza: 0, eksik: adlar, durdur: [], sonuc: 'sure', bitis });
    bildir('İş müfettişi denetimi: İSG puanı %' + puan + '. Ceza yok; ' + adlar.length + ' eksik için ' + ISG_ILK_SURE_GUN + ' gün düzeltme süresi verildi (gün ' + bitis + ').', 'uyari', { sev: 1, popup: false, git: { sekme: 'ofis' } });
    return;
  }
  let ceza = 0, durdur = [];
  if (puan < 80 && eksik.length) ceza = Math.min(isgCezaTavan(), Math.round(eksik.length * ISG_CEZA_EKSIK * (puan < 50 ? 1.5 : 1) * isgCezaOlcek() / 100) * 100);
  if (puan < 50 && S.dokum && (isgOran('hava') < 0.5 || isgOran('elbise') < 0.5)) { I.durdur.dokum = S.gun; durdur.push('dökümhane'); }
  if (puan < 40 && S.makineler.some(m => makineDef(m).bolum === 'hassas') && isgOran('makine') < 0.5) { I.durdur.hassas = S.gun; durdur.push('hassas işleme bölümü'); }
  if (ceza) paraEkle(-Math.min(ceza, Math.max(0, S.para)));
  const sonuc = puan >= 80 ? 'gecti' : (kontrol && !ceza && !durdur.length) ? 'gecti' : durdur.length ? 'durdu' : 'ceza';
  I.son = { gun: S.gun, puan, ceza, eksik: eksik.map(x => x.ad), durdur, sonuc };
  I.sonraki = S.gun + isgDenetimAra() + rastgeleTam(-30, 30);
  if (durdur.length) S.olaylar.push({ tip: 'isgdenetim', puan, ceza, eksik: eksik.map(x => x.ad), durdur, sonuc });   // yalnızca üretimi durduran denetim pencere açar; geçilen/cezalı denetim bildirimde yazar
  bildir('İş müfettişi ' + (kontrol ? 'kontrolü' : 'denetimi') + ': İSG puanı %' + puan + (ceza ? ', idari para cezası ' + tl(ceza) : ', ceza yok') + (durdur.length ? ', üretim durduruldu (eksik giderilene kadar): ' + durdur.join(', ') : '') + '.', sonuc === 'gecti' ? 'iyi' : 'kotu', { sev: 1, popup: false, git: { sekme: 'ofis' } });
  if (sonuc === 'gecti') for (const p of S.personel) p.moral = Math.min(100, moralDeger(p) + 3);
}
// Durdurma yalnız ihlalin olduğu bölümde sürer; eksik giderilince kalkar
function isgDurdurmaKontrol() {
  const I = S.isg; if (!I || !I.durdur) return;
  if (I.durdur.dokum && !(isgOran('hava') < 0.5 || isgOran('elbise') < 0.5)) { delete I.durdur.dokum; bildir('Dökümhane eksikleri giderildi: müfettiş üretim durdurmayı kaldırdı.', 'iyi', { sev: 1, popup: false, git: { sekme: 'ofis' } }); }
  if (I.durdur.hassas && !(isgOran('makine') < 0.5)) { delete I.durdur.hassas; bildir('Makine koruma eksikleri giderildi: hassas işleme bölümü yeniden çalışıyor.', 'iyi', { sev: 1, popup: false, git: { sekme: 'ofis' } }); }
}

// ---- Arayüz ----
function isgDurumEt(x) { return x.oran >= 0.9 ? 'iyi' : x.oran >= 0.5 ? 'sari' : 'kotu'; }
function isgOfisKarti() {
  const I = isg(), puan = isgPuan(), kal = isgKalemler(), E = I.ekip;
  const kalem = kal.map(x => '<div class="satir"><span>' + (x.oran >= 0.9 ? '✓ ' : '✗ ') + x.ad + '</span><b class="' + isgDurumEt(x) + '">%' + Math.round(x.oran * 100) + '</b></div>').join('');
  const ekipSatir = (k) => {
    const d = ISG_EKIP[k], var_ = !!E[k];
    const ucret = k === 'osgb' ? tl(d.sabit + d.kisi * isgKisi()) + '/ay' : tl(d.maas) + '/ay';
    return '<div class="satir" style="flex-wrap:wrap"><span><b>' + d.ad + '</b><br><small style="opacity:.75">' + d.aciklama + '</small></span><button class="btn kucuk ' + (var_ ? 'tehlike' : '') + '" data-act="' + (var_ ? 'isgekip' : 'isealim') + '" data-k="' + k + '"' + (var_ ? '' : ' data-g="yon" data-rol="isg"') + '>' + (var_ ? 'Çıkar' : 'İşe al · ' + ucret) + '</button></div>';
  };
  const dn = I.son;
  return '<div class="kart"><div class="kart-ust"><h3>İş sağlığı ve güvenliği</h3><span class="et ' + (puan >= 75 ? 'iyi' : puan >= 40 ? 'sari' : 'kotu') + '">İSG %' + puan + '</span></div>' +
    '<div class="cubuk ' + (puan < 40 ? 'dusuk' : '') + '"><i style="width:' + puan + '%"></i></div>' +
    '<div class="satir"><span>İSG risk puanı</span><b class="' + (isgRisk() <= 30 ? 'iyi' : isgRisk() <= 55 ? 'sari' : 'kotu') + '">%' + isgRisk() + ' · ' + isgRiskEt(isgRisk()) + '</b></div>' +
    '<div class="alt">Risk = eksik İSG kalemleri' + (S.dokum ? ' + dökümhane tabanı (kalıcı yüksek, yatırımla yönetilir)' : '') + (isgEkipVar() ? '' : ' + uzman/hizmet yok') + '. Düşük risk müfettişin daha seyrek gelmesini sağlar; eksikler için önce ' + ISG_ILK_SURE_GUN + ' gün düzeltme süresi verilir. Ceza çalışan sayısına göre ölçeklenir (şu an en çok ' + tl(isgCezaTavan()) + ').</div>' +
    '<div class="alt">Kaza ihtimali x' + isgKazaCarpan().toFixed(2).replace('.', ',') + (isgEkipVar() ? '' : ' (İSG uzmanı/hizmeti yok: +%10)') + '. Puan denetim hazırlığını, moralı ve kalite belgesinin iş güvenliği şartını etkiler. Sonraki müfettiş denetimi: ' + Math.max(0, I.sonraki - S.gun) + ' gün.' + (isgDokumDurdu() ? ' <b class="kotu">Dökümhane üretimi durduruldu.</b>' : '') + '</div>' +
    ekipSatir('osgb') + ekipSatir('uzman') + ekipSatir('hekim') +
    '<div class="butonlar"><button class="btn" style="flex:1" data-act="isgegitim">Eğitim ver · ' + tl(isgEgitimMaliyet()) + '</button><button class="btn" style="flex:1" data-act="isgoryant">Oryantasyon · ' + tl(isgOryantMaliyet()) + '</button></div>' +
    (fabrikaMuduru() ? '<div class="alt">' + (S.pYetki.acik ? 'Fabrika müdürü KKD yenilemesini, eğitimi ve oryantasyonu bütçe içinde kendisi yapar.' : 'Personel yetkisi kapalı: müdür İSG yenilemelerini yapmaz.') + '</div>' : '') +
    kalem +
    (I.sure ? '<div class="alt kotu">Düzeltme süresi: gün ' + I.sure.bitis + ' (' + Math.max(0, I.sure.bitis - S.gun) + ' gün kaldı). Eksikler: ' + I.sure.eksik.join(', ') + '.</div>' : '') +
    (dn && dn.sonuc !== 'sure' ? '<div class="alt">Son denetim (gün ' + dn.gun + '): %' + dn.puan + (dn.ceza ? ', ceza ' + tl(dn.ceza) : ', ceza yok') + '.</div>' : '') + '</div>';
}
function isgMagazaKartlari() {
  if (dukkanMu()) return '';
  const kart = id => {
    const m = ISG_MADDELER[id];
    if (!isgUygun(id) && !(m.dokum || m.vinc)) return '';
    const kilitli = !isgUygun(id);
    const oran = isgOran(id), var_ = !!isg().ekipman[id], c = isgMaliyet(id);
    const yenile = var_ && m.omur && S.gun - isg().ekipman[id].gun >= m.omur - 14;
    const durum = !var_ ? '<span class="et">Yok</span>' : oran >= 0.9 ? '<span class="et iyi">Tamam</span>' : '<span class="et sari">' + (m.omur && S.gun - isg().ekipman[id].gun >= m.omur ? 'Süresi doldu' : '%' + Math.round(oran * 100)) + '</span>';
    return '<div class="kart" style="' + (kilitli ? 'opacity:.55' : '') + '"><div class="kart-ust"><div><h3>' + m.ad + '</h3><div class="alt">' + m.aciklama + (kilitli ? (m.dokum ? ' Dökümhane kurulunca açılır.' : ' Tavan vinci kurulunca açılır.') : '') + '</div></div><div class="fiyat" style="font-size:15px">' + tl(c) + '</div></div>' +
      '<div class="etiketler">' + durum + (m.omur ? '<span class="et">' + m.omur + ' günde bir</span>' : '') + '</div>' +
      '<div class="butonlar"><button class="btn ' + (kilitli || (var_ && !yenile && oran >= 0.9) ? 'pasif' : 'birincil') + '" data-act="isgal" data-id="' + id + '">' + (var_ ? (yenile || oran < 0.9 ? 'Yenile' : 'Tamam') : 'Satın al') + '</button></div></div>';
  };
  return '<div class="alt-baslik">İş güvenliği</div><div class="kart"><div class="kart-ust"><h3>İSG puanı</h3><span class="et ' + (isgPuan() >= 75 ? 'iyi' : isgPuan() >= 40 ? 'sari' : 'kotu') + '">%' + isgPuan() + '</span></div><div class="cubuk ' + (isgPuan() < 40 ? 'dusuk' : '') + '"><i style="width:' + isgPuan() + '%"></i></div><div class="alt">Eğitim, ekip ve denetim: Ofis > İş güvenliği.</div></div>' +
    Object.keys(ISG_MADDELER).map(kart).join('');
}
function isgDenetimModal(o) {
  if (o.sonuc === 'sure') return '<div class="defter-ip"><b>İş müfettişi denetimi: düzeltme süresi</b>İSG puanı %' + o.puan + '. Bu sefer ceza yok. Eksikleri ' + ISG_ILK_SURE_GUN + ' gün içinde (gün ' + o.bitis + ') düzeltmezsen müfettiş yeniden gelir ve ceza keser.</div>' +
    '<div class="alt">Eksikler: ' + o.eksik.join(', ') + '.</div><div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
  return '<div class="defter-ip"><b>İş müfettişi denetimi</b>İSG puanı %' + o.puan + (o.sonuc === 'gecti' ? ': denetim başarıyla geçildi, personel memnun.' : '.') + '</div>' +
    (o.ceza ? '<div class="satir"><span>İdari para cezası</span><b class="kotu">' + tl(o.ceza) + '</b></div>' : '') +
    (o.durdur.length ? '<div class="satir"><span>Üretim durdurma</span><b class="kotu">' + o.durdur.join(', ') + ' · eksik giderilince kalkar</b></div>' : '') +
    (o.eksik.length ? '<div class="alt">Eksikler: ' + o.eksik.join(', ') + '.</div>' : '') +
    '<div class="butonlar"><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
}
