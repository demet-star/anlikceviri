// AnlıkÇeviri – PDF Çevirici (web sitesi ve eklenti için ortak). PDF cihazda okunur; yalnızca metin parçaları çeviri servisine gider.
import * as pdfjs from "./pdfjs/pdf.min.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = new URL("./pdfjs/pdf.worker.min.mjs", import.meta.url).href;

const $ = id => document.getElementById(id);
const PARCA_MAX = 900;           // tek istekte en fazla karakter
const PARALEL = 3;
let durdur = false, calisiyor = false, trMetinler = [];

// ---------- Çeviri (yerel → Google gtx → MyMemory) + önbellek ----------
const onbellek = new Map();
try { Object.entries(JSON.parse(localStorage.getItem("pdfCeviriOnbellek") || "{}")).forEach(([k, v]) => onbellek.set(k, v)); } catch (e) {}
function onbellekKaydet() {
  try { localStorage.setItem("pdfCeviriOnbellek", JSON.stringify(Object.fromEntries([...onbellek].slice(-400)))); } catch (e) {}
}
let yerelHazir = null;
function yerelKur() {       // tarayıcının yerel çevirisi (varsa); takılırsa 2,5 sn sonra vazgeç
  if (!yerelHazir) yerelHazir = Promise.race([
    (async () => {
      try { if (self.Translator && (await self.Translator.availability({ sourceLanguage: "en", targetLanguage: "tr" })) === "available") return await self.Translator.create({ sourceLanguage: "en", targetLanguage: "tr" }); } catch (e) {}
      return null;
    })(),
    new Promise(r => setTimeout(() => r(null), 2500))
  ]);
  return yerelHazir;
}
async function yerel(metin) {
  const c = await yerelKur();
  return c ? c.translate(metin) : null;
}
async function gtx(metin) {
  const r = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=tr&dt=t&q=" + encodeURIComponent(metin));
  if (!r.ok) throw new Error("gtx " + r.status);
  const j = await r.json();
  return j[0].map(x => x[0]).join("");
}
async function myMemory(metin) {
  const r = await fetch("https://api.mymemory.translated.net/get?langpair=en|tr&q=" + encodeURIComponent(metin.slice(0, 480)));
  if (!r.ok) throw new Error("mm " + r.status);
  const j = await r.json();
  const t = j && j.responseData && j.responseData.translatedText;
  if (!t || /MYMEMORY WARNING/i.test(t)) throw new Error("mm boş");
  return t;
}
async function cevirParca(metin) {
  if (onbellek.has(metin)) return onbellek.get(metin);
  let t = null;
  try { t = await yerel(metin); } catch (e) {}
  for (let d = 0; !t && d < 2; d++) { try { t = await gtx(metin); } catch (e) { await new Promise(r => setTimeout(r, 400 * (d + 1))); } }
  if (!t) { try { t = await myMemory(metin); } catch (e) {} }
  if (t) onbellek.set(metin, t);
  return t;
}
function bol(metin) {            // uzun paragrafı cümle sınırlarından parçala
  if (metin.length <= PARCA_MAX) return [metin];
  const out = []; let cur = "";
  for (const c of metin.split(/(?<=[.!?])\s+/)) {
    if ((cur + " " + c).trim().length > PARCA_MAX && cur) { out.push(cur); cur = c; } else cur = (cur + " " + c).trim();
    while (cur.length > PARCA_MAX) { out.push(cur.slice(0, PARCA_MAX)); cur = cur.slice(PARCA_MAX); }
  }
  if (cur) out.push(cur);
  return out;
}
async function cevir(metin) {
  const parcalar = bol(metin), sonuc = [];
  for (const p of parcalar) { const t = await cevirParca(p); if (!t) return null; sonuc.push(t); }
  return sonuc.join(" ");
}

// ---------- PDF'den paragraf çıkarma ----------
async function sayfaParagraflari(sayfa) {
  const icerik = await sayfa.getTextContent();
  const satirlar = [];
  for (const it of icerik.items) {
    if (!("str" in it)) continue;
    const y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10;
    const son = satirlar[satirlar.length - 1];
    if (son && Math.abs(son.y - y) < h * 0.5) { son.m += (son.m && it.str && !/\s$/.test(son.m) && !/^\s/.test(it.str) && it.transform[4] - son.x1 > h * 0.15 ? " " : "") + it.str; son.x1 = it.transform[4] + (it.width || 0); }
    else if (it.str.trim()) satirlar.push({ m: it.str, y, h, x1: it.transform[4] + (it.width || 0) });
  }
  const hh = satirlar.map(s => s.h).sort((a, b) => a - b), tipik = hh.length ? hh[Math.floor(hh.length / 2)] : 10;
  const par = []; let cur = null, onceki = null;
  for (const s of satirlar) {
    const t = s.m.replace(/\s+/g, " ").trim(); if (!t) continue;
    const bosluk = onceki ? onceki.y - s.y : 0;
    const yeni = !cur || bosluk > tipik * 1.8 || bosluk < -tipik * 0.5 || (/[.!?:]["”')]?$/.test(cur) && cur.length < 60 && bosluk > tipik * 1.35);
    if (yeni) { if (cur) par.push(cur); cur = t; }
    else cur = /[A-Za-z]-$/.test(cur) ? cur.slice(0, -1) + t : cur + " " + t;
    onceki = s;
  }
  if (cur) par.push(cur);
  return par.filter(p => /[A-Za-zÀ-ÿ]/.test(p));
}

// ---------- Arayüz ----------
function durum(m) { $("durum").textContent = m; }
function dugmeler(calis) { $("durdur").disabled = !calis; $("indir").disabled = calis || !trMetinler.length; $("yazdir").disabled = calis || !trMetinler.length; }
function yarat(sinif, metin) { const d = document.createElement("div"); d.className = sinif; d.textContent = metin; return d; }

async function isle(dosya) {
  if (calisiyor) return;
  calisiyor = true; durdur = false; trMetinler = []; $("sonuc").textContent = ""; $("durumKutu").hidden = false; $("ilerleme").style.width = "0"; dugmeler(true);
  try {
    durum("PDF açılıyor…");
    const pdf = await pdfjs.getDocument({ data: await dosya.arrayBuffer() }).promise;
    let hicMetin = false;
    for (let n = 1; n <= pdf.numPages && !durdur; n++) {
      durum("Sayfa " + n + " / " + pdf.numPages + " çevriliyor…");
      const sec = document.createElement("section"); sec.className = "sayfa";
      const b = document.createElement("h2"); b.textContent = "Sayfa " + n; sec.appendChild(b); $("sonuc").appendChild(sec);
      const par = await sayfaParagraflari(await pdf.getPage(n));
      if (!par.length) { const d = document.createElement("div"); d.className = "bos"; d.textContent = "Bu sayfada okunabilir metin yok (taranmış resim olabilir)."; sec.appendChild(d); }
      else hicMetin = true;
      const hucre = par.map(p => { const satir = document.createElement("div"); satir.className = "satir"; const e = yarat("en", p), t = yarat("tr bekle", "çevriliyor…"); satir.append(e, t); sec.appendChild(satir); return t; });
      const sonuc = new Array(par.length).fill("");
      let sira = 0;
      await Promise.all(Array.from({ length: Math.min(PARALEL, par.length) }, async () => {
        while (!durdur) {
          const i = sira++; if (i >= par.length) return;
          const t = await cevir(par[i]);
          hucre[i].className = t ? "tr" : "tr hata"; hucre[i].textContent = t || "(çevrilemedi – internet bağlantını kontrol et)"; sonuc[i] = t || par[i];
        }
      }));
      trMetinler.push("--- Sayfa " + n + " ---\n\n" + sonuc.filter(Boolean).join("\n\n"));
      $("ilerleme").style.width = Math.round(n / pdf.numPages * 100) + "%";
    }
    onbellekKaydet();
    durum(durdur ? "Durduruldu." : hicMetin ? "Bitti. " + pdf.numPages + " sayfa çevrildi." : "Bu PDF'de okunabilir metin bulunamadı (taranmış olabilir).");
  } catch (e) {
    durum("PDF açılamadı: " + (e && e.message || e));
  } finally { calisiyor = false; dugmeler(false); }
}

$("dosya").addEventListener("change", e => { const f = e.target.files[0]; if (f) isle(f); e.target.value = ""; });
$("durdur").addEventListener("click", () => { durdur = true; });
$("yazdir").addEventListener("click", () => window.print());
$("indir").addEventListener("click", () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + trMetinler.join("\n\n")], { type: "text/plain;charset=utf-8" }));
  a.download = "ceviri-tr.txt"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
});
const alan = $("alan");
["dragenter", "dragover"].forEach(o => alan.addEventListener(o, e => { e.preventDefault(); alan.classList.add("uzerinde"); }));
["dragleave", "drop"].forEach(o => alan.addEventListener(o, e => { e.preventDefault(); alan.classList.remove("uzerinde"); }));
alan.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) isle(f); });
