// AnlıkÇeviri v2 – Whisper Web Worker (Arayüzü dondurmadan arka planda çalışır)
let pipelineFn = null;
let asr = null;
let yukleniyor = false;

async function modelYukle(modelAdi) {
  if (asr) return asr;
  if (yukleniyor) {
    while (yukleniyor) await new Promise(r => setTimeout(r, 100));
    return asr;
  }
  yukleniyor = true;
  try {
    self.postMessage({ tip: "durum", mesaj: "Whisper ses motoru arka planda yükleniyor (~40 MB)..." });
    const lib = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/+esm");
    lib.env.allowLocalModels = false;
    asr = await lib.pipeline("automatic-speech-recognition", modelAdi || "Xenova/whisper-tiny.en", {
      progress_callback: (p) => {
        if (p && p.status === "progress" && p.file) {
          self.postMessage({
            tip: "ilerleme",
            yuzde: Math.round(p.progress || 0),
            mesaj: "Model iniyor: %" + Math.round(p.progress || 0)
          });
        }
      }
    });
    self.postMessage({ tip: "hazir" });
    return asr;
  } catch (err) {
    asr = null;
    self.postMessage({ tip: "hata", mesaj: "Model yüklenemedi: " + (err.message || err) });
    throw err;
  } finally {
    yukleniyor = false;
  }
}

function temizMetin(t) {
  t = String(t || "")
    .replace(/\[[^\]]*\]|\([^)]*\)|♪[^♪]*♪?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length < 2 || !/[A-Za-z]/.test(t)) return "";
  if (/^(thank you\.?|thanks for watching\.?|you\.?|bye\.?|subtitle.*|applause)$/i.test(t)) return "";
  return t;
}

self.onmessage = async (e) => {
  const { tip, ses, model, id } = e.data || {};
  if (tip === "yukle") {
    try { await modelYukle(model); } catch (_) {}
    return;
  }
  if (tip === "coz" && ses) {
    try {
      const pipe = await modelYukle(model);
      const out = await pipe(ses, { chunk_length_s: 30, return_timestamps: false });
      const ham = Array.isArray(out) ? out.map(x => x.text).join(" ") : (out && out.text);
      const temiz = temizMetin(ham);
      self.postMessage({ tip: "sonuc", id, metin: temiz });
    } catch (err) {
      self.postMessage({ tip: "hata", id, mesaj: "Ses çözümleme hatası: " + (err.message || err) });
    }
  }
};
