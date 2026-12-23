/* =====================================================================
   MAKİNE SATMA (ikinci el piyasası) + makine kullanım kaydı (v85)
   - Değer = alış fiyatı × (yeni %70, her yıl -%5, en az %25) × bakım durumu + yükseltme/robot/sensör (%50)
   - Makinede iş varsa satılamaz; babanın VM-600'ü satılamaz (yalnız müzeye konur)
   - Son 30 günde %30'un altında çalışan makineler için fabrika müdürü / genel müdür "satılabilir" önerir
   ===================================================================== */
const MSAT = { ILK: 0.70, YIL: 0.05, MIN: 0.25, EK: 0.5, ESIK: 0.30, GUN: 30, MIN_GUN: 20 };
const makineBabaMi = m => !!m && (m.baba === true || (m.baba === undefined && m.tip === 'vm600' && !m.ikinciEl && (typeof SUBE_CUR === 'undefined' || SUBE_CUR === 'ana') && S.makineler.find(x => x.tip === 'vm600') === m));
const makineAlisFiyat = m => { const d = makineDef(m); return m.ikinciEl && d.satin && d.satin.ikinciEl ? d.satin.ikinciEl.fiyat : (d.satin && d.satin.yeni ? d.satin.yeni.fiyat : 0); };
const makineYasYil = m => Math.max(0, S.gun - (m.kurulumGunu || 0)) / 360 + (m.ikinciEl ? 3 : 0);
function makineBakimCarpan(m) {
  const g = Math.max(0, S.gun - (m.sonBakim || 0)) + Math.floor(m.ekAsinma || 0);
  return (g <= 30 ? 1 : g <= 60 ? 0.95 : g <= 120 ? 0.88 : 0.8) * (m.arizaTur ? 0.9 : 1);
}
function makineDeger(m) {
  const d = makineDef(m), alis = makineAlisFiyat(m);
  if (!alis) return { toplam: 0, govde: 0, ek: 0, oran: 0 };
  const oran = Math.max(MSAT.MIN, MSAT.ILK - MSAT.YIL * makineYasYil(m));
  const govde = alis * oran * makineBakimCarpan(m);
  let ek = 0;
  for (let i = 0; i < (m.yukselt || 0); i++) ek += (d.yukseltUcret || 0) * (i + 1) * MSAT.EK;
  if (m.robot) ek += robotSokIade(m);                                   // robot hücresi (tek tek sökmeyle aynı %50)
  if (m.sensor) ek += SENSOR_UCRET * MSAT.EK;
  return { toplam: Math.round((govde + ek) / 100) * 100, govde: Math.round(govde), ek: Math.round(ek), oran };
}
function makineSatEngeli(m) {
  if (!m) return 'Makine yok.';
  if (makineBabaMi(m)) return 'Babanın tezgâhı satılamaz; yalnız müzeye konabilir (Anadolu Tezgâh).';
  if (m.atRezerve) return 'Bu tezgâh restorasyonda.';
  if (S.gun < m.kurulumGunu) return 'Tezgâh henüz kurulmadı.';
  if (m.siparisId && aktifSiparis(m.siparisId)) return 'Makinede iş var; önce işi bitir ya da iptal et.';
  if (!makineAlisFiyat(m)) return 'Bu tezgâh ikinci el piyasasında satılmaz.';
  if (S.makineler.length <= 1) return 'Son tezgâhı satamazsın.';
  return null;
}
function makineSat(mid, sessiz) {
  const m = makineBul(mid), e = makineSatEngeli(m);
  if (e) { if (!sessiz) toast(e, 'uyari'); return false; }
  const v = makineDeger(m);
  paraEkle(v.toplam);
  S.makineler = S.makineler.filter(x => x.id !== m.id);
  for (const y of S.yerler) if (y.makineId === m.id) y.makineId = null;
  S.istat.makineSatis = (S.istat.makineSatis || 0) + 1;
  UI.satOnay = null; UI.secili = null;
  bildir(m.ad + ' ikinci el piyasasına satıldı: ' + tl(v.toplam) + (v.ek ? ' (donanım dahil ' + tl(v.ek) + ')' : '') + '. Makine yeri boşaldı.', 'iyi');
  try { vardiyaAtaTum(false); } catch (x) { /* atama kapalı */ }
  kaydet();
  return true;
}
// ---- Son 30 gün kullanım (çalıştığı saat / açık saat) ----
function makineKulSaat() {
  const acik = (S.saat >= AYAR.mesaiBas && S.saat < mesaiBitisSaati()) || (!!(S.mesai && S.mesai.gece) && geceSaatiMi());
  if (!acik) return;
  for (const m of S.makineler) {
    if (S.gun < m.kurulumGunu || m.atRezerve) continue;
    if (!m.kulAy) m.kulAy = [];
    let G = m.kulAy[m.kulAy.length - 1];
    if (!G || G.g !== S.gun) { G = { g: S.gun, c: 0, a: 0 }; m.kulAy.push(G); if (m.kulAy.length > 31) m.kulAy.shift(); }
    G.a++; if (m.kulHs === S.gun * 100 + S.saat) G.c++;
  }
}
function makineKullanim(m) {
  const L = (m.kulAy || []).filter(G => G.g < S.gun).slice(-MSAT.GUN);
  const a = L.reduce((t, G) => t + G.a, 0), c = L.reduce((t, G) => t + G.c, 0);
  return { gun: L.length, oran: a ? c / a : 1, yeterli: L.length >= MSAT.MIN_GUN };
}
const makineAzKullanim = m => { if (!m || makineBabaMi(m) || makineSatEngeli(m) || robotMu(m)) return false; const k = makineKullanim(m); return k.yeterli && k.oran < MSAT.ESIK; };
const makineSatAdaylari = () => S.makineler.filter(makineAzKullanim).sort((a, b) => makineKullanim(a).oran - makineKullanim(b).oran);
function makineSatOneriGunluk() {
  if (S.gun < (S.makineSatSor || 0)) return;
  const L = makineSatAdaylari();
  if (!L.length) return;
  S.makineSatSor = S.gun + 30;
  const top = L.reduce((t, m) => t + makineDeger(m).toplam, 0);
  bildir('Fabrika müdürü: ' + L.slice(0, 3).map(kisaAd).join(', ') + (L.length > 3 ? ' +' + (L.length - 3) : '') + ' son 30 günde %30\'dan az çalıştı; satılabilir (toplam ' + tl(top) + '). Makine kartında "Makineyi sat".', 'uyari', { sev: 1, popup: false, git: { sekme: 'atolye', makine: L[0].id } });
}
function makineSatBlok(m) {
  const e = makineSatEngeli(m), v = makineDeger(m), k = makineKullanim(m);
  if (makineBabaMi(m)) return '<div class="alt" style="margin-top:8px">Babanın tezgâhı satılamaz; yalnız müzeye konabilir (Anadolu Tezgâh).</div>';
  const az = makineAzKullanim(m);
  const bilgi = '<div class="alt" style="margin-top:8px">İkinci el değeri <b>' + tl(v.toplam) + '</b> (yaş ' + makineYasYil(m).toFixed(1).replace('.', ',') + ' yıl' + (v.ek ? ', donanım ' + tl(v.ek) : '') + ')' + (k.gun ? ' · son ' + k.gun + ' gün kullanım %' + Math.round(k.oran * 100) : '') + (az ? ' · <b>az kullanılıyor</b>' : '') + '</div>';
  if (UI.satOnay === m.id) return bilgi + '<div class="butonlar"><button class="btn birincil" data-act="makinesat" data-id="' + m.id + '">Evet, sat · +' + tl(v.toplam) + '</button><button class="btn" data-act="makinesatiptal">Vazgeç</button></div>';
  return bilgi + '<div class="butonlar"><button class="btn ' + (e ? 'pasif' : (az ? 'birincil' : '')) + '" data-act="makinesatonay" data-id="' + m.id + '">Makineyi sat</button></div>' + (e ? '<div class="alt">' + e + '</div>' : '');
}
const MAKINESAT_EYLEM = {
  makinesatonay: d => { const m = makineBul(+d.id), e = makineSatEngeli(m); if (e) { toast(e, 'uyari'); return; } UI.satOnay = m.id; },
  makinesatiptal: () => { UI.satOnay = null; },
  makinesat: d => { makineSat(+d.id); },
};
