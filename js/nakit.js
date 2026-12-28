/* =====================================================================
   Geç oyun nakit koruması
   1) Her gün net nakit akışı izlenir; maaşa 30 gün kala tahmini kasa maaş + kira + taksite yetmiyorsa
      "Nakit sıkışıyor" penceresi çıkar ve öneriler listelenir.
   2) Maaş günü kasa yetmezse sırayla: çek kırdırma, kısa vadeli kredi, yatırım erteleme, (ikinci başarısız
      maaş gününde) acil makine satışı. İflas ancak bunların hepsi tükenince olur.
   Durum: S.nakit = { akis, sonPara, odenen, uyariGun, dondurBit, say }.
   ===================================================================== */
const NAKIT_GEC_GUN = 180, NAKIT_UYARI_GUN = 30, NAKIT_UYARI_ARA = 25, NAKIT_DONDUR_GUN = 30;
const nakitS = () => (S.nakit = S.nakit || { akis: [], sonPara: undefined, odenen: 0, uyariGun: -999, dondurBit: 0, say: { cek: 0, kredi: 0, dondur: 0, makine: 0 } });
const nakitGecOyun = () => !subedeMi() && !S.iflas && S.gun > NAKIT_GEC_GUN;
const nakitDondu = () => !!(S.nakit && S.nakit.dondurBit > S.gun);
function nakitDondur(sessiz) {
  const N = nakitS();
  if (N.dondurBit > S.gun + 5) return false;
  N.dondurBit = S.gun + NAKIT_DONDUR_GUN; N.say.dondur++;
  if (!sessiz) bildir('Yatırım ertelendi: ' + NAKIT_DONDUR_GUN + ' gün boyunca sorumlu/müdür yeni işe alım ve makine önerisi yapmaz.', 'bilgi', { sev: 1, popup: false });
  return true;
}
// ---- Planlı ödemeler (maaş günü toplamı, Hacı/servis borç vadeleri) ----
// aylikGider() taksiti ve borç vadelerini içermez: ek yedek = bu ikisi
function planliOdemeler(gunSay) {
  const son = S.gun + gunSay, L = [], don = AYAR.odemeDongusu || 30;
  for (let mg = S.gun + maasaKalan(); mg <= son; mg += don) L.push({ gun: mg, tutar: odenecekToplam(), ad: 'maaş + kira + taksit ödemesi', tur: 'maas' });
  for (const b of S.borclar) if ((b.tur === 'haci' || b.tur === 'servis') && b.vade <= son) L.push({ gun: Math.max(S.gun, b.vade), tutar: b.tutar, ad: (b.tur === 'servis' ? 'servis borcu' : 'borç') + ' ödemesi', tur: 'borc', id: b.id });
  return L.sort((a, b) => a.gun - b.gun);
}
// gunSay içinde, aylikGider() dışında kalan ödemeler: taksitler (her maaş gününde) + borç vadeleri
function planliEkOdeme(gunSay = 60) {
  const L = planliOdemeler(gunSay), maasSay = L.filter(x => x.tur === 'maas').length;
  return taksitToplami() * maasSay + L.filter(x => x.tur === 'borc').reduce((t, x) => t + x.tutar, 0);
}
// 7 gün önceden uyarı: 250 bin üstü her planlı ödeme (bir kez)
const NAKIT_PLAN_ESIK = 250000, NAKIT_PLAN_ONCE = 7;
function nakitPlanUyari() {
  if (subedeMi() || S.iflas) return;
  const N = nakitS(); N.planUyari = N.planUyari || {};
  for (const k of Object.keys(N.planUyari)) if (N.planUyari[k] < S.gun - 40) delete N.planUyari[k];
  for (const x of planliOdemeler(NAKIT_PLAN_ONCE)) {
    if (x.tutar < NAKIT_PLAN_ESIK || x.gun <= S.gun) continue;
    const anahtar = x.tur + ':' + (x.id || x.gun);
    if (N.planUyari[anahtar]) continue;
    N.planUyari[anahtar] = S.gun;
    bildir((x.gun - S.gun) + ' gün sonra ' + tlKisa(x.tutar) + ' ' + x.ad + ' var' + (S.para < x.tutar ? ' (kasa şu an ' + tlKisa(S.para) + ')' : '') + '.', 'uyari', { sev: 1, popup: false });
  }
}
const nakitOdenen = t => { nakitS().odenen = Math.round(t); };

// Günlük net nakit akışı (maaş ödemesi hariç) ve 30 gün öncesinden uyarı
function nakitGunluk() {
  const N = nakitS();
  if (N.sonPara !== undefined) { N.akis.push(S.para - N.sonPara + (N.odenen || 0)); if (N.akis.length > 30) N.akis.shift(); }
  N.odenen = 0; N.sonPara = S.para;
  if (nakitGecOyun() && nakitKorumaAcik()) nakitUyariKontrol();
  nakitPlanUyari();
}
const nakitOrtAkis = () => { const a = nakitS().akis; return a.length >= 10 ? a.reduce((t, x) => t + x, 0) / a.length : null; };
function nakitTahmin() {
  const kalan = maasaKalan(), ak = nakitOrtAkis();
  const gerek = odenecekToplam() + S.borclar.filter(b => b.tur === 'haci' && b.vade <= S.gun + kalan).reduce((t, b) => t + b.tutar, 0);   // Hacı Usta vadesi de maaş gününden önce gelirse sayılır
  const tahmin = S.para + (ak === null ? 0 : ak * kalan);
  return { kalan, gerek, tahmin: Math.round(tahmin), acik: ak === null ? 0 : Math.max(0, Math.round(gerek - tahmin)) };
}
function nakitUyariKontrol() {
  const N = nakitS();
  if (maasaKalan() > NAKIT_UYARI_GUN || S.gun - N.uyariGun < NAKIT_UYARI_ARA) return;
  const t = nakitTahmin();
  if (t.acik <= 0 || S.olaylar.some(o => o.tip === 'nakituyari')) return;
  N.uyariGun = S.gun;
  S.olaylar.push({ tip: 'nakituyari', acik: t.acik, tahmin: t.tahmin, gerek: t.gerek, kalan: t.kalan });
  bildir('Nakit sıkışıyor: maaşa ' + t.kalan + ' gün var, tahmini açık ' + tl(t.acik) + '. Öneriler için pencereye bak.', 'uyari', { sev: 1, popup: false });
}

// ---- Çözümler ----
function nakitCekKirdir(hedef) {
  let n = 0, net = 0, kes = 0;
  for (const c of S.cekler.filter(x => x.vade > S.gun).sort((a, b) => a.vade - b.vade)) {
    if (hedef <= 0) break;
    const t = Math.round(c.tutar * (1 - cekKesintiOrani(c)));
    cekKirdir(c.id); hedef -= t; n++; net += t; kes += c.tutar - t;
  }
  return { n, net, kes };
}
function nakitKrediAl(acik) {
  const once = S.borclar.filter(b => b.tur === 'kredi').length;
  for (const k of [1.3, 1.7, 2.2]) {                      // ilk taksit hesabı tutmazsa biraz daha büyük kredi dene
    krediAl('isletme', Math.max(KREDI_MIN, Math.ceil(acik * k / 1000) * 1000), 6);
    if (S.borclar.filter(b => b.tur === 'kredi').length > once) { nakitS().say.kredi++; return true; }
  }
  return false;
}
// Önce boşta duran tezgâhlar; bunlar yetmezse iş yüklü olanlar (iş duraklatılıp kuyruğa döner, ilerleme korunur)
function nakitMakineAdaylari(isliDahil) {
  const sat = m => { const e = makineSatEngeli(m); return !e || (isliDahil && m.siparisId && aktifSiparis(m.siparisId) && !makineBabaMi(m) && !m.atRezerve && S.gun >= m.kurulumGunu && makineAlisFiyat(m) && S.makineler.length > 1); };
  return S.makineler.filter(sat).sort((a, b) => (a.siparisId ? 1 : 0) - (b.siparisId ? 1 : 0) || makineKullanim(a).oran - makineKullanim(b).oran || makineDeger(a).toplam - makineDeger(b).toplam);
}
function nakitIsiBirak(m) {
  const o = m.siparisId ? aktifSiparis(m.siparisId) : null;
  if (o) { o.kesDur = { gun: S.gun, ilerleme: m.ilerleme || 0, nereden: m.id }; o.makineId = null; o.programli = o.programli && !!o.kesDur; }
  m.siparisId = null; m.ilerleme = 0;
  const g = S.patron && S.patron.gorev; if (g && g.makineId === m.id) S.patron.gorev = null;
}
// Maaş günü, ödemeden hemen önce: kasa yetmiyorsa otomatik çözümler. Son basamak yalnızca iflasa bir adım kala.
function nakitMaasKurtar(gerekli) {
  if (!nakitGecOyun() || !nakitKorumaAcik() || S.para >= gerekli) return;
  const N = nakitS(), acik0 = Math.ceil(gerekli - S.para);
  const r = nakitCekKirdir(gerekli - S.para);
  if (r.n) { N.say.cek++; bildir('Maaş günü kasa yetmiyordu: ' + r.n + ' çek kırdırıldı (kesinti ' + tl(r.kes) + ', kasaya ' + tl(r.net) + ').', 'uyari', { sev: 1, popup: false }); }
  if (S.para < gerekli && nakitKrediAl(gerekli - S.para)) bildir('Maaş günü için kısa vadeli işletme kredisi çekildi.', 'uyari', { sev: 1, popup: false });
  if (S.para < gerekli) nakitDondur();
  if (S.para < gerekli && S.maasOdenemedi >= ISLAS_ARDISIK_MAAS - 1) {      // bu maaş da ödenmezse iflas: acil makine satışı
    let n = 0, top = 0;
    for (const m of nakitMakineAdaylari(true)) {
      if (S.para >= gerekli) break;
      const ad = m.ad, v = makineDeger(m).toplam;
      if (m.siparisId) nakitIsiBirak(m);
      if (makineSat(m.id, true)) { n++; top += v; N.say.makine++; }
    }
    if (n) bildir('Acil makine satışı: ' + n + ' makine satıldı (' + tl(top) + '). Maaşları ödemek için başka çare kalmamıştı.', 'kotu', { sev: 2, popup: true });
  }
  N.sonKurtarma = { gun: S.gun, acik: acik0, tamam: S.para >= gerekli, makine: S.makineler.length, aday: nakitMakineAdaylari().length, odenmez: S.maasOdenemedi, neden: S.makineler.map(makineSatEngeli).join(" | ") };
}

// ---- Arayüz: "Nakit sıkışıyor" penceresi ----
function nakitModalIc() {
  const o = S.olaylar[0] || {}, t = nakitTahmin(), acik = Math.max(o.acik || 0, t.acik);
  const cek = S.cekler.filter(c => c.vade > S.gun), cekNet = cek.reduce((s, c) => s + Math.round(c.tutar * (1 - cekKesintiOrani(c))), 0);
  const kred = krediMusait() >= KREDI_MIN, mk = nakitMakineAdaylari()[0];
  const sat = (a, b) => '<div class="satir"><span>' + a + '</span><b>' + b + '</b></div>';
  const dugme = (act, ad, ek, birincil) => '<div class="butonlar"><button class="btn ' + (birincil ? 'birincil' : '') + '" style="flex:1" data-act="' + act + '"' + (ek || '') + '>' + ad + '</button></div>';
  return '<div class="defter-ip"><b>Maaşa ' + t.kalan + ' gün: nakit sıkışıyor</b>Son 30 günün nakit akışına göre maaş gününde kasa tahminen ' + tl(t.tahmin) + ' olacak; maaş + kira + taksit ' + tl(t.gerek) + '. Tahmini açık: <b class="kotu">' + tl(acik) + '</b></div>' +
    '<div class="alt-baslik">Öneriler</div>' +
    (cek.length ? sat('Bekleyen ' + cek.length + ' çek kırdırılırsa', tl(cekNet)) + dugme('nakitcek', 'Çek kırdır', '', true) : '<div class="alt">Kırdırılacak çek yok.</div>') +
    (kred ? sat('Kısa vadeli işletme kredisi (6 ay)', 'limit ' + tl(krediMusait())) + dugme('nakitkredi', 'Kısa vadeli kredi çek') : '<div class="alt">Kredi limiti dolu ya da yetersiz.</div>') +
    sat('Yatırım ertele', nakitDondu() ? 'açık' : '30 gün') + dugme('nakitdondur', nakitDondu() ? 'Yatırım erteleme açık' : 'Yatırımları 30 gün ertele') +
    dugme('maasekpesin', 'Peşin iş ağırlığını artır') +
    (taksitErtelemeUygun() ? dugme('nakittaksit', 'Kredi taksitlerini 2 ay ertele') : '') +
    (mk ? '<div class="alt-baslik">Son çare</div>' + sat(mk.ad + ' (az kullanılıyor)', tl(makineDeger(mk).toplam)) + dugme('nakitmakine', 'Bu makineyi sat', ' data-id="' + mk.id + '"') : '') +
    '<div class="butonlar"><button class="btn" style="flex:1" data-act="modalkapat">Şimdi değil</button></div>' +
    '<div class="alt">' + (nakitKorumaAcik() ? 'Otomatik nakit koruma açık: maaş gününde kasa yetmezse sırayla çek kırdırma, kısa vadeli kredi ve yatırım erteleme kendiliğinden devreye girer; iflasa bir adım kala acil makine satışı yapılır.' : 'Otomatik nakit koruma kapalı (Ayarlar).') + '</div>';
}
const nakitOlayKapat = () => { S.olaylar = S.olaylar.filter(o => o.tip !== 'nakituyari'); UI.modal = null; };
const NAKIT_EYLEM = {
  nakitcek: () => { const r = nakitCekKirdir(nakitTahmin().acik || 1); if (!r.n) toast('Kırdırılacak uygun çek yok.', 'uyari'); else nakitS().say.cek++; nakitOlayKapat(); },
  nakitkredi: () => { if (nakitKrediAl(nakitTahmin().acik || KREDI_MIN)) nakitOlayKapat(); },
  nakitdondur: () => { nakitDondur(); nakitOlayKapat(); },
  nakittaksit: () => { taksitErtele(); nakitOlayKapat(); },
  nakitmakine: d => { if (makineSat(+d.id)) { nakitS().say.makine++; nakitOlayKapat(); } }
};
