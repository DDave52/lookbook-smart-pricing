import { useEffect, useRef, useState } from "react";
import { trascrivi } from "../lib/api.js";
import s from "./Microfono.module.css";

const DURATA_MAX = 60_000;
const supportato = () => typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
const formato = () => ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
const comeDataUrl = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(blob); });

// Dettatura (lezione 6.4): registra nel browser, il back end trascrive. L'audio non viene salvato da nessuna parte.
export default function Microfono({ onTesto, disabilitato, etichetta }) {
  const [stato, setStato] = useState("pronto"); // pronto | ascolto | trascrivo
  const [errore, setErrore] = useState(null);
  const registratore = useRef(null);
  const timer = useRef(null);
  const chiuso = useRef(false);

  useEffect(() => {
    chiuso.current = false;
    return () => { chiuso.current = true; clearTimeout(timer.current); registratore.current?.stop(); };
  }, []);
  if (!supportato()) return null; // si può sempre scrivere

  async function avvia() {
    setErrore(null);
    let flusso;
    try {
      flusso = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErrore("Non ho accesso al microfono. Controlla i permessi del browser, oppure scrivi.");
      return;
    }
    if (chiuso.current) return flusso.getTracks().forEach((t) => t.stop());
    const pezzi = [];
    const r = new MediaRecorder(flusso, formato() ? { mimeType: formato() } : undefined);
    r.ondataavailable = (e) => e.data.size && pezzi.push(e.data);
    r.onstop = async () => {
      clearTimeout(timer.current);
      flusso.getTracks().forEach((t) => t.stop());
      registratore.current = null;
      if (chiuso.current) return; // pagina cambiata: non si trascrive
      setStato("trascrivo");
      try {
        const { testo } = await trascrivi(await comeDataUrl(new Blob(pezzi, { type: r.mimeType })));
        onTesto(testo);
      } catch (e) {
        setErrore(e.message);
      } finally {
        setStato("pronto");
      }
    };
    r.start();
    registratore.current = r;
    setStato("ascolto");
    timer.current = setTimeout(() => r.stop(), DURATA_MAX);
  }

  const ascolto = stato === "ascolto";
  return (
    <div className={s.voce}>
      <button
        type="button"
        className={`${s.tasto} ${ascolto ? s.attivo : ""}`}
        onClick={() => (ascolto ? registratore.current?.stop() : avvia())}
        disabled={disabilitato || stato === "trascrivo"}
        aria-pressed={ascolto}
        aria-label={ascolto ? "Ferma la registrazione" : `Detta: ${etichetta}`}
        title={ascolto ? "Ferma" : "Detta a voce"}
      >
        {ascolto ? (
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15Zm6-3.5a6 6 0 0 1-12 0M12 17.5V21" /></svg>
        )}
      </button>
      <span className={s.stato} aria-live="polite">
        {ascolto ? "Ti ascolto… premi di nuovo per finire" : stato === "trascrivo" ? "Trascrivo…" : ""}
      </span>
      {errore && <p className={s.errore} role="alert">{errore}</p>}
    </div>
  );
}
