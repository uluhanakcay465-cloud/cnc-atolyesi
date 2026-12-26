'use strict';
/* =====================================================================
   personel.js — Personel ekranı (kısa ve öz):
   1) üstte tek satır özet + "İşe al"
   2) personel listesi: kişi başı TEK satır, filtre çipleri (bölüm/vardiya/rol/dikkat) ve isim arama; dokununca alttan panel
   3) geri kalan her şey akordiyon (varsayılan kapalı; açık olan S.ayarlar.akor'da hatırlanır)
   Eski kart yığını (kişi başına büyük kart, ayrı sekmeler) kaldırıldı; akordiyonlar eski bölümleri olduğu gibi kullanır.
   ===================================================================== */

const PR_LIMIT = 10;                       // liste ilk açıldığında en çok bu kadar satır
const PR_BOLUMLER = [['tum', 'Tümü'], ['cnc', 'Talaşlı'], ['kalip', 'Kalıphane'], ['dokum', 'Dökümhane'], ['ofis', 'Ofis']];

const pfDurum = () => UI.pf || (UI.pf = { bolum: 'tum', vard: 'tum', rol: 'tum', dikkat: false, sav: false, ara: '', hepsi: false, soru: {} });

// ---- Kayıtlar: tek tip satır verisi ----
function prKayitlar() {
  const L = [];
  for (const p of S.personel) {
    const m = S.makineler.find(x => x.operatorId === p.id || x.geceOperatorId === p.id);
    const kalip = p.gorev === 'Kalıpçı';
    const rol = kalip ? 'Kalıpçı' : p.gorev === UZMAN_GOREV ? '5 eksen' : p.gorev === TORNA_GOREV ? 'Torna op.' : p.gorev === ROBOT_GOREV ? 'Robot tekn.' : (p.ayar ? 'Ayar op.' : (!m ? 'Yedek op.' : 'Operatör'));
    let sorun = '', ton = '';
    if (p.ihbarGun) { sorun = 'İhbarda'; ton = 'kotu'; }
    else if (p.durum === 'rapor') { sorun = 'Raporlu'; ton = 'kotu'; }
    else if (p.durum === 'hasta') { sorun = 'Hasta'; ton = 'kotu'; }
    else if (p.durum === 'kurs' || p.kursBitis) { sorun = 'Kursta'; ton = 'sari'; }
    else if (p.durum === 'gec') { sorun = 'Geç kalıyor'; ton = 'sari'; }
    else if (moralDeger(p) < MORAL_YORGUN) { sorun = 'Moral düşük'; ton = 'kotu'; }
    L.push({ k: 'p:' + p.id, bolum: kalip ? 'kalip' : 'cnc', rol, vard: vardiyaOf(p), moral: moralDeger(p), sorun, ton, savNot: savunmaPersonelNot(p), savUygun: savunmaGorunur() && savunmaPersonelUygun(p), ad: p.ad, art: 'operator', rolK: rol, obj: p });
  }
  for (const c of camcilar()) L.push({ k: 'c:' + c.id, bolum: 'cnc', rol: 'CAM', vard: camVardiya(c), moral: null, sorun: '', ton: '', ad: c.ad, art: 'camci', rolK: 'CAM', obj: c });
  if (S.dokum) for (const e of S.dokum.ekip) {
    const rp = e.rapor && S.gun < e.rapor;
    L.push({ k: 'd:' + e.id, bolum: 'dokum', rol: DOKUM_ROLLER[e.rol] ? DOKUM_ROLLER[e.rol].ad : 'Döküm', vard: 'gunduz', moral: null, sorun: rp ? 'Raporlu' : '', ton: rp ? 'kotu' : '', ad: e.ad, art: 'operator', rolK: 'Döküm', obj: e });
  }
  if (typeof ofisKurulu === 'function' && ofisKurulu()) for (const id of OFIS_DEP_SIRA) {
    if (!ofisBuTesiste(id) || !depKonteyner(id).acik) continue;
    for (const u of depUzmanlar(id)) L.push({ k: 'o:' + id + ':' + u.id, bolum: 'ofis', rol: OFIS_DEPARTMANLARI[id].rol, vard: 'gunduz', moral: null, sorun: '', ton: '', ad: u.ad, art: 'sorumlu', rolK: 'Ofis', obj: u, dep: id });
  }
  return L;
}
const prSirala = L => L.slice().sort((a, b) => (b.sorun ? 1 : 0) - (a.sorun ? 1 : 0) || (a.ton === 'kotu' ? 0 : 1) - (b.ton === 'kotu' ? 0 : 1) || a.bolum.localeCompare(b.bolum) || a.ad.localeCompare(b.ad, 'tr'));
function prFiltreli(L) {
  const F = pfDurum(), q = (F.ara || '').trim().toLocaleLowerCase('tr');
  return L.filter(r => (F.bolum === 'tum' || r.bolum === F.bolum) && (F.vard === 'tum' || r.vard === F.vard) && (F.rol === 'tum' || r.rolK === F.rol) &&
    (!F.dikkat || r.sorun) && (!F.sav || r.savUygun) && (!q || r.ad.toLocaleLowerCase('tr').includes(q)));
}
const prMoralSinif = m => m === null ? 'yok' : m >= MORAL_IYI ? 'iyi' : m >= MORAL_YORGUN ? 'orta' : 'kotu';

function prSatir(r) {
  return '<button class="pr-satir' + (r.sorun ? ' sorunlu' : '') + '" data-act="pdetay" data-k="' + r.k + '">' +
    '<span class="pr-ik">' + ART.kisi(r.art, false, 26) + '</span>' +
    '<span class="pr-ad"><b>' + r.ad + '</b><small>' + r.rol + (r.savNot ? ' · <em class="' + (r.savUygun ? 'iyi' : 'sari') + '">' + r.savNot + '</em>' : '') + (r.sorun ? ' · <em class="' + r.ton + '">' + r.sorun + '</em>' : '') + '</small></span>' +
    '<span class="pr-v">' + (r.vard === 'gece' ? 'Gece' : 'Gündüz') + '</span>' +
    '<span class="pr-m ' + prMoralSinif(r.moral) + '" title="Moral"></span></button>';
}
function prListeIc() {
  const F = pfDurum(), tum = prKayitlar(), L = prSirala(prFiltreli(tum));
  if (!L.length) return '<div class="bos-mesaj">' + (tum.length ? 'Filtreye uyan kimse yok.' : 'Henüz personelin yok. "İşe al" düğmesinden başla.') + '</div>';
  const goster = F.hepsi || F.ara ? L : L.slice(0, PR_LIMIT);
  return goster.map(prSatir).join('') + (L.length > goster.length ? '<button class="pr-daha" data-act="pfhepsi">Tümünü göster (' + L.length + ')</button>' : (F.hepsi && L.length > PR_LIMIT ? '<button class="pr-daha" data-act="pfhepsi">Kısalt</button>' : ''));
}
function prFiltreler(tum) {
  const F = pfDurum();
  const chip = (a, v, ad, ek) => '<button class="ia-chip' + (F[a] === v ? ' secili' : '') + '" data-act="pfilt" data-a="' + a + '" data-v="' + v + '">' + ad + (ek || '') + '</button>';
  const bolumler = PR_BOLUMLER.filter(([id]) => id === 'tum' || tum.some(r => r.bolum === id));
  const roller = ['tum'].concat([...new Set(tum.map(r => r.rolK))]);
  const dikkat = tum.filter(r => r.sorun).length;
  return '<div class="ia-chips ia-iki">' + bolumler.map(([id, ad]) => chip('bolum', id, ad)).join('') + '</div>' +
    '<div class="ia-chips ia-iki">' + chip('vard', 'tum', 'Tümü') + chip('vard', 'gunduz', 'Gündüz') + chip('vard', 'gece', 'Gece') +
    '<button class="ia-chip dikkat' + (F.dikkat ? ' secili' : '') + '" data-act="pfdikkat">Dikkat gerekenler' + (dikkat ? ' ' + dikkat : '') + '</button>' + (savunmaGorunur() ? '<button class="ia-chip' + (F.sav ? ' secili' : '') + '" data-act="pfsav">Savunmaya uygun ' + tum.filter(r => r.savUygun).length + '</button>' : '') + '</div>' +
    (roller.length > 2 ? '<div class="ia-chips ia-iki">' + roller.map(r => chip('rol', r, r === 'tum' ? 'Tümü' : r)).join('') + '</div>' : '') +
    '<input class="pr-ara" type="search" data-p-ara="1" placeholder="İsim ara" value="' + (F.ara || '').replace(/"/g, '&quot;') + '" autocomplete="off">';
}

// ---- Özet ----
function prOzet(tum) {
  const kisiSay = S.personel.length + camcilar().length + sorumlular().length + (S.fm && !subedeMi() ? 1 : 0) + (S.kalipSor ? 1 : 0) + (S.dokum ? S.dokum.ekip.length : 0) + ofisUzmanSayisi() + S.stajyerler.length;
  const maas = S.personel.reduce((t, p) => t + maasEf(p), 0) + sorumluMaasEf() + camciMaasToplam() + stajyerMaas() + dokumMaas() + ofisMaas() + fmMaas() + hamzaMaas();
  const mo = S.personel.length ? Math.round(S.personel.reduce((t, p) => t + moralDeger(p), 0) / S.personel.length) : null;
  const ek = prEksikSay(), fz = prFazlaSay();
  return ozetBant([
    [kisiSay, 'kişi', ''],
    [ek ? ek : fz ? fz : 'Tam', ek ? 'eksik' : fz ? 'fazla' : 'kadro', ek ? 'kotu' : fz ? 'sari' : 'iyi'],
    [mo === null ? '—' : '%' + mo, 'moral', mo !== null && mo < 50 ? 'kotu' : mo !== null && mo < 70 ? 'sari' : 'iyi'],
    [tlKisa(maas), 'aylık maaş', 'kucuk']
  ]) + '<div class="butonlar"><button class="btn birincil" data-act="isealim">İşe al</button>' + vardiyaKisayol() + '</div>';
}
function prEksikSay() { try { return iaEksikler().reduce((t, e) => t + e.n, 0); } catch (e) { return 0; } }
function prFazlaSay() { try { const f = fazlaPersonelOnerisi(); return f ? f.fazla : 0; } catch (e) { return 0; } }

// ---- Akordiyonlar ----
function prYoneticiIc() {
  let h = '';
  if (!subedeMi()) h += fmBolumu();
  h += sorumluBolumu();
  if (S.sanayi) h += kalipSorKarti();
  if (S.gm && !subedeMi()) h += '<div class="satir"><span>Genel müdür · ' + S.gm.ad + '</span><b>' + tl(S.gm.maas) + '/ay</b></div>';
  if (!subedeMi()) h += kaliteKadroKarti();
  return h + '<div class="alt">İSG ekibi: Ofis > İş güvenliği.</div>';
}
function prYoneticiSay() { return sorumlular().length + (S.fm && !subedeMi() ? 1 : 0) + (S.kalipSor ? 1 : 0) + (S.gm && !subedeMi() ? 1 : 0); }
function prAyarIc() {
  const yapan = (typeof atamaYapan === 'function') && (atamaYapan('gunduz') || atamaYapan('gece'));
  return yetkiKarti() +
    '<div class="satir"><span>Otomatik atama</span><b>' + (atamaOtoAcik() ? 'açık' : 'kapalı') + '</b></div>' +
    '<div class="satir"><span>Gece vardiyası rotasyonu</span><b>' + GECE_ROTASYON_GUN + ' günde bir</b></div>' +
    '<div class="alt">Vardiya ve mesai ayarları (gece vardiyası dahil): aşağıdaki düğme ya da Ofis > Vardiyalar.</div><div class="butonlar">' + vardiyaKisayol() + '</div>';
}
function prKadroIc() {
  let h = ihtiyacKarti(true);
  if (!h.includes('class="satir"')) h = h.replace('</div>', '</div><div class="alt">Kadro tam: eksik ya da fazla yok.</div>');
  return h;
}
function personelSayfa() {
  const tum = prKayitlar(), F = pfDurum();
  if (UI.personelSekme && UI.personelSekme !== 'cnc') { F.bolum = UI.personelSekme === 'staj' ? 'tum' : UI.personelSekme; UI.personelSekme = null; }
  const ek = prEksikSay(), fz = prFazlaSay(), A = k => akordiyon('personel', k[0], k[1], k[2], k[3], k[4]);
  const bol = [];
  if (S.makineler.length) bol.push(['kadro', 'Kadro ve ihtiyaç', ek ? ek + ' eksik' : fz ? fz + ' fazla' : 'Tam', prKadroIc(), !!ek]);
  if (S.makineler.length) bol.push(['vardiya', 'Vardiya atamaları', S.makineler.length + ' makine', vardiyaAtamaKarti(true), false]);
  if (robotlar().length) bol.push(['robot', 'Robot ve ayar kapsamı', robotlar().length + ' robot', robotSinirSatiri() + atamaRobotKarti(), false]);
  bol.push(['yon', 'Yöneticiler', prYoneticiSay() + ' kişi', prYoneticiIc(), false]);
  bol.push(['staj', 'Stajyerler', stajSay() + ' stajyer' + (hamzaKadroda() ? ' · Hamza Usta' : ''), hamzaKart() + stajOzet() + okulKarti() + stajKartlari(), false]);
  bol.push(['ayar', 'Ayarlar ve yetkiler', 'Otomatik: ' + (atamaOtoAcik() ? 'açık' : 'kapalı'), prAyarIc(), false]);
  // Önce özet ve akordiyon başlıkları (ilk ekranda hepsi görünür), altında kişi listesi
  return '<div class="sayfa"><h2>Personel</h2>' + prOzet(tum) +
    '<div class="pr-akor">' + bol.map(A).join('') + '</div>' +
    '<div class="alt-baslik">Personel listesi (' + tum.length + ')</div>' +
    '<div class="pr-filtre">' + prFiltreler(tum) + '</div><div class="pr-liste" id="prListe">' + prListeIc() + '</div></div>';
}

// ---- Alt panel (modal) ----
const prSoru = (k, metin) => '<button class="pr-soru" data-act="prsoru" data-k="' + k + '" aria-label="Açıklama">?</button>' + (pfDurum().soru[k] ? '<div class="alt">' + metin + '</div>' : '');
function prDetayIc(k) {
  const [t, a, b] = String(k).split(':');
  const satir = (x, y) => '<div class="satir"><span>' + x + '</span><b>' + y + '</b></div>';
  const bar = (ad, v, sn) => '<div><div class="enerji-et"><span>' + ad + '</span><span>%' + Math.round(v) + '</span></div><div class="cubuk ' + (sn || '') + '"><i style="width:' + v + '%"></i></div></div>';
  if (t === 'p') {
    const p = personelBul(+a);
    if (!p) return '<div class="bos-mesaj">Kişi artık yok.</div>';
    const oz = OZELLIKLER[p.ozellik], m = S.makineler.find(x => x.operatorId === p.id || x.geceOperatorId === p.id), md = moralDurum(p), mv = moralDeger(p);
    const durum = p.ihbarGun ? 'İhbarda' : p.durum === 'rapor' ? 'Raporlu' : p.durum === 'hasta' ? 'Hasta' : (p.durum === 'kurs' || p.kursBitis) ? 'Kursta (' + Math.max(0, p.kursBitis - S.gun) + ' gün)' : p.durum === 'gec' ? 'Geç kalıyor' : 'İşbaşında';
    return '<div class="alt">' + (p.gorev === 'Operatör' && !m ? 'Yedek operatör' : p.gorev) + ' · ' + (m ? m.ad : 'yardımcı işler') + '</div>' +
      satir('Durum', durum) + (savunmaPersonelNot(p) ? satir('Savunma', savunmaSorusKalan(p) && !p.hamza ? savunmaPersonelNot(p) : '<span class="et iyi">Savunma işine uygun</span>') : '') + satir('Vardiya', p.vardiya === 'gece' ? 'Gece' : 'Gündüz') + satir('Seviye', p.seviye) + satir('Maaş', tl(maasEf(p)) + '/ay') +
      satir('Özellik', oz.ad + ' ' + prSoru('oz' + p.id, oz.aciklama)) + satir('Sadakat', sadakatAd(p)) + (biriken(p) ? satir('Biriken mesai', tl(biriken(p))) : '') +
      bar('Tecrübe', tecrubeCubugu(p)) + bar('Moral · ' + md.ad, mv, mv < MORAL_YORGUN ? 'dusuk' : mv >= MORAL_IYI ? 'iyi' : '') +
      '<div class="butonlar"><button class="btn kucuk" style="flex:1" data-act="vardiya" data-id="' + p.id + '">' + (p.vardiya === 'gece' ? 'Gündüze al' : 'Geceye al') + '</button>' +
      '<button class="btn kucuk" style="flex:1" data-act="pzam" data-id="' + p.id + '">Zam ver (%' + Math.round(ZAM_AZ * 100) + ')</button></div>' +
      kursBolumu(p) +
      '<div class="butonlar"><button class="btn tehlike" style="flex:1" data-act="personelcikar" data-id="' + p.id + '">İşten çıkar</button></div>';
  }
  if (t === 'c') {
    const c = camcilar().find(x => x.id === +a);
    if (!c) return '<div class="bos-mesaj">Kişi artık yok.</div>';
    return '<div class="alt">CAM programcısı · ' + (camVardiya(c) === 'gece' ? 'Gece' : 'Gündüz') + ' vardiyası</div>' + satir('CAM becerisi', yildizYaz(c.cam)) + satir('Maaş', tl(c.maas) + '/ay') + satir('Durum', c.gorev ? 'Program yazıyor (' + progYaz(c.gorev.saat) + ')' : 'Boşta') +
      '<div class="butonlar"><button class="btn tehlike" style="flex:1" data-act="camcicikar" data-id="' + c.id + '">İşten çıkar</button></div>';
  }
  if (t === 'd' && S.dokum) {
    const e = S.dokum.ekip.find(x => String(x.id) === a);
    if (!e) return '<div class="bos-mesaj">Kişi artık yok.</div>';
    const D = S.dokum;
    return '<div class="alt">' + (DOKUM_ROLLER[e.rol] ? DOKUM_ROLLER[e.rol].ad : 'Döküm') + ' · dökümhane</div>' + satir('Seviye', dokumRolSeviye(e.xp)) + satir('Maaş', tl(e.maas) + '/ay') + (e.rapor && S.gun < e.rapor ? satir('Durum', 'Raporlu') : '') +
      '<div class="butonlar">' + (D.sorumluId === e.id ? '<button class="btn kucuk birincil" style="flex:1 1 100%" data-act="dokumsorbirak">Dökümhane sorumlusu · görevden al</button>' : (e.rol === 'usta' && !D.sorumluId ? '<button class="btn kucuk" style="flex:1 1 100%" data-act="dokumsor" data-id="' + e.id + '">Dökümhane sorumlusu yap · maaş +%25</button>' : '')) +
      '<button class="btn tehlike" style="flex:1 1 100%" data-act="dokumcikar" data-id="' + e.id + '">İşten çıkar</button></div>';
  }
  if (t === 'o') {
    const u = depUzmanlar(a).find(x => String(x.id) === b), k2 = u && OFIS_KARAKTERLER[u.karakter];
    if (!u) return '<div class="bos-mesaj">Kişi artık yok.</div>';
    const pct = u.seviye >= MAX_SEVIYE ? 100 : Math.round(sinirla((u.xp - SEVIYE_XP[u.seviye]) / (SEVIYE_XP[u.seviye + 1] - SEVIYE_XP[u.seviye]), 0, 1) * 100);
    return '<div class="alt">' + OFIS_DEPARTMANLARI[a].rol + ' · ' + OFIS_DEPARTMANLARI[a].ad + '</div>' + satir('Seviye', u.seviye) + satir('Maaş', tl(u.maas) + '/ay') + satir('Karakter', k2.ad + ' ' + prSoru('of' + u.id, k2.aciklama)) + bar('Tecrübe', pct) +
      '<div class="butonlar"><button class="btn tehlike" style="flex:1" data-act="oficikar" data-id="' + a + '" data-uid="' + u.id + '">İşten çıkar</button></div>';
  }
  return '<div class="bos-mesaj">Kayıt yok.</div>';
}
function prDetayBaslik(k) {
  const r = prKayitlar().find(x => x.k === k);
  return r ? r.ad : 'Personel';
}

const PERSONEL_EYLEM = {
  pfilt: d => { const F = pfDurum(); F[d.a] = d.v; F.hepsi = false; },
  pfsav: () => { const F = pfDurum(); F.sav = !F.sav; F.hepsi = false; },
  pfdikkat: () => { const F = pfDurum(); F.dikkat = !F.dikkat; F.hepsi = false; },
  pfhepsi: () => { const F = pfDurum(); F.hepsi = !F.hepsi; },
  pdetay: d => { UI.modal = { tip: 'pdetay', k: d.k }; },
  prsoru: d => { const F = pfDurum(); F.soru[d.k] = !F.soru[d.k]; },
  pzam: d => { const p = personelBul(+d.id); if (p) { zamKarar(p.id, 'az'); S.olaylar = S.olaylar.filter(o => !(o.tip === 'zam' && o.id === p.id)); S.zamBekle = zamListe().filter(z => z.id !== p.id); } }
};
if (typeof document !== 'undefined') document.addEventListener('input', e => {
  const t = e.target;
  if (!t || !t.dataset || !t.dataset.pAra) return;
  const F = pfDurum(); F.ara = t.value; F.hepsi = false;
  const el = document.getElementById('prListe'); if (el) el.innerHTML = prListeIc();
});
