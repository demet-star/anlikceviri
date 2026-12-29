// AnlıkÇeviri v2 – Kayan Pencere (Sliding Window) Canlı Film Altyazısı Modülü
// Klasik 4-9 sn bekleme yerine her 2 saniyede bir son 5 saniyelik sesi overlap ile işler.

const SR = 16000;
const PENCERE_SN = 5.0;   // İşlenecek toplam pencere süresi (bağlam için)
const ADIM_SN = 2.0;      // Kaç saniyede bir güncellenecek

export class CanliAltyaziV2 {
  constructor({ onMetin, onDurum, model = "Xenova/whisper-tiny.en" }) {
    this.onMetin = onMetin || (() => {});
    this.onDurum = onDurum || (() => {});
    this.model = model;
    this.worker = null;
    this.akis = null;
    this.ctx = null;
    this.isle = null;
    this.aktif = false;
    this.isleniyor = false;
    this.halka = new Float32Array(SR * PENCERE_SN);
    this.yazmaIndeks = 0;
    this.doluMu = false;
    this.zamanlayici = null;
    this.sonMetin = "";
    this.istekId = 0;
  }

  async _workerHazirla() {
    if (this.worker) return;
    this.worker = new Worker("./ses-worker.js", { type: "module" });
    await new Promise((ok, hata) => {
      this.worker.onmessage = (e) => {
        const d = e.data || {};
        if (d.tip === "durum" || d.tip === "ilerleme") {
          this.onDurum(d.mesaj);
        } else if (d.tip === "hazir") {
          ok();
        } else if (d.tip === "sonuc") {
          this.isleniyor = false;
          if (d.metin && d.metin !== this.sonMetin) {
            this.sonMetin = d.metin;
            this.onMetin(d.metin);
          }
        } else if (d.tip === "hata") {
          this.isleniyor = false;
          this.onDurum(d.mesaj);
          if (!d.id) hata(new Error(d.mesaj));
        }
      };
      this.worker.onerror = (err) => hata(new Error("Worker başlatılamadı: " + (err.message || err)));
      this.worker.postMessage({ tip: "yukle", model: this.model });
    });
  }

  async baslat(akis) {
    if (this.aktif) return;
    const sesIzleri = akis.getAudioTracks();
    if (!sesIzleri.length) {
      throw new Error("Ses bulunamadı! Paylaşırken 'Sekme sesini de paylaş' kutusunu işaretle.");
    }
    this.akis = akis;
    await this._workerHazirla();

    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ sampleRate: SR });
    const kaynak = this.ctx.createMediaStreamSource(new MediaStream([sesIzleri[0]]));
    this.isle = this.ctx.createScriptProcessor(4096, 1, 1);
    const sessiz = this.ctx.createGain();
    sessiz.gain.value = 0;

    kaynak.connect(this.isle);
    this.isle.connect(sessiz);
    sessiz.connect(this.ctx.destination);

    const oran = this.ctx.sampleRate / SR;
    this.halka.fill(0);
    this.yazmaIndeks = 0;
    this.doluMu = false;
    this.sonMetin = "";
    this.aktif = true;

    this.isle.onaudioprocess = (e) => {
      if (!this.aktif) return;
      const ham = e.inputBuffer.getChannelData(0);
      if (oran > 1.001) {
        const yeniUzunluk = Math.floor(ham.length / oran);
        for (let i = 0; i < yeniUzunluk; i++) {
          this._ekle(ham[Math.floor(i * oran)]);
        }
      } else {
        for (let i = 0; i < ham.length; i++) this._ekle(ham[i]);
      }
    };

    this.zamanlayici = setInterval(() => this._pencereGonder(), ADIM_SN * 1000);
    this.onDurum("CANLI ALTYAZI · Dinleniyor (Kayan Pencere aktif)...");
  }

  _ekle(ornek) {
    this.halka[this.yazmaIndeks] = ornek;
    this.yazmaIndeks = (this.yazmaIndeks + 1) % this.halka.length;
    if (this.yazmaIndeks === 0) this.doluMu = true;
  }

  _pencereAl() {
    if (!this.doluMu) {
      return this.halka.slice(0, this.yazmaIndeks);
    }
    const sonuc = new Float32Array(this.halka.length);
    const kalan = this.halka.length - this.yazmaIndeks;
    sonuc.set(this.halka.subarray(this.yazmaIndeks), 0);
    sonuc.set(this.halka.subarray(0, this.yazmaIndeks), kalan);
    return sonuc;
  }

  _pencereGonder() {
    if (!this.aktif || this.isleniyor) return;
    const ses = this._pencereAl();
    if (ses.length < SR * 1.2) return; // En az 1.2 sn ses biriksin

    // Sessizlik kontrolü (RMS)
    let kareToplam = 0;
    for (let i = 0; i < ses.length; i += 16) kareToplam += ses[i] * ses[i];
    const rms = kareToplam / (ses.length / 16);
    if (rms < 1.5e-5) return;

    this.isleniyor = true;
    const kopya = new Float32Array(ses);
    this.worker.postMessage({ tip: "coz", id: ++this.istekId, ses: kopya, model: this.model }, [kopya.buffer]);
  }

  durdur() {
    this.aktif = false;
    this.isleniyor = false;
    clearInterval(this.zamanlayici);
    this.zamanlayici = null;
    if (this.isle) { try { this.isle.disconnect(); } catch (_) {} this.isle = null; }
    if (this.ctx) { try { this.ctx.close(); } catch (_) {} this.ctx = null; }
    if (this.akis) { this.akis.getTracks().forEach(t => t.stop()); this.akis = null; }
    if (this.worker) { try { this.worker.terminate(); } catch (_) {} this.worker = null; }
  }
}
