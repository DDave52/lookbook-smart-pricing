import { Fragment, useEffect, useRef, useState } from "react";
import { euro } from "../lib/opzioni.js";
import Errore from "./Errore.jsx";
import Icona from "./Icona.jsx";
import Microfono from "./Microfono.jsx";
import s from "./Chat.module.css";

const SUGGERIMENTI = ["E se volessi venderlo in una settimana?", "Che foto mi conviene fare?", "Quanto posso scendere se trattano?", "Quando mi conviene pubblicarlo?", "Come lo spedisco senza rovinarlo?"];

// Il cartellino può essere fuori schermo: se una risposta cambia il prezzo, lo diciamo anche qui.
function conCambiDiPrezzo(messaggi) {
  let prezzo = null;
  return messaggi.map((m) => {
    const nuovo = m.stima?.suggested_price ?? prezzo;
    const cambio = prezzo !== null && nuovo !== prezzo ? { da: prezzo, a: nuovo } : null;
    prezzo = nuovo;
    return { ...m, cambio };
  });
}

export default function Chat({ prezzo, messaggi, attesa, errore, onChiedi }) {
  const [testo, setTesto] = useState("");
  const [inviato, setInviato] = useState(null);
  const registro = useRef(null);
  const visibili = conCambiDiPrezzo(messaggi).filter((m) => m.testo);
  const aperta = useRef(messaggi.length);

  useEffect(() => {
    // Scorre la finestra della chat, non la pagina.
    if (inviato || messaggi.length > aperta.current) registro.current?.scrollTo({ top: registro.current.scrollHeight });
  }, [messaggi.length, inviato]);

  // Anche quando la risposta arriva da "Riprova", la casella torna vuota.
  useEffect(() => setTesto(""), [messaggi.length]);

  async function manda(domanda) {
    const pulita = domanda.trim();
    if (!pulita || attesa) return;
    setInviato(pulita);
    setTesto("");
    if (!(await onChiedi(pulita))) setTesto(pulita); // se va male, l'utente non perde quello che ha scritto
    setInviato(null);
  }

  const fatte = new Set(visibili.filter((m) => m.ruolo === "utente").map((m) => m.testo));
  const pronte = SUGGERIMENTI.filter((d) => !fatte.has(d) && d !== inviato);

  return (
    <section id="chat" className={`foglio ${s.chat}`} aria-labelledby="titolo-chat">
      <div className={s.testa}>
        <h2 id="titolo-chat">Parliamone</h2>
        <p>Ho davanti il tuo capo e questa stima. Chiedimi del prezzo, delle foto o di come trattare.</p>
      </div>
      <div className={s.messaggi} role="log" ref={registro} tabIndex={0} aria-label="Conversazione">
        <p className={s.assistente} data-chi="LookBook">Ho stimato {euro(prezzo)}. Non ti torna qualcosa, o vuoi un consiglio per venderlo? Scrivimi qui.</p>
        {visibili.map((m, i) => (
          <Fragment key={i}>
            <p className={m.ruolo === "utente" ? s.utente : s.assistente} data-chi={m.ruolo === "utente" ? "Tu" : "LookBook"}>{m.testo}</p>
            {m.cambio && <p className={s.cambio}>Prezzo aggiornato da {euro(m.cambio.da)} a <strong>{euro(m.cambio.a)}</strong></p>}
          </Fragment>
        ))}
        {inviato && <p className={s.utente} data-chi="Tu">{inviato}</p>}
        {attesa === "risposta" && <p className={`${s.assistente} ${s.pensa}`} data-chi="LookBook">Ci sto pensando…</p>}
      </div>
              {pronte.length > 0 && (
          <div className={s.suggerimenti} role="group" aria-label="Domande pronte">
            {pronte.map((d) => <button key={d} type="button" disabled={!!attesa} onClick={() => manda(d)}>{d}</button>)}
          </div>
        )}
      <div className={s.scrivi}>
        {errore && <Errore errore={errore} disabilitato={!!attesa} />}
        <form className={s.barra} onSubmit={(e) => { e.preventDefault(); manda(testo); }}>
          <input name="domanda" aria-label="Il tuo messaggio" value={testo} onChange={(e) => setTesto(e.target.value)} maxLength={500} placeholder="Scrivi un messaggio…" autoComplete="off" required />
          <Microfono etichetta="il tuo messaggio" disabilitato={!!attesa} onTesto={(t) => setTesto((v) => (v ? `${v} ${t}` : t).slice(0, 500))} />
          <button className={`primario ${s.manda}`} disabled={!!attesa} aria-label="Invia"><Icona nome="invia" /></button>
        </form>
      </div>
    </section>
  );
}
