// ---------------------------------------------------------------------
// Ses efektleri: hepsi Web Audio API ile kodla üretilir (ses dosyası yok).
// Ayarlar localStorage'da ayrı tutulur (yeni oyunda da korunur). Ses yoksa/oyun arka plandaysa sessizce hiçbir şey yapmaz.
// ---------------------------------------------------------------------
const SES_ANAHTAR = 'cnc_ses_v1';
const SES_SEVIYELER = [{ ad: 'Düşük', k: 0.22 }, { ad: 'Orta', k: 0.45 }, { ad: 'Yüksek', k: 0.8 }];
const SES_ARALIK_MS = 1000, SES_ARALIK = { tik: 90 };   // aynı türden en fazla 1 saniyede 1 (düğme tıkı hariç: 90 ms)
const SES_HIZLI_IZIN = { kritik: 1, tik: 1 };     // 2x ve 4x hızda yalnız bunlar çalar (tık: oyuncunun kendi dokunuşu)
const SES_LISTE = [
  ['tik', 'Düğme tıkı'], ['kasa', 'İş teslimi / para girişi'], ['kabul', 'İş kabul'], ['uc', 'Uç kırılması'],
  ['ariza', 'Makine arızası'], ['kritik', 'Kritik bildirim'], ['maas', 'Maaş günü'], ['basarim', 'Başarım açıldı'], ['makine', 'Yeni makine alındı']
];

const SesAyar = (() => {
  let a = { efekt: true, seviye: 0, uguldu: false };
  try { const k = JSON.parse(localStorage.getItem(SES_ANAHTAR) || 'null'); if (k) a = Object.assign(a, k); } catch (e) { /* bozuk kayıt: varsayılan */ }
  return a;
})();
function sesAyarKaydet() { try { localStorage.setItem(SES_ANAHTAR, JSON.stringify(SesAyar)); } catch (e) { /* depolama yok */ } }

let sesCtx = null, sesMaster = null, sesSon = {}, sesUgul = null;
// iOS ses cihazı başlatılamazsa (Failed to start the audio device) oyun etkilenmesin: sessiz yakala, sonraki dokunuşta yeniden dene; günlüğe günde en çok bir uyarı yaz
function sesHata(e) {
  try {
    const g = typeof S !== 'undefined' && S && S.gun !== undefined ? S.gun : 0, k = 'cnc_ses_uyari', bugun = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem(k) === bugun) return;
    localStorage.setItem(k, bugun);
    if (typeof hataYaz === 'function') hataYaz('Uyarı: ses cihazı başlatılamadı, ses kapalı gibi devam (' + String(e && e.message || e).slice(0, 80) + ')', '', 'ses');
  } catch (x) { /* günlük yazılamazsa sessizce geç */ }
}
function sesDene(islem) {   // senkron ya da söz (promise) dönen ses çağrısını güvenle çalıştırır
  try { const r = islem(); if (r && typeof r.catch === 'function') r.catch(sesHata); } catch (e) { sesHata(e); }
}
function sesBaglam() {
  if (sesCtx) return sesCtx;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try {
    sesCtx = new AC();
    sesMaster = sesCtx.createGain();
    sesMaster.gain.value = 1;
    sesMaster.connect(sesCtx.destination);
  } catch (e) { sesCtx = null; sesMaster = null; sesHata(e); }   // sonraki dokunuşta yeniden denenir
  return sesCtx;
}
const sesArkaPlan = () => typeof document !== 'undefined' && !!document.hidden;
const sesCarpan = () => (SES_SEVIYELER[SesAyar.seviye] || SES_SEVIYELER[0]).k;

// iOS: ilk dokunuşta AudioContext açılır (resume + sessiz tampon)
function sesAc() {
  const c = sesBaglam();
  if (!c) return;
  if (c.state !== 'running') sesDene(() => c.resume());
  try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) { /* */ }
}
if (typeof document !== 'undefined') {
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(o => document.addEventListener(o, sesAc, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!sesCtx) return;
    if (document.hidden) sesDene(() => sesCtx.suspend()); else sesDene(() => sesCtx.resume());
  });
}

// --- ses yapı taşları ---
function sesTon(f0, f1, sure, tip, vol, gec) {
  const c = sesCtx, t = c.currentTime + (gec || 0);
  const o = c.createOscillator(), g = c.createGain();
  o.type = tip || 'sine';
  o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sure);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.008, sure / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
  o.connect(g); g.connect(sesMaster);
  o.start(t); o.stop(t + sure + 0.02);
}
function sesGurultu(sure, frek, q, vol, gec, tip) {
  const c = sesCtx, t = c.currentTime + (gec || 0), n = Math.max(1, Math.floor(c.sampleRate * sure));
  const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = b;
  const f = c.createBiquadFilter(); f.type = tip || 'bandpass'; f.frequency.value = frek; f.Q.value = q || 1;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
  s.connect(f); f.connect(g); g.connect(sesMaster);
  s.start(t);
}

const SES_TURLER = {
  tik() { sesTon(1900, 1300, 0.035, 'triangle', 0.1); },
  kasa() {                                           // kasa: tın-tın + bozuk para parıltısı
    sesGurultu(0.03, 5000, 1, 0.12, 0, 'highpass');
    sesTon(1568, 1568, 0.18, 'sine', 0.2, 0.02); sesTon(2093, 2093, 0.45, 'sine', 0.22, 0.09);
    sesTon(3136, 3136, 0.3, 'sine', 0.06, 0.09); sesGurultu(0.1, 7000, 2, 0.05, 0.12, 'highpass');
  },
  kabul() { sesTon(523, 523, 0.1, 'triangle', 0.18); sesTon(784, 784, 0.2, 'triangle', 0.2, 0.09); },
  uc() {                                             // metal çıtırtı
    sesGurultu(0.05, 3500, 1.5, 0.35, 0, 'highpass'); sesTon(4200, 2600, 0.07, 'triangle', 0.15);
    sesGurultu(0.04, 5200, 2, 0.2, 0.08, 'highpass'); sesTon(3300, 1800, 0.08, 'square', 0.05, 0.08);
  },
  ariza() { for (let i = 0; i < 3; i++) { sesTon(i % 2 ? 660 : 880, null, 0.12, 'square', 0.1, i * 0.15); } },
  kritik() {                                         // dikkat çeken ama yumuşak iki notalı çan
    sesTon(784, 784, 0.55, 'triangle', 0.2); sesTon(1568, 1568, 0.4, 'sine', 0.06);
    sesTon(1047, 1047, 0.65, 'triangle', 0.22, 0.2); sesTon(2093, 2093, 0.45, 'sine', 0.06, 0.2);
  },
  maas() {                                           // artan üç nota + bozuk para hışırtısı
    [659, 784, 988].forEach((f, i) => sesTon(f, f, 0.14, 'triangle', 0.18, i * 0.1));
    sesGurultu(0.25, 6500, 1.2, 0.07, 0.05, 'highpass'); sesTon(1319, 1319, 0.35, 'sine', 0.14, 0.3);
  },
  basarim() { [523, 659, 784, 1047].forEach((f, i) => sesTon(f, f, i === 3 ? 0.4 : 0.1, 'triangle', 0.2, i * 0.08)); sesTon(2093, 2093, 0.3, 'sine', 0.05, 0.3); },
  makine() {                                         // ağır "tok" + yükselen kurulum sesi
    sesTon(120, 70, 0.18, 'sine', 0.4); sesGurultu(0.04, 900, 1, 0.15, 0, 'lowpass');
    sesTon(330, 495, 0.22, 'triangle', 0.15, 0.12); sesTon(660, 660, 0.25, 'sine', 0.1, 0.3);
  }
};

// zorla: Ayarlar'daki "Sesleri dene" (kapalı ayar ve hız kurallarına bakmaz)
function ses(ad, zorla) {
  try {
    if (!SES_TURLER[ad] || sesArkaPlan()) return;
    if (!zorla) {
      if (!SesAyar.efekt) return;
      if (typeof CEVRIMDISI !== 'undefined' && CEVRIMDISI.aktif) return;
      if (typeof S !== 'undefined' && S && S.hiz >= 2 && !SES_HIZLI_IZIN[ad]) return;
      const simdi = Date.now();
      if (sesSon[ad] && simdi - sesSon[ad] < (SES_ARALIK[ad] || SES_ARALIK_MS)) return;
      sesSon[ad] = simdi;
    }
    const c = sesBaglam();
    if (!c) return;
    if (c.state !== 'running') sesDene(() => c.resume());
    sesMaster.gain.value = sesCarpan();
    SES_TURLER[ad]();
  } catch (e) { /* ses hiçbir zaman oyunu bozmaz */ }
}

// --- atölye uğultusu: çalışan makine sayısına göre çok hafif ---
function sesUgultuKur() {
  const c = sesBaglam();
  if (!c || sesUgul) return;
  const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let son = 0;
  for (let i = 0; i < n; i++) { son = (son + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = son * 3.5; }   // kahverengi gürültü
  const s = c.createBufferSource(); s.buffer = b; s.loop = true;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
  const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 52;
  const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 140;
  const og = c.createGain(); og.gain.value = 0.25;
  const g = c.createGain(); g.gain.value = 0;
  s.connect(f); f.connect(g); o.connect(of); of.connect(og); og.connect(g); g.connect(sesMaster);
  s.start(); o.start();
  sesUgul = { g };
}
function sesUgultuGuncelle() {
  try {
    if (typeof S === 'undefined' || !S || !S.makineler) return;
    let hedef = 0;
    if (SesAyar.uguldu && SesAyar.efekt && !sesArkaPlan() && S.hiz > 0 && S.hiz < 4 && typeof UI !== 'undefined' && UI.sekme === 'atolye' && !UI.modal && sesCtx && sesCtx.state === 'running') {
      const n = S.makineler.filter(m => { try { return makineDurum(m).k === 'calisiyor'; } catch (e) { return false; } }).length;
      hedef = n ? Math.min(0.1, 0.025 + n * 0.006) : 0;
    }
    if (!sesUgul) { if (!hedef) return; sesUgultuKur(); if (!sesUgul) return; }
    sesMaster.gain.value = sesCarpan();
    sesUgul.g.gain.setTargetAtTime(hedef, sesCtx.currentTime, 0.6);
  } catch (e) { /* */ }
}
if (typeof setInterval === 'function' && typeof document !== 'undefined') setInterval(sesUgultuGuncelle, 1000);

// --- Ayarlar ekranı ---
function sesAyarKarti() {
  const dugme = (act, ad, secili, ek) => '<button class="btn' + (secili ? ' birincil' : '') + '" data-act="' + act + '"' + (ek || '') + '>' + ad + '</button>';
  return '<div class="kart-ust" style="margin-top:10px"><b>Ses efektleri</b><span class="et ' + (SesAyar.efekt ? 'iyi' : '') + '">' + (SesAyar.efekt ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Kısa efektler kodla üretilir. Hızlı ileri sarmada (2x, 4x) yalnız kritik sesler çalar; oyun arka plandayken ses yoktur.</div>' +
    '<div class="butonlar">' + dugme('sesefekt', SesAyar.efekt ? 'Kapat' : 'Aç', false) + '</div>' +
    '<div class="alt-baslik">Efekt seviyesi</div>' +
    '<div class="butonlar">' + SES_SEVIYELER.map((s, i) => dugme('sesseviye', s.ad, SesAyar.seviye === i, ' data-s="' + i + '"')).join('') + '</div>' +
    '<div class="kart-ust" style="margin-top:10px"><b>Atölye uğultusu</b><span class="et ' + (SesAyar.uguldu ? 'iyi' : '') + '">' + (SesAyar.uguldu ? 'Açık' : 'Kapalı') + '</span></div>' +
    '<div class="alt">Atölye ekranında çalışan makine sayısına göre çok hafif tezgâh sesi.</div>' +
    '<div class="butonlar">' + dugme('sesugul', SesAyar.uguldu ? 'Kapat' : 'Aç', false) + '</div>' +
    '<div class="alt-baslik">Sesleri dene</div>' +
    '<div class="butonlar" style="flex-wrap:wrap">' + SES_LISTE.map(x => '<button class="btn kucuk" style="flex:1 1 46%" data-act="sesdene" data-s="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
}
const SES_EYLEM = {
  sesefekt: () => { SesAyar.efekt = !SesAyar.efekt; sesAyarKaydet(); if (SesAyar.efekt) ses('kabul', true); },
  sesseviye: d => { SesAyar.seviye = Math.max(0, Math.min(SES_SEVIYELER.length - 1, +d.s || 0)); sesAyarKaydet(); ses('kabul', true); },
  sesugul: () => { SesAyar.uguldu = !SesAyar.uguldu; sesAyarKaydet(); sesUgultuGuncelle(); },
  sesdene: d => { ses(d.s, true); }
};
