'use strict';
/* =====================================================================
   savunma.js — Savunma Sanayi Tedarikçisi lisansı (geç oyun yolu)
   Soyut tutulur: teknik ayrıntı yok. Lisans; Sanayi Sitesi/OSB, ISO 9001, Tesis Güvenlik Belgesi, kalite sorumlusu
   ve 1 yıllık hatasız teslim geçmişi ister. Lisansla savunma işleri (torna / 5 eksen / köprülü) açılır:
   fiyat yüksek, tolerans dar, geç teslim cezası ağır. Hatalı/geç savunma teslimi ya da güvenlik ihlali lisansı 90 gün askıya alır.
   S.sav = { durum: 'yok'|'aktif'|'askida', sonHata, sayi, yilSon, askiBitis, askiNeden, sonDenetim, aktifGun, eski }
   ===================================================================== */
const SAV = {
  basvuru: 150000, yillik: 45000, yilGun: 365,        // başvuru ücreti, yıllık gözetim ücreti
  hataliGun: 365, minTeslim: 20,                       // hatasız teslim geçmişi: gün ve en az teslim sayısı
  askiGun: 90, denetimAra: 60, denetimEsik: 65,         // askı süresi, rastgele güvenlik denetimi aralığı ve geçme (iş güvenliği) puanı
  sorusGun: 30,                                         // yeni personel için güvenlik soruşturması
  gecCeza: 0.2, gecCezaMin: 0.3, gecItibar: 10, gecAski: 3,   // savunma işinde günlük ceza, alt sınır, itibar kaybı, bu kadar gün geç = askı
  hurdaAski: 0.15, genelGec: 7, genelHurda: 0.25,      // askı hurda oranı; "hatasız" sayılmayan genel teslim eşikleri
  hataEk: 0.015, agirlik: 14, ankaraEk: 2               // sıkı tolerans: hata ihtimali eki; parça ağırlığı; Ankara'da teklif eki
};

function sav() {
  if (!S.sav) {
    const eski = typeof belgeGecerli === 'function' && S.kalite && belgeGecerli('savunma');
    S.sav = { durum: eski ? 'aktif' : 'yok', sonHata: S.gun > 5 ? S.gun : 0, sayi: 0, yilSon: eski ? S.gun + SAV.yilGun : 0, askiBitis: 0, askiNeden: '', sonDenetim: S.gun, aktifGun: eski ? S.gun : 0, eski: !!eski };
  }
  return S.sav;
}
const savunmaAcik = () => !!S && !!S.kalite && (typeof SUBE_CUR === 'undefined' || SUBE_CUR === 'ana') && sav().durum === 'aktif';
const savunmaIsMi = o => !!(o && o.sav);

function savunmaSartlar() {
  const v = sav(), temiz = S.gun - v.sonHata;
  return [
    { ad: 'Sanayi Sitesi ya da OSB', ok: !!S.sanayi, not: S.sanayi ? '' : 'Sanayi Sitesi\'ne taşın' },
    { ad: 'ISO 9001 belgesi', ok: belgeGecerli('iso9001'), not: 'Kalite ve belgeler' },
    { ad: 'Tesis Güvenlik Belgesi', ok: belgeGecerli('savunma'), not: 'Kalite ve belgeler (hazırlık 90 gün)' },
    { ad: 'Kalite sorumlusu', ok: kaliteKadroVar('sorumlu'), not: 'Personel > Ofis > Kalite' },
    { ad: 'Hatasız teslim: ' + Math.min(temiz, SAV.hataliGun) + '/' + SAV.hataliGun + ' gün, ' + Math.min(v.sayi, SAV.minTeslim) + '/' + SAV.minTeslim + ' teslim', ok: temiz >= SAV.hataliGun && v.sayi >= SAV.minTeslim, not: '7+ gün geç teslim ya da çok hurdalı teslim sayacı sıfırlar' }
  ];
}
const savunmaTemelOk = () => !!S.sanayi && belgeGecerli('iso9001') && belgeGecerli('savunma') && kaliteKadroVar('sorumlu');

function savunmaAskiya(neden) {
  const v = sav();
  if (v.durum !== 'aktif') return;
  v.durum = 'askida'; v.askiBitis = S.gun + SAV.askiGun; v.askiNeden = neden;
  S.itibar = sinirla(S.itibar - 6, 0, 100);
  bildir('Savunma lisansı ' + SAV.askiGun + ' gün askıya alındı: ' + neden + '.', 'kotu');
  if (typeof ses === 'function') ses('kritik');
}

// Teslimde: sayaç ve ihlaller. gec = gecikme günü
function savunmaTeslim(o, gec) {
  const v = sav(), top = (o.iyi || 0) + (o.hurda || 0), oran = top ? (o.hurda || 0) / top : 0;
  if (o.sav) {
    if (gec > 0) S.istat.savGec = (S.istat.savGec || 0) + 1;
    S.istat.savCiro = (S.istat.savCiro || 0) + o.fiyat;
    if (gec >= SAV.gecAski) { v.sonHata = S.gun; v.sayi = 0; savunmaAskiya('sözleşmeye göre teslim edilemedi (' + gec + ' gün geç)'); return; }
    if (oran > savHurdaEsik()) { v.sonHata = S.gun; v.sayi = 0; savunmaAskiya('hatalı parça oranı %' + Math.round(oran * 100)); return; }
  }
  if (o.sav) S.istat.savTeslim = (S.istat.savTeslim || 0) + 1;
  if (gec >= SAV.genelGec || oran > SAV.genelHurda) { v.sonHata = S.gun; v.sayi = 0; }
  else { v.sayi++; if (o.sav) { v.top = (v.top || 0) + 1; v.yilT = (v.yilT || 0) + 1; } }
}

// Gecikmeden iptal edilen iş: hatasız geçmiş sıfırlanır
function savunmaIptal() { const v = sav(); v.sonHata = S.gun; v.sayi = 0; }

function savunmaGunluk() {
  if (!S || S.iflas || !S.kalite) return;
  if (typeof SUBE_CUR !== 'undefined' && SUBE_CUR !== 'ana') return;
  const v = sav();
  savunmaDurakGunluk();
  if (v.durum === 'aktif') {
    if (!savunmaTemelOk()) { savunmaAskiya(!belgeGecerli('iso9001') || !belgeGecerli('savunma') ? 'belge geçersiz' : !kaliteKadroVar('sorumlu') ? 'kalite sorumlusu yok' : 'tesis şartı bozuldu'); return; }
    if (S.gun >= v.yilSon) {
      const ucr = savYillikUcret();
      if (S.para >= ucr) { paraEkle(-ucr); v.yilSon = S.gun + SAV.yilGun; v.yilT = 0; bildir('Savunma lisansı yıllık gözetim ücreti ödendi: ' + tl(ucr) + ' (seviye ' + savSeviye() + ').', 'bilgi'); }
      else { savunmaAskiya('yıllık gözetim ücreti ödenemedi'); return; }
    }
    if (v.yilSon - S.gun === 60 && (v.yilT || 0) < 2 * savSeviye()) bildir('Savunma gözetimine 60 gün var: bu yıl ' + (v.yilT || 0) + ' savunma teslimi yapıldı, seviye ' + savSeviye() + ' için ' + 2 * savSeviye() + ' gerekir. Eksikse gözetim ücreti %50 artar.', 'uyari', { sev: 1 });
    if (S.gun - v.sonDenetim >= SAV.denetimAra) {          // rastgele güvenlik denetimi
      v.sonDenetim = S.gun;
      const p = typeof isgPuan === 'function' ? isgPuan() : 100;
      if (p < SAV.denetimEsik && sansli(0.45)) { savunmaAskiya('güvenlik denetiminde ihlal (iş güvenliği puanı %' + p + ')'); return; }
      bildir('Savunma güvenlik denetimi temiz geçti.', 'iyi');
    }
  } else if (v.durum === 'askida' && S.gun >= v.askiBitis && savunmaTemelOk() && S.gun - v.sonHata >= 1) {
    if (S.gun >= v.yilSon && S.para < SAV.yillik) return;
    if (S.gun >= v.yilSon) { paraEkle(-SAV.yillik); v.yilSon = S.gun + SAV.yilGun; }
    v.durum = 'aktif'; v.sonDenetim = S.gun; v.askiNeden = '';
    bildir('Savunma lisansı yeniden aktif.', 'iyi');
  }
}

function savunmaBasvurEngel() {
  const v = sav();
  if (v.durum !== 'yok') return v.durum === 'aktif' ? 'Lisans aktif' : 'Lisans askıda';
  const s = savunmaSartlar().find(x => !x.ok);
  if (s) return 'Şart eksik: ' + s.ad.split(':')[0];
  if (S.para < SAV.basvuru) return 'Ücret ' + tl(SAV.basvuru);
  return '';
}
function savunmaBasvur() {
  const e = savunmaBasvurEngel();
  if (e) { toast(e, 'uyari'); return; }
  const v = sav();
  paraEkle(-SAV.basvuru);
  v.durum = 'aktif'; v.aktifGun = S.gun; v.yilSon = S.gun + SAV.yilGun; v.sonDenetim = S.gun;
  bildir('Savunma Sanayi Tedarikçisi lisansını aldın. Savunma işleri açıldı; kurallar sıkı.', 'iyi');
  if (typeof ses === 'function') ses('basarim');
}

// Teklif kabulü: lisans + kalite sorumlusu (zorunlu kalite kontrol)
function savunmaEngel(o) {
  if (!o || !o.sav) return '';
  if (!savunmaAcik()) return 'Savunma Sanayi Tedarikçisi lisansı gerekir (Ofis > Kalite).';
  if (!kaliteKadroVar('sorumlu')) return 'Zorunlu kalite kontrol için kalite sorumlusu gerekir.';
  return '';
}

// Gizlilik: yeni personel güvenlik soruşturması bitmeden savunma işinde çalışamaz; stajyer hiç çalışamaz
const savunmaOpEngel = (p, o) => !!(o && o.sav && p && !p.hamza && S.gun - (p.iseGun || 0) < SAV.sorusGun);
function savunmaSorusKalan(p) { return Math.max(0, SAV.sorusGun - (S.gun - (p.iseGun || 0))); }

const savunmaAgirlik = () => SAV.agirlik;
const savunmaTeklifEk = () => (sehirKimlik() === 'ankara' && savunmaAcik()) ? SAV.ankaraEk : 0;
const sehirKimlik = () => S.sehir || (typeof VARSAYILAN_SEHIR !== 'undefined' ? VARSAYILAN_SEHIR : '');

// Savunma işleri (soyut): ana yüklenici adları kurgusaldır
const SAV_PARCALAR = [
  { ad: 'Namlu gövdesi (savunma)', malzeme: 'celik', cycle: 1.4, fiyat: 1350, mat: 150, prog: 4, adet: [16, 40], torna: 2, musteriler: ['Yıldırımhan Silah Sistemleri', 'Gökbora Mühimmat A.Ş.'] },
  { ad: 'Kovan seri işi (savunma)', malzeme: 'pirinc', cycle: 0.12, fiyat: 80, mat: 7, prog: 1, adet: [500, 1200], torna: 1, musteriler: ['Gökbora Mühimmat A.Ş.', 'Yıldırımhan Silah Sistemleri'] },
  { ad: 'Mekanizma parçası (savunma)', malzeme: 'paslanmaz', cycle: 1.6, fiyat: 2050, mat: 320, prog: 5, adet: [12, 32], eksenGerek: 2, musteriler: ['Kuzeyyıldız Savunma Sistemleri', 'Yıldırımhan Silah Sistemleri'] },
  { ad: 'Kule bağlantı parçası (savunma)', malzeme: 'celik', cycle: 5.5, fiyat: 4800, mat: 900, prog: 5, adet: [8, 18], kopru: true, musteriler: ['Tunçkalkan Zırhlı Araçlar', 'Kuzeyyıldız Savunma Sistemleri'] },
  { ad: 'Zırhlı araç şasi parçası (savunma)', malzeme: 'celik', cycle: 7, fiyat: 6200, mat: 1200, prog: 6, adet: [6, 14], kopru: true, musteriler: ['Tunçkalkan Zırhlı Araçlar'] }
].map(p => Object.assign({ kategori: 'savunma', minItibar: 0, sertifika: true, sav: true }, p));
for (const p of SAV_PARCALAR) if (!PARCALAR.some(x => x.ad === p.ad)) PARCALAR.push(p);

// ---- Arayüz: Ofis > Kalite sayfasına lisans kartı ----
function savunmaKarti() {
  const v = sav(), acik = UI.savAcik;
  const durum = v.durum === 'aktif' ? ['Aktif', 'iyi'] : v.durum === 'askida' ? ['Askıda', 'kotu'] : ['Yok', ''];
  let ic = '';
  if (v.durum === 'aktif') {
    ic = '<div class="alt">Savunma işleri açık. Yıllık gözetim ücreti ' + tl(SAV.yillik) + ' (sonraki: ' + Math.max(0, v.yilSon - S.gun) + ' gün sonra). Her savunma işinde kalite sorumlusu şart.</div>' +
      '<div class="alt">Kurallar: geç teslim ceza %' + Math.round(SAV.gecCeza * 100) + '/gün ve ' + SAV.gecAski + ' gün geç ya da %' + Math.round(SAV.hurdaAski * 100) + '+ hurda lisansı ' + SAV.askiGun + ' gün askıya alır. Stajyer çalışamaz; yeni personel ' + SAV.sorusGun + ' gün soruşturmada.</div>';
  } else if (v.durum === 'askida') {
    ic = '<div class="alt kotu">' + v.askiNeden + '. ' + Math.max(0, v.askiBitis - S.gun) + ' gün sonra şartlar tamamsa yeniden açılır.</div>';
  } else {
    ic = '<div class="alt">Savunma ana yüklenicilerine tedarikçi ol: işler pahalı ama kurallar sıkı.</div>';
  }
  if (v.durum !== 'aktif') ic += savunmaSartlar().map(s => '<div class="satir"><span>' + (s.ok ? '✓ ' : '✗ ') + s.ad + '</span>' + (s.ok ? '' : '<b style="color:var(--uyari);font-size:11px">' + s.not + '</b>') + '</div>').join('');
  if (v.durum === 'yok') { const e = savunmaBasvurEngel(); ic += '<button class="btn ' + (e ? 'pasif' : 'birincil') + '" data-act="savbasvur">' + (e || ('Lisans başvurusu ' + tl(SAV.basvuru))) + '</button>'; }
  return '<div class="kart ' + (acik ? 'vurgulu' : '') + '"><div class="kart-ust" data-act="savac" style="cursor:pointer"><h3>Savunma Sanayi Tedarikçisi</h3><span class="et ' + durum[1] + '">' + durum[0] + '</span></div>' +
    (acik || v.durum !== 'yok' ? ic : '<div class="alt">Dokun: şartlar ve başvuru</div>') + '</div>';
}
const SAV_EYLEM = {
  savac: () => { UI.savAcik = !UI.savAcik; },
  savbasvur: () => { savunmaBasvur(); }
};

// ---- Güvenlik soruşturması: gösterge, atama ve uygunluk ----
const savunmaGorunur = () => !!S && !!S.kalite && sav().durum !== 'yok';
const savunmaOpGorevMi = p => !!p && (p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV || p.gorev === TORNA_GOREV);
const savunmaPersonelUygun = p => savunmaOpGorevMi(p) && !savunmaOpEngel(p, { sav: true });
const makineSavIsi = m => { const o = m && m.siparisId ? aktifSiparis(m.siparisId) : null; return (o && !o.bitti && o.sav) ? o : null; };
// Savunma işi bu makineye ancak gündüz (ve açıksa gece) operatörünün soruşturması bitmişse konur
function savunmaMakineHazir(m) {
  const p = personelBul(m.operatorId);
  if (!p || savunmaOpEngel(p, { sav: true })) return false;
  if (S.mesai && S.mesai.gece && m.geceOperatorId) { const g = personelBul(m.geceOperatorId); if (g && savunmaOpEngel(g, { sav: true })) return false; }
  return true;
}
// Teklif kartı: bu işi yapabilecek, soruşturması biten personel sayısı
function savunmaUygunSayi(o) {
  const tur = isTur(o);
  return S.personel.filter(p => { const r = ATAMA_KURAL.rol[p.gorev]; return savunmaPersonelUygun(p) && r && r[tur]; }).length;
}
function savunmaUygunSatir(o) {
  const n = savunmaUygunSayi(o);
  return '<div class="alt ' + (n ? '' : 'kotu') + '">Uygun personel: ' + n + (n ? '' : ' (soruşturması biten operatör yok; iş sırada bekler)') + '</div>';
}
function savunmaPersonelNot(p) {
  if (!savunmaGorunur() || !savunmaOpGorevMi(p)) return '';
  const k = savunmaSorusKalan(p);
  return (p.hamza || !k) ? 'Savunma işine uygun' : 'Güvenlik soruşturması: ' + k + ' gün kaldı';
}

// ---- Devam eden savunma işi: uygun operatör kalmazsa duraklat, gelince önceliğiyle kaldığı yerden sürdür ----
const SAV_KRITIK_GUN = 5;
const savunmaKalanGun = o => o.sonGun - S.gun;
const savunmaVardiyaUygun = (o, v) => S.personel.filter(p => savunmaPersonelUygun(p) && vardiyaOf(p) === v && operatorHazir(p) && (ATAMA_KURAL.rol[p.gorev] || {})[isTur(o)]);
function savunmaDurakBildir(o, ilk) {
  const n = savunmaKalanGun(o);
  if (n <= SAV_KRITIK_GUN && !o.savKritik) {
    o.savKritik = true;
    bildir('KRİTİK: ' + o.parca + ' savunma işi duraklatıldı, uygun operatör yok. Teslim tarihine ' + Math.max(0, n) + ' gün var.', 'kotu', { git: { sekme: 'siparis' } });
  } else if (ilk) bildir('Savunma işi duraklatıldı: uygun operatör yok. Teslim tarihine ' + Math.max(0, n) + ' gün var.', 'uyari', { git: { sekme: 'siparis' } });
}
// Uygun biri varsa (başka tezgâhta ya da yedekte) onu bu makineye koy
function savunmaOperatorTakas(m, gece, o) {
  const slot = gece ? 'geceOperatorId' : 'operatorId', v = gece ? 'gece' : 'gunduz';
  const aday = savunmaVardiyaUygun(o, v).filter(q => !(S.temizlik && S.temizlik.kim === q.id)).sort((a, b) => b.seviye - a.seviye);
  for (const q of aday) {
    const m2 = S.makineler.find(x => x !== m && x[slot] === q.id);
    const eski = personelBul(m[slot]);
    if (m2) {
      if (makineSavIsi(m2) || !atamaIzin(q, m) || (eski && !atamaIzin(eski, m2)) || (eski && !opTornaUyum(eski, m2))) continue;
      m2[slot] = eski ? eski.id : null;
    } else if (!atamaIzin(q, m)) continue;
    m[slot] = q.id; return true;
  }
  return false;
}
function savunmaDurakKontrol(m, gece) {
  const o = makineSavIsi(m);
  if (!o || !o.programli) return;
  const p = personelBul(gece ? m.geceOperatorId : m.operatorId);
  if (p && !savunmaOpEngel(p, o)) return;
  if (!p && gece) return;
  if (savunmaOperatorTakas(m, gece, o)) return;
  if (savunmaVardiyaUygun(o, gece ? 'gece' : 'gunduz').length) return;          // biri var: yerine adam/sonraki atama halleder
  o.savDur = { gun: S.gun, ilerleme: m.ilerleme || 0 };                           // yarım kalan adet (o.iyi/o.hurda) ve parça ilerlemesi korunur
  o.makineId = null; m.siparisId = null; m.ilerleme = 0;
  savunmaDurakBildir(o, true);
}
function savunmaDevamEt(m, o) {
  const d = o.savDur || { ilerleme: 0 };
  m.siparisId = o.id; o.makineId = m.id; o.programli = true; o.onayBekler = false; m.ilerleme = d.ilerleme || 0;
  const gun = S.gun - (d.gun || S.gun);
  delete o.savDur; o.savKritik = false;
  bildir('Savunma işi kaldığı yerden devam ediyor: ' + o.parca + ' (' + o.iyi + '/' + o.adet + ' adet, ' + gun + ' gün durdu). ' + m.ad, 'iyi');
}
// Duraklatılmış işler için günlük: tarih yaklaşıyorsa kritik uyarı; hazır tezgâh meşgulse normal işi sıraya al
function savunmaDurakGunluk() {
  for (const o of S.siparisler.aktif.filter(x => x.savDur && !x.makineId)) {
    savunmaDurakBildir(o, false);
    if (!S.makineler.some(m => !m.atRezerve && !m.siparisId && makineUygunIs(m, o) && !m.arizaTur)) {
      const m = S.makineler.filter(x => !x.atRezerve && !x.arizaTur && x.siparisId && makineUygunIs(x, o)).map(x => ({ x, o2: aktifSiparis(x.siparisId) }))
        .filter(z => z.o2 && !z.o2.sav && !z.o2.projeId && !z.o2.seri && !z.o2.bitti && z.o2.programli && !z.o2.acil).sort((a, b) => b.o2.sonGun - a.o2.sonGun)[0];
      if (m) {                                                                     // normal iş sıraya döner (adetleri korunur), tezgâh savunma işine geçer
        m.o2.makineId = null; m.o2.programli = false; m.x.siparisId = null; m.x.ilerleme = 0;
        bildir(m.o2.parca + ' sıraya alındı: ' + m.x.ad + ' duraklatılmış savunma işine verildi.', 'bilgi');
      }
    }
  }
}
