/* =====================================================================
   art.js — Oyundaki tüm çizimler (hepsi kod içinde çizilmiş SVG).
   Tarz: üstten bakış, hafif çizgi film, sıcak renkler, koyu atölye teması.
   Animasyonlar yalnızca CSS transform/opacity ile yapılır; "hareketi azalt"
   ayarı açık cihazlarda style.css animasyonları tamamen durdurur.
   Burada fonksiyonlar HTML/SVG metni döndürür; ui.js yerleştirir.
   ===================================================================== */

const ART = (() => {
  // Animasyon fazı: arayüz her saat yeniden çizilse de animasyon kesintisiz görünsün
  const faz = sure => 'animation-delay:-' + ((performance.now() / 1000) % sure).toFixed(2) + 's';

  // Küçük sabit-tohumlu rastgele (doku her açılışta aynı olsun)
  const tohum = n => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };

  // ---------------------------------------------------------------
  // Beton zemin dokusu (CSS arka planı olarak kullanılır)
  // ---------------------------------------------------------------
  function zeminDoku() {
    const r = tohum(12345);
    let s = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">' +
      '<defs><radialGradient id="y1"><stop offset="0" stop-color="#0d0b09" stop-opacity=".55"/><stop offset=".6" stop-color="#16120e" stop-opacity=".3"/><stop offset="1" stop-color="#16120e" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="240" height="240" fill="#2B2825"/>';
    for (let i = 0; i < 150; i++) {                                   // beton tanecikleri
      const a = r() < .5;
      s += '<circle cx="' + (r() * 240).toFixed(1) + '" cy="' + (r() * 240).toFixed(1) + '" r="' + (0.5 + r() * 1.6).toFixed(1) + '" fill="' + (a ? '#3b3733' : '#1f1c19') + '" opacity="' + (0.35 + r() * .4).toFixed(2) + '"/>';
    }
    s += '<path d="M0 120H240M120 0V240" stroke="#1a1714" stroke-width="2" opacity=".7"/><path d="M0 121.5H240M121.5 0V240" stroke="#3d3833" stroke-width="1" opacity=".5"/>';   // derz çizgileri
    s += '<ellipse cx="62" cy="58" rx="26" ry="15" fill="url(#y1)"/><ellipse cx="70" cy="62" rx="12" ry="7" fill="url(#y1)"/>' +   // yağ lekeleri
      '<ellipse cx="186" cy="170" rx="22" ry="12" fill="url(#y1)" transform="rotate(-20 186 170)"/><ellipse cx="40" cy="196" rx="14" ry="8" fill="url(#y1)"/>';
    for (let i = 0; i < 9; i++) {                                      // çizikler
      const x = r() * 220, y = r() * 220, l = 10 + r() * 26, a = r() * Math.PI;
      s += '<path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l' + (Math.cos(a) * l).toFixed(1) + ' ' + (Math.sin(a) * l).toFixed(1) + '" stroke="#48423b" stroke-width=".9" opacity=".7" stroke-linecap="round"/>';
    }
    s += '<path d="M150 20q14 18 6 38t10 34" stroke="#1d1a17" stroke-width="1.2" fill="none" opacity=".7"/>';   // çatlak
    return s + '</svg>';
  }

  // ---------------------------------------------------------------
  // Duvar: takım panosu, çerçeveli fotoğraf, takvim, saat, floresan lambalar
  // ---------------------------------------------------------------
  // İSG görselleri: UI güncel durumu buraya yazar (KKD -> baret/gözlük; yangın tüpü ve uyarı levhaları duvarda)
  const isgG = { kkd: false, yangin: false, levha: false };
  const isgDuvar = (x0) => (isgG.yangin ? '<g transform="translate(' + x0 + ' 88)"><rect width="9" height="22" rx="3" fill="#c23a2b" stroke="#14110f"/><rect x="2" y="-3.500" width="5" height="4" rx="1" fill="#222"/><rect x="1.500" y="9" width="6" height="5" rx=".8" fill="#f4efe4"/></g>' : '') +
    (isgG.levha ? '<g transform="translate(' + (x0 + 16) + ' 80)"><path d="M10 0l10 18H0z" fill="#f5b83d" stroke="#14110f" stroke-width="1.200"/><rect x="9" y="6" width="2" height="6" fill="#14110f"/><rect x="9" y="13.500" width="2" height="2" fill="#14110f"/></g><g transform="translate(' + (x0 + 40) + ' 84)"><rect width="22" height="12" rx="2" fill="#2a9d5c" stroke="#14110f"/><path d="M5 6h9m-3-3l3 3-3 3" fill="none" stroke="#fff" stroke-width="1.400"/></g>' : '');
  function duvar(ay, gun, saat) {
    const sa = ((saat % 12) + 0) * 30, dk = 0;
    let delik = '';
    for (let y = 32; y < 104; y += 8) for (let x = 16; x < 138; x += 8) delik += '<circle cx="' + x + '" cy="' + y + '" r=".9"/>';
    return '<svg class="duvar-svg" viewBox="0 0 362 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="dv-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4036"/><stop offset="1" stop-color="#2d2823"/></linearGradient>' +
      '<radialGradient id="dv-h"><stop offset="0" stop-color="#fff3cf" stop-opacity=".55"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="dv-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b79a6c"/><stop offset="1" stop-color="#6b5539"/></linearGradient>' +
      '</defs>' +
      '<rect width="362" height="132" fill="url(#dv-d)"/>' + isgDuvar(150) +
      '<g stroke="#000" stroke-opacity=".08">' + Array.from({ length: 11 }, (_, i) => '<path d="M0 ' + (12 + i * 11) + 'H362"/>').join('') + '</g>' +
      '<rect y="118" width="362" height="14" fill="#1d1a17"/><rect y="118" width="362" height="2" fill="#3a352f"/>' +
      // tavan kirişi ve floresanlar
      '<rect width="362" height="9" fill="#1a1714"/>' +
      '<g stroke="#6b645a" stroke-width="1"><path d="M70 9V17M156 9V17M214 9V17M300 9V17"/></g>' +
      '<ellipse cx="113" cy="62" rx="82" ry="58" fill="url(#dv-h)" opacity=".5"/>' +
      '<rect x="66" y="16" width="94" height="4" rx="1" fill="#59534b"/><rect x="70" y="18" width="86" height="6" rx="3" fill="#f4f8ff"/>' +
      '<g class="titrek"><ellipse cx="257" cy="62" rx="82" ry="58" fill="url(#dv-h)" opacity=".5"/><rect x="210" y="16" width="94" height="4" rx="1" fill="#59534b"/><rect x="214" y="18" width="86" height="6" rx="3" fill="#f4f8ff"/></g>' +
      // takım panosu
      '<rect x="8" y="26" width="136" height="82" rx="4" fill="#6a5139" stroke="#3a2c1d" stroke-width="2"/><g fill="#3d2f20" opacity=".8">' + delik + '</g>' +
      '<g fill="#aeb5ba" stroke="#2a2420" stroke-width="1">' +
        [[24, 14], [40, 4], [56, -4]].map(([x, a]) => '<g transform="translate(' + x + ' 40) rotate(' + a + ')"><rect x="-2.6" y="6" width="5.2" height="46" rx="2.6"/><circle cy="4" r="7"/><circle cy="2" r="3" fill="#6a5139" stroke="none"/><rect x="-1.6" y="-4" width="3.2" height="6" fill="#6a5139" stroke="none"/></g>').join('') +
      '</g>' +
      '<g stroke="#2a2420" stroke-width="1"><rect x="76" y="40" width="62" height="6" rx="1" fill="#c9cfd3"/><rect x="76" y="40" width="5" height="24" rx="1" fill="#c9cfd3"/><rect x="100" y="46" width="7" height="13" rx="1" fill="#8f979c"/><rect x="112" y="46" width="3" height="16" fill="#c9cfd3"/>' +
        '<path d="M84 40v-3m6 3v-3m6 3v-3m6 3v-3m6 3v-3" stroke="#2a2420"/></g>' +
      '<g transform="translate(96 72) rotate(-24)"><rect x="-2.5" y="0" width="5" height="30" rx="2" fill="#8a5a33" stroke="#2a2420"/><rect x="-10" y="-8" width="20" height="9" rx="2" fill="#3b3f43" stroke="#14110f"/><rect x="-10" y="-8" width="20" height="3" fill="#80878d"/></g>' +
      '<g transform="translate(44 76)" fill="none" stroke="#c9cfd3" stroke-width="3" stroke-linecap="round"><path d="M0 0l10 26"/><path d="M14 0L6 26"/><circle cx="1" cy="-3" r="3" fill="#2a2420" stroke="#c9cfd3" stroke-width="1.5"/><circle cx="15" cy="-3" r="3" fill="#2a2420" stroke="#c9cfd3" stroke-width="1.5"/></g>' +
      '<g transform="translate(22 78)"><rect width="10" height="22" rx="2" fill="#b0402f" stroke="#2a2420"/><rect x="2" y="3" width="6" height="3" fill="#f0e6d2"/></g>' +
      // çerçeveli fotoğraf
      '<path d="M185 14L170 30M185 14L206 30" stroke="#9a8f7a" stroke-width=".8"/><circle cx="185" cy="14" r="1.8" fill="#c9c2b6"/>' +
      '<g transform="rotate(-2 185 62)"><rect x="160" y="30" width="52" height="66" rx="2" fill="#7b5a34" stroke="#3d2a14" stroke-width="2"/><rect x="166" y="36" width="40" height="54" fill="#dccdb2"/><rect x="169" y="39" width="34" height="48" fill="url(#dv-f)"/>' +
        '<circle cx="182" cy="56" r="5" fill="#4a3a26"/><path d="M174 80q0-15 8-15t8 15z" fill="#4a3a26"/><path d="M176 54q6-8 12 0z" fill="#33281a"/><rect x="190" y="66" width="11" height="14" rx="1" fill="#5a4630"/><circle cx="195" cy="62" r="3" fill="#5a4630"/>' +
        '<path d="M169 39l34 0-34 30z" fill="#fff" opacity=".13"/></g>' +
      // takvim
      '<g transform="translate(228 30)"><rect width="46" height="60" rx="3" fill="#efe7d6" stroke="#2a2420"/><rect width="46" height="15" rx="3" fill="#b8442f"/><circle cx="12" cy="3" r="2" fill="#2a2420"/><circle cx="34" cy="3" r="2" fill="#2a2420"/>' +
        '<text x="23" y="12" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="8.5" fill="#fff">' + String(ay).toLocaleUpperCase('tr-TR') + '</text>' +
        '<text x="23" y="42" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="22" fill="#2a2420">' + gun + '</text>' +
        '<g fill="#b9ae98">' + Array.from({ length: 6 }, (_, i) => '<rect x="' + (5 + i * 6.4) + '" y="49" width="4.4" height="3" rx=".6"/>').join('') + '</g></g>' +
      // saat
      '<g transform="translate(300 52)"><circle r="16" fill="#e9e2d2" stroke="#2a2420" stroke-width="2.5"/><g stroke="#2a2420" stroke-width="1.2"><path d="M0 -13V-10M13 0H10M0 13V10M-13 0H-10"/></g>' +
        '<path d="M0 0L0 -9" stroke="#2a2420" stroke-width="2.2" stroke-linecap="round" transform="rotate(' + sa + ')"/><path d="M0 0L0 -12" stroke="#b8442f" stroke-width="1.2" stroke-linecap="round" transform="rotate(' + dk + ')"/></g>' +
      // yangın tüpü
      '<g transform="translate(336 64)"><rect x="-6" y="0" width="12" height="38" rx="5" fill="#c23a2b" stroke="#2a2420"/><rect x="-3" y="-6" width="6" height="7" fill="#2a2420"/><rect x="-6" y="14" width="12" height="9" fill="#efe7d6"/><path d="M6 -3q8 4 6 14" stroke="#2a2420" stroke-width="1.5" fill="none"/></g>' +
      '</svg>';
  }

  // ---------------------------------------------------------------
  // Köşe: çay ocağı + malzeme kasaları
  // ---------------------------------------------------------------
  function kose() {
    return '<svg class="kose-svg" viewBox="0 0 362 80" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<rect x="6" y="10" width="124" height="62" rx="6" fill="#6a5139" stroke="#2a1d10" stroke-width="2"/><rect x="10" y="14" width="116" height="54" rx="4" fill="#7a5d40" opacity=".7"/>' +
      // iki gözlü ocak
      '<rect x="16" y="20" width="62" height="42" rx="4" fill="#3b3f43" stroke="#14110f" stroke-width="1.5"/>' +
      '<circle cx="34" cy="41" r="13" fill="#1d1f21" stroke="#6b7177" stroke-width="1.5"/><circle cx="34" cy="41" r="8" fill="none" stroke="#e0703a" stroke-width="1.2" opacity=".7"/>' +
      '<circle cx="60" cy="41" r="11" fill="#1d1f21" stroke="#6b7177" stroke-width="1.5"/>' +
      // çaydanlık takımı (üstten)
      '<circle cx="34" cy="41" r="12" fill="#b9bfc4" stroke="#4b5156" stroke-width="1.5"/><circle cx="34" cy="41" r="8" fill="#d6dbde"/><circle cx="34" cy="41" r="2.3" fill="#4b5156"/><path d="M45 41h8" stroke="#4b5156" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="60" cy="41" r="9" fill="#c8cdd1" stroke="#4b5156" stroke-width="1.5"/><circle cx="60" cy="41" r="2" fill="#4b5156"/>' +
      '<g class="buhar"><path d="M30 28q-4-5 0-9t0-8" fill="none" stroke="#e9e2d2" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></g>' +
      '<g class="buhar b2"><path d="M62 30q-4-5 0-9t0-8" fill="none" stroke="#e9e2d2" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></g>' +
      // ince belli bardaklar + tabak
      '<g><circle cx="98" cy="30" r="9" fill="#efe7d6" stroke="#9a8f7a"/><circle cx="98" cy="30" r="5.5" fill="#c0561f"/><circle cx="96" cy="28.5" r="1.4" fill="#fff" opacity=".6"/>' +
        '<circle cx="110" cy="52" r="9" fill="#efe7d6" stroke="#9a8f7a"/><circle cx="110" cy="52" r="5.5" fill="#c0561f"/><rect x="95" y="48" width="5" height="5" rx="1" fill="#fff" stroke="#c9c2b6" stroke-width=".6"/></g>' +
      '<circle cx="146" cy="52" r="10" fill="#3a352f" stroke="#1a1714" stroke-width="1.5"/><circle cx="146" cy="52" r="7" fill="#8a6a47"/>' +
      // malzeme kasaları ve süpürge
      '<g stroke="#1a1714" stroke-width="1.5"><rect x="190" y="16" width="52" height="40" rx="3" fill="#8a6a47"/><path d="M190 36H242M216 16V56" stroke="#5f472d"/><rect x="198" y="46" width="52" height="28" rx="3" fill="#a07d54"/><path d="M198 60H250M224 46V74" stroke="#6f5434"/></g>' +
      '<g transform="translate(270 8) rotate(12)"><rect x="-1.5" y="0" width="3" height="56" rx="1.5" fill="#8a6a47" stroke="#1a1714"/><path d="M-8 56h16l3 14h-22z" fill="#cdb87a" stroke="#1a1714"/></g>' +
      '<g fill="#aeb5ba" stroke="#1a1714" stroke-width="1.2"><rect x="296" y="22" width="44" height="7" rx="3.5"/><rect x="300" y="34" width="44" height="7" rx="3.5"/><rect x="294" y="46" width="44" height="7" rx="3.5"/><rect x="304" y="58" width="44" height="7" rx="3.5"/></g>' +
      '<g fill="#d6dbde" opacity=".7"><rect x="298" y="23" width="30" height="2" rx="1"/><rect x="302" y="35" width="30" height="2" rx="1"/><rect x="296" y="47" width="30" height="2" rx="1"/><rect x="306" y="59" width="30" height="2" rx="1"/></g>' +
      '</svg>';
  }

  // Kapı + kapının yanında iş ayakkabısı rafı
  function kapi() {
    return '<svg class="obje-svg" viewBox="0 0 90 56" aria-hidden="true">' +
      '<rect x="2" y="4" width="34" height="48" rx="3" fill="#3a2c1d" stroke="#14110f" stroke-width="1.5"/><rect x="5" y="7" width="28" height="42" rx="2" fill="#6a5139"/><rect x="9" y="11" width="20" height="14" rx="1.5" fill="#9fc6d6" opacity=".55"/><circle cx="28" cy="34" r="2" fill="#f5b83d"/>' +
      '<path d="M5 49A28 28 0 0 1 33 49" fill="none" stroke="#f5b83d" stroke-width="1" stroke-dasharray="2 2" opacity=".7"/>' +
      '<rect x="46" y="14" width="40" height="34" rx="3" fill="#4b3a28" stroke="#14110f" stroke-width="1.5"/><path d="M46 31H86" stroke="#14110f" stroke-width="1.5"/>' +
      '<g fill="#1f1c19" stroke="#8a8378" stroke-width=".8"><path d="M51 18q8-3 10 3t-2 8h-8z"/><path d="M65 18q8-3 10 3t-2 8h-8z"/></g><g fill="#8a5a2c" stroke="#14110f" stroke-width=".8"><path d="M51 35q8-3 10 3t-2 8h-8z"/><path d="M65 35q8-3 10 3t-2 8h-8z"/></g>' +
      '</svg>';
  }

  function raf() {
    return '<svg class="obje-svg" viewBox="0 0 90 56" aria-hidden="true">' +
      '<rect x="4" y="6" width="82" height="44" rx="3" fill="#3a352f" stroke="#14110f" stroke-width="1.5"/><path d="M4 21H86M4 36H86" stroke="#14110f" stroke-width="2"/>' +
      '<g stroke="#14110f" stroke-width="1"><circle cx="14" cy="14" r="5" fill="#c9cfd3"/><circle cx="26" cy="14" r="5" fill="#d9a35b"/><circle cx="38" cy="14" r="5" fill="#aeb5ba"/><rect x="50" y="9" width="30" height="10" rx="2" fill="#8a6a47"/>' +
      '<rect x="9" y="25" width="26" height="9" rx="4.5" fill="#c9cfd3"/><rect x="39" y="25" width="26" height="9" rx="4.5" fill="#aeb5ba"/><circle cx="76" cy="29.5" r="5" fill="#d9a35b"/>' +
      '<rect x="8" y="40" width="22" height="8" rx="2" fill="#a07d54"/><rect x="34" y="40" width="22" height="8" rx="2" fill="#8a6a47"/><rect x="60" y="40" width="22" height="8" rx="2" fill="#a07d54"/></g></svg>';
  }

  function camMasasi(mesgul) {
    return '<svg class="obje-svg" viewBox="0 0 90 56" aria-hidden="true">' +
      '<rect x="3" y="6" width="84" height="46" rx="4" fill="#6a5139" stroke="#14110f" stroke-width="1.5"/>' +
      '<rect x="12" y="10" width="40" height="26" rx="3" fill="#1d1f21" stroke="#aeb5ba" stroke-width="2"/><rect x="15" y="13" width="34" height="20" rx="1.5" fill="#0d2230"/>' +
      '<g stroke="#6BE08A" stroke-width="1.2" stroke-linecap="round" class="' + (mesgul ? 'kod' : '') + '" opacity="' + (mesgul ? 1 : .45) + '"><path d="M18 17h14M18 21h22M21 25h12M18 29h18"/></g>' +
      '<rect x="16" y="40" width="32" height="8" rx="2" fill="#3b3f43" stroke="#14110f"/><g fill="#8f979c"><rect x="19" y="42" width="4" height="2"/><rect x="25" y="42" width="4" height="2"/><rect x="31" y="42" width="4" height="2"/><rect x="37" y="42" width="4" height="2"/></g>' +
      '<g transform="rotate(-6 70 28)"><rect x="58" y="12" width="24" height="30" rx="2" fill="#f5b83d" stroke="#14110f"/><path d="M62 19h16M62 24h16M62 29h10" stroke="#14110f" stroke-width="1" opacity=".6"/></g>' +
      '</svg>';
  }

  // ---------------------------------------------------------------
  // Personel: üstten bakış küçük insan figürleri
  // ---------------------------------------------------------------
  const ROLLER = {
    operator: { govde: '#3F7CC0', kol: '#336aa6', sapka: 'baret', renk: '#F2C230' },
    stajyer:  { govde: '#E48A2E', kol: '#c9741f', sapka: 'kep',   renk: '#B8561A' },
    sorumlu:  { govde: '#8C9298', kol: '#767c82', sapka: 'baret', renk: '#F4F4F2' },
    patron:   { govde: '#2F2B27', kol: '#24211e', sapka: 'kasket', renk: '#F5B83D' },
    camci:    { govde: '#2E9C8F', kol: '#25857a', sapka: 'kulaklik', renk: '#2a2a2a' }
  };
  function kisi(rol, calis, px, soluk) {
    const r = ROLLER[rol] || ROLLER.operator;
    const kkd = isgG.kkd && (rol === 'operator' || rol === 'stajyer' || rol === 'camci') ? '<path d="M11.500 14.500a8.500 8.500 0 0 1 17 0z" fill="#f2c200" stroke="#14110f" stroke-width="1"/><rect x="18.500" y="6" width="3" height="4" rx="1" fill="#f2c200" stroke="#14110f" stroke-width=".8"/><rect x="13.500" y="16" width="13" height="3.400" rx="1.500" fill="#9ad7ff" fill-opacity=".7" stroke="#14110f" stroke-width=".7"/>' : '';
    let sapka = '';
    if (r.sapka === 'baret') sapka = '<ellipse cx="20" cy="15.5" rx="9" ry="8.5" fill="' + r.renk + '" stroke="#14110f" stroke-width="1"/><path d="M12 19q8 5 16 0" fill="none" stroke="#14110f" stroke-width="1" opacity=".5"/><ellipse cx="17" cy="12" rx="3.5" ry="2" fill="#fff" opacity=".45"/><rect x="18.8" y="7.5" width="2.4" height="15" fill="#000" opacity=".12"/>';
    else if (r.sapka === 'kep') sapka = '<circle cx="20" cy="15" r="8" fill="' + r.renk + '" stroke="#14110f" stroke-width="1"/><path d="M13 19.5q7 6 14 0q-7 2-14 0z" fill="#8c3f10" stroke="#14110f" stroke-width="1"/><circle cx="20" cy="15" r="1.6" fill="#E48A2E"/>';
    else if (r.sapka === 'kasket') sapka = '<ellipse cx="20" cy="15.5" rx="9" ry="8" fill="' + r.renk + '" stroke="#14110f" stroke-width="1"/><path d="M12.5 20q7.5 6 15 0q-7.500 2-15 0z" fill="#b8862d" stroke="#14110f" stroke-width="1"/><circle cx="20" cy="15" r="1.6" fill="#14110f" opacity=".5"/>';
    else sapka = '<path d="M12.5 15a7.5 7.5 0 0 1 15 0" fill="#2a2a2a"/><path d="M11.5 17a8.5 8.5 0 0 1 17 0" fill="none" stroke="#d6dbde" stroke-width="2"/><rect x="9.5" y="15" width="3" height="5" rx="1.5" fill="#d6dbde"/><rect x="27.5" y="15" width="3" height="5" rx="1.5" fill="#d6dbde"/>';
    return '<svg class="kisi ' + (calis ? 'calis' : '') + (soluk ? ' soluk' : '') + '" viewBox="0 0 40 40" style="' + (px ? 'width:' + px + 'px;height:' + px + 'px;' : '') + (calis ? faz(1.4) : '') + '" aria-hidden="true">' +
      '<ellipse cx="20" cy="31" rx="14" ry="4.5" fill="#000" opacity=".3"/>' +
      '<ellipse cx="6.5" cy="25" rx="4" ry="8" fill="' + r.kol + '" stroke="#14110f" stroke-width="1"/><ellipse cx="33.5" cy="25" rx="4" ry="8" fill="' + r.kol + '" stroke="#14110f" stroke-width="1"/>' +
      '<circle cx="6.5" cy="32" r="2.4" fill="#e8b88a"/><circle cx="33.5" cy="32" r="2.4" fill="#e8b88a"/>' +
      '<ellipse cx="20" cy="26" rx="13" ry="9" fill="' + r.govde + '" stroke="#14110f" stroke-width="1"/>' +
      '<path d="M9 25h22" stroke="#fff" stroke-width="1.6" opacity=".35"/><rect x="24" y="28" width="5" height="4" rx="1" fill="#000" opacity=".18"/>' +
      '<circle cx="20" cy="17" r="7.4" fill="#e8b88a" stroke="#14110f" stroke-width="1"/>' + sapka + kkd + '</svg>';
  }

  // Hamza Usta (Stajyer sorumlusu): sakallı, iş tulumlu usta portresi
  function hamza(px) {
    return '<svg class="hamza-portre" viewBox="0 0 40 40" style="width:' + (px || 56) + 'px;height:' + (px || 56) + 'px" aria-hidden="true">' +
      '<rect x="1" y="1" width="38" height="38" rx="8" fill="#2a2f33" stroke="#F5B83D" stroke-width="1.4"/>' +
      '<path d="M5 39q0-9 10-11h10q10 2 10 11z" fill="#2F5F8F" stroke="#14110f" stroke-width="1"/>' +
      '<path d="M14 28l3 9M26 28l-3 9" stroke="#e0b24a" stroke-width="2" stroke-linecap="round"/><rect x="17" y="32" width="6" height="5" rx="1" fill="#244b73" stroke="#14110f" stroke-width=".8"/>' +
      '<path d="M15.500 27.500l4.500 4l4.500-4" fill="#d9d4c7" stroke="#14110f" stroke-width=".8"/>' +
      '<ellipse cx="12.500" cy="17" rx="1.800" ry="2.600" fill="#d9a77c" stroke="#14110f" stroke-width=".7"/><ellipse cx="27.500" cy="17" rx="1.800" ry="2.600" fill="#d9a77c" stroke="#14110f" stroke-width=".7"/>' +
      '<circle cx="20" cy="16.500" r="7.800" fill="#e2b088" stroke="#14110f" stroke-width="1"/>' +
      '<path d="M12.200 18.500q0 10.500 7.800 10.500q7.800 0 7.800-10.500q-3 4.200-7.800 4.200q-4.800 0-7.800-4.200z" fill="#cfcfca" stroke="#14110f" stroke-width=".9"/>' +
      '<path d="M15.500 21.500q4.500-2.500 9 0q-4.500 1.800-9 0z" fill="#e8e8e3" stroke="#14110f" stroke-width=".6"/>' +
      '<circle cx="17" cy="15.500" r=".9" fill="#14110f"/><circle cx="23" cy="15.500" r=".9" fill="#14110f"/><path d="M15.200 13.500q1.800-1.200 3.600 0M21.200 13.500q1.800-1.200 3.600 0" stroke="#bdbdb8" stroke-width="1.200" fill="none" stroke-linecap="round"/>' +
      '<path d="M11.800 12.500q0-7 8.200-7q8.200 0 8.200 7q-8.200-2.500-16.400 0z" fill="#5d5648" stroke="#14110f" stroke-width="1"/><path d="M11.500 12.800q8.500-2.800 17 0l1.500 1.200q-10.200-2.200-20 0z" fill="#46402f" stroke="#14110f" stroke-width=".8"/>' +
      '</svg>';
  }

  // ---------------------------------------------------------------
  // Makine: üstten görünüş (eski = Anadolu VM-600 tarzı, modern = beyaz-gri)
  // ---------------------------------------------------------------
  function makine(o) {
    const id = o.id, eski = o.gorsel !== 'modern' && o.gorsel !== 'torna' && o.gorsel !== 'kopru' && o.gorsel !== 'hassas' && o.gorsel !== 'anadolu';
    const k = o.k;
    const calis = k === 'calisiyor';
    const kirmizi = k === 'ariza' || k === 'uc';
    const gov = eski ? '#5E7A62' : '#D9DCDF', koyu = eski ? '#46604C' : '#B2B8BD', ust = eski ? '#718F75' : '#EEF0F2';
    const pnl = eski ? '#3F4E44' : '#2E3A44';
    const spin = calis ? ' class="spin" style="' + faz(.5) + '"' : '';
    let fx = '';
    if (calis) {
      const talas = [[-16, -9], [14, -11], [-12, 10], [17, 8], [2, -14], [-5, 13]];
      if (false) fx = talas.map(([dx, dy], i) => '<circle class="tp" cx="63" cy="61" r="' + (i % 2 ? 1.3 : 1) + '" fill="' + (i % 3 ? '#e9e3d6' : '#ffd98a') + '" style="--dx:' + dx + 'px;--dy:' + dy + 'px;animation-duration:' + (0.7 + i * 0.09).toFixed(2) + 's;' + faz(0.7 + i * 0.09) + '"/>').join('') +
        [[57, 55], [69, 56], [63, 52]].map(([x, y], i) => '<circle class="dm" cx="' + x + '" cy="' + y + '" r="1.3" fill="#7fd0ff" style="animation-duration:' + (0.55 + i * 0.12).toFixed(2) + 's;' + faz(0.55 + i * 0.12) + '"/>').join('');
    }
    const kule = (renk, yanik, ad) => '<rect x="142.500" y="' + ad + '" width="10" height="7" rx="2.500" fill="' + renk + '" opacity="' + (yanik ? 1 : .22) + '"' + (yanik && renk === '#ff4d3d' ? ' class="kule-yan" style="' + faz(.8) + '"' : '') + '/>';
    const kuleIsik = kirmizi ? '#ff4d3d' : calis ? '#5be37d' : '#ffc83d';
    const kuleY = kirmizi ? 2 : calis ? 19 : 10.5;
    const eskiPanel =
      '<rect x="122" y="30" width="26" height="14" rx="1.5" fill="#0e1a10" stroke="#222"/><path d="M124 39h6l2-4 3 6 3-3h8" stroke="#6BE08A" stroke-width="1" fill="none" opacity="' + (calis ? 1 : .5) + '"/>' +
      '<circle cx="128" cy="55" r="5" fill="#cfc7b4" stroke="#222"/><path d="M128 55l3-3" stroke="#222" stroke-width="1"/><circle cx="142" cy="55" r="5" fill="#cfc7b4" stroke="#222"/><path d="M142 55l-2-4" stroke="#222" stroke-width="1"/>' +
      '<g fill="#222"><rect x="123" y="65" width="5" height="3" rx="1"/><rect x="132" y="65" width="5" height="3" rx="1"/><rect x="141" y="65" width="5" height="3" rx="1"/></g>' +
      '<circle cx="128" cy="80" r="4.5" fill="#b8321f" stroke="#222"/><circle cx="141" cy="80" r="3.5" fill="#3d9a52" stroke="#222"/>';
    const modernPanel =
      '<rect x="121" y="29" width="28" height="24" rx="2" fill="#0d2230" stroke="#6fd3e8" stroke-width="1"/><path d="M123 33h24" stroke="#6fd3e8" stroke-width="1.4" opacity=".6"/>' +
      '<g fill="#3fb8d8" opacity="' + (calis ? 1 : .5) + '"><rect x="124" y="46" width="3" height="4"/><rect x="129" y="43" width="3" height="7"/><rect x="134" y="40" width="3" height="10"/><rect x="139" y="44" width="3" height="6"/></g><path d="M124 40q6-5 10 0t12-3" stroke="#6BE08A" stroke-width="1" fill="none"/>' +
      '<g fill="#8f979c" stroke="#5a6168" stroke-width=".5">' + [0, 1, 2].flatMap(r => [0, 1, 2].map(c => '<rect x="' + (123 + c * 9) + '" y="' + (58 + r * 7) + '" width="7" height="5" rx="1"/>')).join('') + '</g>' +
      '<circle cx="135" cy="84" r="5.5" fill="#f5b83d" stroke="#222"/><circle cx="135" cy="84" r="3.6" fill="#c23a2b" stroke="#222" stroke-width=".6"/>';
    const eskilik = eski ?
      '<ellipse cx="30" cy="30" rx="7" ry="2.2" fill="#8a6a4a" opacity=".6"/><ellipse cx="104" cy="86" rx="6" ry="2" fill="#8a6a4a" opacity=".55"/><path d="M96 86l9-3M30 88l11-2M108 30l-4 6" stroke="#b6ae9c" stroke-width="1" opacity=".6"/><path d="M13 26l6 0-6 6z" fill="#9a8f7a" opacity=".9"/><path d="M113 91l-7 0 7-6z" fill="#9a8f7a" opacity=".9"/>' : '<path d="M13 88h100" stroke="#3f7cc0" stroke-width="3"/><path d="M13 30h100" stroke="#f5f7f8" stroke-width="1" opacity=".6"/>';
    // robot hücresi: sarı güvenlik çiti + küçük turuncu robot kol + besleme paleti
    const robotSvg = !o.robot ? '' :
      '<g><rect x="3.500" y="17" width="153" height="83" rx="4" fill="none" stroke="#F5C400" stroke-width="2.200"/><rect x="3.500" y="22" width="153" height="73" rx="3" fill="none" stroke="#F5C400" stroke-width=".7" opacity=".7" stroke-dasharray="3 3"/>' +
      [3.5, 43, 82, 121, 156.5].map(x => '<rect x="' + (x - 1.4) + '" y="15" width="2.8" height="7" fill="#F5C400" stroke="#14110f" stroke-width=".5"/>').join('') +
      '<rect x="8" y="66" width="17" height="8" rx="1" fill="#6b645a" stroke="#14110f" stroke-width=".6"/><g fill="#cfc8bc"><circle cx="12" cy="70" r="1.800"/><circle cx="17" cy="70" r="1.800"/><circle cx="22" cy="70" r="1.800"/></g>' +
      '<circle cx="22" cy="92" r="5" fill="#4a4f55" stroke="#14110f"/><g stroke-linecap="round" stroke="#F26B1D"><path d="M22 92L32 80" stroke-width="4"/>' +
      '<g>' + (calis && (typeof animAcik !== 'function' || animAcik()) ? '<animateTransform attributeName="transform" type="rotate" values="-10 32 80;12 32 80;-10 32 80" dur="2.400s" repeatCount="indefinite"/>' : '') + '<path d="M32 80L46 86" stroke-width="3.400"/><rect x="44" y="83.500" width="6" height="5" rx="1" fill="#2a2a2a" stroke="#14110f" stroke-width=".6"/></g></g><circle cx="32" cy="80" r="2.800" fill="#FF9A4D" stroke="#14110f" stroke-width=".6"/></g>';
    const karanlikSvg = o.karanlik ? '<rect x="0" y="0" width="160" height="104" fill="#03050a" opacity=".8"/>' : '';
    return '<svg class="mk-svg" viewBox="0 0 160 104" aria-hidden="true">' +
      '<defs><pattern id="hz' + id + '" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#191715"/><rect width="12" height="6" fill="#F5B83D"/></pattern>' +
      '<radialGradient id="kg' + id + '"><stop offset="0" stop-color="' + kuleIsik + '" stop-opacity=".9"/><stop offset="1" stop-color="' + kuleIsik + '" stop-opacity="0"/></radialGradient></defs>' +
      // güvenlik şeridi ve zemin
      '<rect x="1" y="14" width="158" height="89" rx="8" fill="url(#hz' + id + ')"/><rect x="7" y="20" width="146" height="77" rx="5" fill="#2B2825"/><rect x="7" y="20" width="146" height="77" rx="5" fill="#000" opacity=".12"/>' +
      '<ellipse cx="64" cy="95" rx="50" ry="3" fill="#000" opacity=".25"/>' +
      // gövde
      '<rect x="13" y="26" width="102" height="66" rx="6" fill="' + gov + '" stroke="#14110f" stroke-width="1.6"/><rect x="13" y="26" width="102" height="9" rx="5" fill="' + ust + '"/>' + eskilik +
      // kapı ve cam
      '<rect x="19" y="37" width="90" height="46" rx="3" fill="' + koyu + '" stroke="#14110f" stroke-width="1.2"/><rect x="22" y="40" width="84" height="40" rx="2" fill="#18252b"/>' +
      // içerisi: tabla, mengene, iş parçası
      '<rect x="27" y="55" width="74" height="18" rx="2" fill="#8b9298"/><g stroke="#6b7177" stroke-width="1"><path d="M27 60H101M27 64H101M27 68H101"/></g>' +
      '<rect x="49" y="49" width="28" height="24" rx="2" fill="#566069" stroke="#2c3338"/><rect x="49" y="56" width="28" height="10" fill="#3d464d"/><rect x="77" y="60" width="7" height="3" rx="1" fill="#9aa2a8"/><circle cx="86" cy="61.5" r="2.4" fill="#c9cfd3"/>' +
      '<rect x="56" y="53" width="14" height="16" rx="1.5" fill="#cfc8bc" stroke="#6b6558" stroke-width=".7"/><circle cx="63" cy="61" r="2.4" fill="#2B2825"/>' +
      '<g transform="translate(63 61)"><g' + spin + '><circle r="6.5" fill="#6a737a" stroke="#c0c6ca" stroke-width="1"/><path d="M-5.5 0H5.5M0 -5.5V5.5M-3.9 -3.9L3.9 3.9M3.9 -3.9L-3.9 3.9" stroke="#e7ebee" stroke-width="1.3" stroke-linecap="round"/><circle r="1.7" fill="#ffd98a"/></g></g>' +
      fx +
      '<path d="M22 40h50l-34 40H22z" fill="#fff" opacity=".1"/><path d="M95 40h11v40h-18z" fill="#fff" opacity=".05"/><rect x="102" y="55" width="3" height="12" rx="1" fill="#cfcfcf"/>' +
      // kontrol paneli
      '<rect x="118" y="26" width="35" height="66" rx="4" fill="' + pnl + '" stroke="#14110f" stroke-width="1.4"/>' + (eski ? eskiPanel : modernPanel) +
      robotSvg + karanlikSvg +
      // ışık kulesi
      '<circle cx="147.500" cy="' + (kuleY + 4) + '" r="12" fill="url(#kg' + id + ')" opacity=".75"' + (kirmizi ? ' class="kule-yan" style="' + faz(.8) + '"' : '') + '/>' +
      '<rect x="140" y="0" width="15" height="29" rx="4" fill="#2a2a2a" stroke="#14110f"/>' + kule('#ff4d3d', kirmizi, 2) + kule('#ffc83d', !calis && !kirmizi, 10.5) + kule('#5be37d', calis, 19) +
      (o.gorsel === 'torna' ? '<g stroke="#14110f" stroke-width="1.2"><rect x="12" y="44" width="22" height="30" rx="4" fill="#5a6b78"/><circle cx="39" cy="59" r="11" fill="#c5ccd2"/><circle cx="39" cy="59" r="5" fill="#2a2a2a"/><rect x="46" y="55" width="52" height="8" rx="2" fill="#9aa4ab"/><rect x="98" y="50" width="14" height="18" rx="2" fill="#e08a1e"/></g>' : '') +
      (o.gorsel === 'kopru' ? '<g stroke="#14110f" stroke-width="1.3"><rect x="9" y="20" width="6" height="76" fill="#f5b83d"/><rect x="111" y="20" width="6" height="76" fill="#f5b83d"/><rect x="9" y="52" width="108" height="9" rx="2" fill="#f5b83d"/><rect x="52" y="49" width="22" height="15" rx="2" fill="#e08a1e"/><circle cx="63" cy="56" r="3" fill="#2a2a2a"/></g>' : '') +
      (o.gorsel === 'hassas' ? '<g stroke="#14110f" stroke-width="1.2"><rect x="13" y="26" width="102" height="4" fill="#2fb5a8"/><path d="M31 76q32-30 64 0" fill="none" stroke="#2fb5a8" stroke-width="3"/><circle cx="63" cy="74" r="4" fill="#9fe7df"/><rect x="84" y="28" width="26" height="7" rx="2" fill="#0d2230" stroke="#2fb5a8"/></g><text x="97" y="34" font-size="6" font-weight="700" fill="#2fb5a8" text-anchor="middle">' + (o.etiket || '5X') + '</text>' : '') +
      '</svg>';
  }

  // ---------------------------------------------------------------
  // Talaş: spiral talaşlar, kova, yerdeki birikinti
  // ---------------------------------------------------------------
  function spiral(cx, cy, s, rot, parlak) {
    let d = '';
    for (let t = 0; t <= 14; t += 0.7) {
      const rr = (0.5 + t * 0.62) * s, a = t * 0.9 + rot;
      d += (t ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a) * 0.85).toFixed(1);
    }
    return '<path d="' + d + '" fill="none" stroke="' + (parlak ? '#7f8a92' : '#8d8576') + '" stroke-width="' + (2.1 * s / 1.5).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + (parlak ? '#fff8dd' : '#efe9dc') + '" stroke-width="' + (0.9 * s / 1.5).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>';
  }
  const SPIRALLER = [[0, 0, 1.2, 0], [-5, 3, 1.0, 1.4], [5, -3, 1.1, 2.6], [-3, -5, 0.9, 3.8], [6, 5, 1.0, 5], [-7, -1, 0.9, 0.6], [2, 6, 1.0, 2], [0, -7, 0.8, 4.4], [8, 0, 0.9, 1.1], [-6, 6, 0.8, 3.3]];

  function kova(yuzde, tasma) {
    const y = Math.max(0, Math.min(100, yuzde));
    const n = y < 4 ? 0 : Math.min(10, Math.ceil(y / 11));
    const rad = 3 + 15 * y / 100;
    return '<svg class="obje-svg kova-svg" viewBox="0 0 64 56" aria-hidden="true">' +
      '<defs><radialGradient id="kp"><stop offset="0" stop-color="#d9d2c3"/><stop offset="1" stop-color="#8d8576"/></radialGradient></defs>' +
      '<ellipse cx="32" cy="50" rx="22" ry="4" fill="#000" opacity=".3"/>' +
      '<circle cx="32" cy="28" r="23" fill="#4b4841" stroke="#14110f" stroke-width="1.5"/><circle cx="32" cy="28" r="19" fill="#1d1a17" stroke="#6b645a" stroke-width="1"/>' +
      (y > 3 ? '<circle cx="32" cy="28" r="' + rad.toFixed(1) + '" fill="url(#kp)"/>' : '') +
      SPIRALLER.slice(0, n).map(([dx, dy, s, r]) => spiral(32 + dx * rad / 17, 28 + dy * rad / 17, s * (0.7 + y / 200), r, false)).join('') +
      (tasma ? spiral(6, 48, 1.3, 1, true) + spiral(58, 46, 1.2, 3, true) + spiral(50, 6, 1.1, 5, true) : '') +
      '</svg>';
  }

  // Yerdeki talaş birikintisi: parlak spiraller
  function yerTalas(seviye) {
    const n = Math.max(3, Math.min(10, Math.round(3 + seviye * 7)));
    return '<svg viewBox="-34 -22 68 44" aria-hidden="true"><ellipse cx="0" cy="3" rx="30" ry="15" fill="#000" opacity=".22"/>' +
      SPIRALLER.slice(0, n).map(([dx, dy, s, r]) => spiral(dx * 2, dy * 1.2, s * 0.95, r, r > 2)).join('') +
      '<circle class="isilti" cx="-14" cy="-6" r="1.6" fill="#fff" style="' + faz(1.6) + '"/><circle class="isilti" cx="12" cy="4" r="1.3" fill="#fff" style="animation-delay:-.7s"/></svg>';
  }

  // ---------------------------------------------------------------
  // Açılış ekranı: eski dükkânın önü
  // ---------------------------------------------------------------
  function acilis() {
    let tugla = '';
    for (let y = 150; y < 330; y += 12) for (let x = ((y / 12) % 2 ? -14 : 0); x < 400; x += 28) tugla += '<rect x="' + x + '" y="' + y + '" width="26" height="10" rx="1"/>';
    return '<svg class="acilis-svg" viewBox="0 0 390 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="ac-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d2a3a"/><stop offset=".55" stop-color="#8a4a3a"/><stop offset="1" stop-color="#e0903a"/></linearGradient>' +
      '<linearGradient id="ac-k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d8b86"/><stop offset="1" stop-color="#5d5b57"/></linearGradient>' +
      '<radialGradient id="ac-i"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="ac-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf70"/><stop offset="1" stop-color="#b3722a"/></linearGradient></defs>' +
      '<rect width="390" height="640" fill="url(#ac-g)"/>' +
      '<g fill="#ffe9c4">' + [[30, 40], [90, 90], [150, 30], [210, 70], [260, 22], [60, 150], [130, 120], [20, 210], [180, 160], [250, 130], [340, 30], [370, 110]].map(([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 3 ? 1 : 1.6) + '" opacity="' + (0.5 + (i % 4) * 0.12) + '"/>').join('') + '</g>' +
      '<g transform="translate(0 240)">' +
      '<circle cx="320" cy="92" r="34" fill="#ffe3a8" opacity=".85"/><circle cx="320" cy="92" r="52" fill="#ffe3a8" opacity=".18"/>' +
      '<path d="M0 150l40-26 30 18 42-34 36 30 40-24 50 30 40-22 50 28 62-30v60H0z" fill="#4a2f3b" opacity=".7"/>' +
      // bina
      '<rect x="14" y="132" width="362" height="206" fill="#6e4a3a"/><g fill="#5a3a2c">' + tugla + '</g>' +
      '<rect x="14" y="132" width="362" height="12" fill="#3d2a22"/><rect x="8" y="126" width="374" height="9" rx="2" fill="#2e211b"/>' +
      // yan pencere
      '<rect x="302" y="190" width="56" height="64" rx="3" fill="#1f1a17" stroke="#3d2a22" stroke-width="5"/><rect x="306" y="194" width="48" height="56" fill="#ffd98a" opacity=".55"/><path d="M330 194v56M306 222h48" stroke="#3d2a22" stroke-width="3"/>' +
      // tabela
      '<g class="tabela"><path d="M60 100V152M330 100V152" stroke="#2a2420" stroke-width="3"/><rect x="40" y="62" width="310" height="52" rx="6" fill="#23201d" stroke="' + firmaRenk() + '" stroke-width="3"/><rect x="46" y="68" width="298" height="40" rx="3" fill="#2f2b27"/>' +
        firmaTabelaSvg() + '</g>' +
      '<g fill="#ffd98a"><circle cx="48" cy="58" r="3"/><circle cx="195" cy="58" r="3"/><circle cx="342" cy="58" r="3"/></g><ellipse cx="195" cy="120" rx="130" ry="26" fill="url(#ac-i)" opacity=".35"/>' +
      // kepenk açıklığı ve içerisi
      '<rect x="56" y="150" width="278" height="188" rx="4" fill="#120f0d"/><rect x="62" y="206" width="266" height="132" fill="#2a1d14"/><ellipse cx="195" cy="290" rx="130" ry="46" fill="url(#ac-i)" class="ic-isik"/>' +
      // iç: eski tezgâh
      '<g transform="translate(112 232)"><rect x="0" y="22" width="136" height="48" rx="4" fill="#4a6350" stroke="#14110f" stroke-width="2"/><rect x="8" y="28" width="86" height="34" rx="3" fill="#18252b" stroke="#14110f" stroke-width="2"/><path d="M14 32h40l-24 28H14z" fill="#fff" opacity=".1"/>' +
        '<rect x="102" y="28" width="28" height="34" rx="3" fill="#3f4e44" stroke="#14110f" stroke-width="1.5"/><rect x="106" y="32" width="20" height="12" fill="#0e1a10"/><circle cx="111" cy="52" r="4" fill="#cfc7b4"/><circle cx="123" cy="52" r="4" fill="#cfc7b4"/>' +
        '<rect x="30" y="0" width="26" height="26" rx="3" fill="#5e7a62" stroke="#14110f" stroke-width="2"/><rect x="38" y="24" width="10" height="14" fill="#8b9298"/><rect x="140" y="0" width="9" height="30" rx="3" fill="#2a2a2a"/><rect x="141" y="3" width="7" height="6" rx="2" fill="#ffc83d"/><ellipse cx="68" cy="74" rx="66" ry="5" fill="#000" opacity=".35"/></g>' +
      // yarı açık kepenk (üstte toplanmış)
      '<g><rect x="50" y="146" width="290" height="62" rx="3" fill="url(#ac-k)" stroke="#2e2c29" stroke-width="2"/><path d="M50 156H340M50 164H340M50 172H340M50 180H340M50 188H340M50 196H340" stroke="#2e2c29" stroke-width="1.8" opacity=".85"/>' +
        '<path d="M50 160H340M50 176H340M50 192H340" stroke="#2e2c29" stroke-width="1.6"/><rect x="50" y="203" width="290" height="8" rx="2" fill="#3d3b37" stroke="#1a1816"/><rect x="186" y="210" width="18" height="6" rx="2" fill="#2a2a2a"/>' +
        '<path d="M66 152h30M120 168h24M250 184h40" stroke="#b9b6ae" stroke-width="1.4" opacity=".45"/></g>' +
      // kaldırım, direk lambası
      '<rect y="338" width="390" height="62" fill="#3a3430"/><rect y="338" width="390" height="6" fill="#57504a"/><path d="M0 372H390" stroke="#2a2522" stroke-width="2"/>' +
      '<g stroke="#2a2522" stroke-width="1.5" opacity=".6"><path d="M70 344v54M170 344v54M270 344v54M370 344v54"/></g>' +
      '<g transform="translate(364 224)"><rect x="-2" y="0" width="4" height="116" fill="#1f1c19"/><path d="M0 0q-18 0-22 10" stroke="#1f1c19" stroke-width="3" fill="none"/><ellipse cx="-24" cy="12" rx="8" ry="4" fill="#ffe3a8"/><ellipse cx="-24" cy="20" rx="30" ry="22" fill="url(#ac-i)" opacity=".5"/></g>' +
      // kutular ve çay bardağı kaldırımda
      '<g stroke="#14110f" stroke-width="1.5"><rect x="22" y="316" width="38" height="28" fill="#8a6a47"/><path d="M22 330H60" stroke="#5f472d"/><rect x="36" y="296" width="30" height="22" fill="#a07d54"/></g>' +
      '<g fill="#c0561f" stroke="#efe7d6" stroke-width="2"><circle cx="318" cy="352" r="5"/></g>' +
      '</g></svg>';
  }

  // ---------------------------------------------------------------
  // Şehir kartı resimleri
  // ---------------------------------------------------------------
  function dis(c1, c2, govde) {
    return '<svg class="sehir-svg" viewBox="0 0 300 78" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sg-' + c1.slice(1) + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs><rect width="300" height="78" fill="url(#sg-' + c1.slice(1) + ')"/>' + govde + '</svg>';
  }
  function disli(cx, cy, R, r, dis_) {
    let d = '';
    for (let i = 0; i < dis_; i++) {
      const a = i / dis_ * Math.PI * 2, w = Math.PI / dis_ * 0.55;
      d += (i ? 'L' : 'M') + (cx + R * Math.cos(a - w)).toFixed(1) + ' ' + (cy + R * Math.sin(a - w)).toFixed(1) +
        'L' + (cx + (R + 7) * Math.cos(a - w * .7)).toFixed(1) + ' ' + (cy + (R + 7) * Math.sin(a - w * .7)).toFixed(1) +
        'L' + (cx + (R + 7) * Math.cos(a + w * .7)).toFixed(1) + ' ' + (cy + (R + 7) * Math.sin(a + w * .7)).toFixed(1) +
        'L' + (cx + R * Math.cos(a + w)).toFixed(1) + ' ' + (cy + R * Math.sin(a + w)).toFixed(1);
    }
    return '<path d="' + d + 'Z" fill="#aeb5ba" stroke="#14110f" stroke-width="1.5"/><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#3a352f" stroke="#14110f" stroke-width="1.5"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (r / 2.4) + '" fill="#d6dbde"/>';
  }
  const SEHIR_RESIM = {
    konya: () => dis('#e6b35c', '#a8672a',
      '<path d="M0 60q40-8 80 0t80 0t80 0t80 0V78H0z" fill="#8a5a22"/><g stroke="#f1d08a" stroke-width="1.5" opacity=".7"><path d="M20 62l2-14M50 63l2-16M90 62l2-14M130 63l2-16M200 62l2-14M240 63l2-16M280 62l2-14"/></g>' +
      disli(78, 40, 22, 14, 10) + disli(124, 56, 11, 7, 8) +
      '<g stroke="#14110f" stroke-width="1.5"><rect x="168" y="22" width="12" height="36" rx="3" fill="#aeb5ba"/><rect x="164" y="52" width="20" height="10" rx="3" fill="#8f979c"/><rect x="166" y="12" width="16" height="12" rx="3" fill="#6b7177"/><circle cx="174" cy="58" r="3" fill="#3a352f"/></g>' +
      '<g transform="translate(226 36)"><circle r="20" fill="#2a2a2a" stroke="#14110f" stroke-width="1.5"/><circle r="12" fill="#c23a2b"/><circle r="4" fill="#d6dbde"/><g stroke="#2a2a2a" stroke-width="3" opacity=".8">' + Array.from({ length: 8 }, (_, i) => '<path d="M0 0L' + (20 * Math.cos(i * .785)).toFixed(1) + ' ' + (20 * Math.sin(i * .785)).toFixed(1) + '"/>').join('') + '</g></g>'),
    bursa: () => dis('#f0a35a', '#7a3a2f',
      '<path d="M0 50l30-16 24 10 36-30 36 28 40-14 50 20 40-22 44 24V78H0z" fill="#5a2f35" opacity=".8"/>' +
      '<rect y="62" width="300" height="16" fill="#3a2b2b"/><path d="M0 70H300" stroke="#f5b83d" stroke-width="1.5" stroke-dasharray="10 8"/>' +
      '<g transform="translate(80 36)" stroke="#14110f" stroke-width="1.6"><path d="M4 22l6-12q2-4 7-4h38q6 0 10 5l9 8 12 2q4 1 4 5v6H4z" fill="#d9483b"/><path d="M18 11h14v11H14zM36 11h18l8 11H36z" fill="#9fc6d6"/><circle cx="26" cy="29" r="9" fill="#2a2a2a"/><circle cx="26" cy="29" r="4" fill="#aeb5ba"/><circle cx="72" cy="29" r="9" fill="#2a2a2a"/><circle cx="72" cy="29" r="4" fill="#aeb5ba"/><rect x="80" y="18" width="5" height="4" rx="1" fill="#ffd98a" stroke="none"/></g>' +
      '<g stroke="#14110f" stroke-width="1.2"><rect x="214" y="44" width="40" height="18" rx="3" fill="#6b7177"/><circle cx="224" cy="62" r="6" fill="#2a2a2a"/><circle cx="246" cy="62" r="6" fill="#2a2a2a"/><rect x="222" y="36" width="14" height="9" rx="2" fill="#aeb5ba"/></g>'),
    ankara: () => dis('#6fa3c9', '#e9b27a',
      '<g fill="#fff" opacity=".85"><ellipse cx="60" cy="52" rx="30" ry="9"/><ellipse cx="82" cy="46" rx="20" ry="8"/><ellipse cx="236" cy="58" rx="34" ry="9"/></g>' +
      '<path d="M0 66q60-10 120-2t110-4 70 2V78H0z" fill="#8a5f3a" opacity=".85"/>' +
      '<path d="M20 36L150 28" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/><path d="M30 42L150 34" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".3"/>' +
      '<g transform="translate(190 34) rotate(-8)" stroke="#14110f" stroke-width="1.6" stroke-linejoin="round"><path d="M-40 0l16-7h42l20 7-20 7h-42z" fill="#e6eaee"/><path d="M-6-3L-22-32h12l20 29zM-6 3L-22 32h12l20-29z" fill="#c9cfd3"/><path d="M-34 0l-6-14h8l6 14zM-34 0l-6 14h8l6-14z" fill="#c9cfd3"/><path d="M22 0q6 0 12 0" stroke="#d9483b" stroke-width="3"/><ellipse cx="8" cy="0" rx="9" ry="2.6" fill="#3f7cc0" stroke="none"/></g>'),
    istanbul: () => dis('#e98a5a', '#3b3a5a',
      '<circle cx="232" cy="26" r="16" fill="#ffd98a" opacity=".9"/>' +
      '<g fill="#2a2440"><path d="M0 44q20-6 40 0v20H0z"/><path d="M262 40q16-4 38 0v24h-38z"/><path d="M270 40V24l3-6 3 6v16z"/><path d="M14 44V30l3-6 3 6v14z"/></g>' +
      '<rect y="58" width="300" height="20" fill="#2c3a5a"/><g stroke="#6b86b8" stroke-width="1.2" opacity=".7"><path d="M10 64h30M70 70h40M150 66h34M214 72h40M260 64h30"/></g>' +
      '<g stroke="#14110f" stroke-width="1.5" fill="#26233b"><rect x="92" y="14" width="8" height="46"/><rect x="200" y="14" width="8" height="46"/><path d="M60 52H240" stroke-width="4" stroke="#26233b"/></g>' +
      '<g stroke="#f5b83d" stroke-width="1.1" fill="none" opacity=".9"><path d="M96 16Q70 40 40 52M96 16Q120 38 150 52M204 16Q180 38 150 52M204 16Q230 40 258 52"/><path d="M96 22L78 52M96 22L112 52M96 22L132 52M204 22L222 52M204 22L188 52M204 22L168 52" opacity=".6"/></g>')
  };
  function sehir(id) { return (SEHIR_RESIM[id] || (() => ''))(); }


  // ---------------------------------------------------------------
  // Büyüme kararı illüstrasyonları (300x130)
  // ---------------------------------------------------------------
  function sanayiResim() {
    let pencere = '';
    for (let i = 0; i < 7; i++) pencere += '<rect x="' + (36 + i * 12) + '" y="62" width="7" height="9" rx="1" fill="#ffd98a" opacity="' + (i % 3 ? .9 : .5) + '"/>';
    return '<svg class="buyume-svg" viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="sz-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0ee"/><stop offset="1" stop-color="#f6e2b8"/></linearGradient></defs>' +
      '<rect width="300" height="130" fill="url(#sz-g)"/>' +
      '<circle cx="262" cy="24" r="13" fill="#fff3c4" opacity=".95"/><path d="M200 22q10-6 22 0t22 0" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>' +
      // arka bina: testere dişi çatı
      '<path d="M196 96V56l16 8V56l16 8V56l16 8V56l16 8v32z" fill="#8c9aa6" stroke="#14110f" stroke-width="1.4" stroke-linejoin="round"/><rect x="196" y="72" width="64" height="24" fill="#a9b6c1" stroke="#14110f" stroke-width="1.2"/>' +
      '<g fill="#4d5a66"><rect x="202" y="78" width="10" height="9"/><rect x="218" y="78" width="10" height="9"/><rect x="234" y="78" width="10" height="9"/></g>' +
      // ana hol
      '<path d="M18 98V50l60-18 62 18v48z" fill="#c9d1d8" stroke="#14110f" stroke-width="1.6" stroke-linejoin="round"/><path d="M18 50l60-18 62 18" fill="none" stroke="#f5b83d" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="30" y="54" width="94" height="44" fill="#aab4bd"/>' + pencere +
      // büyük kapı ve içindeki köprülü vinç
      '<rect x="96" y="60" width="34" height="38" rx="2" fill="#2b2f33" stroke="#14110f" stroke-width="1.2"/><rect x="99" y="63" width="28" height="35" fill="#4a3c2c"/>' +
      '<path d="M98 66h30" stroke="#f5b83d" stroke-width="3"/><path d="M104 66v8" stroke="#14110f" stroke-width="1.4"/><rect x="100" y="74" width="9" height="6" fill="#f5b83d" stroke="#14110f"/>' +
      '<rect x="105" y="86" width="22" height="12" fill="#9aa2a8" stroke="#14110f"/>' +
      // tabela
      '<rect x="34" y="36" width="64" height="14" rx="2" fill="#1f3a5a" stroke="#14110f" stroke-width="1.2"/><text x="66" y="46.500" text-anchor="middle" font-family="Space Grotesk,Arial" font-weight="700" font-size="8" fill="#ffd98a">SANAYİ SİTESİ</text>' +
      // zemin, yol, kamyon
      '<rect y="98" width="300" height="32" fill="#6e6a64"/><path d="M0 114h300" stroke="#f5f1e6" stroke-width="2" stroke-dasharray="14 10" opacity=".7"/>' +
      '<g transform="translate(176 100)" stroke="#14110f" stroke-width="1.3"><rect x="0" y="-12" width="30" height="16" rx="2" fill="#3f7cc0"/><rect x="30" y="-8" width="14" height="12" rx="2" fill="#e8e4da"/><rect x="33" y="-6" width="8" height="5" fill="#8fd0e8"/><circle cx="8" cy="5" r="4.500" fill="#2a2a2a"/><circle cx="36" cy="5" r="4.500" fill="#2a2a2a"/></g>' +
      '</svg>';
  }

  function dokumhaneResim() {
    let kivilcim = '';
    [[0, 0], [1, 0.4], [2, 0.9], [3, 1.3], [4, 0.2]].forEach(([i, d]) => {
      kivilcim += '<circle class="kvc" cx="' + (98 + i * 6) + '" cy="88" r="1.4" fill="#ffd98a" style="animation-duration:' + (1.2 + i * 0.17).toFixed(2) + 's;animation-delay:-' + d + 's;--dx:' + ((i - 2) * 8) + 'px"/>';
    });
    let tugla = '';
    for (let y = 44; y < 100; y += 6) for (let x = 40; x < 180; x += 12) tugla += '<path d="M' + (x + (y / 6 % 2 ? 6 : 0)) + ' ' + y + 'h11v5h-11z" />';
    return '<svg class="buyume-svg" viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="dk-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2430"/><stop offset=".65" stop-color="#d4673a"/><stop offset="1" stop-color="#f2a74a"/></linearGradient>' +
      '<radialGradient id="dk-f"><stop offset="0" stop-color="#ffd98a"/><stop offset=".5" stop-color="#f5792a"/><stop offset="1" stop-color="#f5792a" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="300" height="130" fill="url(#dk-g)"/>' +
      '<circle cx="250" cy="30" r="10" fill="#f6d9a8" opacity=".55"/>' +
      // baca ve duman
      '<rect x="190" y="14" width="18" height="84" fill="#7a3f2c" stroke="#14110f" stroke-width="1.4"/><rect x="187" y="10" width="24" height="7" fill="#5a2c1f" stroke="#14110f" stroke-width="1.2"/>' +
      '<g fill="#cfc8c0">' + [0, 1, 2].map(i => '<circle class="duman" cx="199" cy="8" r="' + (6 + i * 2) + '" style="animation-delay:-' + i * 1.3 + 's"/>').join('') + '</g>' +
      // tuğla bina
      '<path d="M30 98V58l75-20 75 20v40z" fill="#a9553a" stroke="#14110f" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<g fill="none" stroke="#7a3f2c" stroke-width=".8" opacity=".7">' + tugla + '</g>' +
      '<path d="M30 58l75-20 75 20" fill="none" stroke="#3a2a22" stroke-width="3.500" stroke-linejoin="round"/>' +
      // ocak ağzı: parlayan
      '<rect x="78" y="62" width="54" height="36" rx="3" fill="#1a1411" stroke="#14110f" stroke-width="1.4"/><ellipse cx="105" cy="84" rx="30" ry="22" fill="url(#dk-f)" class="ocak"/>' +
      '<rect x="88" y="78" width="34" height="18" rx="2" fill="#ff8a3a" opacity=".85"/><path d="M90 84h30M90 89h30" stroke="#ffd98a" stroke-width="1.2" opacity=".8"/>' +
      kivilcim +
      '<rect x="40" y="70" width="24" height="16" rx="2" fill="#2b2f33" stroke="#14110f"/><rect x="43" y="73" width="8" height="8" fill="#ffd98a" opacity=".8"/>' +
      '<text x="105" y="52" text-anchor="middle" font-family="Space Grotesk,Arial" font-weight="700" font-size="8" fill="#ffd98a">DÖKÜMHANE</text>' +
      // zemin: pota arabası, kum yığını
      '<rect y="98" width="300" height="32" fill="#4a3a30"/><path d="M0 100h300" stroke="#2a201a" stroke-width="2"/>' +
      '<g transform="translate(214 98)" stroke="#14110f" stroke-width="1.3"><path d="M0 0l6-16h22l6 16z" fill="#6f5a4a"/><ellipse cx="17" cy="-16" rx="11" ry="3" fill="#ff8a3a"/><circle cx="6" cy="3" r="4" fill="#2a2a2a"/><circle cx="28" cy="3" r="4" fill="#2a2a2a"/></g>' +
      '<path d="M236 98q10-18 24-18t24 18z" fill="#c4a574" stroke="#14110f" stroke-width="1.2"/>' +
      '</svg>';
  }

  // Ofis: masalar, bilgisayarlar, dosya dolapları
  function ofisResim() {
    const masa = (x, ekran) => '<g transform="translate(' + x + ' 0)" stroke="#14110f" stroke-width="1.3" stroke-linejoin="round">' +
      '<rect x="0" y="92" width="62" height="6" rx="1.5" fill="#8a6a45"/><rect x="4" y="98" width="4" height="22" fill="#5c4630"/><rect x="54" y="98" width="4" height="22" fill="#5c4630"/>' +
      '<rect x="18" y="70" width="28" height="19" rx="2" fill="#2b2f33"/><rect x="21" y="73" width="22" height="13" fill="' + ekran + '"/><rect x="29" y="89" width="6" height="3" fill="#3a3f44"/>' +
      '<rect x="22" y="94" width="20" height="3" rx="1" fill="#cfc8c0"/></g>';
    let dosya = '';
    [0, 1, 2].forEach(i => { dosya += '<rect x="' + (222 + i * 24) + '" y="46" width="20" height="74" rx="2" fill="#6f7a84" stroke="#14110f" stroke-width="1.3"/>'; [0, 1, 2].forEach(j => { dosya += '<rect x="' + (225 + i * 24) + '" y="' + (50 + j * 23) + '" width="14" height="19" rx="1.5" fill="#8b97a1" stroke="#14110f" stroke-width="1"/><rect x="' + (229 + i * 24) + '" y="' + (57 + j * 23) + '" width="6" height="2.5" rx="1" fill="#14110f"/>'; }); });
    return '<div class="buyume-resim"><svg class="buyume-svg" viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="of-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3350"/><stop offset="1" stop-color="#554a78"/></linearGradient></defs>' +
      '<rect width="300" height="130" fill="url(#of-g)"/><rect y="118" width="300" height="12" fill="#2a2433"/>' +
      '<rect x="14" y="14" width="64" height="36" rx="2" fill="#cfe3f2" stroke="#14110f" stroke-width="1.4"/><path d="M46 14v36M14 32h64" stroke="#14110f" stroke-width="1.2"/>' +
      '<g transform="translate(110 16)" stroke="#14110f" stroke-width="1.2"><rect width="46" height="30" rx="2" fill="#f4efe4"/><path d="M6 8h34M6 14h26M6 20h30" stroke="#8a8f94" stroke-width="2"/><rect x="34" y="20" width="8" height="6" fill="#7BD88F"/></g>' +
      '<circle cx="180" cy="26" r="11" fill="#f4efe4" stroke="#14110f" stroke-width="1.4"/><path d="M180 26V19M180 26l5 3" stroke="#14110f" stroke-width="1.5" stroke-linecap="round"/>' +
      masa(12, '#7fb6d9') + masa(82, '#a58bd6') + masa(152, '#F5B83D') +
      dosya + '</svg></div>';
  }

  function sanayiDuvar(ay, gun, saat) {
    let kiris = '';
    for (let i = 0; i < 6; i++) kiris += '<rect x="' + (14 + i * 60) + '" y="6" width="34" height="14" rx="2" fill="#fff6d6" opacity=".9"/><path d="M' + (14 + i * 60) + ' 20l-14 38h62l-14-38z" fill="#fff6d6" opacity=".12"/>';
    return '<svg class="duvar-svg" viewBox="0 0 362 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="362" height="132" fill="#6f7a84"/><rect y="86" width="362" height="46" fill="#58626b"/>' +
      '<path d="M0 86h362" stroke="#14110f" stroke-width="3"/>' + isgDuvar(112) +
      '<g>' + kiris + '</g>' +
      '<g stroke="#14110f" stroke-width="1.4"><rect x="0" y="50" width="362" height="7" fill="#f5b83d"/><rect x="150" y="45" width="44" height="17" rx="2" fill="#f5b83d"/><path d="M172 62v22" stroke-width="2"/><path d="M164 84h16l-3 7h-10z" fill="#c23a2b"/></g>' +
      '<rect x="18" y="70" width="86" height="14" rx="2" fill="#1f3a5a" stroke="#14110f"/><text x="61" y="80.500" text-anchor="middle" font-family="Space Grotesk,Arial" font-weight="700" font-size="8.500" fill="#ffd98a">SANAYİ SİTESİ · 14. SOKAK</text>' +
      '<g transform="translate(300 74)"><rect width="46" height="30" rx="3" fill="#f4efe4" stroke="#14110f" stroke-width="1.4"/><rect width="46" height="9" rx="3" fill="#c23a2b"/><text x="23" y="7" text-anchor="middle" font-size="6" font-family="Space Grotesk,Arial" font-weight="700" fill="#fff">' + String(ay).toLocaleUpperCase('tr-TR').slice(0, 4) + '</text><text x="23" y="25" text-anchor="middle" font-size="15" font-family="Space Grotesk,Arial" font-weight="700" fill="#2a2420">' + (((gun - 1) % 30) + 1) + '</text></g>' +
      '</svg>';
  }

  // ---------------------------------------------------------------
  // Aşağıdaki kısa yardımcılar ui.js tarafından kullanılır
  // ---------------------------------------------------------------
  function kuruluma() {
    try {
      document.documentElement.style.setProperty('--doku', 'url("data:image/svg+xml,' + encodeURIComponent(zeminDoku()) + '")');
    } catch (e) { /* yoksay */ }
  }

  return { hamza, sanayiResim, dokumhaneResim, ofisResim, sanayiDuvar, zeminDoku, duvar, kose, kapi, raf, camMasasi, kisi, isg: isgG, makine, kova, yerTalas, acilis, sehir, kuruluma };
})();
