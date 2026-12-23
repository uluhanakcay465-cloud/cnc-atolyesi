'use strict';
/* art_at.js — Anadolu Tezgâh görselleri (art.js tarzı satır içi SVG): tezgâh prototipi, montaj hattı, tören sahnesi. */
Object.assign(ART, (() => {
  // Önden görünüş tezgâh. (x,y) sol-alt köşe, s ölçek. yeni=false → babanın eski VM-600'ü.
  function onTezgah(x, y, s, yeni, etiket) {
    const g = yeni ? '#E6EAE4' : '#5E7A62', k = yeni ? '#BFC8BE' : '#46604C', u = yeni ? '#F3F6F1' : '#718F75', p = yeni ? '#2B3640' : '#3F4E44';
    const cam = yeni ? '#7FB4D6' : '#1c2a22';
    return '<g transform="translate(' + x + ',' + (y - 80 * s) + ') scale(' + s + ')">' +
      '<ellipse cx="50" cy="79" rx="52" ry="4" fill="#000" opacity=".28"/>' +
      '<rect x="0" y="66" width="100" height="12" rx="2" fill="#2a2724" stroke="#14110f" stroke-width="1.4"/>' +
      '<rect x="4" y="26" width="70" height="42" rx="4" fill="' + g + '" stroke="#14110f" stroke-width="1.6"/>' +
      '<rect x="4" y="26" width="70" height="7" rx="3" fill="' + u + '"/>' +
      '<rect x="26" y="4" width="28" height="24" rx="3" fill="' + k + '" stroke="#14110f" stroke-width="1.4"/>' +
      '<rect x="36" y="27" width="8" height="12" rx="1.5" fill="#9aa0a4" stroke="#14110f" stroke-width="1"/><path d="M38 39h4l-2 6z" fill="#c9ced2" stroke="#14110f" stroke-width=".8"/>' +
      '<rect x="10" y="38" width="54" height="24" rx="2.5" fill="' + cam + '" stroke="#14110f" stroke-width="1.3"/>' +
      (yeni ? '<path d="M14 58l16-16M26 60l22-22" stroke="#fff" stroke-width="1.6" opacity=".35"/><rect x="4" y="62" width="70" height="3.500" fill="#E07B2A"/>'
            : '<path d="M12 40h50" stroke="#2f4636" stroke-width="1"/><circle cx="14" cy="64" r="2.200" fill="#8a5a2a" opacity=".7"/><circle cx="60" cy="30" r="2.800" fill="#8a5a2a" opacity=".55"/>') +
      '<rect x="78" y="18" width="20" height="48" rx="3" fill="' + p + '" stroke="#14110f" stroke-width="1.4"/>' +
      '<rect x="81" y="22" width="14" height="11" rx="1.5" fill="' + (yeni ? '#9ae0ff' : '#0e1a10') + '" stroke="#222"/>' +
      (yeni ? '<path d="M83 29h4l1.500-3 2 4 2-2" stroke="#1d5a78" stroke-width="1" fill="none"/>' : '<path d="M83 29h4l1-3 2 4 2-2" stroke="#6BE08A" stroke-width="1" fill="none"/>') +
      '<circle cx="85" cy="42" r="3.500" fill="#cfc7b4" stroke="#222"/><circle cx="93" cy="42" r="3" fill="' + (yeni ? '#E07B2A' : '#b8321f') + '" stroke="#222"/>' +
      '<rect x="82" y="52" width="12" height="5" rx="1" fill="#222"/>' +
      '<text x="39" y="17" font-size="9" font-weight="700" fill="' + (yeni ? '#E07B2A' : '#d9d2c0') + '" text-anchor="middle" font-family="sans-serif">' + (yeni ? 'AT' : 'VM') + '</text>' +
      (etiket ? '<text x="50" y="94" font-size="8" fill="#d9d2c0" text-anchor="middle" font-family="sans-serif">' + etiket + '</text>' : '') +
      '</g>';
  }

  // Prototip kartı: mavi kopya (blueprint) zemin üzerinde tezgâh
  function atProtoSvg(bitti) {
    let izgara = '';
    for (let i = 0; i <= 180; i += 15) izgara += '<path d="M' + i + ' 0V100" stroke="#2c5a7a" stroke-width=".4" opacity=".6"/>';
    for (let j = 0; j <= 100; j += 15) izgara += '<path d="M0 ' + j + 'H180" stroke="#2c5a7a" stroke-width=".4" opacity=".6"/>';
    return '<svg viewBox="0 0 180 100" width="100%" style="max-height:130px;border-radius:8px;display:block" role="img" aria-label="Tezgâh prototipi">' +
      '<rect width="180" height="100" fill="#173a52"/>' + izgara +
      (bitti ? onTezgah(40, 92, 1.1, true, '') : '<g opacity=".8">' + onTezgah(40, 92, 1.1, true, '').replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="none"').replace(/stroke="#14110f"/g, 'stroke="#9ad4f0"') + '</g>') +
      '<path d="M36 94h110" stroke="#9ad4f0" stroke-width=".7"/><path d="M36 91v6M146 91v6" stroke="#9ad4f0" stroke-width=".7"/>' +
      '<text x="91" y="98" font-size="5.500" fill="#9ad4f0" text-anchor="middle" font-family="sans-serif">1250 mm</text>' +
      '<text x="6" y="10" font-size="6" fill="#9ad4f0" font-family="sans-serif">AT-VM600 YN · ' + (bitti ? 'PROTOTİP' : 'TASLAK') + '</text></svg>';
  }

  // Montaj hattı: bant üzerinde gövde → yarı montaj → tam tezgâh, üstte vinç rayı, işçiler
  function atMontajSvg() {
    const istasyon = (x, adim) => {
      const w = 26 + adim * 6;
      return '<g transform="translate(' + x + ',0)"><rect x="0" y="' + (78 - 14 - adim * 4) + '" width="' + w + '" height="' + (14 + adim * 4) + '" rx="2" fill="' + (adim ? '#E6EAE4' : '#6b6f72') + '" stroke="#14110f" stroke-width="1.2"/>' +
        (adim > 0 ? '<rect x="3" y="' + (78 - 10 - adim * 4) + '" width="' + (w * 0.5) + '" height="7" fill="#7FB4D6" stroke="#14110f" stroke-width=".8"/>' : '') +
        (adim > 1 ? '<rect x="' + (w - 9) + '" y="' + (78 - 14 - adim * 4 + 2) + '" width="7" height="12" fill="#2B3640" stroke="#14110f" stroke-width=".8"/><rect x="0" y="72" width="' + w + '" height="3" fill="#E07B2A"/>' : '') + '</g>';
    };
    const isci = (x, c) => '<g transform="translate(' + x + ',46)"><circle cx="0" cy="0" r="4.500" fill="#d9b48a" stroke="#14110f" stroke-width="1"/><path d="M-5 -2a5 5 0 0 1 10 0z" fill="' + c + '" stroke="#14110f" stroke-width="1"/><rect x="-5" y="4.500" width="10" height="20" rx="3" fill="' + c + '" stroke="#14110f" stroke-width="1"/></g>';
    return '<svg viewBox="0 0 320 120" width="100%" style="max-height:150px;border-radius:8px;display:block" role="img" aria-label="Montaj hattı">' +
      '<rect width="320" height="120" fill="#26231f"/><rect y="86" width="320" height="34" fill="#35302a"/>' +
      '<path d="M0 20H320" stroke="#7a7266" stroke-width="3"/><rect x="150" y="16" width="26" height="8" rx="2" fill="#E07B2A" stroke="#14110f"/><path d="M163 24v18" stroke="#9aa0a4" stroke-width="2"/><path d="M158 42h10l-2 6h-6z" fill="#9aa0a4"/>' +
      '<rect x="8" y="78" width="304" height="8" rx="2" fill="#4b463e" stroke="#14110f" stroke-width="1.2"/>' +
      Array.from({ length: 22 }, (_, i) => '<path d="M' + (14 + i * 14) + ' 78v8" stroke="#2a2724" stroke-width="1.5"/>').join('') +
      istasyon(24, 0) + istasyon(120, 1) + istasyon(224, 2) +
      isci(96, '#2f6f9f') + isci(200, '#E07B2A') +
      '<text x="12" y="108" font-size="6.500" fill="#b8ae9a" font-family="sans-serif">DÖKÜM GÖVDE</text><text x="112" y="108" font-size="6.500" fill="#b8ae9a" font-family="sans-serif">MONTAJ</text><text x="224" y="108" font-size="6.500" fill="#b8ae9a" font-family="sans-serif">TEST · TESLİM</text></svg>';
  }

  // Tören sahnesi: solda babanın VM-600'ü (1987), sağda Yeni Nesil; ortada pano
  function atTorenSvg() {
    return '<svg viewBox="0 0 360 200" width="100%" style="border-radius:10px;display:block" role="img" aria-label="Eski ve yeni tezgâh yan yana">' +
      '<defs><linearGradient id="atD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1a17"/><stop offset="1" stop-color="#2e2923"/></linearGradient>' +
      '<radialGradient id="atI" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffe3a3" stop-opacity=".55"/><stop offset="1" stop-color="#ffe3a3" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="360" height="200" fill="url(#atD)"/><rect y="150" width="360" height="50" fill="#3a342c"/><path d="M0 150H360" stroke="#14110f" stroke-width="2"/>' +
      '<polygon points="70,0 150,0 170,160 50,160" fill="url(#atI)"/><polygon points="210,0 290,0 310,160 190,160" fill="url(#atI)"/>' +
      '<path d="M10 40Q90 56 180 42T350 40" stroke="#14110f" stroke-width="1.5" fill="none"/>' +
      [20, 60, 100, 140, 180, 220, 260, 300, 340].map((x, i) => '<circle cx="' + x + '" cy="' + (i % 2 ? 52 : 46) + '" r="3" fill="' + (i % 3 ? '#ffd98a' : '#E07B2A') + '"/>').join('') +
      '<rect x="100" y="6" width="160" height="28" rx="3" fill="#E6EAE4" stroke="#14110f" stroke-width="1.5"/><text x="180" y="19" font-size="10" font-weight="700" fill="#173a52" text-anchor="middle" font-family="sans-serif">ANADOLU TEZGÂH</text><text x="180" y="30" font-size="7" fill="#E07B2A" text-anchor="middle" font-family="sans-serif">1987 → YENİ NESİL</text>' +
      onTezgah(22, 150, 1.4, false, '1987 · Babanın VM-600\'ü') + onTezgah(198, 150, 1.4, true, 'Yeni Nesil · Prototip') +
      '</svg>';
  }
  // Müze köşesi: babanın VM-600'ü kaide üzerinde (restore edilmişse aydınlık, değilse tozlu)
  function atMuzeSvg(bitti, plaket) {
    return '<svg viewBox="0 0 320 130" width="100%" style="max-height:140px;border-radius:8px;display:block" role="img" aria-label="Müze köşesi">' +
      '<rect width="320" height="130" fill="#24201c"/><rect y="104" width="320" height="26" fill="#3a342c"/>' +
      (bitti ? '<polygon points="110,0 210,0 250,108 70,108" fill="#ffe3a3" opacity=".16"/>' : '') +
      '<rect x="96" y="96" width="128" height="10" rx="2" fill="#6b5b45" stroke="#14110f" stroke-width="1.2"/>' +
      '<g opacity="' + (bitti ? 1 : .55) + '">' + onTezgah(110, 96, 1.05, false, '') + '</g>' +
      '<rect x="104" y="110" width="112" height="12" rx="2" fill="#b8a47a" stroke="#14110f"/><text x="160" y="119" font-size="6" fill="#2a2218" text-anchor="middle" font-family="sans-serif">' + (plaket ? '1987 – Babamın tezgâhı' : bitti ? 'VM-600 · 1987' : 'Restorasyon bekliyor') + '</text>' +
      (plaket ? '<g><rect x="244" y="84" width="22" height="20" rx="1.5" fill="#7a2f23" stroke="#14110f"/><rect x="246" y="86" width="9" height="16" fill="#e9dfc6"/><rect x="256" y="86" width="8" height="16" fill="#d9ccae"/><path d="M247 91h7M247 94h7M247 97h6M257 91h5M257 94h5" stroke="#6b5b45" stroke-width=".7"/><rect x="238" y="104" width="34" height="4" fill="#6b5b45"/></g>' : '') +
      [60, 260].map(x => '<rect x="' + (x - 2) + '" y="84" width="4" height="22" fill="#9a7b2e"/><circle cx="' + x + '" cy="83" r="4" fill="#c9a23a"/>').join('') +
      '<path d="M60 86Q90 98 96 92M260 86Q230 98 224 92" stroke="#a33" stroke-width="2" fill="none"/></svg>';
  }
  return { atMuzeSvg, atProtoSvg, atMontajSvg, atTorenSvg, atOnTezgah: onTezgah };
})());
