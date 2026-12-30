// AnlıkÇeviri – Tarayıcıda konuşma tanıma (Whisper, transformers.js). Sunucu/kurulum gerekmez.
// Ses cihazdan çıkmaz. Model (~40 MB) ilk kullanımda indirilir, sonra tarayıcı önbelleğinden gelir.
const KUTUPHANE = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/+esm";
const MODEL = "Xenova/whisper-tiny.en";       // yalnızca İngilizce, küçük ve hızlı
const SR = 16000;

let asrSoz = null, cihaz = "CPU", lib = null;
export const cihazAdi = () => cihaz;
export function modelHazirla(durum) {
  if (asrSoz) return asrSoz;
  asrSoz = (async () => {
    durum("Konuşma tanıma motoru yükleniyor (ilk seferde ~40 MB iner)…");
    lib = await import(KUTUPHANE);
    lib.env.allowLocalModels = false;
    const ilerleme = p => { if (p && p.status === "progress" && p.file) durum("Model iniyor: %" + Math.round(p.progress || 0)); };
    if (typeof navigator !== "undefined" && navigator.gpu) {       // ekran kartı (WebGPU) varsa çok daha hızlı; olmazsa/yetmezse işlemciye düşer
      try {
        const a = await navigator.gpu.requestAdapter();
        if (a) {
          const p = await lib.pipeline("automatic-speech-recognition", MODEL, { device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q4" }, progress_callback: ilerleme });
          await p(new Float32Array(SR), { return_timestamps: false });       // deneme: gerçekten çalışıyor mu
          cihaz = "GPU"; return p;
        }
      } catch (e) { cihaz = "CPU"; }
    }
    return lib.pipeline("automatic-speech-recognition", MODEL, { progress_callback: ilerleme });
  })().catch(e => { asrSoz = null; throw e; });
  return asrSoz;
}

// Whisper'ın sessizlikte uydurduğu kalıp yazıları ele
function temizMetin(t) {
  t = String(t || "").replace(/\[[^\]]*\]|\([^)]*\)|♪[^♪]*♪?/g, " ").replace(/\s+/g, " ").trim();
  if (t.length < 2 || !/[A-Za-z]/.test(t)) return "";
  if (/^(thank you\.?|thanks for watching\.?|you\.?|bye\.?)$/i.test(t)) return "";
  return t;
}
export async function parcaCevir(ses, durum) {       // ses: Float32Array, 16 kHz mono
  const asr = await modelHazirla(durum || (() => {}));
  let o;
  try { o = await asr(ses, { chunk_length_s: 30, return_timestamps: false }); }
  catch (e) {
    if (cihaz !== "GPU") throw e;
    cihaz = "CPU"; asrSoz = null;       // GPU yolu hata verdi: işlemciye geç
    const a2 = await lib.pipeline("automatic-speech-recognition", MODEL); asrSoz = Promise.resolve(a2);
    o = await a2(ses, { chunk_length_s: 30, return_timestamps: false });
  }
  return temizMetin(Array.isArray(o) ? o.map(x => x.text).join(" ") : o && o.text);
}

// ---- Dosya: video/ses dosyasını 16 kHz mono'ya çevir ----
export async function dosyaSesi(dosya) {
  const tampon = await dosya.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  let ab;
  try { ab = await ctx.decodeAudioData(tampon); }
  finally { try { ctx.close(); } catch (e) {} }
  const n = Math.ceil(ab.duration * SR);
  const off = new OfflineAudioContext(1, n, SR);
  const kay = off.createBufferSource(); kay.buffer = ab; kay.connect(off.destination); kay.start();
  const bitti = await off.startRendering();
  return bitti.getChannelData(0);
}
// Dosyayı ~15 sn'lik parçalara bölerek sırayla çevirir. onSatir(basSn, metin)
export async function dosyaYaz(ses, onSatir, onIlerleme, durdurSor) {
  const PARCA = 15 * SR;
  for (let b = 0; b < ses.length && !durdurSor(); b += PARCA) {
    const t = await parcaCevir(ses.subarray(b, Math.min(ses.length, b + PARCA)));
    if (t) await onSatir(b / SR, t);
    onIlerleme(Math.min(1, (b + PARCA) / ses.length));
  }
}

// ---- Canlı: paylaşılan sekmenin sesi ----
// akis: getDisplayMedia({video:true, audio:true}) sonucu. Parçalar duraklarda ya da en çok 9 sn'de kesilir.
export function canliBaslat(akis, onSatir, durum) {
  const ses = akis.getAudioTracks();
  if (!ses.length) throw new Error("Ses paylaşılmadı. Paylaşım penceresinde 'Sekme sesini de paylaş' kutusunu işaretle (Chrome'da sekme seçeneğiyle).");
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC({ sampleRate: SR });
  const kaynak = ctx.createMediaStreamSource(new MediaStream(ses));
  const isle = ctx.createScriptProcessor(4096, 1, 1);
  const sessiz = ctx.createGain(); sessiz.gain.value = 0;
  kaynak.connect(isle); isle.connect(sessiz); sessiz.connect(ctx.destination);
  const oran = ctx.sampleRate / SR;
  let tampon = [], uzun = 0, sonSesli = 0, kuyruk = [], calisiyor = false, bitti = false, gecen = 0;
  const kes = () => {
    if (!uzun) return;
    const a = new Float32Array(uzun); let o = 0; for (const p of tampon) { a.set(p, o); o += p.length; }
    tampon = []; uzun = 0;
    let enerji = 0; for (let i = 0; i < a.length; i += 16) enerji += a[i] * a[i];
    if (enerji / (a.length / 16) < 1e-6) return;          // tamamen sessiz parça
    kuyruk.push({ a, t: gecen }); if (kuyruk.length > 3) kuyruk.shift();       // yetişemezse eskileri at
    isleyici();
  };
  isle.onaudioprocess = e => {
    if (bitti) return;
    let d = e.inputBuffer.getChannelData(0);
    if (oran > 1.001) { const c = new Float32Array(Math.floor(d.length / oran)); for (let i = 0; i < c.length; i++) c[i] = d[Math.floor(i * oran)]; d = c; } else d = d.slice();
    tampon.push(d); uzun += d.length; gecen += d.length / SR;
    let e2 = 0; for (let i = 0; i < d.length; i += 8) e2 += d[i] * d[i]; e2 /= (d.length / 8);
    if (e2 > 4e-5) sonSesli = uzun; 
    const sn = uzun / SR;
    if ((sn >= 4 && uzun - sonSesli > 0.35 * SR) || sn >= 9) kes();
  };
  async function isleyici() {
    if (calisiyor) return; calisiyor = true;
    while (kuyruk.length && !bitti) {
      const j = kuyruk.shift();
      try { const t = await parcaCevir(j.a, durum); if (t && !bitti) await onSatir(j.t, t); } catch (e) { durum("Hata: " + (e.message || e)); }
    }
    calisiyor = false;
  }
  return () => { bitti = true; try { isle.disconnect(); kaynak.disconnect(); ctx.close(); } catch (e) {} akis.getTracks().forEach(t => t.stop()); };
}
