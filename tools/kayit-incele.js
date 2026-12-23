#!/usr/bin/env node
/* Kayıt inceleyici: kayitlar/ klasöründeki bir oyun kaydını Node'da yükler (tarayıcısız) ve
   ayar operatörü atamasının neden olmadığını adım adım yazdırır.
   Kullanım: node tools/kayit-incele.js [kayit.json]   (verilmezse kayitlar/ içindeki en yeni .json) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const kok = path.join(__dirname, '..');
let dosya = process.argv[2];
if (!dosya) {
  const kl = path.join(kok, 'kayitlar');
  const liste = fs.existsSync(kl) ? fs.readdirSync(kl).filter(f => /\.json$/i.test(f)).map(f => ({ f, t: fs.statSync(path.join(kl, f)).mtimeMs })).sort((a, b) => b.t - a.t) : [];
  if (!liste.length) { console.error('kayitlar/ klasöründe .json yok. Kaydı oyundan dışa aktarıp oraya koy.'); process.exit(1); }
  dosya = path.join(kl, liste[0].f);
}
const ham = fs.readFileSync(dosya, 'utf8');
const html = fs.readFileSync(path.join(kok, 'index.html'), 'utf8');
const betikler = [...html.matchAll(/<script src="(js\/[a-z]+\.js)/g)].map(m => m[1]).filter(f => !/\/(ui|art|artat)\.js$/.test(f));
let kayitAnahtari = null;
const depo = { getItem: () => ham, setItem() {}, removeItem() {} };
const ctx = { console, Math, Date, JSON, localStorage: depo, toast() {}, setTimeout() { return 0; }, clearTimeout() {}, UI: {}, kritikEkle() {} };
ctx.window = ctx; vm.createContext(ctx);
for (const f of betikler) {
  try { vm.runInContext(fs.readFileSync(path.join(kok, f), 'utf8'), ctx, { filename: f }); } catch (e) { console.error('Betik yüklenemedi: ' + f + ' → ' + e.message); process.exit(2); }
}
const cal = k => vm.runInContext(k, ctx);
console.log('Dosya: ' + path.relative(kok, dosya) + '  (' + Math.round(ham.length / 1024) + ' KB)');
if (!cal('yukle()')) { console.error('Kayıt yüklenemedi (JSON bozuk ya da kayıt biçimi uyumsuz).'); process.exit(3); }
cal('globalThis.__aynen = JSON.parse(JSON.stringify(S))');   // inceleme değişiklik yapmasın diye ilk durum saklanır
const r = cal(`(() => {
  const L = [], ok = (s) => L.push('  [TAMAM] ' + s), kt = (s) => L.push('  [SORUN] ' + s), bl = (s) => L.push('  ' + s), bas = (s) => L.push('\\n' + s);
  const ad = p => p.ad + '(' + p.id + ')';
  bas('1. Genel');
  bl('Oyun sürümü ' + OYUN_SURUM.no + ', kayıt günü ' + S.gun + ' saat ' + S.saat + ', şehir ' + S.sehir + ', tesis ' + SUBE_CUR + (S.subeler ? ' (' + S.subeler.liste.length + ' tesis)' : ''));
  bl('Mesai: gece vardiyası ' + (S.mesai.gece ? 'AÇIK' : 'kapalı') + ', uzatılmış mesai ' + (S.mesai.acik ? 'açık' : 'kapalı'));
  bas('2. Robotlar');
  const rob = S.makineler.filter(m => m.robot);
  bl('Makine ' + S.makineler.length + ', robot hücresi olan ' + rob.length + ', kurulumu bitmiş (robotMu) ' + S.makineler.filter(robotMu).length);
  for (const m of rob) {
    const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
    bl('  ' + S.makineler.indexOf(m) + '. ' + m.ad + ' | robotMu=' + robotMu(m) + ' robotModu=' + robotModu(m) + ' | iş: ' + (o ? o.parca + (o.seri ? ' [SERİ]' : ' [seri değil]') + (o.kategori === 'kalip' ? ' [kalıp]' : '') : 'yok') + ' | kurulumGunu=' + m.kurulumGunu + ' robot.kurGun=' + m.robot.kurGun + (makineDef(m).uzman ? ' | 5 eksen (robot devre dışı)' : '') + (makineDef(m).kopru ? ' | köprülü (robot olmaz)' : ''));
  }
  const seriIs = S.siparisler.aktif.filter(o => o.seri);
  bl('Aktif seri iş: ' + seriIs.length + ' (makinesiz: ' + seriIs.filter(o => !o.makineId).length + ')');
  if (!rob.length) kt('Hiç robot hücresi yok: ayar operatörü gerekmez.');
  else if (!S.makineler.some(robotModu)) kt('Robotlu makinelerin hiçbiri şu an robot modunda değil (hepsinde seri dışı/5 eksen iş var): ayar ihtiyacı 0.'); else ok('Robot modunda makine var.');
  bas('3. Ayar ihtiyacı');
  const A = ayarGerek(), kg = kadroGerek(), km = kadroMevcut();
  bl('Robot modundaki makine ' + A.n + ' → ayar operatörü gerekli: gündüz ' + A.gunduz + ', gece ' + A.gece);
  bl('Kadro gerekli: gündüz ' + kg.gunduz + ' gece ' + kg.gece + ' (operatör isteyen makine ' + kg.makine + ', yedek ' + kg.yedek + ') | mevcut: gündüz ' + km.gunduz + ' gece ' + km.gece);
  bl('Fazla (toplam): ' + ((km.gunduz + km.gece) - (kg.gunduz + kg.gece)));
  const ayarlilar = S.personel.filter(p => p.ayar);
  bl('Ayar görevli (p.ayar): ' + (ayarlilar.map(p => ad(p) + ':' + p.vardiya + ':' + p.durum).join(', ') || 'YOK'));
  bl('Hazır ayar operatörü: gündüz ' + ayarKisiler('gunduz').length + ', gece ' + ayarKisiler('gece').length);
  if (A.gunduz + A.gece === 0) kt('Ayar ihtiyacı 0: robot modunda makine yok ya da hiç robot yok.');
  bas('4. Kim atar? (ayarYenile koşulları)');
  const kim = atamaYapan('gunduz') || atamaYapan('gece');
  bl('Fabrika müdürü: ' + (fabrikaMuduru() ? fabrikaMuduru().ad : 'YOK') + ' | gündüz sorumlusu: ' + (gunduzSorumlu() ? gunduzSorumlu().ad : 'YOK') + ' | gece sorumlusu: ' + (geceSorumlu() ? geceSorumlu().ad : 'YOK'));
  bl('Atamayı yapan (atamaYapan): ' + (kim ? kim.ad : 'KİMSE YOK'));
  bl('Otomatik atama (S.vard.oto): ' + (atamaOtoAcik() ? 'açık' : 'KAPALI'));
  bl('Personel yetkisi (S.pYetki.acik): ' + S.pYetki.acik + ', bütçe ' + S.pYetki.butce + ', harcanan ' + S.pYetki.harcanan + ', en çok kişi ' + (S.pYetki.max || 'otomatik'));
  if (!kim) kt('Atamayı yapacak müdür/sorumlu yok → ayarYenile() çalışmaz. "Fazla operatörlerden ayar operatörü ata" düğmesi (Personel > ihtiyaç kartı) elle atar.');
  else if (!atamaOtoAcik()) kt('Otomatik atama KAPALI → ayarYenile() çalışmaz. Düğmeyle elle atanır ya da otomatik atamayı aç.');
  else ok('Atama yapan var ve otomatik açık: ayarYenile saatlik çalışmalı (yonetimSaat).');
  bas('5. Operatörler (ayar adayı olabilir mi?)');
  const meshul = p => S.makineler.some(m => m.operatorId === p.id || m.geceOperatorId === p.id);
  for (const p of S.personel.filter(p => p.gorev === 'Operatör' || p.gorev === UZMAN_GOREV)) {
    const nedenler = [];
    if (p.gorev !== 'Operatör') nedenler.push('görev "' + p.gorev + '" (yalnız "Operatör" ayar olur)');
    if (p.ayar) nedenler.push('zaten ayar görevinde');
    if (p.ihbarGun) nedenler.push('ihbar süresinde');
    if (p.kursBitis || p.durum === 'kurs') nedenler.push('kursta');
    if (S.makineler.some(m => atamaKilitli(m, p.id))) nedenler.push('makineye KİLİTLİ');
    if (vardiyaOf(p) === 'gece' && !S.mesai.gece) nedenler.push('gece vardiyası kapalı');
    if (!operatorHazir(p)) nedenler.push('şu an hazır değil (' + p.durum + ')');
    const ms = S.makineler.filter(m => m.operatorId === p.id || m.geceOperatorId === p.id).map(m => m.ad);
    bl(ad(p) + ' ' + vardiyaOf(p) + ' sv' + p.seviye + ' ' + p.durum + (ms.length ? ' | makinede: ' + ms.join(',') : ' | BOŞTA') + (nedenler.length ? ' | → ' + nedenler.join('; ') : ' | → aday'));
  }
  bas('6. Deneme: ayarYenile');
  const once = S.personel.filter(p => p.ayar).length;
  const d0 = ayarYenile(false); const s0 = S.personel.filter(p => p.ayar).length;
  bl('ayarYenile(false) → değişen ' + d0 + ' | ayar görevli ' + once + ' → ' + s0);
  if (!d0 && A.gunduz + A.gece > ayarKisiler('gunduz').length + ayarKisiler('gece').length) {
    const d1 = ayarYenile(true);
    bl('ayarYenile(true) (düğme) → değişen ' + d1 + ' | ayar görevli → ' + S.personel.filter(p => p.ayar).length + ' | hazır: gündüz ' + ayarKisiler('gunduz').length + ', gece ' + ayarKisiler('gece').length);
    if (!d1) kt('Düğmeyle de atanamadı: uygun operatör yok (bölüm 5 nedenlerine bak).'); else kt('Düğmeyle atanabiliyor ama otomatik atanmıyordu (bölüm 4).');
  }
  bas('7. yonetimSaat zinciri (hata var mı?)');
  try { yonetimSaat(null); ok('yonetimSaat() hatasız çalıştı.'); } catch (e) { kt('yonetimSaat() HATA VERİYOR → ayarYenile satırına hiç ulaşmıyor olabilir: ' + e.stack.split('\\n').slice(0, 3).join(' | ')); }
  try { uzmanGeriDon(); ok('uzmanGeriDon() hatasız.'); } catch (e) { kt('uzmanGeriDon() hata: ' + e.message); }
  try { robotIsDagit(); ok('robotIsDagit() hatasız.'); } catch (e) { kt('robotIsDagit() hata: ' + e.message); }
  bas('8. Robotların durumu');
  for (const m of S.makineler.filter(robotMu)) bl(m.ad + ': ' + makineDurum(m).ad + (robotModu(m) ? ' | gündüz neden: ' + (robotNeden(m, false) || '-') + ' | gece neden: ' + (robotNeden(m, true) || '-') : ' | operatörle çalışıyor'));
  bas('9. Atama kontrolü (js/atama.js)');
  const O = atamaOzet();
  bl('Kontrol kaydı: toplam ' + O.sorun + ' sorun, ' + O.duzelt + ' düzeltildi, ' + O.cozumsuz + ' çözülemedi | işi olup operatörsüz makine: gündüz ' + O.bos.gunduz + ', gece ' + O.bos.gece + ' | boşta kişi: gündüz ' + O.yedek.gunduz + ', gece ' + O.yedek.gece);
  atamaKontrol();
  bl('Şimdi kontrol çalıştırıldı: bugün ' + S.atama.bugun.sorun + ' sorun, ' + S.atama.bugun.duzelt + ' düzeltildi, ' + S.atama.bugun.cozumsuz + ' çözülemedi.');
  for (const k of S.atama.son.slice(-6)) bl('  g' + k.gun + ' s' + k.saat + ' [' + k.durum + '] ' + k.metin);
  for (const m of S.makineler.filter(x => S.gun >= x.kurulumGunu)) for (const v of ['gunduz', 'gece']) { if (v === 'gece' && !S.mesai.gece) continue; const nd = atamaNeden(m, v); if (nd && nd.ton === 'kotu') kt(kisaAd(m) + ' (' + v + '): ' + nd.tam); }
  return L.join('\\n');
})()`);
console.log(r);
