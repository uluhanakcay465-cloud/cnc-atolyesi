/* =====================================================================
   BABANIN TEZGÂHI: MÜZE + MAKİNE DAĞILIMI TAVSİYESİ (v86)
   - Müze durumu S.at.muze: durum 'yok' | 'sergi' (olduğu gibi) | 'surer' (restorasyon) | 'bitti' (restore edilmiş), konuldu: tezgâh yerinden alındı
   - "Müzeye koy": Sanayi Sitesi'nde ya da tesiste başka 3 eksen tezgâh varken; olduğu gibi (ücretsiz) ya da restore ederek (para + gün)
   - Etki: kalıcı küçük moral, müşteri/denetim ziyaretinde küçük itibar; restore edilmişse daha büyük
   - Makine dağılımı: yalnız tavsiye (Mağaza bilgisi + Atölye kartı); iş karışımı park'a göre aynen sürer
   ===================================================================== */
const MUZE = { RESTORE_UCRET: 45000, RESTORE_GUN: 5, MORAL: { sergi: 0.15, bitti: 0.4 }, ITIBAR: { sergi: 0.5, bitti: 1 }, ZIYARET_ARA: 10, PLAKET: '1987 – Babamın tezgâhı' };
function muzeS() {
  const A = atS();
  if (!A.muze) A.muze = { durum: 'yok', parca: {}, usta: false, kalan: 0, toplam: AT_MUZE.gun };
  return A.muze;
}
const muzeKonuldu = () => { const M = S && S.at && S.at.muze; return !!(M && (M.konuldu || M.durum === 'bitti')); };
function muzeEngeli(m) {
  const M = muzeS();
  if (!m || !makineBabaMi(m)) return 'Yalnız babanın tezgâhı müzeye konabilir.';
  if (M.durum === 'surer' || m.atRezerve) return 'Tezgâh restorasyonda.';
  if (m.siparisId && aktifSiparis(m.siparisId)) return 'Makinede iş var; önce işi bitir ya da iptal et.';
  if (S.makineler.length <= 1) return 'Son tezgâhı müzeye koyamazsın.';
  if (!S.sanayi && !S.makineler.some(x => x !== m && makineTur(x) === 'eks3')) return 'Sanayi Sitesi\'ne geçince ya da tesiste başka bir 3 eksen tezgâh olunca müzeye konabilir.';
  return null;
}
function muzeyeKoy(restore) {
  const M = muzeS(), m = S.makineler.find(makineBabaMi), e = muzeEngeli(m);
  if (e) { toast(e, 'uyari'); return; }
  if (restore && S.para < MUZE.RESTORE_UCRET) { toast('Restorasyon ' + tl(MUZE.RESTORE_UCRET), 'uyari'); return; }
  if (restore) paraEkle(-MUZE.RESTORE_UCRET);
  S.yerler.forEach(y => { if (y.makineId === m.id) y.makineId = null; });
  S.makineler = S.makineler.filter(x => x.id !== m.id);
  M.konuldu = true; M.konulGun = S.gun; M.sergiden = true;
  if (restore) { M.durum = 'surer'; M.kalan = M.toplam = MUZE.RESTORE_GUN; }
  else { M.durum = 'sergi'; S.personel.forEach(p => { p.sadakat = sinirla((p.sadakat || 0) + 3, 0, 100); }); }
  UI.secili = null; UI.modal = { tip: 'muze', tur: restore ? 'toren' : 'toren' };
  bildir('Babanın VM-600\'ü ' + (restore ? 'restorasyona alındı (' + MUZE.RESTORE_GUN + ' gün), ardından' : '') + ' müze köşesine konuldu. Makine yeri boşaldı.', 'iyi', { sev: 1, onemli: true });
  try { vardiyaAtaTum(false); } catch (x) { /* atama kapalı */ }
  kaydet();
}
function muzeRestoreBasla() {
  const M = muzeS();
  if (M.durum !== 'sergi') return;
  if (S.para < MUZE.RESTORE_UCRET) { toast('Restorasyon ' + tl(MUZE.RESTORE_UCRET), 'uyari'); return; }
  paraEkle(-MUZE.RESTORE_UCRET); M.durum = 'surer'; M.kalan = M.toplam = MUZE.RESTORE_GUN;
  bildir('Babanın VM-600\'ü müzede restorasyona alındı (' + MUZE.RESTORE_GUN + ' gün).', 'bilgi'); kaydet();
}
// Günlük: restorasyon sayacı + sürekli etkiler (eski atMuzeGunluk'un yerine)
function muzeGunluk() {
  if (!S.at || !S.at.muze) return;
  const M = S.at.muze;
  if (M.durum === 'surer') {
    M.kalan--;
    if (M.kalan <= 0) {
      const m = S.makineler.find(makineBabaMi);
      if (m && !M.konuldu) { S.yerler.forEach(y => { if (y.makineId === m.id) y.makineId = null; }); S.makineler = S.makineler.filter(x => x.id !== m.id); }
      M.durum = 'bitti'; M.konuldu = true; M.torenBekle = true;
      S.itibar = sinirla(S.itibar + 2, 0, 100);
      S.personel.forEach(p => { p.sadakat = sinirla((p.sadakat || 0) + 5, 0, 100); });
      bildir('Babanın VM-600\'ü restore edildi ve müze köşesine konuldu. Ustalar her gün önünden geçerken gururlanıyor (kalıcı moral artışı).', 'iyi', { sev: 1, onemli: true });
    }
  }
  if (M.durum === 'bitti' && S.gun % 30 === 0) S.personel.forEach(p => { p.sadakat = sinirla((p.sadakat || 0) + 1, 0, 100); });
}
const muzeSeviye = () => { const M = S && S.at && S.at.muze; return !M || !muzeKonuldu() ? null : (M.durum === 'bitti' ? 'bitti' : 'sergi'); };
const muzeMoral = () => { const s = muzeSeviye(); return s ? MUZE.MORAL[s] : 0; };
// Müşteri ve denetçi ziyareti: küçük itibar (10 günde bir)
function muzeZiyaret() {
  const s = muzeSeviye(); if (!s) return;
  const M = S.at.muze;
  if (S.gun - (M.zGun === undefined ? -99 : M.zGun) < MUZE.ZIYARET_ARA) return;
  M.zGun = S.gun; S.itibar = sinirla(S.itibar + MUZE.ITIBAR[s], 0, 100);
  bildir('Ziyaretçiler giriş köşesindeki "' + MUZE.PLAKET + '" sergisini beğendi: küçük itibar artışı.', 'iyi', { sev: 0, popup: false });
}
const muzeTorenGerek = () => !!(S.at && S.at.muze && S.at.muze.torenBekle);
// ---- Arayüz ----
const BABA_DEFTER = {
  sergi: ['Oğlum,', 'Bu tezgâhı 1987\'de borç harç aldım. İlk gece sabaha kadar başında bekledim; ses çıkardıkça korktum, çalıştıkça sevindim.', 'Parçayı ölçerken hep derdim: "Mikron da olsa doğru olsun." Sen ne yaparsan yap, işine namus gibi bak.', 'Tozu üstünde kalsın, ama unutulmasın.'],
  bitti: ['Oğlum,', 'Bu tezgâhı 1987\'de borç harç aldım. İlk gece sabaha kadar başında bekledim; ses çıkardıkça korktum, çalıştıkça sevindim.', 'Bak, yeniden pırıl pırıl olmuş. Parçayı ölçerken hep derdim: "Mikron da olsa doğru olsun." Sen ne yaparsan yap, işine namus gibi bak.', 'Bu atölyenin ilk sesi o tezgâhtan çıktı. Gurur duyuyorum.']
};
function muzeModalIc(md) {
  const M = muzeS(), tur = md.tur;
  if (tur === 'koy') {
    const m = S.makineler.find(makineBabaMi), e = muzeEngeli(m);
    if (e) return '<div class="alt">' + e + '</div><div class="butonlar"><button class="btn" data-act="modalkapat">Tamam</button></div>';
    return '<div class="alt">Babanın tezgâhı müze köşesine konur: makine yeri boşalır, tezgâh bir daha satılamaz ve çalıştırılamaz. Kalıcı küçük moral artışı ve ziyaretçilerden küçük itibar kazandırır.</div>' +
      '<div class="satir"><span>Olduğu gibi koy</span><b>Ücretsiz</b></div><div class="alt">Etki küçük (moral +' + MUZE.MORAL.sergi + '/gün, ziyarette itibar +' + MUZE.ITIBAR.sergi + '). Sonradan restore edebilirsin.</div>' +
      '<div class="satir"><span>Restore ederek koy</span><b>' + tl(MUZE.RESTORE_UCRET) + ' · ' + MUZE.RESTORE_GUN + ' gün</b></div><div class="alt">Etki büyük (moral +' + MUZE.MORAL.bitti + '/gün, ziyarette itibar +' + MUZE.ITIBAR.bitti + ', bir kerelik itibar +2 ve sadakat +5).</div>' +
      '<div class="butonlar"><button class="btn" data-act="muzekoy" data-r="0">Olduğu gibi koy</button><button class="btn birincil ' + (S.para < MUZE.RESTORE_UCRET ? 'pasif' : '') + '" data-act="muzekoy" data-r="1">Restore et ve koy</button></div>';
  }
  const bitti = M.durum === 'bitti';
  if (tur === 'defter') {
    const n = BABA_DEFTER[bitti ? 'bitti' : 'sergi'];
    return '<div class="defter-ip"><b>Babanın defteri</b>' + n.map(x => x + '<br>').join('') + '<i>— Baban, 1987</i></div><div class="butonlar"><button class="btn" data-act="modalkapat">Kapat</button></div>';
  }
  // tören
  const surer = M.durum === 'surer';
  return '<div style="margin:4px 0">' + ART.atMuzeSvg(bitti, true) + '</div>' +
    '<div class="defter-ip"><b>' + MUZE.PLAKET + '</b>' + (bitti ? 'Yeniden ışıldıyor. Atölyenin ilk sesi, ilk ekmeği bu tezgâhtan çıktı; şimdi giriş köşesinde, plaketiyle ve defteriyle duruyor.' : surer ? 'Restorasyon ' + MUZE.RESTORE_GUN + ' gün sürecek; bitince burada ışıldayacak.' : 'Babanın tezgâhı giriş köşesine kondu. Yanında defteri duruyor.') + '</div>' +
    '<div class="butonlar"><button class="btn" data-act="muzedefter">Babanın defterini oku</button><button class="btn birincil" data-act="modalkapat">Tamam</button></div>';
}
function muzeKosesiKarti() {
  if (!muzeKonuldu()) return '';
  const M = muzeS(), bitti = M.durum === 'bitti';
  return '<div class="span6"><div class="kart"><div class="kart-ust"><div><h3>Müze köşesi</h3><div class="alt">' + MUZE.PLAKET + '</div></div>' + (bitti ? '<span class="et iyi">Restore edildi</span>' : M.durum === 'surer' ? '<span class="et sari">Restorasyon ' + M.kalan + ' gün</span>' : '<span class="et">Sergide</span>') + '</div>' +
    '<div style="margin:4px 0">' + ART.atMuzeSvg(bitti, true) + '</div>' +
    '<div class="butonlar"><button class="btn" data-act="muzedefter">Babanın defteri</button>' + (M.durum === 'sergi' ? '<button class="btn ' + (S.para < MUZE.RESTORE_UCRET ? 'pasif' : 'birincil') + '" data-act="muzerestore">Restore et · ' + tlKisa(MUZE.RESTORE_UCRET) + '</button>' : '') + '</div></div></div>';
}
function muzeMakineBlok(m) {
  const e = muzeEngeli(m);
  return '<div class="alt" style="margin-top:8px">Babanın tezgâhı satılamaz; müzeye konabilir (olduğu gibi ya da restore ederek).</div><div class="butonlar"><button class="btn ' + (e ? 'pasif' : 'birincil') + '" data-act="muzekoymodal">Müzeye koy</button></div>' + (e ? '<div class="alt">' + e + '</div>' : '');
}
// ---- Makine dağılımı tavsiyesi ----
const DAGILIM_AD = { eks3: '3 eksen', eks32: '3+2', eks5: '5 eksen', kopru: 'Köprülü', torna: 'Torna', tornac: 'Döner takımlı torna' };
const DAGILIM_ONERI = { eks3: 60, eks32: 15, eks5: 15, kopru: 10, torna: 20, tornac: 10 };
const DAGILIM_SEHIR = { ankara: { eks3: -7, eks32: 2, eks5: 5 }, istanbul: { eks3: -2, eks5: 2 }, bursa: { eks3: -4, kopru: 4 }, konya: { eks3: 5, eks5: -3, kopru: -2 }, kocaeli: { eks3: -3, kopru: 3 }, izmir: { eks3: -2, eks32: 2 }, kayseri: { eks3: 2, kopru: 2, eks5: -4 }, eskisehir: { eks3: -3, eks5: 3 } };
const dagilimOneri = () => { const o = Object.assign({}, DAGILIM_ONERI), s = DAGILIM_SEHIR[S.sehir] || {}; for (const k in s) o[k] += s[k]; return o; };
const makineDefTur = d => d.torna ? (d.torna >= 2 ? 'tornac' : 'torna') : d.kopru ? 'kopru' : d.uzman ? 'eks5' : (d.eksenSeviye || 0) >= 1 ? 'eks32' : 'eks3';
function dagilimSayim() {
  const c = { eks3: 0, eks32: 0, eks5: 0, kopru: 0, torna: 0, tornac: 0 }, N = S.makineler.filter(m => !m.atRezerve).length;
  for (const m of S.makineler) if (!m.atRezerve) c[makineTur(m)]++;
  return { c, N };
}
function dagilimDoluluk(tur) {
  let a = 0, c = 0, n = 0;
  for (const m of S.makineler) { if (m.atRezerve || makineTur(m) !== tur) continue; n++; for (const G of (m.kulAy || []).filter(G => G.g < S.gun).slice(-30)) { a += G.a; c += G.c; } }
  return n && a ? Math.round(c / a * 100) : null;
}
function dagilimMagazaNot(tip, d) {
  const t = makineDefTur(d), o = dagilimOneri()[t], { c, N } = dagilimSayim();
  const sim = c[t], pay = N ? Math.round(sim / N * 100) : 0, sonra = Math.round((sim + 1) / (N + 1) * 100);
  const fazla = N >= 5 && sonra > o + 15;
  return '<div class="alt">Önerilen dağılım: ' + DAGILIM_AD[t] + ' %' + o + ' · şu an ' + sim + '/' + N + ' (%' + pay + ')' + (fazla ? '. <b style="color:var(--uyari)">Önerilenden çok fazla olur (%' + sonra + '); iş karışımı park\'a göre geldiği için fazlası boş kalabilir.</b>' : '') + '</div>';
}
// Köprülü yükü sürekli yüksekse (30 gün doluluğu >= %85 ve kuyruk >= 1,5 gün) bir köprülü tezgâh daha önerilir
function kopruTavsiye(c) {
  if (!c.kopru) return '';
  const d = dagilimDoluluk('kopru'), q = (typeof turKuyruk === 'function' ? turKuyruk().kopru : 0) || 0;
  if (d === null || d < 85 || q < 1.5) return '';
  return '<div class="alt"><b style="color:var(--uyari)">Köprülü yükü sürekli yüksek</b> (doluluk %' + d + ', kuyruk ' + (Math.round(q * 10) / 10 + '').replace('.', ',') + ' gün): ' + (c.kopru === 1 ? 'ikinci köprülü' : 'bir köprülü daha') + ' tezgâh önerilir. Büyük parça işleri sırada bekliyor.</div>';
}
function dagilimKarti() {
  const { c, N } = dagilimSayim(), o = dagilimOneri();
  if (!N) return '';
  const satir = ['eks3', 'eks32', 'eks5', 'kopru', 'torna', 'tornac'].filter(t => c[t] || o[t] >= 10).map(t => { const d = dagilimDoluluk(t), pay = Math.round(c[t] / N * 100); return '<div class="satir"><span>' + DAGILIM_AD[t] + '</span><span><b>' + c[t] + '</b> · %' + pay + ' <small class="alt">(önerilen %' + o[t] + ')</small> · doluluk ' + (d === null ? '—' : '%' + d) + '</span></div>'; }).join('');
  return '<div class="span6"><div class="kart"><div class="kart-ust"><h3>Makine dağılımı</h3></div>' + satir + kopruTavsiye(c) + '<div class="alt">Doluluk: son 30 günde açık saatlerde çalışma oranı. Dağılım yalnız tavsiyedir; gelen iş türleri mevcut parka göre belirlenir.</div></div></div>';
}
const MUZE_EYLEM = {
  muzekoymodal: () => { UI.modal = { tip: 'muze', tur: 'koy' }; },
  muzekoy: d => muzeyeKoy(d.r === '1'),
  muzedefter: () => { UI.modal = { tip: 'muze', tur: 'defter' }; },
  muzerestore: () => muzeRestoreBasla()
};
