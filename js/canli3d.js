/* =====================================================================
   Canlı görünüm: makineye ait gerçek zamanlı 3D pencere (three.js r128, yerel kopya: js/lib/).
   - Kütüphane yalnız pencere ilk açıldığında yüklenir (oyun açılışını yavaşlatmaz).
   - Tam ekran katman <body> altında ayrı durur; kapanınca çizim durur, GPU belleği boşaltılır.
   - Sahne taslaklardan alındı (tools/canli-gorunum-taslak.html: dik işleme, ...-5x-taslak.html: 5 eksen).
   - 1. aşama: 3 eksen, 3+2, 5 eksen. (Köprülü, torna, robot hücresi sonraki aşama.)
   - Ayar: Animasyonlar kapalıysa (ya da telefon "hareketi azalt" diyorsa) tek kare statik görüntü.
   ===================================================================== */

const CANLI = { ac: null, libP: null, stilVar: false };
const CANLI_LIB = ['js/lib/three.min.js', 'js/lib/OrbitControls.js', 'js/lib/RoomEnvironment.js'];

const canliDestek = m => { const d = makineDef(m); return !!(d.torna || d.kopru || d.eksen === 3 || d.eksen === '3+2' || d.eksen === 5); };
const canliAnimAcik = () => (typeof animAyarAcik === 'function' ? animAyarAcik() : true) && !(typeof animHareketAzalt === 'function' && animHareketAzalt());

function canliLibYukle() {
  if (typeof THREE !== 'undefined' && THREE.OrbitControls && THREE.RoomEnvironment) return Promise.resolve();
  if (CANLI.libP) return CANLI.libP;
  const v = (typeof OYUN_SURUM !== 'undefined') ? '?v=' + OYUN_SURUM.no : '';
  const yukle = src => new Promise((ok, hata) => {
    const s = document.createElement('script'); s.src = src + v; s.onload = ok; s.onerror = () => hata(new Error(src));
    document.head.appendChild(s);
  });
  CANLI.libP = CANLI_LIB.reduce((p, src) => p.then(() => yukle(src)), Promise.resolve()).catch(e => { CANLI.libP = null; throw e; });
  return CANLI.libP;
}

const CANLI_STIL = `
#canli{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;background:#0b0e12;color:#e9eef3;overscroll-behavior:contain;touch-action:none}
#canli *{box-sizing:border-box;min-width:0}
#canli .cv-top{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 12px 10px 16px;background:#141a21;border-bottom:1px solid #232c36}
#canli .cv-top h1{font-size:16px;margin:0;font-weight:650;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#canli .cv-andon{width:12px;height:12px;border-radius:50%;flex:none;background:#59626d}
#canli .cv-st{font-size:13px;font-weight:600;white-space:nowrap;max-width:42%;overflow:hidden;text-overflow:ellipsis}
#canli .cv-x{flex:none;width:40px;height:40px;border-radius:10px;border:1px solid #33404d;background:#212a34;color:#e9eef3;font-size:22px;line-height:1}
#canli .cv-view{flex:1;position:relative;min-height:0}
#canli canvas{display:block;width:100%;height:100%;touch-action:none}
#canli .cv-load{position:absolute;inset:0;display:grid;place-items:center;color:#8c98a6;text-align:center;padding:20px;font-size:14px}
#canli .cv-info{background:#141a21;border-top:1px solid #232c36;padding:10px 16px calc(12px + env(safe-area-inset-bottom));touch-action:pan-x}
#canli .cv-job{font-weight:650;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#canli .cv-job small{font-weight:400;color:#8c98a6;font-size:13px}
#canli .cv-row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-top:8px}
#canli .cv-k{font-size:11px;color:#8c98a6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#canli .cv-v{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#canli .cv-bar{height:6px;background:#26303b;border-radius:3px;margin-top:9px;overflow:hidden}
#canli .cv-bar i{display:block;height:100%;width:0;background:#ffb020}
#canli .cv-btns{display:flex;gap:8px;margin-top:10px;overflow-x:auto;padding-bottom:2px}
#canli .cv-btns button{flex:none;background:#212a34;color:#e9eef3;border:1px solid #33404d;border-radius:8px;min-height:38px;padding:0 12px;font:inherit;font-size:13px}
@media(max-width:480px){#canli .cv-row{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;

// ---- Veri: oyundaki gerçek durumdan sahne verisi ----
function canliMarkaModel(ad) {
  const t = String(ad).split(' ');
  let i = t.findIndex(x => /\d/.test(x));
  if (i < 0) return { marka: t[0], model: t.slice(1).join(' ') };
  if (i === 0) i = 1;
  if (i > 1 && /^[A-Z]{2,5}$/.test(t[i - 1])) i--;
  return { marka: t.slice(0, i).join(' '), model: t.slice(i).join(' ') };
}
function canliVeri(m) {
  const d = makineDef(m), du = makineDurum(m), o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  const p = (typeof aktifOperator === 'function' && aktifOperator(m)) || personelBul(m.operatorId);
  const an = andonSinif(m, du);
  const hesap = (m.arizaTur === 'uc') ? 'uc' : (m.arizaTur === 'ariza') ? 'ariza' : du.k === 'calisiyor' ? 'ok' : du.k === 'bos' ? 'bos' : 'bekle';
  const mm = canliMarkaModel(d.ad);
  const yas = Math.max(0, 2026 + S.gun / 360 - (m.yil || 2026));
  const kir = Math.max(0, Math.min(0.8, (bakimKalan(m) < 0 ? 0.3 : 0) + Math.min(0.4, yas / 60) + (m.arizaTur ? 0.05 : 0)));
  return {
    id: m.id, ad: m.ad, marka: mm.marka, model: mm.model, eksen: d.eksen, durum: hesap, durAd: du.ad, andon: an,
    parca: o ? o.parca : '', musteri: o ? (o.musteri || '') : '', adet: o ? o.adet : 0, iyi: o ? o.iyi : 0, mal: o ? o.malzeme : 'aluminyum', jid: o ? o.id : 0,
    ucOm: Math.round(m.ucOmru), op: p ? p.ad : '', kir, saat: S.saat, kopru: !!d.kopru, torna: d.torna || 0, robot: !!m.robot, robotMod: !!m.robot && typeof robotModu === 'function' && robotModu(m),
    ucDeg: m.durSaat > 0 && m.durSebep === 'Uç değişiyor' && !m.arizaTur    // operatör/sorumlu ucu değiştiriyor: magazin döner
  };
}

// ---- Açma / kapama ----
function canliAc(id) {
  if (CANLI.ac) return;
  const m = makineBul(id);
  if (!m || !canliDestek(m)) return;
  if (!CANLI.stilVar) { const st = document.createElement('style'); st.textContent = CANLI_STIL; document.head.appendChild(st); CANLI.stilVar = true; }
  const kok = document.createElement('div');
  kok.id = 'canli'; kok.setAttribute('role', 'dialog'); kok.setAttribute('aria-label', 'Canlı görünüm');
  kok.innerHTML = '<div class="cv-top"><i class="cv-andon"></i><h1></h1><span class="cv-st"></span><button class="cv-x" aria-label="Kapat">×</button></div>' +
    '<div class="cv-view"><canvas></canvas><div class="cv-load">3D sahne yükleniyor…</div></div>' +
    '<div class="cv-info"><div class="cv-job"></div>' +
    '<div class="cv-row"><div><div class="cv-k">Adet</div><div class="cv-v" data-f="adet">—</div></div><div><div class="cv-k">Bu parça</div><div class="cv-v" data-f="yuz">—</div></div><div><div class="cv-k">İşlem</div><div class="cv-v" data-f="isl">—</div></div><div><div class="cv-k">Uç ömrü</div><div class="cv-v" data-f="uc">—</div></div><div><div class="cv-k">Operatör</div><div class="cv-v" data-f="op">—</div></div></div>' +
    '<div class="cv-bar"><i></i></div>' +
    '<div class="cv-btns"><button data-b="kap">Kapı camı</button><button data-b="yak">Takım</button><button data-b="ust">Üstten</button><button data-b="hiz">Hız: 1x</button><button data-b="su">Bor yağı: açık</button><button data-b="kal">Kalite: yüksek</button></div></div>';
  document.body.appendChild(kok);
  const ot = { kok, id, kapali: false, sahne: null };
  CANLI.ac = ot;
  kok.querySelector('.cv-x').onclick = canliKapat;
  ot.tus = e => { if (e.key === 'Escape') canliKapat(); };
  document.addEventListener('keydown', ot.tus);
  const yuk = kok.querySelector('.cv-load');
  canliLibYukle().then(() => {
    if (ot.kapali) return;
    yuk.remove();
    { const d = makineDef(makineBul(ot.id) || m); ot.sahne = (d.kopru || d.torna) ? canliSahneB(ot, d.kopru ? 'kopru' : 'torna') : canliSahneKur(ot); }
  }).catch(() => { if (!ot.kapali) yuk.textContent = '3D kütüphanesi yüklenemedi (bağlantıyı kontrol edip yeniden dene).'; });
}
function canliKapat() {
  const ot = CANLI.ac;
  if (!ot) return;
  ot.kapali = true;
  document.removeEventListener('keydown', ot.tus);
  try { if (ot.sahne) ot.sahne.yokEt(); } catch (e) { /* kapanışta hata penceresi açmaz */ }
  ot.sahne = null;
  ot.kok.remove();
  CANLI.ac = null;
}
const CANLI_EYLEM = { canli: () => { if (UI.secili) canliAc(UI.secili); }, canlikapat: () => canliKapat() };

// ---- Dik işleme parça şablonu ve takım yolu (3 eksen ve köprülü ortak) ----
const canliHash = n => { let h = (n | 0) * 2654435761 >>> 0; h ^= h >>> 15; return h >>> 0; };
const canliRastg = tohum => { let a = tohum >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
function canliSablonDik(ad, rg) {
  const n = String(ad).toLocaleLowerCase('tr');
  const sec = /flan|kapak|di[sş]li|bur[cç]|tabla/.test(n) ? 'flans' : /kal[ıi]p|insert/.test(n) ? 'kalip' : /manifold|blok|g[öo]vde/.test(n) ? 'manifold' : /plaka|kiri[sş]|braket/.test(n) ? 'oluklu' : ['kalip', 'cep', 'flans', 'oluklu', 'delik', 'manifold'][Math.floor(rg() * 6)];
  const r = rg(), r2 = rg(), r3 = rg();
  const sb = { ad: sec, delik: [], rect: null };
  const yk = (ax, az, rc) => (x, z) => { const qx = Math.abs(x) - ax + rc, qz = Math.abs(z) - az + rc; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rc < 0; };
  if (sec === 'kalip' || sec === 'cep') {
    const ax = 0.6 + 0.18 * r, az = 0.32 + 0.12 * r2, rc = 0.07 + 0.06 * r3, ir = 0.13 + 0.06 * rg(), is = 1.15 + 0.3 * rg(), ada = sec === 'kalip';
    const pk = yk(ax, az, rc); sb.rect = { ax, az, rc }; sb.mask = (x, z) => pk(x, z) && (!ada || Math.hypot(x / is, z) > ir); sb.ada = ada ? { ir, is } : null;
    sb.delik = sec === 'cep' ? [[-ax - 0.08, 0], [ax + 0.08, 0]].filter(p => Math.abs(p[0]) < 0.86) : [];
  } else if (sec === 'flans') {
    const ra = 0.14 + 0.04 * r, rb = 0.3 + 0.06 * r2, nb = 4 + Math.floor(r3 * 3), rbc = 0.44;
    sb.mask = (x, z) => { const q = Math.hypot(x, z); return q > ra && q < rb; }; sb.halka = [ra, rb];
    sb.delik = [[0, 0]]; for (let i = 0; i < nb; i++) { const a = i / nb * Math.PI * 2 + 0.3; sb.delik.push([Math.cos(a) * rbc, Math.sin(a) * rbc]); }
  } else if (sec === 'oluklu') {
    const ns = 3 + Math.floor(r * 3), w = 0.065 + 0.03 * r2, L = 0.22 + 0.12 * r3, xs = []; for (let i = 0; i < ns; i++) xs.push((i - (ns - 1) / 2) * (1.5 / ns));
    sb.mask = (x, z) => xs.some(xi => Math.hypot(x - xi, Math.max(0, Math.abs(z) - L)) < w); sb.delik = xs.map(xi => [xi, L + w + 0.1 > 0.5 ? 0.46 : L + w + 0.1]).filter(p => Math.abs(p[1]) < 0.5);
  } else if (sec === 'manifold') {
    const w = 0.07 + 0.03 * r, lx = 0.55 + 0.15 * r2, lz = 0.3 + 0.1 * r3;
    sb.mask = (x, z) => (Math.abs(z) < w && Math.abs(x) < lx) || (Math.abs(x) < w && Math.abs(z) < lz);
    sb.delik = [[-lx - 0.12, 0], [lx + 0.12, 0], [0, lz + 0.1], [0, -lz - 0.1]];
  } else {
    const ax = 0.32 + 0.1 * r, az = 0.16 + 0.05 * r2, pk = yk(ax, az, 0.05); sb.mask = (x, z) => pk(x, z); sb.rect = { ax, az, rc: 0.05 };
    const cols = 3 + Math.floor(r3 * 2); for (let i = 0; i < cols; i++) for (const zz of [-0.39, 0.39]) sb.delik.push([(i - (cols - 1) / 2) * (1.5 / cols), zz]);
  }
  return sb;
}
function canliYolDik(sb, P2, TRk, TRf, BH, SAFE) {
  // Kaba: katmanlı zikzak (maskeye göre parçalı)
  const bh = BH * 0.56;
  const hat = (tool, ph, tr, d, stepZ, xyYon) => {
    let dir = 1, son = null;
    for (let z = -0.5; z <= 0.5 + 1e-6; z += stepZ) {
      const segs = []; let a = null;
      for (let x = -0.88; x <= 0.88 + 1e-6; x += 0.015) { const ic = sb.mask(x, z); if (ic && a === null) a = x; if ((!ic || x > 0.87) && a !== null) { segs.push([a, ic ? x : x - 0.015]); a = null; } }
      if (!segs.length) continue;
      if (dir < 0) { segs.reverse(); segs.forEach(s => s.reverse()); }
      for (const s of segs) {
        if (son && Math.abs(son.z - z) < stepZ * 1.6 && Math.abs(son.x - s[0]) < 0.12) { P2(s[0], z, d, 0, ph, tool); }
        else { if (son) P2(son.x, son.z, SAFE, 1, ph, tool); P2(s[0], z, SAFE, 1, ph, tool); P2(s[0], z, d, 0, ph, tool); }
        P2(s[1], z, d, 0, ph, tool); son = { x: s[1], z };
      }
      dir *= -1;
    }
    if (son) P2(son.x, son.z, SAFE, 1, ph, tool);
  };
  const L = 5;
  for (let l = 1; l <= L; l++) hat('kaba', 'Kaba', TRk, bh * l / L, TRk * 1.25);
  // Finiş: dikdörtgen cepte kontur, diğerlerinde ince tarama
  if (sb.rect) {
    const { ax, az, rc } = sb.rect, ox = ax - TRf, oz = az - TRf, orr = Math.max(0.01, rc - TRf), pts = [];
    [[ox - orr, oz - orr, 0], [-(ox - orr), oz - orr, Math.PI / 2], [-(ox - orr), -(oz - orr), Math.PI], [ox - orr, -(oz - orr), Math.PI * 1.5]].forEach(([cx, cz, a0]) => { for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * Math.PI / 2; pts.push([cx + Math.cos(a) * orr, cz + Math.sin(a) * orr]); } });
    pts.push(pts[0]); P2(pts[0][0], pts[0][1], SAFE, 1, 'Finiş', 'fin'); pts.forEach(p => P2(p[0], p[1], bh, 0, 'Finiş', 'fin')); P2(pts[0][0], pts[0][1], SAFE, 1, 'Finiş', 'fin');
    if (sb.ada) { const r = sb.ada.ir + TRf, is = sb.ada.is; P2(is * r, 0, SAFE, 1, 'Finiş', 'fin'); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; P2(Math.cos(a) * r * is, Math.sin(a) * r, bh, 0, 'Finiş', 'fin'); } P2(is * r, 0, SAFE, 1, 'Finiş', 'fin'); }
  } else hat('fin', 'Finiş', TRf, bh, TRf * 2.4);
  // Delik, kılavuz, pah (delik noktaları varsa)
  if (sb.delik.length) {
        sb.delik.forEach(p => { P2(p[0], p[1], SAFE, 1, 'Delik', 'delik'); P2(p[0], p[1], BH, 0, 'Delik', 'delik'); P2(p[0], p[1], SAFE, 1, 'Delik', 'delik'); });
    sb.delik.forEach(p => { P2(p[0], p[1], SAFE, 1, 'Kılavuz', 'kilavuz'); P2(p[0], p[1], BH * 0.7, 0, 'Kılavuz', 'kilavuz'); P2(p[0], p[1], SAFE, 1, 'Kılavuz', 'kilavuz'); });
    sb.delik.forEach(p => { P2(p[0], p[1], SAFE, 1, 'Pah', 'pah'); P2(p[0], p[1], 0.05, 0, 'Pah', 'pah'); P2(p[0], p[1], SAFE, 1, 'Pah', 'pah'); });
      }
  P2(0, 0, -0.4, 1, 'Bitti', 'kaba');
}


// ---- Sahne ----
function canliSahneKur(ot) {
  const T = THREE, kok = ot.kok, view = kok.querySelector('.cv-view'), cv = kok.querySelector('canvas');
  const $f = f => kok.querySelector('[data-f="' + f + '"]');
  const m0 = makineBul(ot.id);
  if (!m0) { canliKapat(); return null; }
  let V = canliVeri(m0);
  const bes = V.eksen === 5, ikiBir = V.eksen === '3+2';       // bes: eşzamanlı 5 eksen; ikiBir: 3+2 (tabla açıya gider, sabitlenir)
  const animli = canliAnimAcik();
  const sayac = { geo: [], mat: [], tex: [] };

  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); }
  catch (e) { kok.querySelector('.cv-view').insertAdjacentHTML('beforeend', '<div class="cv-load">Bu cihazda 3D görünüm açılamadı.</div>'); return { yokEt() {} }; }
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.82;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const S3 = new T.Scene(); S3.background = new T.Color(0x0b0e12); S3.fog = new T.Fog(0x0b0e12, 16, 34);
  let pmrem = null, envTex = null;
  if (T.RoomEnvironment) { pmrem = new T.PMREMGenerator(R); envTex = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture; S3.environment = envTex; }
  const cam = new T.PerspectiveCamera(42, 1, 0.05, 80);
  const ctl = new T.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.minDistance = 1.6; ctl.maxDistance = V.robot ? 26 : 15; ctl.maxPolarAngle = Math.PI * 0.55; ctl.enablePan = false;
  const views = bes || ikiBir
    ? { kap: [[0.9, 4.3, 8.6], [0, 3.0, 0]], yak: [[1.0, 3.3, 1.9], [0, 2.45, 0]], ust: [[0.3, 4.6, 1.9], [0, 2.3, 0]] }
    : { kap: [[0.9, 4.3, 8.6], [0, 3.2, 0]], yak: [[0.9, 3.4, 2.1], [0, 2.85, 0]], ust: [[0.3, 5.0, 2.3], [0, 2.75, 0.2]] };
  if (V.robot) { views.kap = [[2.0, 4.4, 9.2], [1.6, 3.0, 0.5]]; views.rob = [[8.8, 5.2, 13.6], [4.6, 2.4, 2.8]]; }
  const portrait = () => view.clientHeight > view.clientWidth;
  let camGoal = null;
  const vpos = n => { const v = views[n]; if (n === 'kap' && portrait()) return [[v[0][0] * 1.3, v[0][1] + 0.4, v[0][2] * 1.45], v[1]]; return v; };

  // ışıklar (gün saatine göre ayarlanır)
  const hemi = new T.HemisphereLight(0xd6e6ff, 0x1a1d22, 0.22); S3.add(hemi);
  const sun = new T.DirectionalLight(0xfff2e0, 0.45); sun.position.set(6, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -4 }); sun.shadow.bias = -0.0005; S3.add(sun);
  const spot = new T.SpotLight(0xffffff, 1.6, 9, 0.75, 0.5, 1.2); spot.position.set(0.3, 6.2, 1.0); spot.target.position.set(0, 2.6, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0008; S3.add(spot, spot.target);

  // malzemeler
  const M = (c, mt, r, o = {}) => { const x = new T.MeshStandardMaterial(Object.assign({ color: c, metalness: mt, roughness: r }, o)); return x; };
  const paint = M(0xb8bdc2, 0.15, 0.45), paint2 = M(0x8f969d, 0.2, 0.5), blue = M(0x1d4f91, 0.25, 0.38), dark = M(0x1f2328, 0.4, 0.55),
    rubber = M(0x111316, 0, 0.8), steel = M(0xc4cad1, 1, 0.22), steelD = M(0x8a929b, 1, 0.35),
    glass = new T.MeshStandardMaterial({ color: 0xa9cbe8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.13, depthWrite: false }),
    led = new T.MeshBasicMaterial({ color: 0xffffff }), hide = new T.MeshBasicMaterial({ visible: false });
  const boyaMat = [[paint, 0xb8bdc2], [paint2, 0x8f969d], [blue, 0x1d4f91]];
  const add = (g, mt, x, y, z, p = S3, sh = true) => { const o = new T.Mesh(g, mt); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sh; p.add(o); return o; };
  const box = (w, h, d, mt, x, y, z, p, sh) => add(new T.BoxGeometry(w, h, d), mt, x, y, z, p, sh);
  const cyl = (rt, rb, h, mt, x, y, z, p, seg = 24, sh) => add(new T.CylinderGeometry(rt, rb, h, seg), mt, x, y, z, p, sh);
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return { t, g, c }; };

  // ---- atölye: zemin, duvar, arka plandaki makineler, tavan lambaları ----
  const flT = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#4b5157'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = 'rgba(' + (Math.random() < .5 ? 255 : 0) + ',' + (Math.random() < .5 ? 255 : 0) + ',255,' + (Math.random() * .03) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
    g.fillStyle = '#e0b020'; g.fillRect(0, h * 0.86, w, 14);
  });
  flT.t.wrapS = flT.t.wrapT = T.RepeatWrapping; flT.t.repeat.set(6, 6);
  const fl = add(new T.PlaneGeometry(48, 48), M(0xffffff, 0.05, 0.55, { map: flT.t }), 0, 0, 0); fl.rotation.x = -Math.PI / 2; fl.castShadow = false;
  const wall = add(new T.PlaneGeometry(48, 14), M(0x2a2f35, 0, 0.9), 0, 7, -9); wall.castShadow = false;
  const pencere = new T.MeshBasicMaterial({ color: 0x5d7a96 });
  for (let i = -3; i <= 3; i++) box(2.6, 1.4, 0.05, pencere, i * 4.5, 9.2, -8.95, S3, false);
  for (const x of [-8, 8]) {
    const g = new T.Group(); g.position.set(x, 0, -3.5); S3.add(g);
    box(5, 1.6, 3.6, paint2, 0, 0.8, 0, g); box(5, 4.4, 0.1, paint2, 0, 4, 1.8, g); box(5.1, 0.15, 3.7, paint2, 0, 6.2, 0, g); box(0.1, 4.4, 3.6, paint2, 2.5, 4, 0, g); box(0.1, 4.4, 3.6, paint2, -2.5, 4, 0, g);
    cyl(0.1, 0.1, 0.2, new T.MeshBasicMaterial({ color: x < 0 ? 0x3ddc84 : 0xffb020 }), 2.1, 7.2, -1.2, g, 12, false);
  }
  for (const x of [-6, 0, 6]) { cyl(0.5, 0.7, 0.3, dark, x, 11.2, 1, S3, 20, false); cyl(0.62, 0.62, 0.02, new T.MeshBasicMaterial({ color: 0xfff4dc }), x, 11.04, 1, S3, 20, false); }

  // ---- MAKİNE gövdesi ----
  box(5.8, 1.5, 4.2, paint, 0, 0.75, 0); box(5.4, 0.12, 3.8, dark, 0, 1.56, 0); box(5.8, 0.25, 0.1, blue, 0, 1.1, 2.11);
  box(2.4, 5.0, 1.5, paint, 0, 4.05, -2.0); box(2.6, 0.3, 1.7, blue, 0, 6.7, -2.0);
  for (const x of [-0.55, 0.55]) box(0.12, 3.4, 0.08, steel, x, 4.3, -1.22);
  // takım magazini (şemsiye tipi)
  const atc = new T.Group(); atc.position.set(-1.95, 5.15, -1.0); S3.add(atc);
  cyl(0.75, 0.75, 0.12, paint2, 0, 0, 0, atc, 40); cyl(0.2, 0.2, 0.3, dark, 0, 0.15, 0, atc, 16);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62; cyl(0.07, 0.045, 0.18, steelD, x, -0.15, z, atc, 12); cyl(0.025, 0.025, 0.16, M([0xd4a64a, 0x9aa3ad, 0x444b52][i % 3], 1, 0.3), x, -0.32, z, atc, 8); }
  // kabin
  for (const x of [-2.95, 2.95]) box(0.1, 4.6, 4.3, paint, x, 4.15, 0);
  box(6.0, 0.12, 4.3, paint, 0, 6.5, 0); box(6.0, 4.6, 0.1, paint2, 0, 4.15, -2.8, S3, false);
  box(1.4, 4.6, 0.12, paint, -2.3, 4.15, 2.12); box(1.4, 4.6, 0.12, paint, 2.3, 4.15, 2.12);
  // kapı başlığı: gerçek marka ve model
  const brand = canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#1d4f91'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textBaseline = 'middle';
    const mk = V.marka.toLocaleUpperCase('tr'); let fs = 54; g.font = 'bold ' + fs + 'px system-ui,sans-serif';
    while (g.measureText(mk).width > w - 200 && fs > 24) { fs -= 4; g.font = 'bold ' + fs + 'px system-ui,sans-serif'; }
    g.fillText(mk, 24, h / 2 + 2); g.font = '26px system-ui,sans-serif'; g.fillStyle = '#bcd3ee'; g.textAlign = 'right'; g.fillText(V.model, w - 20, h / 2 + 2);
  });
  box(6.0, 0.5, 0.14, new T.MeshStandardMaterial({ map: brand.t, metalness: 0.2, roughness: 0.4 }), 0, 6.18, 2.13);
  // sürgülü kapılar (camlı)
  const kapilar = [];
  for (const s of [-1, 1]) {
    const g = new T.Group(); g.position.set(s * 0.8, 4.0, 2.16 + (s > 0 ? 0.06 : 0)); S3.add(g); kapilar.push({ g, s, z0: g.position.z });
    box(1.65, 3.6, 0.04, glass, 0, 0, 0, g, false).castShadow = false;
    for (const [w, h, x, y] of [[1.75, 0.12, 0, 1.8], [1.75, 0.12, 0, -1.8], [0.12, 3.7, -0.82, 0], [0.12, 3.7, 0.82, 0]]) box(w, h, 0.07, blue, x, y, 0, g);
    box(0.06, 0.6, 0.08, steel, s * -0.65, 0, 0.06, g);
  }
  box(4.6, 0.04, 0.12, led, 0, 6.42, 1.4, S3, false);
  // kontrol paneli (canlı ekran)
  const pg = new T.Group(); pg.position.set(3.55, 4.2, 1.5); pg.rotation.y = -0.5; S3.add(pg);
  box(1.1, 1.8, 0.3, dark, 0, 0, 0, pg);
  const scr = canvasTex(512, 384, () => {});
  box(0.9, 0.68, 0.02, new T.MeshBasicMaterial({ map: scr.t }), 0, 0.4, 0.16, pg, false);
  for (let i = 0; i < 12; i++) box(0.12, 0.08, 0.03, M(i === 10 ? 0xd03030 : 0x3a4048, 0.2, 0.5), -0.33 + (i % 6) * 0.13, -0.25 - Math.floor(i / 6) * 0.14, 0.16, pg);
  cyl(0.09, 0.09, 0.06, M(0xd03030, 0.1, 0.5), 0.3, -0.65, 0.17, pg, 20).rotation.x = Math.PI / 2;
  cyl(0.06, 0.06, 0.5, dark, 0, -1.1, 0, pg, 12);
  // andon
  cyl(0.03, 0.03, 0.6, steel, 2.5, 6.9, -1.7, S3, 8);
  const lampM = c => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.05, roughness: 0.3, transparent: true, opacity: 0.92 });
  const Lr = lampM(0xff3b30), Ly = lampM(0xffb020), Lg = lampM(0x3ddc84);
  [[Lr, 7.78], [Ly, 7.54], [Lg, 7.3]].forEach(([mm, y]) => cyl(0.13, 0.13, 0.22, mm, 2.5, y, -1.7, S3, 20, false));
  cyl(0.13, 0.13, 0.05, dark, 2.5, 7.92, -1.7, S3, 20, false);
  // firma logosu (kapı başlığının üstünde, asılı tabela)
  const tab0 = new T.Group(); tab0.position.set(0, 7.15, 1.7); S3.add(tab0);
  const logoT = canvasTex(512, 96, () => {});
  const logoCiz = (img) => {
    const g = logoT.g, w = 512, h = 96, renk = firmaRenk();
    g.fillStyle = '#12161b'; g.fillRect(0, 0, w, h); g.strokeStyle = renk; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
    let tx = 24; if (img) { g.drawImage(img, 18, 14, 68, 68); tx = 100; }
    g.fillStyle = renk; g.textBaseline = 'middle'; let ad = firmaAdi(), fs = 44; g.font = 'bold ' + fs + 'px system-ui,sans-serif';
    while (g.measureText(ad).width > w - tx - 16 && fs > 18) { fs -= 2; g.font = 'bold ' + fs + 'px system-ui,sans-serif'; }
    g.fillText(ad, tx, h / 2 + 2); logoT.t.needsUpdate = true;
  };
  logoCiz(null);
  try {
    const lg = FIRMA_LOGOLAR[firmaLogoId()] || FIRMA_LOGOLAR.freze;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="' + firmaRenk() + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + lg[1] + '</svg>';
    const img = new Image(); img.onload = () => { if (!ot.kapali) logoCiz(img); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } catch (e) { /* logo çizilemezse yalnız ad yazılı kalır */ }
  box(3.4, 0.55, 0.06, new T.MeshStandardMaterial({ map: logoT.t, roughness: 0.5, metalness: 0.1 }), 0, 0, 0, tab0, false);
  for (const x of [-1.5, 1.5]) cyl(0.015, 0.015, 0.55, steel, x, 0.5, -0.1, tab0, 6, false);

  // ---- eksenler ----
  let saddle, tab, bel = [], cradle, ctab, tabYuz;       // dik: saddle/tab ; 5x: cradle/ctab
  let partG, topG, P, H, VX, VZ, topMesh, sideMesh;
  const pm = { side: M(0xd3d8de, 1, 0.3), top: M(0xdfe3e8, 1, 0.26) };
  // dik işleme blok ölçüleri
  const BW = 1.8, BD = 1.04, BH = 0.5, base = 0.62, NX = 150, NZ = 88, cw = BW / (NX - 1), cd = BD / (NZ - 1);
  // 5 eksen ham parça ölçüleri
  const PR = 0.6, PH = 0.3, pBase = 0.22, NR = 64, NS = 200, dr = PR / (NR - 1), da = Math.PI * 2 / NS;
  const pivotY = 2.55;
  if (!bes && !ikiBir) {
    saddle = new T.Group(); saddle.position.y = 1.62; S3.add(saddle);
    box(2.8, 0.35, 2.0, paint2, 0, 0.17, 0, saddle);
    for (const z of [-0.6, 0.6]) box(5.2, 0.06, 0.12, steel, 0, 0.03, z, S3).position.y = 1.65;
    tab = new T.Group(); tab.position.y = 0.35; saddle.add(tab);
    box(4.6, 0.32, 2.0, steelD, 0, 0.16, 0, tab);
    for (let i = -2; i <= 2; i++) box(4.6, 0.03, 0.1, dark, 0, 0.32, i * 0.38, tab, false);
    for (const s of [-1, 1]) bel.push([box(2.6, 0.18, 1, rubber, 0, 1.8, 0, S3), s]);
    box(2.0, 0.3, 1.5, blue, 0, 0.47, 0, tab); box(2.0, 0.48, 0.22, steel, 0, 0.86, -0.64, tab); box(2.0, 0.48, 0.22, steel, 0, 0.86, 0.64, tab);
    box(0.4, 0.12, 0.5, steel, 0, 0.5, 1.0, tab); cyl(0.035, 0.035, 0.7, steel, 0, 0.5, 1.4, tab, 8).rotation.x = Math.PI / 2;
    tabYuz = tab;
    // işlenen blok: kenarlar + yükseklik haritası yüzeyi
    partG = new T.Group(); tab.add(partG);
    sideMesh = add(new T.BoxGeometry(BW, BH, BD), [pm.side, pm.side, hide, pm.side, pm.side, pm.side], 0, base + BH / 2, 0, partG);
    topG = new T.PlaneGeometry(BW, BD, NX - 1, NZ - 1); topG.rotateX(-Math.PI / 2);
    P = topG.attributes.position; VX = new Float32Array(P.count); VZ = new Float32Array(P.count); H = new Float32Array(P.count).fill(BH);
    for (let k = 0; k < P.count; k++) { VX[k] = P.getX(k); VZ[k] = P.getZ(k); P.setY(k, base + BH); }
    topG.computeVertexNormals();
    topMesh = add(topG, pm.top, 0, 0, 0, partG);
  } else {
    for (const s of [-1, 1]) { box(0.5, 1.1, 1.5, blue, s * 1.45, 2.15, 0); box(0.5, 0.25, 1.6, paint2, s * 1.45, 1.68, 0); cyl(0.24, 0.24, 0.2, steelD, s * 1.25, pivotY, 0).rotation.z = Math.PI / 2; }
    cradle = new T.Group(); cradle.position.y = pivotY; S3.add(cradle);
    box(2.2, 0.22, 1.35, paint2, 0, -0.6, 0, cradle);
    for (const s of [-1, 1]) { box(0.22, 0.75, 1.2, paint2, s * 1.0, -0.28, 0, cradle); cyl(0.2, 0.2, 0.18, steel, s * 1.12, 0, 0, cradle, 24).rotation.z = Math.PI / 2; }
    ctab = new T.Group(); ctab.position.y = -0.49; cradle.add(ctab);
    cyl(0.66, 0.66, 0.12, steelD, 0, 0.06, 0, ctab, 64);
    for (let i = 0; i < 4; i++) { const b = box(1.25, 0.012, 0.05, dark, 0, 0.125, 0, ctab, false); b.rotation.y = i * Math.PI / 4; }
    cyl(0.3, 0.3, 0.1, blue, 0, 0.17, 0, ctab, 40);
    tabYuz = ctab;
    partG = new T.Group(); ctab.add(partG);
    sideMesh = add(new T.CylinderGeometry(PR, PR, PH, 96, 1, true), pm.side, 0, pBase + PH / 2, 0, partG);
    const pos = new Float32Array(NR * NS * 3), idx = []; VX = new Float32Array(NR * NS); VZ = new Float32Array(NR * NS); H = new Float32Array(NR * NS).fill(PH);
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const k = i * NS + j, r = PR * i / (NR - 1), a = j / NS * Math.PI * 2; VX[k] = Math.cos(a) * r; VZ[k] = Math.sin(a) * r; pos[k * 3] = VX[k]; pos[k * 3 + 1] = pBase + PH; pos[k * 3 + 2] = VZ[k]; }
    for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = (i + 1) * NS + j, c = (i + 1) * NS + (j + 1) % NS, d = i * NS + (j + 1) % NS; idx.push(a, c, b, a, d, c); }
    topG = new T.BufferGeometry(); topG.setAttribute('position', new T.BufferAttribute(pos, 3)); topG.setIndex(idx); topG.computeVertexNormals();
    P = topG.attributes.position;
    topMesh = add(topG, pm.top, 0, 0, 0, partG);
  }
  let dirty = false, nfk = 0;
  const topH = bes || ikiBir ? PH : BH, baseH = bes || ikiBir ? pBase : base;
  function resetBlock() { H.fill(topH); for (let k = 0; k < P.count; k++) P.setY(k, baseH + topH); P.needsUpdate = true; topG.computeVertexNormals(); }

  // kesme: yükseklik haritasında kalan malzemeyi indirir (maske: parçanın hangi bölgesi işlenebilir)
  let maske = () => false;
  const herYer = () => true;
  const maskOp = p => (p.ph === 'Delik' || p.ph === 'Pah' || p.ph === 'Kılavuz') ? herYer : (sablon ? sablon.mask : herYer);
  function cutDik(x, z, depth, tr) {
    const top = BH - depth; let any = false;
    const i0 = Math.max(0, Math.floor((x - tr + BW / 2) / cw)), i1 = Math.min(NX - 1, Math.ceil((x + tr + BW / 2) / cw));
    const j0 = Math.max(0, Math.floor((z - tr + BD / 2) / cd)), j1 = Math.min(NZ - 1, Math.ceil((z + tr + BD / 2) / cd));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * NX + i; if (H[k] <= top + 1e-4) continue;
      if ((VX[k] - x) ** 2 + (VZ[k] - z) ** 2 <= tr * tr && maske(VX[k], VZ[k])) { H[k] = top; P.setY(k, base + top); any = true; }
    }
    if (any) dirty = true; return any;
  }
  function cutBes(x, z, depth, tr) {
    const top = PH - depth; let any = false; const rt = Math.hypot(x, z), th = Math.atan2(z, x);
    const i0 = Math.max(0, Math.floor((rt - tr) / dr)), i1 = Math.min(NR - 1, Math.ceil((rt + tr) / dr));
    const span = rt > tr * 2 ? Math.ceil((tr / rt) / da) + 1 : NS / 2, jc = Math.round((th < 0 ? th + Math.PI * 2 : th) / da);
    for (let i = i0; i <= i1; i++) for (let q = -span; q <= span; q++) {
      const j = ((jc + q) % NS + NS) % NS, k = i * NS + j; if (H[k] <= top + 1e-4) continue;
      if ((VX[k] - x) ** 2 + (VZ[k] - z) ** 2 <= tr * tr && maske(VX[k], VZ[k])) { H[k] = top; P.setY(k, pBase + top); any = true; }
    }
    if (any) dirty = true; return any;
  }
  const cut = bes || ikiBir ? cutBes : cutDik;

  // ---- iş mili kafası ve takımlar ----
  const head = new T.Group(); S3.add(head);
  if (bes || ikiBir) { box(1.2, 1.5, 1.6, paint, 0, 0.85, -0.45, head); box(1.26, 0.2, 1.66, blue, 0, 1.5, -0.45, head); cyl(0.24, 0.24, 0.25, dark, 0, 0, 0, head, 32); cyl(0.22, 0.2, 0.08, steel, 0, -0.16, 0, head, 32); }
  else { box(1.3, 1.5, 1.7, paint, 0, 0.85, -0.45, head); box(1.36, 0.2, 1.76, blue, 0, 1.5, -0.45, head); cyl(0.26, 0.26, 0.25, dark, 0, 0, 0, head, 32); cyl(0.24, 0.22, 0.08, steel, 0, -0.16, 0, head, 32); }
  const spin = new T.Group(); spin.position.y = -0.2; head.add(spin);
  if (bes || ikiBir) { cyl(0.15, 0.09, 0.34, steelD, 0, -0.17, 0, spin, 28); cyl(0.1, 0.1, 0.06, steel, 0, -0.37, 0, spin, 24); cyl(0.07, 0.05, 0.12, steel, 0, -0.46, 0, spin, 20); }
  else { cyl(0.17, 0.1, 0.34, steelD, 0, -0.17, 0, spin, 28); cyl(0.11, 0.11, 0.06, steel, 0, -0.37, 0, spin, 24); cyl(0.08, 0.06, 0.12, steel, 0, -0.46, 0, spin, 20); }
  const toolG = new T.Group(); toolG.position.y = -0.52; spin.add(toolG);
  const carb = M(0x9ea6ae, 1, 0.18), gold = M(bes || ikiBir ? 0x8fb7d8 : 0xd2a443, 1, 0.25), dril = M(0xb9c0c8, 1, 0.2), tapM = M(0x3a3f45, 1, 0.3), chM = M(0xd8d2b0, 1, 0.25);
  // her takım tipi: {g: grup, L: uç mesafesi (toolG'den aşağı), r: kesme yarıçapı}
  const takimlar = {};
  function takimYap(ad, r, L, mat, tur) {
    const g = new T.Group(); g.visible = false; toolG.add(g);
    cyl(Math.min(r, 0.06), Math.min(r, 0.06), 0.22, carb, 0, -0.11, 0, g, 20);
    if (tur === 'ball') {
      cyl(r * 0.98, r * 0.98, L - r - 0.22, mat, 0, -0.22 - (L - r - 0.22) / 2, 0, g, 20); add(new T.SphereGeometry(r * 0.98, 16, 10), mat, 0, -(L - r), 0, g);
      for (let f = 0; f < 2; f++) for (let s = 0; s < 5; s++) { const b = box(0.008, 0.07, r * 2.02, dark, 0, -0.26 - s * 0.055, 0, g, false); b.rotation.y = f * Math.PI / 2 + s * 0.45; b.rotation.z = 0.3; }
    } else if (tur === 'chamfer') {
      cyl(r * 0.25, r, L - 0.22, mat, 0, -0.22 - (L - 0.22) / 2, 0, g, 20);
    } else {
      cyl(r * 0.98, r * 0.98, L - 0.22, mat, 0, -0.22 - (L - 0.22) / 2, 0, g, 20);
      const nf = tur === 'end' ? 4 : 2;
      for (let f = 0; f < nf; f++) for (let s = 0; s < 6; s++) { const b = box(0.012, 0.07, r * 2.02, dark, 0, -0.25 - s * 0.058, 0, g, false); b.rotation.y = f * Math.PI / nf + s * 0.35; b.rotation.z = 0.25; }
    }
    takimlar[ad] = { g, L, r, ad };
  }
  if (bes || ikiBir) { takimYap('kaba', 0.035, 0.52 + 0.035, gold, 'ball'); takimYap('fin', 0.035, 0.52 + 0.035, gold, 'ball'); takimYap('delik', 0.05, 0.5, dril, 'drill'); takimYap('pah', 0.07, 0.42, chM, 'chamfer'); }
  else { takimYap('kaba', 0.06, 0.58, gold, 'end'); takimYap('fin', 0.045, 0.54, M(0x8fb7d8, 1, 0.22), 'end'); takimYap('delik', 0.03, 0.5, dril, 'drill'); takimYap('kilavuz', 0.035, 0.48, tapM, 'tap'); takimYap('pah', 0.05, 0.44, chM, 'chamfer'); }
  let tk = takimlar.kaba; tk.g.visible = true;
  const nozzles = [];
  for (const s of [-1, 1]) {
    const n = new T.Group(); n.position.set(s * (bes || ikiBir ? 0.28 : 0.3), -0.12, bes || ikiBir ? 0.16 : 0.18); n.rotation.z = s * 0.55; n.rotation.x = -0.25; head.add(n);
    for (let i = 0; i < 6; i++) cyl(0.028, 0.028, 0.07, M(0x2f7fd0, 0.1, 0.5), 0, -i * 0.065, 0, n, 10);
    cyl(0.015, 0.022, 0.06, steel, 0, -0.42, 0, n, 10); nozzles.push(n);
  }

  // ---- parçacıklar ----
  const CP = 420, cg = new T.BufferGeometry(), cp = new Float32Array(CP * 3), cvv = new Float32Array(CP * 3), cl = new Float32Array(CP);
  cg.setAttribute('position', new T.BufferAttribute(cp, 3));
  const coolM = new T.PointsMaterial({ color: 0x9ad8ff, size: 0.03, transparent: true, opacity: 0.65, depthWrite: false });
  const cool = new T.Points(cg, coolM); cool.frustumCulled = false; S3.add(cool);
  const chipGeo = {
    uzun: [0, 1, 2].map(i => new T.TorusGeometry(0.028 + i * 0.008, 0.006, 3, 10, Math.PI * (1.2 + i * 0.4))),
    kisa: [0, 1, 2].map(i => new T.TorusGeometry(0.016 + i * 0.004, 0.005, 3, 8, Math.PI * (0.5 + i * 0.25))),
    toz: [0, 1, 2].map(i => new T.TetrahedronGeometry(0.01 + i * 0.003))
  };
  const chipMat = M(0xe6e9ec, 1, 0.25), chipMat2 = M(0xd9b36a, 1, 0.3);
  const chips = []; let chipTur = 'uzun';
  for (let i = 0; i < 180; i++) { const mm = new T.Mesh(chipGeo.uzun[i % 3], i % 5 ? chipMat : chipMat2); mm.visible = false; mm.castShadow = true; S3.add(mm); chips.push({ m: mm, v: new T.Vector3(), w: new T.Vector3(), life: 0, rest: false }); }
  const sparks = [], spM = new T.MeshBasicMaterial({ color: 0xffc861 }), spG = new T.SphereGeometry(0.015, 5, 5);
  for (let i = 0; i < 50; i++) { const mm = new T.Mesh(spG, spM); mm.visible = false; S3.add(mm); sparks.push({ m: mm, v: new T.Vector3(), life: 0 }); }
  const brokenBit = add(new T.CylinderGeometry(0.04, 0.04, 0.22, 12), gold, 0, 0, 0); brokenBit.visible = false; const bbv = new T.Vector3();

  // ---- operatör figürü (olaylar için) ----
  const kisi = new T.Group(); kisi.position.set(2.6, 0, 3.7); S3.add(kisi);
  const yelek = M(0xffa31a, 0, 0.7), pantolon = M(0x2b3a52, 0, 0.8), ten = M(0xd9a47c, 0, 0.8);
  cyl(0.11, 0.1, 0.8, pantolon, -0.12, 0.4, 0, kisi, 10); cyl(0.11, 0.1, 0.8, pantolon, 0.12, 0.4, 0, kisi, 10);
  box(0.5, 0.65, 0.26, yelek, 0, 1.12, 0, kisi); add(new T.SphereGeometry(0.15, 14, 10), ten, 0, 1.62, 0, kisi);
  const kolSol = new T.Group(); kolSol.position.set(-0.32, 1.38, 0); kisi.add(kolSol); box(0.11, 0.6, 0.11, yelek, 0, -0.28, 0, kolSol);
  const kolSag = new T.Group(); kolSag.position.set(0.32, 1.38, 0); kisi.add(kolSag); box(0.11, 0.6, 0.11, yelek, 0, -0.28, 0, kolSag);
  const kumpas = box(0.05, 0.2, 0.03, steel, 0, -0.62, 0.05, kolSag, false);
  const hortum = box(0.04, 0.04, 0.5, M(0x2f7fd0, 0.1, 0.5), 0, -0.55, 0.28, kolSol, false); hortum.visible = false;
  kumpas.visible = false; kisi.visible = !!V.op;
  const yeniParca = box(0.26, 0.1, 0.26, pm.side, 0, 0, 0, kolSag, false); yeniParca.position.set(0, -0.66, 0.1); yeniParca.visible = false;

  const rob = V.robot ? canliRobot({ T, S3, M, add, box, cyl, mat: { paint2, blue, steel, dark }, taban: [4.9, 3.4], mak: bes || ikiBir ? [0, 2.8, 0] : [0, 3.2, 0.2], gir: [1.2, 3.7, 3.3], pal: [8.0, 0.95, 3.6], parcaMat: pm.side }) : null;

  // ---- toz / kir (yaş ve bakım) ----
  const boyaKir = new T.Color(0x4a3f33), tmpC = new T.Color();
  function kirUygula(k) {
    boyaMat.forEach(([mt, c0]) => { mt.color.set(c0); mt.color.lerp(boyaKir, k * 0.55); mt.roughness = Math.min(0.9, 0.45 + k * 0.45); });
    glass.opacity = 0.13 + k * 0.25; glass.color.set(0xa9cbe8).lerp(tmpC.set(0x6b5a40), k * 0.7);
  }

  // ---- malzeme görünümü ----
  const MALZ = {
    aluminyum: { yan: [0xd3d8de, 1, 0.3], ust: [0xdfe3e8, 1, 0.26], talas: [0xe6e9ec, 0xd9c9a0], tur: 'uzun', kivilcim: 0, soguk: true },
    celik: { yan: [0x55595f, 0.9, 0.42], ust: [0x8f959c, 1, 0.3], talas: [0x7d8794, 0x3c4d70], tur: 'kisa', kivilcim: 0.5, soguk: true },
    paslanmaz: { yan: [0xa9b0b8, 1, 0.24], ust: [0xc4cad1, 1, 0.2], talas: [0xc9ced4, 0xaab2bc], tur: 'kisa', kivilcim: 0.22, soguk: true },
    pirinc: { yan: [0xc89a3a, 1, 0.3], ust: [0xe6c25e, 1, 0.24], talas: [0xe0b95a, 0xb88a2e], tur: 'kisa', kivilcim: 0, soguk: true },
    dokum: { yan: [0x44474c, 0.45, 0.86], ust: [0x6c7076, 0.6, 0.55], talas: [0x3d4045, 0x55585d], tur: 'toz', kivilcim: 0, soguk: false }
  };
  let mz = MALZ.aluminyum, coolOn = true;
  function malzemeUygula(ad) {
    mz = MALZ[ad] || MALZ.aluminyum;
    pm.side.color.set(mz.yan[0]); pm.side.metalness = mz.yan[1]; pm.side.roughness = mz.yan[2];
    pm.top.color.set(mz.ust[0]); pm.top.metalness = mz.ust[1]; pm.top.roughness = mz.ust[2];
    chipMat.color.set(mz.talas[0]); chipMat2.color.set(mz.talas[1]); chipTur = mz.tur;
    chips.forEach((c, i) => { c.m.geometry = chipGeo[mz.tur][i % 3]; });
    yeniParca.material = pm.side;
  }

  // ---- iş şablonları (iş numarasından tohumlanır) ----
  const hash = n => { let h = (n | 0) * 2654435761 >>> 0; h ^= h >>> 15; return h >>> 0; };
  const rastg = tohum => { let a = tohum >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const SAFE = bes || ikiBir ? -0.14 : -0.12;
  let path = [], pathLen = 1, parcaBilgi = {};
  const P2 = (x, z, y, r, ph, t, su) => path.push({ x, z, y, r, ph, t, su: su || 0 });
  const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

  const sablonDik = canliSablonDik;
  const yolDik = sb => canliYolDik(sb, P2, takimlar.kaba.r, takimlar.fin.r, BH, SAFE);

  // 5 eksen: kanal (çark) ya da halka şablonu
  function sablonBes(ad, rg) {
    const n = String(ad).toLocaleLowerCase('tr');
    const halka = /implant|havac|optik|g[öo]vde|b[ağ]lant/.test(n) ? true : (/kanat|rotor|t[üu]rbin|pompa|[çc]ark/.test(n) ? false : rg() < 0.4);
    const sb = { ad: halka ? 'halka' : 'carki', NB: 5 + Math.floor(rg() * 4), K: 1.3 + rg() * 0.8, R0: 0.14 + rg() * 0.05, R1: 0.54 + rg() * 0.04, nr: 2 + Math.floor(rg() * 2), halka };
    sb.wch = r => 0.045 + 0.05 * (r - sb.R0) / (sb.R1 - sb.R0);
    if (halka) {
      sb.rr = []; const span = sb.R1 - sb.R0; for (let i = 0; i < sb.nr; i++) sb.rr.push(sb.R0 + span * (i + 0.5) / sb.nr);
      sb.hw = Math.min(0.055, span / sb.nr * 0.34);
      sb.mask = (x, z) => { const r = Math.hypot(x, z); return sb.rr.some(q => Math.abs(r - q) < sb.hw) || r < 0.045; };
    } else {
      sb.mask = (x, z) => { const r = Math.hypot(x, z); if (r < 0.045) return true; if (r < sb.R0 || r > sb.R1) return false; const th = Math.atan2(z, x); for (let i = 0; i < sb.NB; i++) if (Math.abs(wrap(th - (i * Math.PI * 2 / sb.NB + sb.K * (r - sb.R0)))) * r < sb.wch(r)) return true; return false; };
    }
    return sb;
  }
  function yolBes(sb) {
    const TR = takimlar.kaba.r, depths = [0.05, 0.1, 0.15, 0.19], setups = ikiBir ? 3 : 1;
    for (let su = 0; su < setups; su++) {
      depths.forEach((d, li) => {
        const ph = li < depths.length - 1 ? 'Kaba' : 'Finiş', tool = ph === 'Kaba' ? 'kaba' : 'fin', offs = ph === 'Finiş' ? [-0.85, 0.85] : [-0.6, 0, 0.6];
        if (sb.halka) {
          sb.rr.forEach((rr, ri) => { if (ikiBir && ri % setups !== su && setups > 1 && sb.rr.length > 1) return; for (const of of offs) {
            const rad = rr + of * Math.max(0, sb.hw - TR * 0.95), pts = [];
            for (let s = 0; s <= 48; s++) { const a = s / 48 * Math.PI * 2; pts.push([Math.cos(a) * rad, Math.sin(a) * rad]); }
            P2(pts[0][0], pts[0][1], SAFE, 1, ph, tool, su); pts.forEach(p => P2(p[0], p[1], d, 0, ph, tool, su)); P2(pts[48][0], pts[48][1], SAFE, 1, ph, tool, su);
          } });
        } else {
          for (let i = 0; i < sb.NB; i++) { if (ikiBir && Math.floor(i * setups / sb.NB) !== su) continue;
            for (const of of offs) {
              const pts = [];
              for (let s = 0; s <= 20; s++) { const r = sb.R0 + 0.012 + (sb.R1 - sb.R0 - 0.024) * s / 20, th = i * Math.PI * 2 / sb.NB + sb.K * (r - sb.R0) + of * Math.max(0, sb.wch(r) - TR * 0.95) / r; pts.push([Math.cos(th) * r, Math.sin(th) * r]); }
              P2(pts[0][0], pts[0][1], SAFE, 1, ph, tool, su); pts.forEach(p => P2(p[0], p[1], d, 0, ph, tool, su)); P2(pts[20][0], pts[20][1], SAFE, 1, ph, tool, su);
            } }
        }
      });
    }
    // merkez delik + pah
    P2(0, 0, SAFE, 1, 'Delik', 'delik', setups - 1); P2(0, 0, PH, 0, 'Delik', 'delik', setups - 1); P2(0, 0, SAFE, 1, 'Delik', 'delik', setups - 1);
    P2(0, 0, SAFE, 1, 'Pah', 'pah', setups - 1); P2(0, 0, 0.04, 0, 'Pah', 'pah', setups - 1); P2(0, 0, SAFE, 1, 'Pah', 'pah', setups - 1);
    P2(0.3, 0, -0.4, 1, 'Bitti', 'kaba', setups - 1);
  }
  // 3+2 kurulumları: sabit tabla açıları
  let ikiAcilar = [];
  function ikiAcilariHesapla(sb) {
    ikiAcilar = [0, 1, 2].map(su => {
      let aort;
      if (sb.halka) aort = su * 2.1; else { const g0 = Math.floor(su * sb.NB / 3), g1 = Math.max(g0, Math.ceil((su + 1) * sb.NB / 3) - 1); aort = ((g0 + g1) / 2) * Math.PI * 2 / sb.NB + sb.K * 0.2; }
      return { A: [-0.45, -0.28, -0.55][su], C: aort - Math.PI / 2 };
    });
  }

  // ---- durum ----
  let ucSpinT = 0, seg = 0, speedMul = 1, hq = true, hedef = V.durum, stT = 0, rpm = 0, acc = 0, atcSpin = 0, cC = -Math.PI / 2, aA = 0, tcT = 0, tcHedef = null, curSu = 0, bekler = false;
  const tp = new T.Vector3(bes || ikiBir ? 0.3 : 0, -0.4, 0), o = new T.Vector3(), o2 = new T.Vector3(), tipW = new T.Vector3(), tmp = new T.Vector3(), lp = new T.Vector3();
  let sablon = null, parcaAd = null, jidSon = -1, malSon = '', cevrim = 0;
  const kapAc = { v: 0, hedef: 0 };
  const olay = { ad: null, t: 0, sure: 0, sonra: 18 + Math.random() * 10, yurT: 0 };

  function parcaKur() {
    const rg = rastg(hash(V.jid * 7 + 13));
    malzemeUygula(V.mal);
    path = [];
    sablon = bes || ikiBir ? sablonBes(V.parca, rg) : sablonDik(V.parca, rg);
    maske = sablon.mask;
    if (bes || ikiBir) { yolBes(sablon); if (ikiBir) ikiAcilariHesapla(sablon); } else yolDik(sablon, rg);
    pathLen = path.length; seg = 0; curSu = 0; resetBlock(); tp.set(bes || ikiBir ? 0.3 : 0, -0.4, 0);
    tkSec(path[0].t || 'kaba'); parcaBilgi = { ad: V.parca };
    partG.visible = V.durum !== 'bos' && !!V.parca;
  }
  function tkSec(ad) { if (tk) tk.g.visible = false; tk = takimlar[ad] || takimlar.kaba; tk.g.visible = true; }
  const TIPB = bes || ikiBir ? 0.2 + 0.52 : 0.2 + 0.52;       // iş mili ucu + takım tutucu mesafesi
  const tipOff = () => TIPB + tk.L;

  // ---- durum rengi, gösterge ----
  const ST = { ok: '#3ddc84', bekle: '#ffb020', uc: '#ff3b30', ariza: '#ff3b30', bos: '#8c98a6' };
  const andonEl = kok.querySelector('.cv-andon'), stEl = kok.querySelector('.cv-st');
  function andonYaz() {
    const a = V.andon, c = { yesil: '#3ddc84', sari: '#ffb020', kirmizi: '#ff3b30', gri: '#59626d' }[a];
    Lg.emissiveIntensity = a === 'yesil' ? 3 : 0.05; Ly.emissiveIntensity = a === 'sari' ? 3 : 0.05; Lr.emissiveIntensity = a === 'kirmizi' ? 3 : 0.05;
    andonEl.style.background = c; andonEl.style.boxShadow = a === 'gri' ? 'none' : '0 0 10px ' + c; stEl.style.color = a === 'gri' ? '#8c98a6' : c; stEl.textContent = V.durAd;
  }
  function kirildi(canli) {
    toolG.visible = false; brokenBit.visible = true;
    if (canli) {
      brokenBit.position.copy(tipW).add(tmp.set(0, 0.15, 0)); brokenBit.rotation.set(0, 0, 0.3); bbv.set(0.6, 1.2, 0.4);
      for (const s of sparks) { s.life = 0.5 + Math.random() * 0.4; s.m.visible = true; s.m.position.copy(tipW); const a = Math.random() * 6.28; s.v.set(Math.cos(a) * 2.6, 1 + Math.random() * 2.4, Math.sin(a) * 2.6); }
    } else { brokenBit.position.set(0.5, 1.64, 0.7); brokenBit.rotation.set(0, 0.6, Math.PI / 2); bbv.set(0, 0, 0); }
  }

  // ---- ekran ----
  let lastScr = 0;
  const gKod = bes || ikiBir ? ['G90 G54.4 P1', 'M06', 'S16000 M03', 'G43.4 H07 (TCPC)', 'M08', 'G00 X0. Y0. Z60. A0. C0.', 'G01 X12.4 Y-3.1 Z-4.2 A-12.5 C134.2 F1800', 'G01 X18.7 Y-6.9 Z-4.6 A-14.1 C141.8', 'G01 X24.9 Y-11.2 Z-5.0 A-15.8 C149.6', 'G01 X31.0 Y-16.0 Z-5.3 A-17.2 C157.1']
    : ['G90 G54 G17', 'M06', 'S12000 M03', 'G43 H05 Z50.', 'M08', 'G00 X-70. Y-38.', 'G01 Z-2.8 F600', 'G01 X70. F2400', 'G01 Y-30.2', 'G01 X-70.'];
  const fold = s => String(s).replace(/[ıİşŞğĞüÜöÖçÇ]/g, c => ({ 'ı': 'i', 'İ': 'I', 'ş': 's', 'Ş': 'S', 'ğ': 'g', 'Ğ': 'G', 'ü': 'u', 'Ü': 'U', 'ö': 'o', 'Ö': 'O', 'ç': 'c', 'Ç': 'C' }[c])).toUpperCase();
  const takimNo = { kaba: 'T01', fin: 'T02', delik: 'T03', kilavuz: 'T04', pah: 'T05' };
  function drawScr() {
    const g = scr.g, w = 512, h = 384, calis = V.durum === 'ok';
    g.fillStyle = '#071019'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d4f91'; g.fillRect(0, 0, w, 40); g.fillStyle = '#fff'; g.font = 'bold 20px monospace';
    g.fillText(('O' + (1000 + V.jid % 9000) + ' ' + fold(V.parca || 'BOS')).slice(0, 30), 12, 27);
    g.font = '18px monospace'; const ln = Math.floor(acc * 3) % gKod.length;
    for (let i = 0; i < 5; i++) { let l = gKod[(ln + i) % gKod.length]; if (l === 'M06') l = (takimNo[path[seg] && path[seg].t] || 'T01') + ' M06'; g.fillStyle = i === 0 ? '#ffd166' : '#7fb3d5'; g.fillText((i === 0 ? '> ' : '  ') + 'N' + (100 + ((ln + i) % gKod.length) * 10) + ' ' + l, 8, 70 + i * 24); }
    g.fillStyle = '#0f2233'; g.fillRect(0, 196, w, 188); g.font = 'bold 22px monospace'; g.fillStyle = '#3ddc84';
    const ax = [['X', tp.x * 100], ['Y', tp.z * 100], ['Z', -Math.max(tp.y, 0) * 10]];
    if (bes || ikiBir) { ax.push(['A', aA * 180 / Math.PI], ['C', ((cC * 180 / Math.PI) % 360 + 360) % 360]); }
    ax.forEach(([n, v], i) => g.fillText(n + ' ' + v.toFixed(3).padStart(9), 16, 228 + i * 32));
    g.fillStyle = '#e9eef3'; g.font = '20px monospace';
    g.fillText('S ' + Math.round((bes || ikiBir ? 16000 : 12000) * rpm), 300, 228); g.fillText('F ' + (path[seg] && path[seg].r ? 'RAPID' : (bes || ikiBir ? 1800 : 2400) * speedMul), 300, 260); g.fillText('PARCA ' + V.iyi + '/' + V.adet, 300, 292);
    g.fillStyle = V.durum === 'ok' ? '#3ddc84' : V.durum === 'bos' ? '#8c98a6' : V.durum === 'bekle' ? '#ffb020' : '#ff3b30';
    g.fillText(calis ? 'CYCLE' : V.durum === 'bos' ? 'READY' : V.durum === 'bekle' ? 'HOLD' : 'ALARM', 300, 356); scr.t.needsUpdate = true;
  }

  // ---- parçacık üreticiler ----
  function spawnChip() {
    const c = chips.find(c => c.life <= 0); if (!c) return; c.life = 5 + Math.random() * 3; c.rest = false; c.m.visible = true; c.m.position.copy(tipW);
    const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 1.6; c.v.set(Math.cos(a) * s, 1 + Math.random() * 1.6, Math.sin(a) * s); c.w.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
  }
  function spawnSpark() { const s = sparks.find(s => s.life <= 0); if (!s) return; s.life = 0.25 + Math.random() * 0.3; s.m.visible = true; s.m.position.copy(tipW); const a = Math.random() * 6.28; s.v.set(Math.cos(a) * 1.8, 0.6 + Math.random() * 1.6, Math.sin(a) * 1.8); }
  function spawnCool(i) {
    const n = nozzles[i & 1]; n.updateMatrixWorld(); tmp.set(0, -0.45, 0).applyMatrix4(n.matrixWorld);
    cp[i * 3] = tmp.x; cp[i * 3 + 1] = tmp.y; cp[i * 3 + 2] = tmp.z; const d = tipW.clone().sub(tmp).normalize().multiplyScalar(3 + Math.random());
    cvv[i * 3] = d.x + (Math.random() - .5) * .3; cvv[i * 3 + 1] = d.y; cvv[i * 3 + 2] = d.z + (Math.random() - .5) * .3; cl[i] = 0.15 + Math.random() * 0.5;
  }
  for (let i = 0; i < CP; i++) { cl[i] = Math.random() * 0.6; cp[i * 3 + 1] = -9; }

  // ---- olaylar: ölçüm, parça değişimi, talaş temizliği ----
  const YUR = { x: 2.6, z: 3.7 };
  function olayBaslat(ad) {
    olay.ad = ad; olay.t = 0; olay.sure = ad === 'olcum' ? 5.5 : ad === 'degisim' ? 5 : ad === 'robot' ? 99 : 5.5; kapAc.hedef = ad === 'robot' ? 0 : 1;
    if (ad === 'robot') { rob.basla(); kisi.visible = false; return; }
    kumpas.visible = ad === 'olcum'; hortum.visible = ad === 'talas'; yeniParca.visible = false; kisi.visible = true;
  }
  function olayBit() { olay.ad = null; olay.sonra = 20 + Math.random() * 20; kapAc.hedef = 0; kumpas.visible = false; hortum.visible = false; yeniParca.visible = false; kisi.visible = !!V.op; }

  const infoEls = { adet: $f('adet'), yuz: $f('yuz'), isl: $f('isl'), uc: $f('uc'), op: $f('op'), bar: kok.querySelector('.cv-bar i'), job: kok.querySelector('.cv-job') };
  kok.querySelector('.cv-top h1').textContent = V.ad;
  let sonYaz = '';
  function infoYaz(done, isl) {
    const s = [V.adet, V.iyi, V.ucOm, V.op, V.parca, V.musteri, V.durum, isl, Math.round(done * 100)].join('|');
    if (s === sonYaz) return; sonYaz = s;
    infoEls.adet.textContent = V.adet ? V.iyi + ' / ' + V.adet : '—';
    infoEls.yuz.textContent = V.durum === 'bos' || !V.parca ? '—' : '%' + Math.round(done * 100);
    infoEls.isl.textContent = V.durum === 'bos' ? 'Boş' : V.durum !== 'ok' ? 'Duruş' : isl; infoEls.uc.textContent = '%' + V.ucOm; infoEls.uc.style.color = V.ucOm < 25 ? '#ff6b5e' : '';
    infoEls.op.textContent = V.op || '—'; infoEls.bar.style.width = (V.durum === 'bos' ? 0 : done * 100).toFixed(1) + '%';
    infoEls.job.innerHTML = V.parca ? V.parca + (V.musteri ? ' <small>· ' + V.musteri + '</small>' : '') : 'İş yok <small>· makine boş</small>';
  }

  // ---- gün saatine göre ışık ----
  let isik = -1;
  function isikUygula(h) {
    const gunduz = h >= 8 && h < 17 ? 1 : h >= 6 && h < 8 ? (h - 6) / 2 : h >= 17 && h < 20 ? 1 - (h - 17) / 3 : 0;
    if (Math.abs(gunduz - isik) < 0.01) return; isik = gunduz;
    hemi.intensity = 0.1 + 0.14 * gunduz; sun.intensity = 0.08 + 0.4 * gunduz; R.toneMappingExposure = 0.72 + 0.12 * gunduz; spot.intensity = 1.6 + 0.4 * (1 - gunduz);
    pencere.color.set(0x151b25).lerp(tmpC.set(0x5d7a96), gunduz); S3.background.set(0x040608).lerp(tmpC.set(0x0b0e12), gunduz); S3.fog.color.copy(S3.background);
    if (envTex) { const e = 0.3 + 0.25 * gunduz; S3.traverse(x => { const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(q => { if (q && q.isMeshStandardMaterial) q.envMapIntensity = e; }); }); }
  }

  // ---- ana adım ----
  function adim(dt) {
    acc += dt; stT += dt;
    const calis = V.durum === 'ok';
    kapAc.v += (kapAc.hedef - kapAc.v) * Math.min(1, dt * 4);
    kapilar.forEach(k => { k.g.position.x = k.s * (0.8 + 1.6 * kapAc.v); k.g.position.z = k.s < 0 ? k.z0 - 0.16 * kapAc.v : k.z0; });
    // olay zamanlayıcısı
    if (olay.ad === 'robot') {
      const rr = rob.adim(dt); kapAc.hedef = rr.kapi ? 1 : 0; if (rr.al) partG.visible = false;
      if (rr.koy) { resetBlock(); seg = 0; curSu = 0; tkSec(path[0].t || 'kaba'); partG.visible = V.durum !== 'bos' && !!V.parca; }
      if (rr.bitti) olayBit();
    } else if (olay.ad) {
      olay.t += dt;
      const kapiyaGit = olay.t > 0.5 && olay.t < olay.sure - 0.8;
      const hx = kapiyaGit ? 0.9 : YUR.x, hz = kapiyaGit ? 3.1 : YUR.z;
      kisi.position.x += (hx - kisi.position.x) * Math.min(1, dt * 2); kisi.position.z += (hz - kisi.position.z) * Math.min(1, dt * 2);
      kisi.rotation.y = Math.atan2(-(kisi.position.x - 0.3), -(kisi.position.z - 2.2));
      kolSag.rotation.x = olay.ad === 'olcum' ? -1.2 + Math.sin(acc * 3) * 0.1 : olay.ad === 'degisim' ? -0.9 : -0.4; kolSol.rotation.x = olay.ad === 'talas' ? -1.1 + Math.sin(acc * 5) * 0.3 : -0.2;
      if (olay.ad === 'degisim') { yeniParca.visible = olay.t > 2.2 && olay.t < 3.6; if (olay.t > 2.0 && !olay.degisti) { olay.degisti = true; resetBlock(); seg = 0; curSu = 0; tkSec(path[0].t || 'kaba'); } }
      if (olay.ad === 'talas' && olay.t > 1.5) for (const c of chips) if (c.life > 0.4) c.life = Math.min(c.life, 0.4);
      if (olay.t >= olay.sure) { olay.degisti = false; olayBit(); }
    } else if (calis && olay.sonra > 0) { olay.sonra -= dt; if (olay.sonra <= 0 && V.op && !V.robotMod) olayBaslat(Math.random() < 0.5 ? 'olcum' : 'talas'); else if (olay.sonra <= 0) olay.sonra = 15; }
    else { kisi.position.x += (YUR.x - kisi.position.x) * Math.min(1, dt * 2); kisi.position.z += (YUR.z - kisi.position.z) * Math.min(1, dt * 2); kisi.rotation.y = 0; kolSag.rotation.x *= 0.9; kolSol.rotation.x *= 0.9; }
    const dur = !!olay.ad;
    const sdt = dt * speedMul;
    const ucDeg = tcHedef !== null;
    if (!calis || dur) {
      rpm = Math.max(0, rpm - dt * 1.8); tp.y = Math.max(SAFE - 0.3, tp.y - dt * 1.2);
      if (V.ucDeg && !dur) { atcSpin += dt * 2.5; ucSpinT += dt; }          // otomatik uç değişimi: magazin döner
    } else if (ucDeg) {
      rpm = Math.max(0, rpm - dt * 2); tp.y = Math.max(SAFE - 0.3, tp.y - dt * 1.2); atcSpin += dt * 2.5; tcT += dt;
      if (tcT > 1.3) { tkSec(tcHedef); tcHedef = null; tcT = 0; }
    } else {
      rpm = Math.min(1, rpm + dt * 1.5);
      // 3+2: önce tabla açıya gider, sonra işler
      bekler = false;
      if (ikiBir) {
        const su = path[Math.min(seg, pathLen - 1)].su;
        if (su !== curSu || true) { const a = ikiAcilar[su]; const ea = a.A - aA, ec = wrap(a.C - cC); if (Math.abs(ea) > 0.01 || Math.abs(ec) > 0.01) { bekler = true; tp.y = Math.max(SAFE - 0.3, tp.y - dt * 1.2); } curSu = su; }
      }
      if (rpm > 0.6 && !bekler) {
        let move = sdt; o.copy(tp);
        while (move > 0) {
          const p = path[seg]; maske = maskOp(p);
          if (p.t && tk.ad !== p.t && p.r) { tcHedef = p.t; tcT = 0; break; }
          tmp.set(p.x, p.y, p.z); const d = tmp.distanceTo(tp), sp = bes || ikiBir ? (p.r ? 1.6 : (p.ph === 'Finiş' ? 0.22 : p.ph === 'Delik' || p.ph === 'Pah' || p.ph === 'Kılavuz' ? 0.3 : 0.3)) : (p.r ? 2.2 : (p.ph === 'Finiş' ? 0.32 : p.ph === 'Delik' || p.ph === 'Kılavuz' ? 0.5 : 0.5));
          const can = sp * move;
          if (d <= can) {
            tp.copy(tmp); move -= d / sp; seg++;
            if (seg >= pathLen) { seg = 0; cevrim++; olayBaslat(rob && V.robotMod ? 'robot' : 'degisim'); olay.degisti = false; break; }
            else if (path[seg].t && path[seg].t !== tk.ad && path[seg].r) { tcHedef = path[seg].t; tcT = 0; break; }
          } else { tp.lerp(tmp, can / d); move = 0; }
          if (!p.r && tp.y >= 0) { const n = Math.ceil(o.distanceTo(tp) / (tk.r * 0.35)); for (let s = 1; s <= n; s++) { o2.lerpVectors(o, tp, s / n); if (o2.y >= 0) cut(o2.x, o2.z, o2.y, tk.r); } }
          o.copy(tp);
        }
      }
    }
    // makine pozu
    if (bes || ikiBir) {
      const dl = bes ? 0 : 1;
      if (dl) {
        const a = ikiAcilar[Math.min(2, path[Math.min(seg, pathLen - 1)].su)] || { A: -0.3, C: 0 };
        const ra = 1.6 * dt; aA += Math.max(-ra, Math.min(ra, a.A - aA)); const ec = wrap(a.C - cC); cC += Math.max(-ra * 2, Math.min(ra * 2, ec));
      } else if (calis && !dur && !ucDeg) {
        const th = Math.hypot(tp.x, tp.z) > 0.02 ? Math.atan2(tp.z, tp.x) : cC + Math.PI / 2;
        let tgt = th - Math.PI / 2; tgt = cC + wrap(tgt - cC); const mx = 3.5 * dt * Math.max(1, speedMul); cC += Math.max(-mx, Math.min(mx, tgt - cC));
        aA = -0.22 - 0.16 * Math.sin(acc * 0.45 * Math.min(speedMul, 3));
      }
      cradle.rotation.x = aA; ctab.rotation.y = cC; cradle.updateMatrixWorld(true);
      lp.set(tp.x, pBase + PH - tp.y, tp.z); tipW.copy(ctab.localToWorld(lp));
      head.position.set(tipW.x, tipW.y + tipOff(), tipW.z);
    } else {
      tab.position.x = -tp.x; saddle.position.z = -tp.z;
      bel[0][0].scale.z = Math.max(0.05, 1.6 + saddle.position.z); bel[0][0].position.z = saddle.position.z - 1.0 - bel[0][0].scale.z / 2;
      bel[1][0].scale.z = Math.max(0.05, 1.0 - saddle.position.z); bel[1][0].position.z = saddle.position.z + 1.0 + bel[1][0].scale.z / 2;
      const topY = saddle.position.y + tab.position.y + base + BH;
      head.position.set(0, topY - tp.y + tipOff(), 0); tipW.set(0, topY - Math.max(tp.y, 0), 0);
    }
    spin.rotation.y += dt * (bes || ikiBir ? 80 : 70) * rpm;
    const pp = path[Math.min(seg, pathLen - 1)];
    maske = maskOp(pp);
    const kesiyor = calis && !dur && !ucDeg && !bekler && !pp.r && tp.y >= 0 && maske(tp.x, tp.z) && rpm > 0.6 && partG.visible;
    if (kesiyor) {
      if (Math.random() < 0.5 * Math.min(speedMul, 3)) spawnChip();
      if (mz.kivilcim && Math.random() < mz.kivilcim * Math.min(speedMul, 3)) spawnSpark();
    }
    if (dirty) { P.needsUpdate = true; if ((nfk++ & 3) === 0) topG.computeVertexNormals(); dirty = false; }
    for (const c of chips) {
      if (c.life <= 0) continue; c.life -= dt;
      if (!c.rest) {
        c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt;
        const floorY = Math.abs(c.m.position.x) < 2.9 && Math.abs(c.m.position.z) < 2.0 ? 1.63 : 0.02;
        if (c.m.position.y < floorY) { c.m.position.y = floorY; c.v.multiplyScalar(0.3); c.v.y = -c.v.y * 0.3; if (Math.abs(c.v.y) < 0.3) c.rest = true; }
      }
      if (c.life <= 0) c.m.visible = false;
    }
    for (const s of sparks) { if (s.life <= 0) continue; s.life -= dt; s.v.y -= 7 * dt; s.m.position.addScaledVector(s.v, dt); if (s.life <= 0) s.m.visible = false; }
    if (brokenBit.visible && (bbv.lengthSq() > 0)) { bbv.y -= 9.8 * dt; brokenBit.position.addScaledVector(bbv, dt); brokenBit.rotation.z += dt * 6; if (brokenBit.position.y < 1.64) { brokenBit.position.y = 1.64; bbv.set(0, 0, 0); brokenBit.rotation.z = Math.PI / 2; } }
    cool.visible = coolOn && mz.soguk && calis && !dur && !ucDeg && partG.visible;
    if (cool.visible) {
      const lim = hq ? CP : CP / 3 | 0;
      for (let i = 0; i < CP; i++) {
        cl[i] -= dt; if (cl[i] <= 0) { if (i < lim) spawnCool(i); else { cp[i * 3 + 1] = -9; cl[i] = 1; } }
        cvv[i * 3 + 1] -= 6 * dt; cp[i * 3] += cvv[i * 3] * dt; cp[i * 3 + 1] += cvv[i * 3 + 1] * dt; cp[i * 3 + 2] += cvv[i * 3 + 2] * dt;
        if (cp[i * 3 + 1] < tipW.y - 0.02 && cvv[i * 3 + 1] < 0 && Math.abs(cp[i * 3] - tipW.x) < 0.8) { cvv[i * 3] *= -0.4 + Math.random() * 0.8; cvv[i * 3 + 2] *= -0.4 + Math.random() * 0.8; cvv[i * 3 + 1] = Math.random() * 0.8; }
        if (cp[i * 3 + 1] < 1.6) cl[i] = 0;
      }
      cg.attributes.position.needsUpdate = true;
    }
    atc.rotation.y = atcSpin;
    const done = pathLen > 1 ? seg / pathLen : 0;
    infoYaz(done, (ikiBir ? 'K' + (curSu + 1) + '/3 ' : '') + (pp ? pp.ph : ''));
    if (acc - lastScr > 0.2) { lastScr = acc; drawScr(); }
  }

  // ---- gerçek veriyi sahneye uygula ----
  function uygula() {
    const m = makineBul(ot.id);
    if (!m) { canliKapat(); return; }
    const yeni = canliVeri(m), eski = V; V = yeni;
    if (V.jid !== jidSon || V.mal !== malSon || (V.parca === '' && partG.visible) || (V.parca !== '' && !partG.visible && V.durum !== 'bos')) {
      jidSon = V.jid; malSon = V.mal; parcaKur();
    }
    if (olay.ad !== 'robot') partG.visible = V.durum !== 'bos' && !!V.parca;
    if (V.kir !== kirSon) { kirSon = V.kir; kirUygula(V.kir); }
    if (V.durum !== eski.durum || !hedefIlk) {
      const ilk = !hedefIlk; hedefIlk = true;
      if (V.durum === 'uc') kirildi(!ilk && eski.durum === 'ok');
      else if (eski.durum === 'uc' || ilk) { toolG.visible = true; brokenBit.visible = false; if (!ilk && V.durum === 'ok') { tcHedef = tk.ad; tcT = 0; } }
    }
    kisi.visible = !!V.op && (olay.ad || V.durum === 'ok' || V.durum === 'bekle');
    andonYaz(); isikUygula(V.saat);
    kok.querySelector('.cv-top h1').textContent = V.ad;
  }
  let kirSon = -1, hedefIlk = false;
  uygula();
  if (V.durum === 'uc') { kirildi(false); }

  // ---- kalite / boyut ----
  function kalite() {
    R.setPixelRatio(hq ? Math.min(devicePixelRatio || 1, 2) : 1); R.shadowMap.enabled = hq; sun.castShadow = spot.castShadow = hq;
    S3.traverse(x => { const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(q => { if (q) q.needsUpdate = true; }); }); boyut();
  }
  function boyut() { const w = Math.max(1, view.clientWidth), h = Math.max(1, view.clientHeight); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 55 : 42; cam.updateProjectionMatrix(); if (!animli) ciz(); }
  function ciz() { if (animli) ctl.update(); R.render(S3, cam); }
  const ro = new ResizeObserver(boyut); ro.observe(view);
  { const v = vpos('kap'); cam.position.set(...v[0]); ctl.target.set(...v[1]); }
  kalite();
  isik = -1; isikUygula(V.saat);

  // ---- döngü ----
  let raf = 0, son = performance.now(), fpsT = 0, fpsN = 0, gercekSon = performance.now(), adimMs = 0, bitti = false, dusukSayac = 0;
  function dongu(ts) {
    if (bitti) return;
    const dt = Math.min((ts - son) / 1000, 0.05), gercek = (ts - son) / 1000; son = ts;
    const a0 = performance.now(); adim(dt); adimMs += performance.now() - a0;
    if (camGoal) { cam.position.lerp(tmp.set(...camGoal[0]), Math.min(1, dt * 3)); ctl.target.lerp(new T.Vector3(...camGoal[1]), Math.min(1, dt * 3)); if (cam.position.distanceTo(tmp) < 0.02) camGoal = null; }
    ciz();
    // yavaş telefon: ortalama 24 fps altı birkaç saniye sürerse otomatik düşük kalite
    fpsT += gercek; fpsN++;
    if (fpsT >= 2) { const nn = fpsN, fps = fpsN / fpsT; fpsT = 0; fpsN = 0; ot.fps = fps; ot.adimMs = adimMs / Math.max(1, nn); adimMs = 0; if (fps < 24 && hq) { dusukSayac++; if (dusukSayac >= 2) { hq = false; kalBtn.textContent = 'Kalite: düşük'; kalite(); } } else dusukSayac = 0; }
    raf = requestAnimationFrame(dongu);
  }
  function statikHazirla() {
    // animasyon kapalı: işlemi kesmenin ortasına kadar sessizce ilerlet, tek kare çiz
    if (V.durum === 'ok') { for (let i = 0; i < 4000 && seg / pathLen < 0.38; i++) adim(0.05); for (const c of chips) { c.life = 0; c.m.visible = false; } olay.ad = null; kapAc.hedef = 0; kapAc.v = 0; }
    else for (let i = 0; i < 60; i++) adim(0.05);
    rpm = 0; drawScr(); ciz();
  }
  const kalBtn = kok.querySelector('[data-b="kal"]');
  const poll = setInterval(() => { try { const kd = V.durum; uygula(); if (!animli) { if (kd !== V.durum || V.jid !== jidSon) statikHazirla(); else ciz(); } } catch (e) { /* tek hatada pencere kapanmaz */ } }, 600);
  if (animli) raf = requestAnimationFrame(dongu); else { ctl.enableDamping = false; ctl.update(); olay.sonra = 1e9; statikHazirla(); ctl.addEventListener('change', () => R.render(S3, cam)); }

  // ---- düğmeler ----
  const bt = n => kok.querySelector('[data-b="' + n + '"]');
  if (rob) { const b = document.createElement('button'); b.dataset.b = 'rob'; b.textContent = 'Robot'; kok.querySelector('.cv-btns').insertBefore(b, bt('hiz')); }
  ['kap', 'yak', 'ust'].concat(rob ? ['rob'] : []).forEach(n => { bt(n).onclick = () => { camGoal = vpos(n); if (!animli) { const v = vpos(n); cam.position.set(...v[0]); ctl.target.set(...v[1]); camGoal = null; ctl.update(); } }; });
  bt('hiz').onclick = () => { speedMul = speedMul === 1 ? 3 : speedMul === 3 ? 8 : 1; bt('hiz').textContent = 'Hız: ' + speedMul + 'x'; };
  bt('su').onclick = () => { coolOn = !coolOn; bt('su').textContent = 'Bor yağı: ' + (coolOn ? 'açık' : 'kapalı'); };
  kalBtn.onclick = () => { hq = !hq; kalBtn.textContent = 'Kalite: ' + (hq ? 'yüksek' : 'düşük'); kalite(); if (!animli) ciz(); };
  if (!animli) { bt('hiz').style.display = 'none'; bt('su').style.display = 'none'; }

  // ---- tam temizlik ----
  function yokEt() {
    bitti = true; cancelAnimationFrame(raf); clearInterval(poll); ro.disconnect(); ctl.dispose();
    const gs = new Set(), ms = new Set(), ts = new Set();
    S3.traverse(x => {
      if (x.geometry) gs.add(x.geometry);
      const arr = Array.isArray(x.material) ? x.material : [x.material];
      arr.forEach(q => { if (q) { ms.add(q); ['map', 'envMap'].forEach(k => { if (q[k]) ts.add(q[k]); }); } });
    });
    gs.forEach(x => x.dispose()); ms.forEach(x => x.dispose()); ts.forEach(x => x.dispose());
    Object.values(chipGeo).forEach(a => a.forEach(x => x.dispose())); spG.dispose();
    [flT.t, scr.t, brand.t, logoT.t].forEach(x => x.dispose());
    if (envTex) envTex.dispose(); if (pmrem) pmrem.dispose();
    S3.clear(); R.dispose(); ot.sonInfo = { geo: R.info.memory.geometries, tex: R.info.memory.textures }; try { R.forceContextLoss(); } catch (e) { /* bağlam zaten yok */ }
    cv.width = cv.height = 1;
  }
  return { yokEt, adim, durum: () => ({ seg, pathLen, V, fps: ot.fps, adimMs: ot.adimMs, info: { calls: R.info.render.calls, tri: R.info.render.triangles, geo: R.info.memory.geometries, tex: R.info.memory.textures }, hq, sablon: sablon && sablon.ad, olay: olay.ad, tk: tk && tk.ad, cevrim }) , test: { adim, uygula, ciz } };
}

// ---- Malzeme görünümü (köprülü ve torna sahnesi için; dik/5 eksen sahnesi kendi tablosunu kullanır) ----
const CANLI_MALZ = {
  aluminyum: { yan: [0xd3d8de, 1, 0.3], ust: [0xdfe3e8, 1, 0.26], talas: [0xe6e9ec, 0xd9c9a0], tur: 'uzun', kivilcim: 0, soguk: true },
  celik: { yan: [0x55595f, 0.9, 0.42], ust: [0x8f959c, 1, 0.3], talas: [0x7d8794, 0x3c4d70], tur: 'kisa', kivilcim: 0.5, soguk: true },
  paslanmaz: { yan: [0xa9b0b8, 1, 0.24], ust: [0xc4cad1, 1, 0.2], talas: [0xc9ced4, 0xaab2bc], tur: 'kisa', kivilcim: 0.22, soguk: true },
  pirinc: { yan: [0xc89a3a, 1, 0.3], ust: [0xe6c25e, 1, 0.24], talas: [0xe0b95a, 0xb88a2e], tur: 'kisa', kivilcim: 0, soguk: true },
  dokum: { yan: [0x44474c, 0.45, 0.86], ust: [0x6c7076, 0.6, 0.55], talas: [0x3d4045, 0x55585d], tur: 'toz', kivilcim: 0, soguk: false }
};

// ---- Robot hücresi: makinenin yanında altı eksenli kol; bitmiş parçayı alır, ham parçayı koyar ----
// c: T, S3, M, add, box, cyl, mat{paint2,blue,steel,dark}, taban [x,z], mak [x,y,z] (parçanın masadaki yeri), gir [x,y,z] (kapı önü), pal [x,y,z] (palet orta noktası), parcaMat
function canliRobot(c) {
  const T = c.T, L1 = 3.4, L2 = 3.4, SH = 1.55;
  const g = new T.Group(); g.position.set(c.taban[0], 0, c.taban[1]); c.S3.add(g);
  c.cyl(0.62, 0.78, 0.9, c.mat.paint2, 0, 0.45, 0, g, 24);
  const yaw = new T.Group(); yaw.position.y = 0.9; g.add(yaw);
  c.box(0.8, 0.6, 0.8, c.mat.blue, 0, 0.3, 0, yaw);
  const sh = new T.Group(); sh.position.y = SH - 0.9; yaw.add(sh);
  c.cyl(0.28, 0.28, 0.5, c.mat.steel, 0, 0, 0, sh, 16).rotation.z = Math.PI / 2;
  c.box(0.36, L1, 0.36, c.mat.paint2, 0, L1 / 2, 0, sh);
  const el = new T.Group(); el.position.y = L1; sh.add(el);
  c.cyl(0.24, 0.24, 0.46, c.mat.steel, 0, 0, 0, el, 16).rotation.z = Math.PI / 2;
  c.box(0.3, L2, 0.3, c.mat.blue, 0, L2 / 2, 0, el);
  const wr = new T.Group(); wr.position.y = L2; el.add(wr);
  c.cyl(0.18, 0.18, 0.3, c.mat.steel, 0, 0, 0, wr, 12).rotation.z = Math.PI / 2;
  c.box(0.34, 0.12, 0.34, c.mat.dark, 0, 0.12, 0, wr);
  c.box(0.07, 0.4, 0.12, c.mat.steel, -0.12, 0.35, 0, wr); c.box(0.07, 0.4, 0.12, c.mat.steel, 0.12, 0.35, 0, wr);
  const tut = c.cyl(0.2, 0.2, 0.22, c.parcaMat, 0, 0.55, 0, wr, 20); tut.visible = false;
  // palet: iki yığın (ham / bitmiş)
  const pg = new T.Group(); pg.position.set(c.pal[0], 0, c.pal[2]); c.S3.add(pg);
  c.box(2.4, 0.15, 1.2, c.mat.dark, 0, c.pal[1] - 0.12, 0, pg); for (const x of [-1, 1]) for (const z of [-0.45, 0.45]) c.box(0.12, c.pal[1] - 0.2, 0.12, c.mat.steel, x, (c.pal[1] - 0.2) / 2, z, pg);
  const yig = [[], []];
  for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const m = c.cyl(0.2, 0.2, 0.2, c.parcaMat, k ? 0.55 : -0.55, c.pal[1] - 0.02 + 0.1 + i * 0.21, 0, pg, 20); m.visible = false; yig[k].push(m); }
  let fin = 1, ham = 5;
  const yigGuncelle = () => { for (let i = 0; i < 6; i++) { yig[0][i].visible = i < ham; yig[1][i].visible = i < fin; } };
  yigGuncelle();
  // ters kinematik (yaw + iki bağlantı): hedef = tutucu ucu
  const cl = (x, a, b) => Math.max(a, Math.min(b, x));
  function koy(tx, ty, tz) {
    const dx = tx - c.taban[0], dz = tz - c.taban[1], h = ty + 0.55 - SH, d = Math.hypot(dx, dz);
    const dist = cl(Math.hypot(d, h), 0.8, L1 + L2 - 0.02), a = Math.atan2(h, d);
    const th = a + Math.acos(cl((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
    const E = Math.acos(cl((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1)), bend = Math.PI - E;
    yaw.rotation.y = Math.atan2(dx, dz); sh.rotation.x = Math.PI / 2 - th; el.rotation.x = bend; wr.rotation.x = Math.PI - ((Math.PI / 2 - th) + bend);
  }
  const up = p => [p[0], p[1] + 0.9, p[2]], mak = c.mak, gir = c.gir, palH = [c.pal[0] + 0.55, c.pal[1] + 0.55, c.pal[2]], palR = [c.pal[0] - 0.55, c.pal[1] + 0.55, c.pal[2]];
  const ev = c.pal, ev0 = [gir[0] + 1.8, 3.9, gir[2] + 0.9];
  // [hedef, süre, olay]
  const ZAMAN = [[gir, 1.4, 'kapac'], [up(mak), 1.1], [mak, 0.6], [mak, 0.5, 'al'], [up(mak), 0.7], [gir, 1.1], [up(palH), 1.5], [palH, 0.5], [palH, 0.4, 'birak'], [up(palR), 1.0], [palR, 0.5], [palR, 0.4, 'ham'], [up(palR), 0.6], [gir, 1.5], [up(mak), 1.0], [mak, 0.6], [mak, 0.5, 'koy'], [up(mak), 0.6], [gir, 0.9, 'kapat'], [ev0, 1.3, 'bitti']];
  let idx = -1, tt = 0, onceki = ev0.slice(), simdi = ev0.slice(), kapi = false;
  koy(...ev0);
  const yum = x => x * x * (3 - 2 * x);
  void ev;
  return {
    basla() { idx = 0; tt = 0; onceki = simdi.slice(); },
    aktif: () => idx >= 0,
    adim(dt) {
      const r = { kapi, al: false, koy: false, bitti: false };
      if (idx < 0) return r;
      const [hedef, sure, olay] = ZAMAN[idx];
      tt += dt; const f = Math.min(1, tt / sure), s = yum(f);
      simdi = [0, 1, 2].map(i => onceki[i] + (hedef[i] - onceki[i]) * s); koy(...simdi);
      if (f >= 1) {
        onceki = hedef.slice();
        if (olay === 'kapac') kapi = true;
        else if (olay === 'kapat') kapi = false;
        else if (olay === 'al') { tut.visible = true; r.al = true; }
        else if (olay === 'birak') { tut.visible = false; fin++; if (fin > 6) { fin = 1; ham = 6; } yigGuncelle(); }
        else if (olay === 'ham') { tut.visible = true; ham = Math.max(0, ham - 1); yigGuncelle(); }
        else if (olay === 'koy') { tut.visible = false; r.koy = true; }
        else if (olay === 'bitti') { r.bitti = true; idx = -1; r.kapi = kapi; return r; }
        idx++; tt = 0;
      }
      r.kapi = kapi; return r;
    },
    kapiAcik: () => kapi
  };
}

// =====================================================================
// 2. aşama sahneleri: köprülü (portal, büyük tabla) ve torna (dönen ayna, taret, yandan görünüm)
// =====================================================================
function canliSahneB(ot, tur) {
  const T = THREE, kok = ot.kok, view = kok.querySelector('.cv-view'), cv = kok.querySelector('canvas');
  const $f = f => kok.querySelector('[data-f="' + f + '"]');
  const m0 = makineBul(ot.id);
  if (!m0) { canliKapat(); return null; }
  let V = canliVeri(m0);
  const kopru = tur === 'kopru', torna = tur === 'torna';
  const animli = canliAnimAcik();
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true }); }
  catch (e) { view.insertAdjacentHTML('beforeend', '<div class="cv-load">Bu cihazda 3D görünüm açılamadı.</div>'); return { yokEt() {} }; }
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.82;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const S3 = new T.Scene(); S3.background = new T.Color(0x0b0e12); S3.fog = new T.Fog(0x0b0e12, kopru ? 24 : 16, kopru ? 50 : 34);
  let pmrem = null, envTex = null;
  if (T.RoomEnvironment) { pmrem = new T.PMREMGenerator(R); envTex = pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture; S3.environment = envTex; }
  const cam = new T.PerspectiveCamera(42, 1, 0.05, 90);
  const ctl = new T.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.minDistance = 1.6; ctl.maxDistance = kopru ? (V.robot ? 36 : 26) : (V.robot ? 28 : 16); ctl.maxPolarAngle = Math.PI * 0.55; ctl.enablePan = false;
  const views = kopru
    ? { kap: [[0.8, 6.4, 16.5], [0, 3.1, 0]], yak: [[2.4, 4.4, 7.4], [0.4, 2.7, 0]], ust: [[0.6, 9.0, 7.2], [0, 2.3, 0.2]] }
    : { kap: [[0.9, 4.3, 9.4], [0, 3.2, 0]], yak: [[1.4, 3.9, 3.8], [0.2, 3.0, 0]], ust: [[0.3, 6.3, 3.6], [0, 2.9, 0]] };
  if (V.robot) { views.kap = kopru ? [[2.5, 6.5, 14.5], [2.0, 3.0, 0.5]] : [[2.0, 4.6, 11.8], [1.2, 3.0, 0.5]]; views.rob = kopru ? [[11.5, 6.4, 17.5], [6.2, 2.4, 3.2]] : [[9.4, 5.2, 13.4], [5.2, 2.4, 2.8]]; }
  const portrait = () => view.clientHeight > view.clientWidth;
  let camGoal = null;
  const vpos = n => { const v = views[n]; if (n === 'kap' && portrait()) return [[v[0][0] * 1.3, v[0][1] + 0.5, v[0][2] * 1.4], v[1]]; return v; };
  const hemi = new T.HemisphereLight(0xd6e6ff, 0x1a1d22, 0.22); S3.add(hemi);
  const sun = new T.DirectionalLight(0xfff2e0, 0.45); sun.position.set(6, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sb = kopru ? 12 : 7; Object.assign(sun.shadow.camera, { left: -sb, right: sb, top: sb + 1, bottom: -5 }); sun.shadow.bias = -0.0005; S3.add(sun);
  const spot = new T.SpotLight(0xffffff, 1.6, kopru ? 16 : 9, kopru ? 1.0 : 0.75, 0.5, 1.2); spot.position.set(0.3, kopru ? 8.5 : 6.2, 1.5); spot.target.position.set(0, 2.6, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0008; S3.add(spot, spot.target);

  const M = (c, mt, r, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, metalness: mt, roughness: r }, o));
  const paint = M(0xb8bdc2, 0.15, 0.45), paint2 = M(0x8f969d, 0.2, 0.5), blue = M(0x1d4f91, 0.25, 0.38), dark = M(0x1f2328, 0.4, 0.55),
    rubber = M(0x111316, 0, 0.8), steel = M(0xc4cad1, 1, 0.22), steelD = M(0x8a929b, 1, 0.35),
    glass = new T.MeshStandardMaterial({ color: 0xa9cbe8, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.13, depthWrite: false }),
    led = new T.MeshBasicMaterial({ color: 0xffffff }), hide = new T.MeshBasicMaterial({ visible: false });
  const boyaMat = [[paint, 0xb8bdc2], [paint2, 0x8f969d], [blue, 0x1d4f91]];
  const add = (g, mt, x, y, z, p = S3, sh = true) => { const o = new T.Mesh(g, mt); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sh; p.add(o); return o; };
  const box = (w, h, d, mt, x, y, z, p, sh) => add(new T.BoxGeometry(w, h, d), mt, x, y, z, p, sh);
  const cyl = (rt, rb, h, mt, x, y, z, p, seg = 24, sh) => add(new T.CylinderGeometry(rt, rb, h, seg), mt, x, y, z, p, sh);
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return { t, g, c }; };

  // ---- atölye ----
  const flT = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#4b5157'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = 'rgba(' + (Math.random() < .5 ? 255 : 0) + ',' + (Math.random() < .5 ? 255 : 0) + ',255,' + (Math.random() * .03) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
    g.fillStyle = '#e0b020'; g.fillRect(0, h * 0.86, w, 14);
  });
  flT.t.wrapS = flT.t.wrapT = T.RepeatWrapping; flT.t.repeat.set(6, 6);
  const fl = add(new T.PlaneGeometry(60, 60), M(0xffffff, 0.05, 0.55, { map: flT.t }), 0, 0, 0); fl.rotation.x = -Math.PI / 2; fl.castShadow = false;
  const wall = add(new T.PlaneGeometry(60, 28), M(0x2a2f35, 0, 0.9), 0, 14, -11); wall.castShadow = false;
  const pencere = new T.MeshBasicMaterial({ color: 0x5d7a96 });
  for (let i = -4; i <= 4; i++) box(2.6, 1.4, 0.05, pencere, i * 4.5, 10.2, -10.95, S3, false);
  const bx = kopru ? 12.5 : 8.5;
  for (const x of [-bx, bx]) {
    const g = new T.Group(); g.position.set(x, 0, -4.5); S3.add(g);
    box(5, 1.6, 3.6, paint2, 0, 0.8, 0, g); box(5, 4.4, 0.1, paint2, 0, 4, 1.8, g); box(5.1, 0.15, 3.7, paint2, 0, 6.2, 0, g); box(0.1, 4.4, 3.6, paint2, 2.5, 4, 0, g); box(0.1, 4.4, 3.6, paint2, -2.5, 4, 0, g);
    cyl(0.1, 0.1, 0.2, new T.MeshBasicMaterial({ color: x < 0 ? 0x3ddc84 : 0xffb020 }), 2.1, 7.2, -1.2, g, 12, false);
  }
  for (const x of [-7, 0, 7]) { cyl(0.5, 0.7, 0.3, dark, x, 12.2, 1, S3, 20, false); cyl(0.62, 0.62, 0.02, new T.MeshBasicMaterial({ color: 0xfff4dc }), x, 12.04, 1, S3, 20, false); }

  // ---- ortak: tabela dokusu, ekran ----
  const brand = canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#1d4f91'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textBaseline = 'middle';
    const mk = V.marka.toLocaleUpperCase('tr'); let fs = 54; g.font = 'bold ' + fs + 'px system-ui,sans-serif';
    while (g.measureText(mk).width > w - 200 && fs > 24) { fs -= 4; g.font = 'bold ' + fs + 'px system-ui,sans-serif'; }
    g.fillText(mk, 24, h / 2 + 2); g.font = '26px system-ui,sans-serif'; g.fillStyle = '#bcd3ee'; g.textAlign = 'right'; g.fillText(V.model, w - 20, h / 2 + 2);
  });
  const brandM = new T.MeshStandardMaterial({ map: brand.t, metalness: 0.2, roughness: 0.4 });
  const scr = canvasTex(512, 384, () => {});
  const lampM = c => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.05, roughness: 0.3, transparent: true, opacity: 0.92 });
  const Lr = lampM(0xff3b30), Ly = lampM(0xffb020), Lg = lampM(0x3ddc84);
  const panelKur = (x, y, z, ry) => {
    const pg = new T.Group(); pg.position.set(x, y, z); pg.rotation.y = ry; S3.add(pg);
    box(1.1, 1.8, 0.3, dark, 0, 0, 0, pg);
    box(0.9, 0.68, 0.02, new T.MeshBasicMaterial({ map: scr.t }), 0, 0.4, 0.16, pg, false);
    for (let i = 0; i < 12; i++) box(0.12, 0.08, 0.03, M(i === 10 ? 0xd03030 : 0x3a4048, 0.2, 0.5), -0.33 + (i % 6) * 0.13, -0.25 - Math.floor(i / 6) * 0.14, 0.16, pg);
    cyl(0.09, 0.09, 0.06, M(0xd03030, 0.1, 0.5), 0.3, -0.65, 0.17, pg, 20).rotation.x = Math.PI / 2;
    cyl(0.06, 0.06, 0.5, dark, 0, -1.1, 0, pg, 12);
  };
  const andonKur = (x, y, z) => {
    cyl(0.03, 0.03, 0.6, steel, x, y, z, S3, 8);
    [[Lr, y + 0.88], [Ly, y + 0.64], [Lg, y + 0.4]].forEach(([mm, yy]) => cyl(0.13, 0.13, 0.22, mm, x, yy, z, S3, 20, false));
    cyl(0.13, 0.13, 0.05, dark, x, y + 1.02, z, S3, 20, false);
  };
  const logoT = canvasTex(512, 96, () => {});
  const logoCiz = img => {
    const g = logoT.g, w = 512, h = 96, renk = firmaRenk();
    g.fillStyle = '#12161b'; g.fillRect(0, 0, w, h); g.strokeStyle = renk; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
    let tx = 24; if (img) { g.drawImage(img, 18, 14, 68, 68); tx = 100; }
    g.fillStyle = renk; g.textBaseline = 'middle'; const ad = firmaAdi(); let fs = 44; g.font = 'bold ' + fs + 'px system-ui,sans-serif';
    while (g.measureText(ad).width > w - tx - 16 && fs > 18) { fs -= 2; g.font = 'bold ' + fs + 'px system-ui,sans-serif'; }
    g.fillText(ad, tx, h / 2 + 2); logoT.t.needsUpdate = true;
  };
  logoCiz(null);
  try {
    const lg = FIRMA_LOGOLAR[firmaLogoId()] || FIRMA_LOGOLAR.freze;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="' + firmaRenk() + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + lg[1] + '</svg>';
    const img = new Image(); img.onload = () => { if (!ot.kapali) logoCiz(img); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } catch (e) { /* yalnız ad kalır */ }
  const tabelaKur = (x, y, z, w) => {
    const g = new T.Group(); g.position.set(x, y, z); S3.add(g);
    box(w, w * 0.16, 0.06, new T.MeshStandardMaterial({ map: logoT.t, roughness: 0.5, metalness: 0.1 }), 0, 0, 0, g, false);
    for (const dx of [-w * 0.44, w * 0.44]) cyl(0.015, 0.015, 0.55, steel, dx, 0.5, -0.1, g, 6, false);
  };

  // ---- makine gövdesi ----
  const SC = 2.2, HS = 1.5;                         // köprülü: parça ölçeği, baş ölçeği
  const kapilar = [];
  let head, spin, toolG, tab, partG, topG, topMesh, sideMesh, P, H, VX, VZ, tabY = 1.0, tabTop = 1.35;
  const BW = 1.8, BD = 1.04, BH = 0.5, base = 0.62, NX = 150, NZ = 88, cw = BW / (NX - 1), cd = BD / (NZ - 1);
  const pm = { side: M(0xd3d8de, 1, 0.3), top: M(0xdfe3e8, 1, 0.26) };
  const carb = M(0x9ea6ae, 1, 0.18), gold = M(0xd2a443, 1, 0.25), dril = M(0xb9c0c8, 1, 0.2), tapM = M(0x3a3f45, 1, 0.3), chM = M(0xd8d2b0, 1, 0.25);
  const takimlar = {}; let tk = null;
  const nozzles = [];
  const AY = 3.0, PRMAX = 0.85;                      // torna: mil ekseni yüksekliği
  // torna durumu
  let turG, disc, kzG, chuckG, partT, quill, capM, tR = null, tPos = null, tNX = 150, tPL = 2, tPR = 0.4;
  const istasyon = { kaba: 0, fin: 1, kanal: 2, dis: 3, frez: 4 };
  const insMat = { kaba: M(0xd2a443, 1, 0.25), fin: M(0x3a73c4, 1, 0.25), kanal: M(0xc0c6cc, 1, 0.2), dis: M(0x3cae6a, 1, 0.25), frez: M(0xb9c0c8, 1, 0.2) };
  let frezG = null, tAci = 0, tAciH = 0;

  if (kopru) {
    // yatak, masa, kolonlar, köprü
    box(9.6, 0.9, 6.4, paint, 0, 0.45, 0); box(9.0, 0.12, 6.0, dark, 0, 0.94, 0);
    for (const z of [-1.2, 1.2]) box(8.8, 0.1, 0.18, steel, 0, 1.0, z);
    box(3.6, 0.5, 0.06, brandM, 0, 0.55, 3.22);
    tab = new T.Group(); tab.position.y = tabY; S3.add(tab);
    box(5.4, 0.35, 3.6, steelD, 0, 0.175, 0);
    for (let i = -3; i <= 3; i++) box(5.4, 0.03, 0.12, dark, 0, 0.35, i * 0.5, tab, false);
    for (const x of [-4.55, 4.55]) { box(1.3, 6.6, 1.8, paint, x, 4.2, -2.2); box(1.5, 0.3, 2.0, blue, x, 7.55, -2.2); }
    box(10.6, 1.1, 1.8, paint, 0, 6.7, -2.2); box(10.8, 0.25, 1.95, blue, 0, 7.35, -2.2);
    for (const y of [6.4, 7.0]) box(9.8, 0.1, 0.12, steel, 0, y, -1.25);
    panelKur(-6.4, 2.9, 2.8, 0.6); andonKur(4.55, 7.8, -2.2); tabelaKur(0, 8.9, -1.3, 5.2);
    // baş: dik işleme başı (HS ölçekli), ram köprüye bağlı
    head = new T.Group(); head.scale.setScalar(HS); S3.add(head);
    box(1.3, 1.5, 1.7, paint, 0, 0.85, -0.45, head); box(1.36, 0.2, 1.76, blue, 0, 1.5, -0.45, head);
    cyl(0.26, 0.26, 0.25, dark, 0, 0, 0, head, 32); cyl(0.24, 0.22, 0.08, steel, 0, -0.16, 0, head, 32);
    spin = new T.Group(); spin.position.y = -0.2; head.add(spin);
    cyl(0.17, 0.1, 0.34, steelD, 0, -0.17, 0, spin, 28); cyl(0.11, 0.11, 0.06, steel, 0, -0.37, 0, spin, 24); cyl(0.08, 0.06, 0.12, steel, 0, -0.46, 0, spin, 20);
    toolG = new T.Group(); toolG.position.y = -0.52; spin.add(toolG);
    var carriage = box(2.0, 1.7, 0.7, blue, 0, 6.4, -1.0);
    var ram = box(1.5, 1, 1.4, paint2, 0, 6.0, -0.55);
    // parça: yükseklik haritalı büyük blok
    partG = new T.Group(); partG.scale.setScalar(SC); partG.position.y = 0.35 - base * SC; tab.add(partG);
    sideMesh = add(new T.BoxGeometry(BW, BH, BD), [pm.side, pm.side, hide, pm.side, pm.side, pm.side], 0, base + BH / 2, 0, partG);
    topG = new T.PlaneGeometry(BW, BD, NX - 1, NZ - 1); topG.rotateX(-Math.PI / 2);
    P = topG.attributes.position; VX = new Float32Array(P.count); VZ = new Float32Array(P.count); H = new Float32Array(P.count).fill(BH);
    for (let k = 0; k < P.count; k++) { VX[k] = P.getX(k); VZ[k] = P.getZ(k); P.setY(k, base + BH); }
    topG.computeVertexNormals(); topMesh = add(topG, pm.top, 0, 0, 0, partG);
    const takimYap = (ad, r, L, mat, tr) => {
      const g = new T.Group(); g.visible = false; toolG.add(g);
      cyl(Math.min(r, 0.06), Math.min(r, 0.06), 0.22, carb, 0, -0.11, 0, g, 20);
      if (tr === 'chamfer') cyl(r * 0.25, r, L - 0.22, mat, 0, -0.22 - (L - 0.22) / 2, 0, g, 20);
      else {
        cyl(r * 0.98, r * 0.98, L - 0.22, mat, 0, -0.22 - (L - 0.22) / 2, 0, g, 20);
        const nf = tr === 'end' ? 4 : 2;
        for (let f = 0; f < nf; f++) for (let s = 0; s < 6; s++) { const b = box(0.012, 0.07, r * 2.02, dark, 0, -0.25 - s * 0.058, 0, g, false); b.rotation.y = f * Math.PI / nf + s * 0.35; b.rotation.z = 0.25; }
      }
      takimlar[ad] = { g, L, r, ad };
    };
    takimYap('kaba', 0.07, 0.62, gold, 'end'); takimYap('fin', 0.05, 0.56, M(0x8fb7d8, 1, 0.22), 'end'); takimYap('delik', 0.04, 0.5, dril, 'drill'); takimYap('kilavuz', 0.045, 0.48, tapM, 'tap'); takimYap('pah', 0.06, 0.44, chM, 'chamfer');
    for (const s of [-1, 1]) {
      const n = new T.Group(); n.position.set(s * 0.3, -0.12, 0.18); n.rotation.z = s * 0.55; n.rotation.x = -0.25; head.add(n);
      for (let i = 0; i < 6; i++) cyl(0.028, 0.028, 0.07, M(0x2f7fd0, 0.1, 0.5), 0, -i * 0.065, 0, n, 10);
      cyl(0.015, 0.022, 0.06, steel, 0, -0.42, 0, n, 10); nozzles.push(n);
    }
  } else {
    // torna: kabin, baş mandrin, taret, çıkıntılı kuyruk
    box(7.6, 1.5, 4.2, paint, 0, 0.75, 0); box(7.2, 0.12, 3.8, dark, 0, 1.56, 0); box(7.6, 0.25, 0.1, blue, 0, 1.1, 2.11);
    for (const x of [-3.7, 3.7]) box(0.1, 4.6, 4.3, paint, x, 4.15, 0);
    box(7.6, 0.12, 4.3, paint, 0, 6.5, 0); box(7.6, 4.6, 0.1, paint2, 0, 4.15, -2.8, S3, false);
    for (const x of [-2.9, 2.9]) box(1.6, 4.6, 0.12, paint, x, 4.15, 2.12);
    box(7.6, 0.5, 0.14, brandM, 0, 6.18, 2.13);
    for (const s of [-1, 1]) {
      const g = new T.Group(); g.position.set(s * 1.05, 4.0, 2.16 + (s > 0 ? 0.06 : 0)); S3.add(g); kapilar.push({ g, s, z0: g.position.z, x0: 1.05 });
      box(2.05, 3.6, 0.04, glass, 0, 0, 0, g, false).castShadow = false;
      for (const [w, h, x, y] of [[2.15, 0.12, 0, 1.8], [2.15, 0.12, 0, -1.8], [0.12, 3.7, -1.02, 0], [0.12, 3.7, 1.02, 0]]) box(w, h, 0.07, blue, x, y, 0, g);
      box(0.06, 0.6, 0.08, steel, s * -0.85, 0, 0.06, g);
    }
    box(5.6, 0.04, 0.12, led, 0, 6.42, 1.4, S3, false);
    panelKur(4.45, 4.2, 1.5, -0.5); andonKur(3.2, 6.9, -1.7); tabelaKur(0, 7.15, 1.7, 3.4);
    // yatak, kızaklar
    box(6.4, 0.5, 2.6, steelD, 0, 1.85, -0.3); for (const z of [-0.8, 0.2]) box(6.0, 0.06, 0.12, steel, 0, 2.13, z);
    box(2.2, 3.0, 2.6, paint, -2.55, 3.1, -0.2); box(2.3, 0.2, 2.7, blue, -2.55, 4.7, -0.2);
    chuckG = new T.Group(); chuckG.position.set(-1.55, AY, 0); S3.add(chuckG);
    cyl(0.9, 0.9, 0.6, steelD, 0, 0, 0, chuckG, 40).rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, jg = new T.Group(); jg.rotation.x = a; chuckG.add(jg); box(0.4, 0.36, 0.28, steel, 0.4, 0.72, 0, jg); box(0.14, 0.34, 0.28, dark, 0.64, 0.5, 0, jg); }
    box(1.0, 2.2, 1.4, paint2, 3.2, 2.7, -0.1);
    quill = cyl(0.12, 0.12, 1, steel, 0, AY, 0, S3, 16); quill.rotation.z = Math.PI / 2;
    // taret: 8 istasyonlu disk, içe-dışa kayan taşıyıcı
    turG = new T.Group(); S3.add(turG);
    disc = new T.Group(); disc.position.z = 0.15; turG.add(disc);
    cyl(0.6, 0.6, 0.6, steelD, 0, 0, 0, disc, 32).rotation.x = Math.PI / 2;
    cyl(0.18, 0.18, 0.7, dark, 0, 0, 0, disc, 12).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const sg = new T.Group(); sg.rotation.z = i * Math.PI / 4; disc.add(sg);
      box(0.2, 0.46, 0.34, i % 2 ? steelD : paint2, 0, -0.78, 0, sg);
      const kind = ['kaba', 'fin', 'kanal', 'dis', 'frez'][i];
      if (kind === 'frez') { frezG = new T.Group(); frezG.position.y = -1.04; sg.add(frezG); cyl(0.08, 0.08, 0.36, insMat.frez, 0, -0.1, 0, frezG, 12); box(0.3, 0.1, 0.3, dark, 0, 0.1, 0, frezG); }
      else if (kind) box(0.1, 0.1, 0.16, insMat[kind], 0.04, -1.0, 0, sg);
      else cyl(0.05, 0.05, 0.46, steel, 0, -1.0, 0, sg, 8);
    }
    box(1.7, 1.2, 1.6, blue, 0, 0.45, -0.85, turG);
    for (const s of [-1, 1]) {
      const n = new T.Group(); n.position.set(s * 0.45, -0.15, 0.55); n.rotation.z = s * -0.25; n.rotation.x = 0.1; turG.add(n);
      for (let i = 0; i < 5; i++) cyl(0.026, 0.026, 0.07, M(0x2f7fd0, 0.1, 0.5), 0, -i * 0.065, 0, n, 10);
      cyl(0.014, 0.02, 0.06, steel, 0, -0.35, 0, n, 10); nozzles.push(n);
    }
    // tutulan parça (yarıçap haritalı döner gövde)
    partG = new T.Group(); partG.position.set(-1.25, AY, 0); S3.add(partG);
    capM = new T.Mesh(new T.CircleGeometry(1, 36), pm.top); capM.castShadow = true; partG.add(capM);
  }

  // ---- parçacıklar ----
  const CP = 420, cg = new T.BufferGeometry(), cp = new Float32Array(CP * 3), cvv = new Float32Array(CP * 3), cl = new Float32Array(CP);
  cg.setAttribute('position', new T.BufferAttribute(cp, 3));
  const cool = new T.Points(cg, new T.PointsMaterial({ color: 0x9ad8ff, size: kopru ? 0.045 : 0.03, transparent: true, opacity: 0.65, depthWrite: false })); cool.frustumCulled = false; S3.add(cool);
  const chipGeo = {
    uzun: [0, 1, 2].map(i => new T.TorusGeometry(0.028 + i * 0.008, 0.006, 3, 10, Math.PI * (1.2 + i * 0.4))),
    kisa: [0, 1, 2].map(i => new T.TorusGeometry(0.016 + i * 0.004, 0.005, 3, 8, Math.PI * (0.5 + i * 0.25))),
    toz: [0, 1, 2].map(i => new T.TetrahedronGeometry(0.01 + i * 0.003)),
    sarmal: [0, 1, 2].map(i => new T.TorusGeometry(0.05 + i * 0.012, 0.01, 4, 14, Math.PI * (3 + i * 0.8)))
  };
  const chipMat = M(0xe6e9ec, 1, 0.25), chipMat2 = M(0xd9b36a, 1, 0.3);
  const chips = [];
  for (let i = 0; i < 160; i++) { const mm = new T.Mesh(chipGeo.uzun[i % 3], i % 5 ? chipMat : chipMat2); mm.visible = false; mm.castShadow = true; S3.add(mm); chips.push({ m: mm, v: new T.Vector3(), w: new T.Vector3(), life: 0, rest: false }); }
  const sparks = [], spM = new T.MeshBasicMaterial({ color: 0xffc861 }), spG = new T.SphereGeometry(0.015, 5, 5);
  for (let i = 0; i < 50; i++) { const mm = new T.Mesh(spG, spM); mm.visible = false; S3.add(mm); sparks.push({ m: mm, v: new T.Vector3(), life: 0 }); }
  const brokenBit = add(new T.BoxGeometry(0.08, 0.08, 0.14), gold, 0, 0, 0); brokenBit.visible = false; const bbv = new T.Vector3();

  // ---- operatör ----
  const kisi = new T.Group(); kisi.position.set(kopru ? -5.0 : 3.8, 0, 4.2); S3.add(kisi);
  const yelek = M(0xffa31a, 0, 0.7), pantolon = M(0x2b3a52, 0, 0.8), ten = M(0xd9a47c, 0, 0.8);
  cyl(0.11, 0.1, 0.8, pantolon, -0.12, 0.4, 0, kisi, 10); cyl(0.11, 0.1, 0.8, pantolon, 0.12, 0.4, 0, kisi, 10);
  box(0.5, 0.65, 0.26, yelek, 0, 1.12, 0, kisi); add(new T.SphereGeometry(0.15, 14, 10), ten, 0, 1.62, 0, kisi);
  const kolSol = new T.Group(); kolSol.position.set(-0.32, 1.38, 0); kisi.add(kolSol); box(0.11, 0.6, 0.11, yelek, 0, -0.28, 0, kolSol);
  const kolSag = new T.Group(); kolSag.position.set(0.32, 1.38, 0); kisi.add(kolSag); box(0.11, 0.6, 0.11, yelek, 0, -0.28, 0, kolSag);
  const kumpas = box(0.05, 0.2, 0.03, steel, 0, -0.62, 0.05, kolSag, false); kumpas.visible = false;
  const hortum = box(0.04, 0.04, 0.5, M(0x2f7fd0, 0.1, 0.5), 0, -0.55, 0.28, kolSol, false); hortum.visible = false;
  kisi.visible = !!V.op;
  const rob = V.robot ? canliRobot({ T, S3, M, add, box, cyl, mat: { paint2, blue, steel, dark }, taban: kopru ? [5.8, 4.2] : [5.6, 3.4], mak: kopru ? [1.2, 2.7, 1.5] : [-0.2, 3.7, 0], gir: kopru ? [3.0, 4.2, 4.0] : [1.2, 3.9, 3.3], pal: kopru ? [9.8, 0.95, 4.6] : [8.8, 0.95, 3.6], parcaMat: pm.side }) : null;

  let kirSon = -1, hedefIlk = false;
  // ---- kir ----
  const boyaKir = new T.Color(0x4a3f33), tmpC = new T.Color();
  function kirUygula(k) {
    boyaMat.forEach(([mt, c0]) => { mt.color.set(c0); mt.color.lerp(boyaKir, k * 0.55); mt.roughness = Math.min(0.9, 0.45 + k * 0.45); });
    glass.opacity = 0.13 + k * 0.25; glass.color.set(0xa9cbe8).lerp(tmpC.set(0x6b5a40), k * 0.7);
  }
  let mz = CANLI_MALZ.aluminyum, coolOn = true;
  function malzemeUygula(ad) {
    mz = CANLI_MALZ[ad] || CANLI_MALZ.aluminyum;
    pm.side.color.set(mz.yan[0]); pm.side.metalness = mz.yan[1]; pm.side.roughness = mz.yan[2];
    pm.top.color.set(mz.ust[0]); pm.top.metalness = mz.ust[1]; pm.top.roughness = mz.ust[2];
    chipMat.color.set(mz.talas[0]); chipMat2.color.set(mz.talas[1]);
    const tur = torna && mz.tur === 'uzun' ? 'sarmal' : mz.tur;
    chips.forEach((c, i) => { c.m.geometry = chipGeo[tur][i % 3]; });
  }

  // ---- torna: yarıçap haritalı parça ----
  function tornaParcaKur(rg, ad) {
    const n = String(ad).toLocaleLowerCase('tr');
    const sec = /flan/.test(n) ? 'flans' : /bur[cç]/.test(n) ? 'burc' : /pim/.test(n) ? 'pim' : /c[ıi]vata|vida/.test(n) ? 'civata' : /di[sş]li|mil/.test(n) ? 'mil' : ['mil', 'pim', 'burc', 'civata', 'flans'][Math.floor(rg() * 5)];
    const pr = { flans: 0.75 + rg() * 0.08, burc: 0.46 + rg() * 0.06, pim: 0.26 + rg() * 0.06, civata: 0.3 + rg() * 0.05, mil: 0.36 + rg() * 0.08 }[sec];
    const pl = { flans: 0.75 + rg() * 0.2, burc: 1.3 + rg() * 0.3, pim: 2.1 + rg() * 0.2, civata: 2.0 + rg() * 0.2, mil: 2.0 + rg() * 0.3 }[sec];
    const segs = []; let nseg = sec === 'flans' ? 2 : sec === 'burc' ? 2 : sec === 'civata' ? 3 : sec === 'pim' ? 2 : 3 + Math.floor(rg() * 2);
    let x0 = 0, rmax = pr;
    for (let i = 0; i < nseg; i++) {
      const frac = sec === 'flans' ? (i ? 0.5 : 0.5) : (i === nseg - 1 ? (pl - x0) / pl : (0.2 + rg() * 0.25)), x1 = i === nseg - 1 ? pl : Math.min(pl - 0.2, x0 + frac * pl);
      let r = sec === 'flans' ? (i ? pr * 0.46 : pr) : sec === 'civata' ? [pr, pr * 0.62, pr * 0.74][i] : pr * (0.55 + rg() * 0.4);
      if (i === 0 && sec !== 'flans') r = pr;                     // chuck tarafı ham çapta kalır
      if (i === 0 && sec === 'flans') r = pr;
      segs.push({ x0, x1, r }); x0 = x1; rmax = Math.max(rmax, r);
    }
    // iş: yalnız tutan uç (sol) hariç işlenir; sol 0.25 ham kalır
    const rf = xl => { for (const s of segs) if (xl >= s.x0 && xl <= s.x1 + 1e-6) return s.r; return pr; };
    const kanal = (sec !== 'flans' && sec !== 'burc' && rg() < 0.7) ? { x: pl * (0.55 + rg() * 0.3), w: 0.07 } : null;
    const dis = (sec === 'civata' || (sec === 'mil' && rg() < 0.5)) ? { x0: pl - 0.55, x1: pl - 0.12 } : null;
    return { sec, pr, pl, segs, rf, kanal, dis, frez: V.torna >= 2 };
  }
  function tornaGeoKur(sb) {
    if (partT) { partG.remove(partT); partT.geometry.dispose(); }
    tNX = 150; const NA = 36; tPL = sb.pl; tPR = sb.pr;
    tPos = new Float32Array(tNX * (NA + 1) * 3); tR = new Float32Array(tNX).fill(sb.pr);
    const idx = [];
    for (let i = 0; i < tNX; i++) for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2, k = (i * (NA + 1) + j) * 3; tPos[k] = i / (tNX - 1) * sb.pl; tPos[k + 1] = Math.cos(a) * sb.pr; tPos[k + 2] = Math.sin(a) * sb.pr; }
    for (let i = 0; i < tNX - 1; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = (i + 1) * (NA + 1) + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(tPos, 3)); g.setIndex(idx); g.computeVertexNormals();
    partT = new T.Mesh(g, pm.top); partT.castShadow = partT.receiveShadow = true; partG.add(partT);
    capM.position.x = sb.pl; capM.rotation.y = Math.PI / 2; capM.scale.setScalar(sb.pr); capM.material = pm.top;
    const kb = -1.25 + sb.pl;
    quill.visible = sb.pl > 1.7; quill.position.x = (kb + 0.05 + 2.7) / 2; quill.scale.y = Math.max(0.1, 2.7 - kb - 0.05);
  }
  const NAv = 36;
  function tornaCut(x, rad, tw) {
    const xl = x + 1.25; let any = false;
    const i0 = Math.max(0, Math.floor((xl - tw) / tPL * (tNX - 1))), i1 = Math.min(tNX - 1, Math.ceil((xl + tw) / tPL * (tNX - 1)));
    for (let i = i0; i <= i1; i++) {
      if (tR[i] <= rad + 1e-4) continue; tR[i] = Math.max(rad, 0.03); any = true;
      for (let j = 0; j <= NAv; j++) { const a = j / NAv * Math.PI * 2, k = (i * (NAv + 1) + j) * 3; tPos[k + 1] = Math.cos(a) * tR[i]; tPos[k + 2] = Math.sin(a) * tR[i]; }
    }
    if (any) { dirty = true; capM.scale.setScalar(tR[tNX - 1]); }
    return any;
  }
  function tornaYarCap(x) { const i = Math.max(0, Math.min(tNX - 1, Math.round((x + 1.25) / tPL * (tNX - 1)))); return tR[i]; }

  // ---- dik (köprülü) kesme ----
  let maske = () => false, dirty = false, nfk = 0;
  const herYer = () => true;
  let sablon = null;
  const maskOp = p => (p.ph === 'Delik' || p.ph === 'Pah' || p.ph === 'Kılavuz') ? herYer : (sablon && sablon.mask ? sablon.mask : herYer);
  function cutDik(x, z, depth, tr) {
    const top = BH - depth; let any = false;
    const i0 = Math.max(0, Math.floor((x - tr + BW / 2) / cw)), i1 = Math.min(NX - 1, Math.ceil((x + tr + BW / 2) / cw));
    const j0 = Math.max(0, Math.floor((z - tr + BD / 2) / cd)), j1 = Math.min(NZ - 1, Math.ceil((z + tr + BD / 2) / cd));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * NX + i; if (H[k] <= top + 1e-4) continue;
      if ((VX[k] - x) ** 2 + (VZ[k] - z) ** 2 <= tr * tr && maske(VX[k], VZ[k])) { H[k] = top; P.setY(k, base + top); any = true; }
    }
    if (any) dirty = true; return any;
  }
  function resetBlock() {
    if (kopru) { H.fill(BH); for (let k = 0; k < P.count; k++) P.setY(k, base + BH); P.needsUpdate = true; topG.computeVertexNormals(); }
    else if (tR) { const sb = sablon; tornaGeoKur(sb); }
  }

  // ---- takım yolu ----
  let path = [], pathLen = 1;
  const P2 = (x, z, y, r, ph, t, su) => path.push({ x, z, y, r, ph, t, su: su || 0 });
  const SAFE = kopru ? -0.12 : 0;
  const TRK = () => takimlar.kaba.r * HS / SC, TRF = () => takimlar.fin.r * HS / SC;
  function tornaYol(sb) {
    const SAFER = sb.pr + 0.3, xr = sb.pl + 0.1, X = xl => xl - 1.25;
    const P3 = (xl, rad, r, ph, t) => path.push({ x: X(xl), z: 0, y: rad, r, ph, t, su: 0 });
    const minr = Math.min(...sb.segs.map(s => s.r)), seviye = Math.max(2, Math.min(4, Math.round((sb.pr - minr) / 0.07)));
    const ta = 0.18;                                          // sol uç: tutulan bölge ham kalır
    for (let k = 1; k <= seviye; k++) {
      const L = sb.pr - (sb.pr - minr) * k / seviye, pts = [];
      for (let xl = xr; xl >= ta; xl -= 0.05) { const rad = Math.max(sb.rf(Math.min(xl, sb.pl)) + 0.02, L); pts.push([xl, rad]); }
      if (pts.every(p => p[1] >= sb.pr - 1e-3)) continue;
      P3(xr, SAFER, 1, 'Kaba', 'kaba'); P3(xr, pts[0][1], 1, 'Kaba', 'kaba'); pts.forEach(p => P3(p[0], p[1], 0, 'Kaba', 'kaba')); P3(ta, SAFER, 1, 'Kaba', 'kaba');
    }
    P3(xr, SAFER, 1, 'Finiş', 'fin'); P3(xr, sb.rf(sb.pl), 1, 'Finiş', 'fin');
    for (let xl = xr; xl >= ta; xl -= 0.03) P3(xl, sb.rf(Math.min(xl, sb.pl)), 0, 'Finiş', 'fin');
    for (const s of sb.segs) if (s.x0 > ta && s.x0 < sb.pl - 0.01) { /* basamak yüzeyi kesilmiş olur */ }
    P3(ta, SAFER, 1, 'Finiş', 'fin');
    if (sb.kanal) { const g = sb.kanal, rg = sb.rf(g.x) - 0.07; P3(g.x, SAFER, 1, 'Kanal', 'kanal'); P3(g.x, sb.rf(g.x) + 0.01, 1, 'Kanal', 'kanal'); P3(g.x, rg, 0, 'Kanal', 'kanal'); P3(g.x + 0.01, rg, 0, 'Kanal', 'kanal'); P3(g.x, SAFER, 1, 'Kanal', 'kanal'); }
    if (sb.dis) {
      const rt = sb.rf(sb.dis.x0 + 0.05);
      P3(sb.dis.x1 + 0.05, SAFER, 1, 'Diş', 'dis'); P3(sb.dis.x1 + 0.05, rt + 0.01, 1, 'Diş', 'dis');
      for (let xl = sb.dis.x1; xl >= sb.dis.x0; xl -= 0.01) P3(xl, rt - 0.03 * (0.5 + 0.5 * Math.sin(xl * Math.PI * 2 / 0.045)), 0, 'Diş', 'dis');
      P3(sb.dis.x0, SAFER, 1, 'Diş', 'dis');
    }
    if (sb.frez) { const xm = Math.max(ta + 0.2, sb.pl * 0.5); P3(xm, SAFER, 1, 'Frezeleme', 'frez'); P3(xm, sb.rf(xm) + 0.1, 1, 'Frezeleme', 'frez'); for (let i = 0; i < 40; i++) P3(xm + (i % 2 ? 0.04 : -0.04), sb.rf(xm) + 0.02, 0, 'Frezeleme', 'frez'); P3(xm, SAFER, 1, 'Frezeleme', 'frez'); }
    P3(xr + 0.2, SAFER + 0.1, 1, 'Bitti', 'kaba');
  }

  // ---- parça kurulumu ----
  let ucSpinT = 0, curTool = 'kaba', jidSon = -1, malSon = '', cevrim = 0, seg = 0, speedMul = 1, hq = true, rpm = 0, acc = 0, atcSpin = 0, stT = 0;
  const tp = new T.Vector3(0, -0.4, 0), o = new T.Vector3(), o2 = new T.Vector3(), tipW = new T.Vector3(), tmp = new T.Vector3();
  function tkSec(ad) {
    curTool = ad;
    if (kopru) { if (tk) tk.g.visible = false; tk = takimlar[ad] || takimlar.kaba; tk.g.visible = true; }
    else { turHedef = (istasyon[ad] || 0) * Math.PI / 4; }
  }
  let turHedef = 0, turAci = 0;
  function parcaKur() {
    const rg = canliRastg(canliHash(V.jid * 7 + 13));
    malzemeUygula(V.mal); path = [];
    if (kopru) {
      sablon = canliSablonDik(V.parca, rg); maske = sablon.mask; canliYolDik(sablon, P2, TRK(), TRF(), BH, SAFE);
      pathLen = path.length; seg = 0; resetBlock(); tp.set(0, -0.4, 0); tkSec(path[0].t || 'kaba');
    } else {
      sablon = tornaParcaKur(rg, V.parca); tornaGeoKur(sablon); tornaYol(sablon);
      pathLen = path.length; seg = 0; tp.set(sablon.pl - 1.25 + 0.1, sablon.pr + 0.3, 0); tkSec(path[0].t || 'kaba');
    }
    if (!hedefIlk) turAci = turHedef;
    partG.visible = V.durum !== 'bos' && !!V.parca;
  }

  // ---- gösterge / olaylar ----
  const andonEl = kok.querySelector('.cv-andon'), stEl = kok.querySelector('.cv-st');
  function andonYaz() {
    const a = V.andon, c = { yesil: '#3ddc84', sari: '#ffb020', kirmizi: '#ff3b30', gri: '#59626d' }[a];
    Lg.emissiveIntensity = a === 'yesil' ? 3 : 0.05; Ly.emissiveIntensity = a === 'sari' ? 3 : 0.05; Lr.emissiveIntensity = a === 'kirmizi' ? 3 : 0.05;
    andonEl.style.background = c; andonEl.style.boxShadow = a === 'gri' ? 'none' : '0 0 10px ' + c; stEl.style.color = a === 'gri' ? '#8c98a6' : c; stEl.textContent = V.durAd;
  }
  function kirildi(canli) {
    brokenBit.visible = true;
    if (kopru) toolG.visible = false;
    if (canli) { brokenBit.position.copy(tipW).add(tmp.set(0, 0.15, 0)); brokenBit.rotation.set(0, 0, 0.3); bbv.set(0.6, 1.2, 0.4); for (const s of sparks) { s.life = 0.5 + Math.random() * 0.4; s.m.visible = true; s.m.position.copy(tipW); const a = Math.random() * 6.28; s.v.set(Math.cos(a) * 2.6, 1 + Math.random() * 2.4, Math.sin(a) * 2.6); } }
    else { brokenBit.position.set(kopru ? 1.0 : 0.6, kopru ? 1.38 : 1.64, 0.7); brokenBit.rotation.set(0, 0.6, 0.2); bbv.set(0, 0, 0); }
  }
  let lastScr = 0;
  const gKod = torna ? ['G50 S3000', 'G96 S220 M03', 'T0101 (KABA)', 'G00 X52. Z2.', 'G71 U2. R0.5', 'G71 P10 Q20 U.4 W.1', 'N10 G00 X30.', 'G01 Z-40. F.25', 'X44. Z-55.', 'N20 G01 Z-80.']
    : ['G90 G54 G17', 'M06', 'S6000 M03', 'G43 H05 Z80.', 'M08', 'G00 X-180. Y-90.', 'G01 Z-6. F900', 'G01 X180. F3200', 'G01 Y-72.', 'G01 X-180.'];
  const fold = s => String(s).replace(/[ıİşŞğĞüÜöÖçÇ]/g, c => ({ 'ı': 'i', 'İ': 'I', 'ş': 's', 'Ş': 'S', 'ğ': 'g', 'Ğ': 'G', 'ü': 'u', 'Ü': 'U', 'ö': 'o', 'Ö': 'O', 'ç': 'c', 'Ç': 'C' }[c])).toUpperCase();
  const takimNo = { kaba: 'T01', fin: 'T02', kanal: 'T03', dis: 'T04', frez: 'T05', delik: 'T03', kilavuz: 'T04', pah: 'T05' };
  function drawScr() {
    const g = scr.g, w = 512, h = 384, calis = V.durum === 'ok';
    g.fillStyle = '#071019'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d4f91'; g.fillRect(0, 0, w, 40); g.fillStyle = '#fff'; g.font = 'bold 20px monospace';
    g.fillText(('O' + (1000 + V.jid % 9000) + ' ' + fold(V.parca || 'BOS')).slice(0, 30), 12, 27);
    g.font = '18px monospace'; const ln = Math.floor(acc * 3) % gKod.length;
    for (let i = 0; i < 5; i++) { let l = gKod[(ln + i) % gKod.length]; if (l === 'M06') l = (takimNo[curTool] || 'T01') + ' M06'; g.fillStyle = i === 0 ? '#ffd166' : '#7fb3d5'; g.fillText((i === 0 ? '> ' : '  ') + 'N' + (100 + ((ln + i) % gKod.length) * 10) + ' ' + l, 8, 70 + i * 24); }
    g.fillStyle = '#0f2233'; g.fillRect(0, 196, w, 188); g.font = 'bold 22px monospace'; g.fillStyle = '#3ddc84';
    const ax = torna ? [['X', Math.max(0, tp.y) * 200], ['Z', (tp.x) * 100]] : [['X', tp.x * 100], ['Y', tp.z * 100], ['Z', -Math.max(tp.y, 0) * 10]];
    ax.forEach(([n, v], i) => g.fillText(n + ' ' + v.toFixed(3).padStart(9), 16, 228 + i * 32));
    g.fillStyle = '#e9eef3'; g.font = '20px monospace'; g.fillText('S ' + Math.round((torna ? 2200 : 6000) * rpm), 300, 228); g.fillText('PARCA ' + V.iyi + '/' + V.adet, 300, 292);
    g.fillStyle = V.durum === 'ok' ? '#3ddc84' : V.durum === 'bos' ? '#8c98a6' : V.durum === 'bekle' ? '#ffb020' : '#ff3b30';
    g.fillText(calis ? 'CYCLE' : V.durum === 'bos' ? 'READY' : V.durum === 'bekle' ? 'HOLD' : 'ALARM', 300, 356); scr.t.needsUpdate = true;
  }
  function spawnChip() {
    const c = chips.find(c => c.life <= 0); if (!c) return; c.life = 5 + Math.random() * 3; c.rest = false; c.m.visible = true; c.m.position.copy(tipW); c.m.scale.setScalar(kopru ? 1.5 : 1);
    if (torna) { c.v.set(-0.3 - Math.random() * 0.8, 1.2 + Math.random() * 1.2, 0.8 + Math.random() * 1.4); }
    else { const a = Math.random() * Math.PI * 2, s = (1.2 + Math.random() * 1.6) * (kopru ? 1.3 : 1); c.v.set(Math.cos(a) * s, 1 + Math.random() * 1.6, Math.sin(a) * s); }
    c.w.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
  }
  function spawnSpark() { const s = sparks.find(s => s.life <= 0); if (!s) return; s.life = 0.25 + Math.random() * 0.3; s.m.visible = true; s.m.position.copy(tipW); const a = Math.random() * 6.28; s.v.set(Math.cos(a) * 1.8, 0.6 + Math.random() * 1.6, Math.sin(a) * 1.8); }
  function spawnCool(i) {
    const n = nozzles[i & 1]; n.updateMatrixWorld(); tmp.set(0, torna ? -0.36 : -0.45, 0).applyMatrix4(n.matrixWorld);
    cp[i * 3] = tmp.x; cp[i * 3 + 1] = tmp.y; cp[i * 3 + 2] = tmp.z; const d = tipW.clone().sub(tmp).normalize().multiplyScalar(3 + Math.random());
    cvv[i * 3] = d.x + (Math.random() - .5) * .3; cvv[i * 3 + 1] = d.y; cvv[i * 3 + 2] = d.z + (Math.random() - .5) * .3; cl[i] = 0.15 + Math.random() * 0.5;
  }
  for (let i = 0; i < CP; i++) { cl[i] = Math.random() * 0.6; cp[i * 3 + 1] = -9; }

  const olay = { ad: null, t: 0, sure: 0, sonra: 18 + Math.random() * 10, degisti: false };
  const kapAc = { v: 0, hedef: 0 };
  const YUR = { x: kopru ? -5.0 : 3.8, z: 4.2 };
  const hedefYer = { x: kopru ? -2.2 : 0.9, z: kopru ? 3.9 : 3.1 };
  function olayBaslat(ad) {
    olay.ad = ad; olay.t = 0; olay.degisti = false; olay.sure = ad === 'robot' ? 99 : 5.5; kapAc.hedef = (ad === 'robot' || kopru) ? 0 : 1;
    if (ad === 'robot') { rob.basla(); kisi.visible = false; return; }
    kumpas.visible = ad === 'olcum'; hortum.visible = ad === 'talas'; kisi.visible = true;
  }
  function olayBit() { olay.ad = null; olay.sonra = 20 + Math.random() * 20; kapAc.hedef = 0; kumpas.visible = false; hortum.visible = false; kisi.visible = !!V.op; }
  function yeniParca() { resetBlock(); seg = 0; tkSec(path[0].t || 'kaba'); if (torna) { tp.set(sablon.pl - 1.25 + 0.1, sablon.pr + 0.3, 0); } else tp.set(0, -0.4, 0); partG.visible = V.durum !== 'bos' && !!V.parca; }

  const infoEls = { adet: $f('adet'), yuz: $f('yuz'), isl: $f('isl'), uc: $f('uc'), op: $f('op'), bar: kok.querySelector('.cv-bar i'), job: kok.querySelector('.cv-job') };
  let sonYaz = '';
  function infoYaz(done, isl) {
    const s = [V.adet, V.iyi, V.ucOm, V.op, V.parca, V.musteri, V.durum, isl, Math.round(done * 100)].join('|');
    if (s === sonYaz) return; sonYaz = s;
    infoEls.adet.textContent = V.adet ? V.iyi + ' / ' + V.adet : '—';
    infoEls.yuz.textContent = V.durum === 'bos' || !V.parca ? '—' : '%' + Math.round(done * 100);
    infoEls.isl.textContent = V.durum === 'bos' ? 'Boş' : V.durum !== 'ok' ? 'Duruş' : isl; infoEls.uc.textContent = '%' + V.ucOm; infoEls.uc.style.color = V.ucOm < 25 ? '#ff6b5e' : '';
    infoEls.op.textContent = V.op || '—'; infoEls.bar.style.width = (V.durum === 'bos' ? 0 : done * 100).toFixed(1) + '%';
    infoEls.job.innerHTML = V.parca ? V.parca + (V.musteri ? ' <small>· ' + V.musteri + '</small>' : '') : 'İş yok <small>· makine boş</small>';
  }
  let isik = -1;
  function isikUygula(h) {
    const gunduz = h >= 8 && h < 17 ? 1 : h >= 6 && h < 8 ? (h - 6) / 2 : h >= 17 && h < 20 ? 1 - (h - 17) / 3 : 0;
    if (Math.abs(gunduz - isik) < 0.01) return; isik = gunduz;
    hemi.intensity = 0.1 + 0.14 * gunduz; sun.intensity = 0.08 + 0.4 * gunduz; R.toneMappingExposure = 0.72 + 0.12 * gunduz; spot.intensity = 1.6 + 0.4 * (1 - gunduz);
    pencere.color.set(0x151b25).lerp(tmpC.set(0x5d7a96), gunduz); S3.background.set(0x040608).lerp(tmpC.set(0x0b0e12), gunduz); S3.fog.color.copy(S3.background);
    if (envTex) { const e = 0.3 + 0.25 * gunduz; S3.traverse(x => { const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(q => { if (q && q.isMeshStandardMaterial) q.envMapIntensity = e; }); }); }
  }

  // ---- ana adım ----
  let tcT = 0, tcHedef = null;
  function adim(dt) {
    acc += dt; stT += dt;
    const calis = V.durum === 'ok';
    kapAc.v += (kapAc.hedef - kapAc.v) * Math.min(1, dt * 4);
    kapilar.forEach(k => { k.g.position.x = k.s * (k.x0 + 2.1 * kapAc.v); k.g.position.z = k.s < 0 ? k.z0 - 0.16 * kapAc.v : k.z0; });
    if (olay.ad === 'robot') {
      const rr = rob.adim(dt); kapAc.hedef = (!kopru && rr.kapi) ? 1 : 0; if (rr.al) partG.visible = false;
      if (rr.koy) yeniParca();
      if (rr.bitti) olayBit();
    } else if (olay.ad) {
      olay.t += dt;
      const git = olay.t > 0.5 && olay.t < olay.sure - 0.8;
      const hx = git ? hedefYer.x : YUR.x, hz = git ? hedefYer.z : YUR.z;
      kisi.position.x += (hx - kisi.position.x) * Math.min(1, dt * 2); kisi.position.z += (hz - kisi.position.z) * Math.min(1, dt * 2);
      kisi.rotation.y = Math.atan2(-(kisi.position.x - 0.3), -(kisi.position.z - 2.2));
      kolSag.rotation.x = olay.ad === 'olcum' ? -1.2 + Math.sin(acc * 3) * 0.1 : -0.9; kolSol.rotation.x = olay.ad === 'talas' ? -1.1 + Math.sin(acc * 5) * 0.3 : -0.2;
      if (olay.ad === 'degisim' && olay.t > 2.0 && !olay.degisti) { olay.degisti = true; yeniParca(); }
      if (olay.ad === 'talas' && olay.t > 1.5) for (const c of chips) if (c.life > 0.4) c.life = Math.min(c.life, 0.4);
      if (olay.t >= olay.sure) olayBit();
    } else if (calis && olay.sonra > 0) { olay.sonra -= dt; if (olay.sonra <= 0 && V.op && !V.robotMod) olayBaslat(Math.random() < 0.5 ? 'olcum' : 'talas'); else if (olay.sonra <= 0) olay.sonra = 15; }
    else { kisi.position.x += (YUR.x - kisi.position.x) * Math.min(1, dt * 2); kisi.position.z += (YUR.z - kisi.position.z) * Math.min(1, dt * 2); kisi.rotation.y = 0; kolSag.rotation.x *= 0.9; kolSol.rotation.x *= 0.9; }
    const dur = !!olay.ad, sdt = dt * speedMul, ucDeg = tcHedef !== null;
    const SAFEY = torna ? sablon.pr + 0.3 : SAFE - 0.3;
    if (!V.ucDeg) ucSpinT = 0;
    if (V.ucDeg && !dur) { atcSpin += dt * 2.5; ucSpinT += dt; if (torna) turHedef = Math.floor(ucSpinT / 0.8) * Math.PI / 4; }
    if (!calis || dur) { rpm = Math.max(0, rpm - dt * 1.8); if (kopru) tp.y = Math.max(SAFE - 0.3, tp.y - dt * 1.2); else tp.y += (sablon.pr + 0.3 - tp.y) * Math.min(1, dt * 2); }
    else if (ucDeg) { rpm = Math.max(0, rpm - dt * 2); if (kopru) tp.y = Math.max(SAFE - 0.3, tp.y - dt * 1.2); else tp.y += (sablon.pr + 0.3 - tp.y) * Math.min(1, dt * 3); atcSpin += dt * 2.5; tcT += dt; if (torna) turHedef = (istasyon[tcHedef] || 0) * Math.PI / 4; if (tcT > 1.3 && (!torna || Math.abs(turHedef - turAci) < 0.03)) { tkSec(tcHedef); tcHedef = null; tcT = 0; } }
    else {
      rpm = Math.min(1, rpm + dt * 1.5);
      if (rpm > 0.6) {
        let move = sdt; o.copy(tp);
        while (move > 0) {
          const p = path[seg]; maske = kopru ? maskOp(p) : maske;
          if (p.t && curTool !== p.t && p.r) { tcHedef = p.t; tcT = 0; break; }
          if (torna) tmp.set(p.x, p.y, 0); else tmp.set(p.x, p.y, p.z);
          const d = tmp.distanceTo(tp), sp = torna ? (p.r ? 2.2 : (p.ph === 'Finiş' ? 0.35 : p.ph === 'Diş' ? 0.25 : 0.5)) : (p.r ? 2.6 : (p.ph === 'Finiş' ? 0.5 : 0.8));
          const can = sp * move;
          if (d <= can) {
            tp.copy(tmp); move -= d / sp; seg++;
            if (seg >= pathLen) { seg = 0; cevrim++; olayBaslat(rob && V.robotMod ? 'robot' : 'degisim'); break; }
            else if (path[seg].t && path[seg].t !== curTool && path[seg].r) { tcHedef = path[seg].t; tcT = 0; break; }
          } else { tp.lerp(tmp, can / d); move = 0; }
          if (!p.r) {
            if (torna) { const tw = p.ph === 'Kanal' ? 0.045 : p.ph === 'Diş' ? 0.02 : 0.06; if (p.ph !== 'Frezeleme') { tornaCut(tp.x, tp.y, tw); const n = Math.ceil(Math.abs(o.x - tp.x) / 0.02); for (let s2 = 1; s2 <= n; s2++) tornaCut(o.x + (tp.x - o.x) * s2 / n, o.y + (tp.y - o.y) * s2 / n, tw); } }
            else if (tp.y >= 0) { const tr = tk.r * HS / SC, n = Math.ceil(o.distanceTo(tp) / (tr * 0.35)); for (let s2 = 1; s2 <= n; s2++) { o2.lerpVectors(o, tp, s2 / n); if (o2.y >= 0) cutDik(o2.x, o2.z, o2.y, tr); } }
          }
          o.copy(tp);
        }
      }
    }
    void SAFEY;
    // poz
    let kesiyor = false;
    const pp = path[Math.min(seg, pathLen - 1)];
    if (kopru) {
      const topYw = tabTop + BH * SC;
      tab.position.z = -tp.z * SC; tipW.set(tp.x * SC, topYw - Math.max(tp.y, 0) * SC, 0);
      head.position.set(tp.x * SC, topYw - tp.y * SC + (0.72 + tk.L) * HS, 0);
      carriage.position.x = head.position.x; ram.position.x = head.position.x;
      { const alt = head.position.y + 2.2, h = Math.max(0.1, 7.0 - alt); ram.scale.y = h; ram.position.set(head.position.x, alt + h / 2, -0.7); }
      spin.rotation.y += dt * 60 * rpm;
      maske = maskOp(pp);
      kesiyor = calis && !dur && !ucDeg && !pp.r && tp.y >= 0 && maske(tp.x, tp.z) && rpm > 0.6 && partG.visible;
    } else {
      turG.position.set(tp.x, AY + tp.y + 1.02, 0);
      const ad = turHedef - turAci; turAci += Math.max(-dt * 4, Math.min(dt * 4, ad)); disc.rotation.z = -turAci;
      tipW.set(tp.x, AY + tp.y, 0);
      const w = (calis && !dur && pp.ph !== 'Frezeleme') ? rpm : (calis && !dur && pp.ph === 'Frezeleme' ? 0 : rpm);
      const donus = dt * 22 * w; chuckG.rotation.x += donus; partG.rotation.x += donus;
      if (frezG) frezG.rotation.y += dt * 40 * ((calis && pp.ph === 'Frezeleme') ? 1 : 0);
      kesiyor = calis && !dur && !ucDeg && !pp.r && rpm > 0.6 && pp.ph !== 'Frezeleme' && tp.y <= tornaYarCap(tp.x) + 0.004 && partG.visible;
      if (calis && !dur && !ucDeg && pp.ph === 'Frezeleme' && !pp.r && Math.random() < 0.3) spawnChip();
    }
    if (kesiyor) { if (Math.random() < 0.5 * Math.min(speedMul, 3)) spawnChip(); if (mz.kivilcim && Math.random() < mz.kivilcim * Math.min(speedMul, 3)) spawnSpark(); }
    if (dirty) { if (kopru) { P.needsUpdate = true; if ((nfk++ & 3) === 0) topG.computeVertexNormals(); } else { partT.geometry.attributes.position.needsUpdate = true; if ((nfk++ & 3) === 0) partT.geometry.computeVertexNormals(); } dirty = false; }
    for (const c of chips) {
      if (c.life <= 0) continue; c.life -= dt;
      if (!c.rest) {
        c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt;
        const floorY = kopru ? (Math.abs(c.m.position.x) < 4.5 && Math.abs(c.m.position.z) < 3.0 ? 0.98 : 0.02) : (Math.abs(c.m.position.x) < 3.4 && Math.abs(c.m.position.z) < 2.0 ? 1.63 : 0.02);
        if (c.m.position.y < floorY) { c.m.position.y = floorY; c.v.multiplyScalar(0.3); c.v.y = -c.v.y * 0.3; if (Math.abs(c.v.y) < 0.3) c.rest = true; }
      }
      if (c.life <= 0) c.m.visible = false;
    }
    for (const s of sparks) { if (s.life <= 0) continue; s.life -= dt; s.v.y -= 7 * dt; s.m.position.addScaledVector(s.v, dt); if (s.life <= 0) s.m.visible = false; }
    if (brokenBit.visible && bbv.lengthSq() > 0) { bbv.y -= 9.8 * dt; brokenBit.position.addScaledVector(bbv, dt); brokenBit.rotation.z += dt * 6; const fy = kopru ? 1.38 : 1.64; if (brokenBit.position.y < fy) { brokenBit.position.y = fy; bbv.set(0, 0, 0); } }
    cool.visible = coolOn && mz.soguk && calis && !dur && !ucDeg && partG.visible;
    if (cool.visible) {
      const lim = hq ? CP : CP / 3 | 0;
      for (let i = 0; i < CP; i++) {
        cl[i] -= dt; if (cl[i] <= 0) { if (i < lim) spawnCool(i); else { cp[i * 3 + 1] = -9; cl[i] = 1; } }
        cvv[i * 3 + 1] -= 6 * dt; cp[i * 3] += cvv[i * 3] * dt; cp[i * 3 + 1] += cvv[i * 3 + 1] * dt; cp[i * 3 + 2] += cvv[i * 3 + 2] * dt;
        if (cp[i * 3 + 1] < tipW.y - 0.02 && cvv[i * 3 + 1] < 0 && Math.abs(cp[i * 3] - tipW.x) < 0.8) { cvv[i * 3] *= -0.4 + Math.random() * 0.8; cvv[i * 3 + 2] *= -0.4 + Math.random() * 0.8; cvv[i * 3 + 1] = Math.random() * 0.8; }
        if (cp[i * 3 + 1] < (kopru ? 1.3 : 1.6)) cl[i] = 0;
      }
      cg.attributes.position.needsUpdate = true;
    }
    const done = pathLen > 1 ? seg / pathLen : 0;
    infoYaz(done, pp ? pp.ph : '');
    if (acc - lastScr > 0.2) { lastScr = acc; drawScr(); }
  }

  // ---- veri uygula ----
  function uygula() {
    const m = makineBul(ot.id);
    if (!m) { canliKapat(); return; }
    const eski = V; V = canliVeri(m);
    if (V.jid !== jidSon || V.mal !== malSon || (V.parca === '' && partG.visible) || (V.parca !== '' && !partG.visible && V.durum !== 'bos' && olay.ad !== 'robot')) { jidSon = V.jid; malSon = V.mal; parcaKur(); }
    if (olay.ad !== 'robot') partG.visible = V.durum !== 'bos' && !!V.parca;
    if (V.kir !== kirSon) { kirSon = V.kir; kirUygula(V.kir); }
    if (V.durum !== eski.durum || !hedefIlk) {
      const ilk = !hedefIlk; hedefIlk = true;
      if (V.durum === 'uc') kirildi(!ilk && eski.durum === 'ok');
      else if (eski.durum === 'uc' || ilk) { if (kopru) toolG.visible = true; brokenBit.visible = false; if (!ilk && V.durum === 'ok') { tcHedef = curTool; tcT = 0; } }
    }
    kisi.visible = !!V.op && (!!olay.ad || V.durum === 'ok' || V.durum === 'bekle') && olay.ad !== 'robot';
    andonYaz(); isikUygula(V.saat);
    kok.querySelector('.cv-top h1').textContent = V.ad;
  }
  kok.querySelector('.cv-top h1').textContent = V.ad;
  uygula();
  if (V.durum === 'uc') kirildi(false);

  function kalite() {
    R.setPixelRatio(hq ? Math.min(devicePixelRatio || 1, 2) : 1); R.shadowMap.enabled = hq; sun.castShadow = spot.castShadow = hq;
    S3.traverse(x => { const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach(q => { if (q) q.needsUpdate = true; }); }); boyut();
  }
  function boyut() { const w = Math.max(1, view.clientWidth), h = Math.max(1, view.clientHeight); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 55 : 42; cam.updateProjectionMatrix(); if (!animli) ciz(); }
  function ciz() { if (animli) ctl.update(); R.render(S3, cam); }
  const ro = new ResizeObserver(boyut); ro.observe(view);
  { const v = vpos('kap'); cam.position.set(...v[0]); ctl.target.set(...v[1]); }
  kalite(); isik = -1; isikUygula(V.saat);

  let raf = 0, son = performance.now(), fpsT = 0, fpsN = 0, bitti = false, dusukSayac = 0, adimMs = 0;
  const kalBtn = kok.querySelector('[data-b="kal"]');
  function dongu(ts) {
    if (bitti) return;
    const dt = Math.min((ts - son) / 1000, 0.05), gercek = (ts - son) / 1000; son = ts;
    const a0 = performance.now(); adim(dt); adimMs += performance.now() - a0;
    if (camGoal) { cam.position.lerp(tmp.set(...camGoal[0]), Math.min(1, dt * 3)); ctl.target.lerp(new T.Vector3(...camGoal[1]), Math.min(1, dt * 3)); if (cam.position.distanceTo(tmp) < 0.02) camGoal = null; }
    ciz();
    fpsT += gercek; fpsN++;
    if (fpsT >= 2) { const nn = fpsN, fps = fpsN / fpsT; fpsT = 0; fpsN = 0; ot.fps = fps; ot.adimMs = adimMs / Math.max(1, nn); adimMs = 0; if (fps < 24 && hq) { dusukSayac++; if (dusukSayac >= 2) { hq = false; kalBtn.textContent = 'Kalite: düşük'; kalite(); } } else dusukSayac = 0; }
    raf = requestAnimationFrame(dongu);
  }
  function statikHazirla() {
    olay.sonra = 1e9;
    if (V.durum === 'ok') { for (let i = 0; i < 6000 && seg / pathLen < 0.4; i++) adim(0.05); for (const c of chips) { c.life = 0; c.m.visible = false; } olay.ad = null; kapAc.hedef = 0; kapAc.v = 0; }
    else for (let i = 0; i < 60; i++) adim(0.05);
    rpm = 0; drawScr(); ciz();
  }
  const poll = setInterval(() => { try { const kd = V.durum; uygula(); if (!animli) { if (kd !== V.durum || V.jid !== jidSon) statikHazirla(); else ciz(); } } catch (e) { /* tek hatada pencere kapanmaz */ } }, 600);
  if (animli) raf = requestAnimationFrame(dongu); else { ctl.enableDamping = false; ctl.update(); statikHazirla(); ctl.addEventListener('change', () => R.render(S3, cam)); }

  const bt = n => kok.querySelector('[data-b="' + n + '"]');
  if (rob) { const b = document.createElement('button'); b.dataset.b = 'rob'; b.textContent = 'Robot'; kok.querySelector('.cv-btns').insertBefore(b, bt('hiz')); }
  ['kap', 'yak', 'ust'].concat(rob ? ['rob'] : []).forEach(n => { bt(n).onclick = () => { camGoal = vpos(n); if (!animli) { const v = vpos(n); cam.position.set(...v[0]); ctl.target.set(...v[1]); camGoal = null; ctl.update(); } }; });
  bt('hiz').onclick = () => { speedMul = speedMul === 1 ? 3 : speedMul === 3 ? 8 : 1; bt('hiz').textContent = 'Hız: ' + speedMul + 'x'; };
  bt('su').onclick = () => { coolOn = !coolOn; bt('su').textContent = 'Bor yağı: ' + (coolOn ? 'açık' : 'kapalı'); };
  kalBtn.onclick = () => { hq = !hq; kalBtn.textContent = 'Kalite: ' + (hq ? 'yüksek' : 'düşük'); kalite(); if (!animli) ciz(); };
  if (!animli) { bt('hiz').style.display = 'none'; bt('su').style.display = 'none'; }

  function yokEt() {
    bitti = true; cancelAnimationFrame(raf); clearInterval(poll); ro.disconnect(); ctl.dispose();
    const gs = new Set(), ms = new Set(), ts = new Set();
    S3.traverse(x => {
      if (x.geometry) gs.add(x.geometry);
      const arr = Array.isArray(x.material) ? x.material : [x.material];
      arr.forEach(q => { if (q) { ms.add(q); ['map', 'envMap'].forEach(k => { if (q[k]) ts.add(q[k]); }); } });
    });
    gs.forEach(x => x.dispose()); ms.forEach(x => x.dispose()); ts.forEach(x => x.dispose());
    Object.values(chipGeo).forEach(a => a.forEach(x => x.dispose())); spG.dispose();
    [flT.t, scr.t, brand.t, logoT.t].forEach(x => x.dispose());
    if (envTex) envTex.dispose(); if (pmrem) pmrem.dispose();
    S3.clear(); R.dispose(); ot.sonInfo = { geo: R.info.memory.geometries, tex: R.info.memory.textures }; try { R.forceContextLoss(); } catch (e) { /* bağlam zaten yok */ }
    cv.width = cv.height = 1;
  }
  return { yokEt, adim, durum: () => ({ seg, pathLen, V, fps: ot.fps, adimMs: ot.adimMs, info: { calls: R.info.render.calls, tri: R.info.render.triangles, geo: R.info.memory.geometries, tex: R.info.memory.textures }, hq, sablon: sablon && (sablon.ad || sablon.sec), olay: olay.ad, tk: curTool, cevrim }), test: { adim, uygula, ciz } };
}
