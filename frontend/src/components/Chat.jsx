import { useEffect, useRef, useState } from "react";
import s from "./Chat.module.css";

const SUGGERIMENTI = ["E se volessi venderlo in una settimana?", "Che foto mi conviene fare?", "Quanto posso scendere se trattano?"];

export default function Chat({ messaggi, inAttesa, onChiedi }) {
  const [testo, setTesto] = useState("");
  const [inviato, setInviato] = useState(null);
  const fondo = useRef(null);
  const visibili = messaggi.filter((m) => m.testo);

  useEffect(() => {
    if (inviato || visibili.length) fondo.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [visibili.length, inviato]);

  // Anche quando la risposta arriva da "Riprova", la casella torna vuota.
  useEffect(() => setTesto(""), [messaggi.length]);

  async function manda(domanda) {
    const pulita = domanda.trim();
    if (!pulita || inAttesa) return;
    setInviato(pulita);
    setTesto("");
    if (!(await onChiedi(pulita))) setTesto(pulita); // se va male, l'utente non perde quello che ha scritto
    setInviato(null);
  }

  return (
    <section className={s.chat} aria-labelledby="titolo-chat">
      <h2 id="titolo-chat">Hai un dubbio su questo prezzo?</h2>
      <div className={s.messaggi} aria-live="polite">
        {visibili.map((m, i) => <p key={i} className={m.ruolo === "utente" ? s.utente : s.assistente}>{m.testo}</p>)}
        {inviato && <p className={s.utente}>{inviato}</p>}
        {inviato && inAttesa && <p className={s.assistente}>Ci sto pensando…</p>}
        <span ref={fondo} />
      </div>
      {!visibili.length && !inviato && (
        <div className={s.suggerimenti}>{SUGGERIMENTI.map((d) => <button key={d} type="button" className="secondario" disabled={inAttesa} onClick={() => manda(d)}>{d}</button>)}</div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); manda(testo); }}>
        <input aria-label="La tua domanda" value={testo} onChange={(e) => setTesto(e.target.value)} maxLength={500} placeholder="Es. E se lo metto a 25 €?" autoComplete="off" />
        <button className="primario" disabled={inAttesa || !testo.trim()}>Chiedi</button>
      </form>
    </section>
  );
}
