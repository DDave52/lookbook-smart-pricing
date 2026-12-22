import { Fragment, useEffect, useRef, useState } from "react";
import { euro } from "../lib/opzioni.js";
import Errore from "./Errore.jsx";
import Icona from "./Icona.jsx";
import Microfono from "./Microfono.jsx";
import Vetro from "./Vetro.jsx";
import s from "./Chat.module.css";

const SUGGERIMENTI = ["E se volessi venderlo in una settimana?", "Che foto mi conviene fare?", "Quanto posso scendere se trattano?"];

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

export default function Chat({ messaggi, attesa, errore, onChiedi }) {
  const [testo, setTesto] = useState("");
  const [inviato, setInviato] = useState(null);
  const fondo = useRef(null);
  const visibili = conCambiDiPrezzo(messaggi).filter((m) => m.testo);
  const aperta = useRef(messaggi.length);

  useEffect(() => {
    // All'apertura si resta sul prezzo; si scorre solo quando arriva qualcosa di nuovo.
    if (inviato || messaggi.length > aperta.current) fondo.current?.scrollIntoView({ block: "nearest" });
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

  return (
    <section id="chat" className={s.chat} aria-labelledby="titolo-chat">
      <h2 id="titolo-chat">Hai un dubbio su questo prezzo?</h2>
      <div className={s.messaggi} role="log">
        {visibili.map((m, i) => (
          <Fragment key={i}>
            <p className={m.ruolo === "utente" ? s.utente : s.assistente}>{m.testo}</p>
            {m.cambio && <p className={s.cambio}>Prezzo aggiornato da {euro(m.cambio.da)} a <strong>{euro(m.cambio.a)}</strong></p>}
          </Fragment>
        ))}
        {inviato && <p className={s.utente}>{inviato}</p>}
        {attesa === "risposta" && <p className={`${s.assistente} ${s.pensa}`}>Ci sto pensando…</p>}
        <span ref={fondo} />
      </div>
      {errore && <Errore errore={errore} disabilitato={!!attesa} />}
      {!visibili.length && !inviato && (
        <div className={s.suggerimenti}>{SUGGERIMENTI.map((d) => <button key={d} type="button" className="secondario" disabled={!!attesa} onClick={() => manda(d)}>{d}</button>)}</div>
      )}
      <Vetro come="form" forza={44} sfoca={5} className={`chiaro ${s.barra}`} onSubmit={(e) => { e.preventDefault(); manda(testo); }}>
        <input name="domanda" aria-label="La tua domanda" value={testo} onChange={(e) => setTesto(e.target.value)} maxLength={500} placeholder="Es. E se lo metto a 25 €…" autoComplete="off" required />
        <Microfono etichetta="la tua domanda" disabilitato={!!attesa} onTesto={(t) => setTesto((v) => (v ? `${v} ${t}` : t).slice(0, 500))} />
        <button className={`primario ${s.manda}`} disabled={!!attesa} aria-label="Chiedi"><Icona nome="invia" /></button>
      </Vetro>
    </section>
  );
}
