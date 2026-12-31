// Oyun akışı testi (pre-commit): test kaydıyla 30 oyun günü ilerletir (iş kabul, atama, üretim, teslim, iade, maaş günü, arıza/tamir, kalite kontrolü).
// Hata fırlatılırsa, hata günlüğü doluysa ya da beklenen akış gerçekleşmediyse çıkış kodu 1.  Arayüz (ui.js) yüklenmez, tarayıcı gerekmez.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const t0 = Date.now();
const GUN = 30;
const html = fs.readFileSync(path.join(kok, 'index.html'), 'utf8');
const dosyalar = [...html.matchAll(/<script src="(js\/[A-Za-z0-9_]+\.js)/g)].map(m => m[1]).filter(f => !/\/(ui|art|artat)\.js$/.test(f));
const depo = new Map();
const ctx = { console, Math, Date, JSON, localStorage: { getItem: k => (depo.has(k) ? depo.get(k) : null), setItem(k, v) { depo.set(k, String(v)); }, removeItem(k) { depo.delete(k); } },
  toast() {}, setTimeout() { return 0; }, clearTimeout() {}, UI: {}, ik: () => '', ART: { hamza: () => '', atMuzeSvg: () => '' }, kritikEkle() {} };
ctx.window = ctx; vm.createContext(ctx);
const cal = k => vm.runInContext(k, ctx);
for (const f of dosyalar) vm.runInContext(fs.readFileSync(path.join(kok, f), 'utf8'), ctx, { filename: f });

const hatalar = [];
const dene = (ad, f) => { try { return f(); } catch (e) { hatalar.push(ad + ': ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); return null; } };
const kayit = fs.readFileSync(path.join(kok, 'tools/test-kayit.json'), 'utf8');
ctx.localStorage.setItem(cal('KAYIT_ANAHTARI'), kayit);
dene('yukle', () => cal('yukle()'));
cal('S.hiz = 0');
const gun0 = cal('S.gun');
const say = { kabul: 0, teslimOnce: cal('S.istat.teslim'), iade: 0, maas: 0, ariza: 0, tamirOnce: 0 };
cal('globalThis.__bld = []; { const o = bildir; bildir = function (m, t, g) { globalThis.__bld.push(String(m)); return o.apply(this, arguments); }; }');

let sonGun = gun0 - 1;
for (let i = 0; i < GUN * 16 && cal('S.gun') < gun0 + GUN; i++) {
  const g = cal('S.gun');
  if (g !== sonGun) {                                     // gün başı: iş kabul, olay ve zorlamalar
    sonGun = g; const d = g - gun0;
    dene('olay', () => cal('S.olaylar = []; UI.modal = null'));
    dene('kabul', () => { for (const id of JSON.parse(cal('JSON.stringify(S.siparisler.teklif.filter(t => !sertifikaKilitli(t) && !kopruEngel(t) && !tornaEngel(t) && t.mat * t.adet < S.para * 0.4).slice(0, 3).map(t => t.id))'))) { const once = cal('S.siparisler.aktif.length'); cal(`siparisKabul(${id}, true)`); if (cal('S.siparisler.aktif.length') > once) say.kabul++; } });
    if (d === 3) dene('iade', () => cal('for (const o of S.siparisler.aktif) if (!o.projeId && !o.seri) o.kacak = 2'));   // teslimde iade/şikâyet akışı çalışsın
    if (d >= 4 && d <= 12 && !say.bol) dene('bol', () => { for (const id of JSON.parse(cal('JSON.stringify(S.siparisler.aktif.filter(o => o.makineId && o.programli).map(o => o.id))'))) { cal(`(()=>{ const o = aktifSiparis(${id}); if (o && !o.seri && o.iyi < 5) { o.adet *= 20; o.cycle0 = o.cycle0 || o.cycle; } })()`); if (cal(`ibBol(${id}, true)`) > 0) { say.bol = id; break; } } });   // iş bölme: uygun boş makine varsa bölünür
    if (d === 8) dene('ariza', () => { const id = cal('(S.makineler.find(m => !m.arizaTur) || {}).id'); if (id) { say.arizaId = id; cal(`(()=>{ const m = makineBul(${id}); m.arizaTur = 'ariza'; m.arizaBekle = true; })()`); say.ariza++; } });
  }
  dene('saat', () => cal('saatIlerlet()'));
  if (hatalar.length > 5) break;
}
const bld = cal('globalThis.__bld');
say.iade = bld.filter(m => /iade etti|şikâyeti geldi/.test(m)).length;
say.maas = bld.filter(m => /Maaş günü/.test(m)).length;
say.tamirEdildi = say.arizaId ? !cal(`(makineBul(${say.arizaId}) || {}).arizaTur`) : false;
say.ortakTutarsiz = cal('S.makineler.filter(m => (m.ortakIs && (!aktifSiparis(m.ortakIs) || m.siparisId !== m.ortakIs)) || (m.siparisId && !aktifSiparis(m.siparisId))).length');
say.otoAl = bld.filter(m => /Otomatik iş alma/.test(m)).length; say.bolBildirim = bld.filter(m => /makineye bölündü/.test(m)).length;
const kd = dene('kalite', () => JSON.parse(cal('JSON.stringify(kdOzet())')));
const teslim = cal('S.istat.teslim') - say.teslimOnce;
const gunSon = cal('S.gun') - gun0;
const gunluk = JSON.parse(depo.get('cnc_hata_gunlugu') || '[]');
// Şubeli senaryo (30 günlük akış ölçümleri bittikten sonra): şubede uç bitince sipariş verilir mi? (a) merkez satın alma uzmanı acil alır, (b) şubenin kendi uzmanı alır; masraf şubenin giderine yazılır
const ucSube = {};
dene('ucsube', () => {
  cal(`(()=>{ if (!S.ofis) S.ofis = ofisDurumBos(); S.ofis.oto.acik = true; S.para = Math.max(S.para, 5e6);
    S.ofis.dep.satinalma = { acik: true, uzman: { ad: 'Test', seviye: 2, xp: 0, maas: 1, karakter: Object.keys(OFIS_KARAKTERLER)[0] }, ekip: [], adaylar: [], adayGun: 0 };
    subeleriBaslat(); const id = 's' + (++S.subeler.sayac);
    S.subeler.liste.push({ id, sehir: 'ankara', ad: SEHIRLER.ankara.ad, kademe: 0, ctx: subeCtxOlustur('ankara'), muh: { ay: muhAy(), gecen: muhAy() } }); })()`);
  for (const kip of ['merkez', 'yerel', 'acil']) {
    if (kip === 'acil') cal("(()=>{ S.ofis.dep.satinalma.uzman = null; subeIcinde('s1', () => { yerOfis().dep.satinalma.uzman = null; }); })()");
    if (kip === 'yerel') cal("(()=>{ S.ofis.dep.satinalma.uzman = null; subeIcinde('s1', () => { const y = yerOfis(); y.dep.satinalma = { acik: true, uzman: { ad: 'Yerel', seviye: 2, xp: 0, maas: 1, karakter: Object.keys(OFIS_KARAKTERLER)[0] }, ekip: [], adaylar: [], adayGun: 0 }; }); })()");
    cal("subeIcinde('s1', () => { S.stok = { ucuz: 0, pahali: 0 }; if (S.ofis.otoT) delete S.ofis.otoT.s1; })");
    const o0 = cal('(S.ofis.tuk && S.ofis.tuk.s1 && S.ofis.tuk.s1.harcama) || 0'), g0 = cal("subeBul('s1').muh.ay.gider"), gS = cal('S.gun');
    const ilerle = n => { for (let i = 0; i < n * 16 + 40 && cal('S.gun') < gS + n; i++) cal('S.olaylar = []; saatIlerlet()'); };    // gerçek saat/gün akışı: şube günlüğü otomatik çalışmalı
    let yolda = 0, alim = 0, gider = 0;
    for (let i = 0; i < 4 * 24 && !yolda; i++) {                     // sipariş verilene kadar saat saat ilerle; o saatte şube giderinin artışı
      const gb = cal("subeBul('s1').muh.ay.gider"), hb = cal('(S.ofis.tuk && S.ofis.tuk.s1) ? S.ofis.tuk.s1.harcama || 0 : 0');
      cal('S.olaylar = []; saatIlerlet()');
      yolda = cal("subeIcinde('s1', () => otoDurum().bekleyen.reduce((a, x) => a + x.n, 0) + ucStokToplam())");
      if (yolda) { alim = cal('S.ofis.tuk.s1.harcama') - hb; gider = cal("subeBul('s1').muh.ay.gider") - gb; }
    }
    ilerle(8);
    ucSube[kip] = { alim, gider, yolda, stok: cal("subeIcinde('s1', () => ucStokToplam())"), sube: alim > 0 && gider >= alim };
  }
});


const kontrol = (ok, m) => { if (!ok) hatalar.push('Beklenen akış yok: ' + m); };
kontrol(gunSon >= GUN, GUN + ' gün ilerlemedi (' + gunSon + ')');
kontrol(say.kabul > 0, 'hiç iş kabul edilemedi');
kontrol(teslim > 0, 'hiç teslim olmadı');
kontrol(say.maas > 0, 'maaş günü olmadı');
kontrol(kd && kd.parca > 0, 'kalite kontrolü parça saymadı');
kontrol(say.tamirEdildi, 'arızalı makine 22 gün içinde tamir edilmedi');
kontrol(say.ortakTutarsiz === 0, 'ortak makine kaydı tutarsız (' + say.ortakTutarsiz + ')');
kontrol(say.iade > 0, 'zorlanan iade/şikâyet gerçekleşmedi');
console.log('Akış testi: ' + gunSon + ' gün, şube uç ' + (ucSube.merkez && ucSube.yerel && ucSube.acil ? 'merkez ' + ucSube.merkez.yolda + '/yerel ' + ucSube.yerel.yolda + '/acil ' + (ucSube.acil ? ucSube.acil.yolda : 0) : 'yok') + ', kabul ' + say.kabul + ', teslim ' + teslim + ', iade/şikâyet ' + say.iade + ', maaş günü ' + say.maas + ', iş bölme ' + say.bolBildirim + ', oto iş ' + say.otoAl + ', arıza ' + say.ariza + ' (tamir ' + (say.tamirEdildi ? 'tamam' : 'yok') + ')' + ', kalite parça ' + (kd ? kd.parca : '?') + ', hata günlüğü ' + gunluk.length);
kontrol(cal('globalThis.__bld').some(m => /Satın alma uzmanı yok, acil alım yapıldı \(pahalı\)/.test(m)), 'uzmansız acil uç alımı bildirimi yok');
for (const kip of ['merkez', 'yerel', 'acil']) { const u = ucSube[kip]; kontrol(u && u.yolda > 0, 'şubede uç bitince sipariş verilmedi (' + kip + ')'); kontrol(u && u.stok > 0, 'şube uç siparişi stoğa girmedi (' + kip + ')'); kontrol(u && u.sube, 'uç masrafı şube giderine yazılmadı (' + kip + ')'); }
gunluk.forEach(h => hatalar.push('Hata günlüğü: ' + h.m));
[...new Set(hatalar)].slice(0, 6).forEach(h => console.error('  HATA: ' + h));
console.log((hatalar.length ? 'BAŞARISIZ' : 'Tamam') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn)');
process.exit(hatalar.length ? 1 : 0);
