// AnlıkÇeviri – PDF okuyucu (pdf.js, Apache-2.0). Dosya cihazdan çıkmaz; yalnızca paragraflar çıkarılır.
import * as pdfjs from "./pdfjs/pdf.min.mjs";
pdfjs.GlobalWorkerOptions.workerSrc = new URL("./pdfjs/pdf.worker.min.mjs", import.meta.url).href;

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


export async function pdfAc(dosya) {
  const pdf = await pdfjs.getDocument({ data: await dosya.arrayBuffer() }).promise;
  return { sayfaSayisi: pdf.numPages, paragraflar: async n => sayfaParagraflari(await pdf.getPage(n)) };
}
