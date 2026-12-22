// =====================================================================
// FİRMA KİMLİĞİ — ad, tür, renk, logo, unvan (Ltd. Şti. / A.Ş. / Holding), ad kuralları ve ad değiştirme
// S.firma = { ad, tur, renk, logo, kurGun, sonDegisim, holding }   (kök durum; şubeyle değişmez)
// Kayıtsız/eski kayıtlarda varsayılan: "Akçay Hassas İşleme" (ilk açılışta bir kez sorulur).
// =====================================================================

const FIRMA_TURLERI = ['Hassas İşleme', 'Makina', 'Kalıp', 'Metal', 'Sanayi'];
const FIRMA_RENKLER = [['#f5b83d', 'Amber'], ['#ee7b30', 'Turuncu'], ['#e5534b', 'Kırmızı'], ['#4cc38a', 'Yeşil'], ['#4aa3e8', 'Mavi'], ['#a78bfa', 'Mor']];
const FIRMA_LOGOLAR = {
  freze: ['Freze ucu', '<rect x="9" y="2" width="6" height="8"/><path d="M9 10l6 3M9 13l6 3M9 16l6 3M12 19v3"/>'],
  disli: ['Dişli', '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'],
  kalip: ['Kalıp', '<rect x="3" y="3" width="18" height="7" rx="1"/><rect x="3" y="14" width="18" height="7" rx="1"/><path d="M9 10v4M15 10v4"/>'],
  simsek: ['Şimşek', '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'],
  elmas: ['Elmas', '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M10 3l-2 6 4 12M14 3l2 6-4 12"/>'],
  civata: ['Somun', '<path d="M12 2l8.66 5v10L12 22l-8.66-5V7z"/><circle cx="12" cy="12" r="3"/>']
};
const FIRMA_AD_MAX = 24, FIRMA_AD_MIN = 2;
const FIRMA_DEGISIM_GUN = 360;          // yılda bir ücretsiz ad değişikliği
const FIRMA_DEGISIM_UCRET = 100000;     // bir yıl dolmadan değiştirmek istersen ücret
const FIRMA_VARSAYILAN = { ad: 'Akçay', tur: 'Hassas İşleme', renk: '#f5b83d', logo: 'freze' };

// ---- Yasaklı sözcükler (basit liste): kısa olanlar yalnızca tam sözcük, uzunlar ad içinde herhangi bir yerde ----
const FIRMA_YASAK = ['amk', 'aq', 'sik', 'sikik', 'siktir', 'got', 'pic', 'pust', 'ibne', 'orospu', 'yarrak', 'kahpe', 'serefsiz', 'gerizekali', 'salak', 'aptal', 'fuck', 'shit', 'bitch', 'cunt', 'whore', 'faggot', 'dick', 'nigger', 'hitler', 'nazi', 'pkk', 'feto', 'isis'];
// Gerçek büyük şirket ve marka adları
const FIRMA_MARKALAR = ['koc', 'sabanci', 'arcelik', 'beko', 'vestel', 'tofas', 'ford', 'otosan', 'aselsan', 'roketsan', 'tusas', 'baykar', 'havelsan', 'bosch', 'siemens', 'mercedes', 'benz', 'bmw', 'audi', 'volkswagen', 'toyota', 'honda', 'renault', 'fiat', 'opel', 'hyundai', 'kia', 'tesla', 'apple', 'google', 'microsoft', 'samsung', 'nike', 'adidas', 'cocacola', 'pepsi', 'nestle', 'eti', 'ulker', 'turkcell', 'vodafone', 'garanti', 'akbank', 'isbank', 'ziraat', 'turktelekom', 'thy', 'turkishairlines', 'airbus', 'boeing', 'lockheed', 'caterpillar', 'mazak', 'dmgmori', 'haas', 'fanuc', 'sandvik', 'kennametal', 'hilti', 'makita', 'dewalt', 'blackdecker', 'schneiderelectric', 'abb', 'bayer', 'basf', 'thyssenkrupp', 'tupras', 'petkim', 'erdemir', 'kardemir', 'borusan', 'isuzu', 'karsan', 'otokar', 'temsa', 'bmc', 'hidromek', 'yildizholding', 'enka', 'zorlu', 'dogus', 'eczacibasi', 'kordsa', 'sisecam', 'ferrari', 'lamborghini', 'porsche', 'volvo', 'scania', 'man', 'daimler', 'iveco', 'nissan', 'suzuki', 'mitsubishi', 'komatsu', 'hitachi', 'philips', 'panasonic', 'sony', 'lg', 'intel', 'amazon', 'trendyol', 'hepsiburada'];

const firmaTemiz = s => String(s || '').replace(/\s+/g, ' ').trim();
// Tamamen küçük yazılmış sözcüğün baş harfini büyüt ("yılmaz makina" -> "Yılmaz Makina"); büyük harfli yazımlara dokunma
const firmaBicim = s => firmaTemiz(s).split(' ').map(w => (w && w === w.toLocaleLowerCase('tr')) ? w.charAt(0).toLocaleUpperCase('tr') + w.slice(1) : w).join(' ');
// Karşılaştırma için: küçük harf, aksansız, yalnız a-z0-9 (tek parça) ya da sözcük listesi
function firmaNormal(s) {
  const t = { 'ı': 'i', 'İ': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c' };
  return String(s || '').replace(/[ıİşŞğĞüÜöÖçÇ]/g, c => t[c]).toLowerCase();
}
const firmaCompact = s => firmaNormal(s).replace(/[^a-z0-9]/g, '');
const firmaSozcukler = s => firmaNormal(s).split(/[^a-z0-9]+/).filter(Boolean);
function firmaSozcukVar(ad, liste) {
  const c = firmaCompact(ad), w = firmaSozcukler(ad);
  return liste.find(k => k.length < 5 ? w.indexOf(k) >= 0 : (c.indexOf(k) >= 0));
}

// ---- Okuma ----
const firmaVeri = () => (S && S.firma) || FIRMA_VARSAYILAN;
const firmaRenk = () => firmaVeri().renk || FIRMA_VARSAYILAN.renk;
const firmaLogoId = () => (FIRMA_LOGOLAR[firmaVeri().logo] ? firmaVeri().logo : 'freze');
function firmaBirlestir(ad, tur) {                       // "Yılmaz" + "Hassas İşleme"; ad zaten türle bitiyorsa tekrarlama
  ad = firmaTemiz(ad); tur = firmaTemiz(tur);
  return firmaNormal(ad).endsWith(firmaNormal(tur)) ? ad : (ad + ' ' + tur).trim();
}
const firmaAdi = () => firmaBirlestir(firmaVeri().ad, firmaVeri().tur);
function firmaUnvan() {
  if (!S) return '';
  if (S.gm && S.firma && S.firma.holding) return ' Holding';
  if (typeof subeVar === 'function' && subeVar()) return ' A.Ş.';
  if (S.sanayi) return ' Ltd. Şti.';
  return '';
}
const firmaTamAd = () => firmaAdi() + firmaUnvan();
const firmaEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function firmaLogoSvg(boyut, renk, id) {
  const l = FIRMA_LOGOLAR[id || firmaLogoId()] || FIRMA_LOGOLAR.freze;
  return '<svg class="firma-logo" width="' + boyut + '" height="' + boyut + '" viewBox="0 0 24 24" fill="none" stroke="' + (renk || firmaRenk()) + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-' + Math.round(boyut * 0.2) + 'px;flex:none">' + l[1] + '</svg>';
}
// Üst bar: logo + renkli ad (ad uzunsa kısaltılır)
const firmaUstHtml = () => '<span class="ad-yazi" style="color:' + firmaRenk() + '">' + firmaLogoSvg(14) + ' ' + firmaEsc(firmaAdi()) + '</span>';
// Açılış ekranı tabelası içeriği (SVG): logo + ad + alt satır
function firmaTabelaSvg() {
  const ad = firmaAdi(), r = firmaRenk(), boyut = Math.max(12, Math.min(22, Math.floor(246 / (Math.max(8, ad.length) * 0.6))));
  const unv = firmaUnvan().trim().toUpperCase();
  return '<g transform="translate(52 72) scale(1.35)" stroke="' + r + '" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + FIRMA_LOGOLAR[firmaLogoId()][1] + '</g>' +
    '<text x="207" y="88" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="' + boyut + '" fill="' + r + '">' + firmaEsc(ad) + '</text>' +
    '<text x="207" y="103" text-anchor="middle" font-family="Inter, sans-serif" font-weight="500" font-size="10" letter-spacing="2.5" fill="#b8afa3">' + (unv ? 'TALAŞLI İMALAT · ' + firmaEsc(unv) : 'TORNA · FREZE · TALAŞLI İMALAT') + '</text>';
}

// ---- Kurallar ----
function firmaAdKontrol(ad, tur) {
  ad = firmaTemiz(ad);
  if (ad.length < FIRMA_AD_MIN) return { ok: false, metin: 'Firma adı en az ' + FIRMA_AD_MIN + ' karakter olmalı.' };
  if (ad.length > FIRMA_AD_MAX) return { ok: false, metin: 'Firma adı en çok ' + FIRMA_AD_MAX + ' karakter olabilir.' };
  if (!/^[0-9A-Za-zÇĞİÖŞÜçğıöşü&.'\- ]+$/.test(ad) || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(ad)) return { ok: false, metin: 'Ad yalnızca harf, rakam, boşluk ve & . \' - içerebilir.' };
  const tam = firmaBirlestir(ad, tur);
  if (firmaSozcukVar(tam, FIRMA_YASAK)) return { ok: false, metin: 'Bu ad uygunsuz bir sözcük içeriyor. Başka bir ad dene.' };
  const marka = firmaSozcukVar(tam, FIRMA_MARKALAR);
  if (marka) return { ok: false, metin: 'Gerçek şirket ve marka adları kullanılamaz. Başka bir ad dene.' };
  if (S) {
    if (typeof siraKur === 'function') siraKur();
    const c = firmaCompact(tam);
    if (S.sira && S.sira.rakipler.some(r => firmaCompact(r.a) === c)) return { ok: false, metin: 'Bu ad oyundaki bir rakip firmaya ait. Başka bir ad dene.' };
  }
  return { ok: true, metin: '' };
}
function firmaOneri(tur) {
  const soy = (typeof SIRA_TR_SOYAD !== 'undefined' ? SIRA_TR_SOYAD : ['Yılmaz', 'Kaya', 'Demir']);
  for (let i = 0; i < 30; i++) { const a = soy[Math.floor(Math.random() * soy.length)]; if (firmaAdKontrol(a, tur).ok) return a; }
  return soy[0];
}
function firmaDegistirDurum() {
  const F = S.firma, gecen = S.gun - ((F && F.sonDegisim) || 0), kalan = Math.max(0, FIRMA_DEGISIM_GUN - gecen);
  return { bedava: !F || kalan === 0, kalan, ucret: FIRMA_DEGISIM_UCRET };
}

// ---- Kurulum / düzenleme ----
const firmaEkraniAcik = () => !!(UI.firmaKurulum && UI.firmaKurulum.mod !== 'degis');
function firmaKurulumAc(mod, hiz) {
  const F = (S && S.firma) || FIRMA_VARSAYILAN;
  UI.firmaKurulum = { mod, ad: mod === 'yeni' ? '' : F.ad, tur: F.tur, renk: F.renk, logo: F.logo, mesaj: '' };
  if (mod !== 'degis') { UI.firmaHiz = hiz || 1; hizAyarla(0); }
  else UI.modal = { tip: 'firmaad' };
}
function firmaKaydet() {
  const K = UI.firmaKurulum; if (!K) return;
  const eski = S.firma, tam0 = eski ? firmaBirlestir(eski.ad, eski.tur) : null;
  const k = firmaAdKontrol(K.ad, K.tur);
  if (!k.ok) { K.mesaj = k.metin; return; }
  const yeniTam = firmaBirlestir(K.ad, K.tur), adDegisti = !tam0 || firmaCompact(tam0) !== firmaCompact(yeniTam);
  if (K.mod === 'degis' && !adDegisti && eski && firmaBicim(K.ad) === eski.ad && K.tur === eski.tur) { /* yalnız renk/logo: ücretsiz */ }
  else if (K.mod === 'degis' && adDegisti) {
    const d = firmaDegistirDurum();
    if (!d.bedava) { if (S.para < d.ucret) { K.mesaj = 'Kasada ' + tl(d.ucret) + ' yok.'; return; } paraEkle(-d.ucret); bildir('Firma adı değiştirme ücreti: ' + tl(d.ucret) + '.', 'bilgi', { sev: 0, popup: false }); }
  }
  S.firma = { ad: firmaBicim(K.ad), tur: K.tur, renk: K.renk, logo: K.logo, kurGun: (eski && eski.kurGun) || S.gun, sonDegisim: (adDegisti && (K.mod === 'degis' || !eski)) ? S.gun : ((eski && eski.sonDegisim) || S.gun), holding: !!(eski && eski.holding) };
  S.atolyeAdi = firmaAdi();
  if (typeof siraKur === 'function' && S.sira) S.sira.adlar[firmaAdi()] = 1;
  const yeniler = K.mod !== 'degis';
  UI.firmaKurulum = null; UI.modal = null;
  if (yeniler) hizAyarla(UI.firmaHiz || 1);
  else bildir('Firma adı güncellendi: ' + firmaTamAd() + '.', 'iyi', { sev: 0, popup: false });
  kaydet();
}

// ---- Arayüz ----
function firmaEditorIc() {
  const K = UI.firmaKurulum, ad = firmaTemiz(K.ad), onizle = firmaBirlestir(ad || '...', K.tur);
  const d = K.mod === 'degis' ? firmaDegistirDurum() : null;
  let h = '';
  if (d) h += '<div class="alt">' + (d.bedava ? 'Bu yıl ücretsiz bir ad değişikliği hakkın var.' : 'Ad değişikliği yılda bir kez ücretsizdir (' + d.kalan + ' gün sonra). Şimdi değiştirmek <b>' + tl(d.ucret) + '</b> tutar. Yalnız renk ve logo değişimi ücretsiz.') + '</div>';
  h += '<div class="alt-baslik" style="margin:8px 0 2px">Firma adı</div>' +
    '<div style="display:flex;gap:8px"><input type="text" data-firma-ad="1" maxlength="' + FIRMA_AD_MAX + '" autocomplete="off" spellcheck="false" placeholder="örn. Yılmaz" value="' + firmaEsc(K.ad) + '" style="flex:1;min-width:0;padding:10px;border-radius:10px;background:#1c1a17;color:inherit;border:1px solid #3a352d;font-size:16px">' +
    '<button class="btn" data-act="firmaoner">Öner</button></div>' +
    '<div class="alt-baslik" style="margin:10px 0 4px">Firma türü</div><div class="segment" style="flex-wrap:wrap">' +
    FIRMA_TURLERI.map(t => '<button data-act="firmatur" data-t="' + t + '" class="' + (K.tur === t ? 'secili' : '') + '">' + t + '</button>').join('') + '</div>' +
    '<div class="alt-baslik" style="margin:10px 0 4px">Firma rengi</div><div style="display:flex;gap:10px;flex-wrap:wrap">' +
    FIRMA_RENKLER.map(([c, a]) => '<button class="btn" data-act="firmarenk" data-r="' + c + '" aria-label="' + a + '" style="flex:none;width:44px;min-width:44px;height:44px;padding:0;border-radius:50%;background:' + c + ';border:3px solid ' + (K.renk === c ? '#fff' : 'transparent') + '"></button>').join('') + '</div>' +
    '<div class="alt-baslik" style="margin:10px 0 4px">Logo</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' +
    Object.keys(FIRMA_LOGOLAR).map(id => '<button class="btn" data-act="firmalogo" data-l="' + id + '" style="flex-direction:column;gap:2px;padding:8px 4px;' + (K.logo === id ? 'border-color:' + K.renk + ';' : '') + '">' + firmaLogoSvg(28, K.logo === id ? K.renk : '#b8afa3', id) + '<small style="font-size:11px">' + FIRMA_LOGOLAR[id][0] + '</small></button>').join('') + '</div>' +
    '<div class="alt-baslik" style="margin:12px 0 4px">Tabela önizleme</div>' +
    '<div style="display:flex;align-items:center;gap:10px;padding:12px;border-radius:10px;background:#2f2b27;border:3px solid ' + K.renk + ';min-width:0">' + firmaLogoSvg(30, K.renk, K.logo) +
    '<b id="firmaOnizleme" style="font:700 18px var(--baslik,sans-serif);color:' + K.renk + ';overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">' + firmaEsc(onizle) + '</b></div>' +
    (K.mesaj ? '<div class="alt" style="color:var(--kotu,#e5614f)"><b>' + firmaEsc(K.mesaj) + '</b></div>' : '') +
    '<div class="butonlar"><button class="btn birincil" data-act="firmakaydet">' + (K.mod === 'degis' ? (d && !d.bedava && firmaCompact(firmaBirlestir(K.ad, K.tur)) !== firmaCompact(firmaAdi()) ? 'Kaydet (' + tl(d.ucret) + ')' : 'Kaydet') : (K.mod === 'eski' ? 'Kaydet' : 'Firmayı kur')) + '</button>' +
    (K.mod === 'degis' ? '<button class="btn" data-act="modalkapat">Vazgeç</button>' : (K.mod === 'eski' ? '<button class="btn" data-act="firmavarsayilan">Böyle kalsın (Akçay Hassas İşleme)</button>' : '')) + '</div>';
  return h;
}
function firmaEkraniIc() {
  const K = UI.firmaKurulum;
  return '<div class="sehir-ic"><h1>Firmanın adı ne olacak?</h1><p>' + (K.mod === 'eski' ? 'Kayıtlı oyununa bir firma adı ver. Ad; tabelada, üst barda, sıralamada ve törenlerde görünür.' : 'Adın, türün, renk ve logon tabelada, üst barda ve sıralamada görünür. Firma büyüdükçe adına Ltd. Şti. / A.Ş. kendiliğinden eklenir.') + '</p>' + firmaEditorIc() + '</div>';
}
function firmaAyarBlogu() {
  const d = firmaDegistirDurum();
  return '<div class="satir"><span>Firma</span><b style="text-align:right;color:' + firmaRenk() + '">' + firmaLogoSvg(14) + ' ' + firmaEsc(firmaTamAd()) + '</b></div>' +
    '<div class="butonlar"><button class="btn kucuk" data-act="firmaduzen">Adı / görünümü değiştir' + (d.bedava ? '' : ' (' + tl(d.ucret) + ')') + '</button>' +
    (S.gm ? '<button class="btn kucuk" data-act="firmaholding">' + (S.firma && S.firma.holding ? 'Holding adını kaldır' : 'Holding olsun') + '</button>' : '') + '</div>';
}
