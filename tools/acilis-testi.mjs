// Açılış testi (pre-commit): 1) aynı isimli global tanım çakışması, 2) headless Edge'de oyunu aç, tüm sekmeleri ve Ofis bölümlerini gez, konsolda hata varsa çık 1.
// Kullanım: node tools/acilis-testi.mjs [--hafif]   (--hafif: yalnız statik kontrol)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const t0 = Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let hata = 0;
const kotu = m => { hata++; console.error('  HATA: ' + m); };

// ---- 1) Global ad çakışması ----
{
  const html = fs.readFileSync(path.join(kok, 'index.html'), 'utf8');
  const dosyalar = [...html.matchAll(/<script src="(js\/[A-Za-z0-9_]+\.js)/g)].map(m => m[1]);
  const tanim = new Map();                       // ad -> [{dosya, tur}]
  for (const f of dosyalar) {
    const satirlar = fs.readFileSync(path.join(kok, f), 'utf8').split(/\r?\n/);
    satirlar.forEach((s, i) => {
      const m = /^(const|let|var|class|function\*?|async function)\s+([A-Za-z_$][\w$]*)/.exec(s);
      if (!m) return;
      const tur = m[1].startsWith('function') || m[1].startsWith('async') ? 'function' : m[1];
      if (!tanim.has(m[2])) tanim.set(m[2], []);
      tanim.get(m[2]).push({ dosya: f, satir: i + 1, tur });
    });
  }
  for (const [ad, l] of tanim) {
    if (l.length < 2) continue;
    const ayrik = l.some(x => x.tur !== 'function' && x.tur !== 'var') ;
    if (ayrik) kotu('"' + ad + '" birden çok kez tanımlı: ' + l.map(x => x.tur + ' ' + x.dosya + ':' + x.satir).join(', ') + ' (const/let çakışması sayfayı bozar)');
    else if (l.some(x => x.tur === 'function')) kotu('"' + ad + '" fonksiyonu birden çok yerde: ' + l.map(x => x.dosya + ':' + x.satir).join(', ') + ' (sonraki öncekini ezer)');
  }
  console.log('Statik kontrol: ' + tanim.size + ' global ad, ' + dosyalar.length + ' dosya, ' + (Date.now() - t0) + ' ms');
}
if (process.argv.includes('--hafif')) { console.log(hata ? 'BAŞARISIZ' : 'Tamam'); process.exit(hata ? 1 : 0); }

// ---- 2) Tarayıcı ----
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
if (!EDGE) { console.warn('Edge bulunamadı: tarayıcı testi atlandı (yalnız statik kontrol).'); process.exit(hata ? 1 : 0); }

const port = 9500 + Math.floor(Math.random() * 400);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-acilis-'));
const proc = spawn(EDGE, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + prof, '--window-size=390,844', '--no-first-run', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
const temizle = () => { try { proc.kill(); } catch (e) {} setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} }, 500); };
const zaman = setTimeout(() => { console.error('Açılış testi zaman aşımı (90 sn)'); temizle(); process.exit(1); }, 90000);

try {
  let hedef;
  for (let i = 0; i < 80 && !hedef; i++) { try { const l = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); hedef = l.find(x => x.type === 'page'); } catch (e) {} if (!hedef) await sleep(250); }
  if (!hedef) throw new Error('Edge açılmadı');
  const ws = new WebSocket(hedef.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const bekle = new Map(); const konsol = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && bekle.has(m.id)) { bekle.get(m.id)(m); bekle.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') konsol.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 2).join(' | '));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') konsol.push('console.error: ' + m.params.args.map(a => a.value || a.description).join(' '));
  });
  const gonder = (method, params = {}) => new Promise(r => { const i = ++id; bekle.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => { const r = await gonder('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result.result.value; };
  await gonder('Runtime.enable'); await gonder('Page.enable');
  await gonder('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const git = async url => { await gonder('Page.navigate', { url }); await sleep(600); for (let i = 0; i < 60; i++) { try { if (await ev("document.readyState==='complete' && typeof UI!=='undefined' && typeof KAYIT_ANAHTARI!=='undefined'")) break; } catch (e) {} await sleep(250); } await sleep(500); };
  const url = pathToFileURL(path.join(kok, 'index.html')).href;
  const kayit = fs.readFileSync(path.join(kok, 'tools/test-kayit.json'), 'utf8');

  // a) kayıtsız ilk açılış
  await git(url);
  if (await ev('typeof UI') !== 'object' || await ev('typeof S') !== 'object') kotu('Oyun açılmadı (UI/S tanımsız)');
  const a = konsol.length;
  // b) kayıtlı oyun, tüm sekmeler
  await ev(`(()=>{window.kaydet=()=>{};localStorage.setItem(KAYIT_ANAHTARI,${JSON.stringify(kayit)});return 1})()`);
  await git(url);
  await ev(`(()=>{ for (const t of [...document.querySelectorAll('button')]) if (/Devam et/.test(t.textContent)) t.click(); return 1 })()`); await sleep(500);
  await ev(`(()=>{ for (const t of [...document.querySelectorAll('button')]) if (/Böyle kalsın/.test(t.textContent)) t.click(); return 1 })()`); await sleep(500);
  const ozet = await ev(`(()=>{
    window.kaydet=()=>{}; const say={sekme:0,alt:0,akor:0,hata:[]};
    const R=()=>{ arayuzCiz(true); const e=document.querySelector('#ekran .alt.kotu'); if(e&&/açılamadı/.test(e.textContent)) say.hata.push(UI.sekme+': '+e.textContent.slice(0,150)); };
    const temiz=()=>{UI.modal=null;S.olaylar=[];};
    const dene=(ad,f)=>{try{f()}catch(e){say.hata.push(ad+': '+(e&&e.message))}};
    temiz();
    const sekmeler=SEKMELER.map(s=>s.id).concat(['takvim']);
    for(const s of sekmeler){ dene('sekme '+s,()=>{ temiz(); EYLEMLER.sekme({s}); R(); say.sekme++;
      // alt sekmeler (personel, sipariş, atölye)
      for(const b of [...document.querySelectorAll('[data-act=psekme],[data-act=ssekme],[data-act=atolyesekme],[data-act=osbsekme]')]){ const d={...b.dataset}; const a=d.act; dene(a,()=>{EYLEMLER[a](d); R(); say.alt++;}); }
      // akordiyonlar: tümünü aç (iç içe olanlar için 3 tur)
      for(let t=0;t<3;t++){ const bs=[...document.querySelectorAll('[data-act=akor]')].filter(b=>!b.parentElement.classList.contains('acik')); if(!bs.length)break; S.ayarlar.akor=S.ayarlar.akor||{}; for(const b of bs){S.ayarlar.akor[b.dataset.k]=true;say.akor++;} R(); }
      EYLEMLER.sekme({s}); });
    }
    temiz(); EYLEMLER.sekme({s:'atolye'}); R();
    return say; })()`);
  await sleep(300);
  if (ozet.hata.length) ozet.hata.forEach(h => kotu('Sayfa gezintisi: ' + h));
  const konsolHata = [...new Set(konsol)];
  konsolHata.forEach(h => kotu('Konsol: ' + h));
  console.log('Tarayıcı testi: ' + ozet.sekme + ' sekme, ' + ozet.alt + ' alt sekme, ' + ozet.akor + ' bölüm açıldı, konsol hatası ' + konsolHata.length);
  // ç) Canlı görünüm (3D): kütüphane açılışta yüklenmez; pencere açılıp kapanır, hata çıkmaz, kapanınca kalıntı kalmaz
  {
    konsol.length = 0;
    const onceTHREE = await ev('typeof THREE');
    if (onceTHREE !== 'undefined') kotu('Canlı görünüm: three.js oyun açılışında yüklenmiş (yalnız pencere açılınca yüklenmeli)');
    const r = await ev(`(async()=>{ window.kaydet=()=>{}; UI.modal=null; S.olaylar=[]; const m=S.makineler.find(canliDestek); if(!m) return {yok:1};
      UI.sekme='atolye'; UI.secili=m.id; arayuzCiz(true); const bt=!!document.querySelector('[data-act=canli]'); EYLEMLER.canli();
      for(let i=0;i<100&&!(CANLI.ac&&(CANLI.ac.sahne||/açılamadı|yüklenemedi/.test(CANLI.ac.kok.innerText)));i++) await new Promise(r=>setTimeout(r,100));
      const acik=!!CANLI.ac, s=CANLI.ac&&CANLI.ac.sahne; if(s){ for(let i=0;i<40;i++) s.adim(0.05); }
      const ilk=!!s; canliKapat(); EYLEMLER.canli(); canliKapat();
      return {bt,acik,sahne:ilk,kapali:CANLI.ac===null&&!document.getElementById('canli')}; })()`);
    // her makine türü (köprülü, torna, 3+2, robot hücreli) açılıp kapanır
    const r2 = r.yok ? [] : await ev(`(async()=>{ const m=S.makineler[0], eski=m.tip, sonuc=[]; window.robotModu=()=>true;
      const gor={}; for (const k of Object.keys(MAKINELER).filter(k=>{const d=MAKINELER[k],t=d.kopru?'k':d.torna?'t'+d.torna:(d.eksen==='3+2'||d.eksen===5)?'e'+d.eksen:null; if(!t||gor[t])return false; gor[t]=1; return true;})) {
        m.tip=k; m.robot=sonuc.length%2?{palet:0}:null; UI.secili=m.id; EYLEMLER.canli();
        for(let i=0;i<100&&!(CANLI.ac&&(CANLI.ac.sahne||/açılamadı|yüklenemedi/.test(CANLI.ac.kok.innerText)));i++) await new Promise(r=>setTimeout(r,100));
        const s=CANLI.ac&&CANLI.ac.sahne; if(s){ for(let i=0;i<60;i++) s.adim(0.05); } canliKapat(); sonuc.push([k,!!s,CANLI.ac===null&&!document.getElementById('canli')]);
      } m.tip=eski; m.robot=null; return sonuc; })()`);
    r2.forEach(([k, sahne, kapali]) => { if (!kapali) kotu('Canlı görünüm (' + k + ') kapanınca kalıntı kaldı'); });
    if (!r.yok) {
      if (!r.bt) kotu('Canlı görünüm düğmesi makine kartında yok');
      if (!r.acik) kotu('Canlı görünüm penceresi açılmadı');
      if (!r.kapali) kotu('Canlı görünüm kapanınca kalıntı kaldı');
    }
    await sleep(300);
    const cv = [...new Set(konsol)]; cv.forEach(h => kotu('Canlı görünüm konsol: ' + h));
    console.log('Canlı görünüm testi: ' + (r.yok ? 'makine yok, atlandı' : 'pencere açıldı' + (r.sahne ? ' (3D sahne kuruldu)' : ' (WebGL yok: ileti gösterildi)') + ', kapandı; ' + r2.length + ' makine türü denendi') + ', konsol hatası ' + cv.length);
  }

  // c) yavaş / sırasız yükleme: script yanıtları rastgele geciktirilir (ui.js en geç); açılışta hata çıkmamalı (UI tanımsız vb.)
  {
    konsol.length = 0;
    const gec = new Map();
    const dinle = ev => {
      const m = JSON.parse(ev.data);
      if (m.method !== 'Fetch.requestPaused') return;
      const u = m.params.request.url, ms = /\/ui\.js/.test(u) ? 1800 : Math.floor(Math.random() * 500);
      setTimeout(() => { gonder('Fetch.continueRequest', { requestId: m.params.requestId }).catch(() => {}); }, ms);
    };
    ws.addEventListener('message', dinle);
    await gonder('Fetch.enable', { patterns: [{ urlPattern: '*.js*', requestStage: 'Request' }] });
    await ev(`(()=>{try{localStorage.removeItem('cnc_hata_gunlugu')}catch(e){} return 1})()`);
    await gonder('Page.navigate', { url });
    let acildi = false;
    for (let i = 0; i < 80 && !acildi; i++) { await sleep(150); try { acildi = await ev("document.readyState==='complete' && typeof UI!=='undefined' && typeof arayuzCiz==='function'"); } catch (e) { /* sayfa yükleniyor */ } }
    await sleep(800);
    await gonder('Fetch.disable'); ws.removeEventListener('message', dinle);
    if (!acildi) kotu('Yavaş yüklemede oyun açılmadı');
    const yav = [...new Set(konsol)];
    yav.forEach(h => kotu('Yavaş yükleme konsol: ' + h));
    const gunluk = await ev(`JSON.stringify((JSON.parse(localStorage.getItem('cnc_hata_gunlugu')||'[]')).map(x=>x.m))`);
    if (gunluk !== '[]') kotu('Yavaş yüklemede hata günlüğüne yazıldı: ' + gunluk.slice(0, 200));
    console.log('Yavaş yükleme testi: oyun ' + (acildi ? 'açıldı' : 'AÇILMADI') + ', konsol hatası ' + yav.length);
  }
  // d) ses cihazı başlatılamazsa (iOS "Failed to start the audio device"): hata fırlamamalı, günlüğe günde en çok bir uyarı
  {
    konsol.length = 0;
    await ev(`(()=>{try{localStorage.removeItem('cnc_hata_gunlugu');localStorage.removeItem('cnc_ses_uyari')}catch(e){}
      sesCtx=null; window.AudioContext=function(){throw new Error('Failed to start the audio device')}; window.webkitAudioContext=undefined;
      for(let i=0;i<4;i++){sesAc(); try{ses('kabul',true)}catch(e){}} return 1})()`);
    await ev(`(()=>{ sesCtx=null; const bos=()=>({connect(){},gain:{value:1,setValueAtTime(){},exponentialRampToValueAtTime(){}},frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},start(){},stop(){},type:''});
      window.AudioContext=function(){ this.state='suspended'; this.currentTime=0; this.destination={}; this.createGain=bos; this.createOscillator=bos; this.createBuffer=()=>({}); this.createBufferSource=bos; this.resume=()=>Promise.reject(new Error('Failed to start the audio device')); this.suspend=()=>Promise.reject(new Error('x')); };
      for(let i=0;i<3;i++) sesAc(); document.dispatchEvent(new Event('visibilitychange')); return 1})()`);
    await sleep(500);
    const ses = [...new Set(konsol)];
    ses.forEach(h => kotu('Ses hatası fırladı: ' + h));
    const log = JSON.parse(await ev(`localStorage.getItem('cnc_hata_gunlugu')||'[]'`));
    if (log.length > 1 || (log[0] && !/^Uyarı: ses/.test(log[0].m))) kotu('Ses uyarısı günde bir kez ve "Uyarı" olarak yazılmalıydı: ' + JSON.stringify(log.map(x => x.m)).slice(0, 200));
    console.log('Ses hatası testi: fırlayan hata ' + ses.length + ', günlük kaydı ' + log.length);
  }
  ws.close();
} catch (e) { kotu('Tarayıcı testi çalışmadı: ' + e.message); }
clearTimeout(zaman); temizle();
console.log((hata ? 'BAŞARISIZ' : 'Tamam') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn)');
setTimeout(() => process.exit(hata ? 1 : 0), 600);
