import { useEffect, useRef, useState } from "react";
import Attesa from "./Attesa.jsx";
import Errore from "./Errore.jsx";
import Icona from "./Icona.jsx";
import Microfono from "./Microfono.jsx";
import s from "./Annuncio.module.css";

const STILI = ["Più professionale", "Più breve", "Più dettagliata", "Più amichevole"];

function Copia({ testo, etichetta }) {
  const [fatto, setFatto] = useState(false);
  useEffect(() => {
    if (!fatto) return;
    const t = setTimeout(() => setFatto(false), 2000);
    return () => clearTimeout(t);
  }, [fatto]);
  async function copia() {
    try {
      await navigator.clipboard.writeText(testo);
      setFatto(true);
    } catch {
      setFatto(false);
    }
  }
  return (
    <button type="button" className="piccolo" onClick={copia} aria-label={`Copia ${etichetta}`}>
      <Icona nome={fatto ? "spunta" : "copia"} />
      <span aria-live="polite">{fatto ? "Copiato" : "Copia"}</span>
    </button>
  );
}

// "Crea l'annuncio": domande scelte dall'agente, risposte scritte o dettate, testo da copiare e da riscrivere con uno stile.
export default function Annuncio({ ultimo, domande, daSistemare, attesa, errore, onDomande, onChiudi, onScrivi }) {
  const [risposte, setRisposte] = useState({});
  const [altro, setAltro] = useState("");
  const inizio = useRef(null);
  const occupato = !!attesa;
  const inCorso = attesa === "domande" || attesa === "annuncio";

  // Quando arrivano le domande: si parte dalle risposte dell'annuncio precedente, se c'è, e si porta il focus sul modulo.
  useEffect(() => {
    if (!domande) return;
    setRisposte(Object.fromEntries(domande.map((x) => [x.testo, ultimo?.risposte.find((r) => r.domanda === x.testo)?.risposta ?? ""])));
    inizio.current?.focus();
  }, [domande]); // eslint-disable-line react-hooks/exhaustive-deps

  const elencoRisposte = () =>
    domande ? domande.map((d) => ({ domanda: d.testo, risposta: (risposte[d.testo] ?? "").trim() })) : (ultimo?.risposte ?? []);

  async function scrivi(e) {
    e.preventDefault();
    await onScrivi(elencoRisposte());
  }

  const riscrivi = async (stile) => {
    if (await onScrivi(elencoRisposte(), stile)) setAltro("");
  };

  return (
    <section className={`foglio ${s.annuncio}`} aria-labelledby="titolo-annuncio">
      <h2 id="titolo-annuncio">{ultimo ? "Il tuo annuncio" : "Pronto a pubblicarlo?"}</h2>

      {daSistemare?.length > 0 && (
        <div className={s.sistema} role="note">
          <div>
          <h3>Prima di pubblicare, sistema il capo e rifai le foto</h3>
          <ul>{daSistemare.map((x) => <li key={x.cosa}>{x.cosa.replace(/[.\s]+$/, "")}. {x.rimedio}</li>)}</ul>
          <p>Nell’annuncio non lo scrivo, perché si risolve. Le foto da pubblicare però devono mostrarlo a posto.</p>
          </div>
          {ultimo && !domande && (
            <button type="button" className="secondario" disabled={occupato} onClick={() => riscrivi(`Questo resta, dichiaralo come difetto: ${daSistemare.map((x) => x.cosa).join(", ")}`.slice(0, 200))}>Non si sistema: scrivilo nell’annuncio</button>
          )}
        </div>
      )}

      {!ultimo && !domande && (
        <div className={s.avvio}>
          <p className={s.intro}>Ti faccio qualche domanda e scrivo titolo e descrizione per il tuo annuncio. Se vendi anche altrove, li copi con un tocco.</p>
          <button type="button" className="primario" onClick={onDomande} disabled={occupato}>Crea l’annuncio</button>
        </div>
      )}

      {domande && (
        <form className={s.domande} onSubmit={scrivi}>
          <p ref={inizio} tabIndex={-1} className={s.intro}>Rispondi solo a quello che sai: puoi lasciare vuote le altre domande. Puoi anche dettare.</p>
          {domande.map((d, i) => (
            <div key={d.testo} className={s.domanda}>
              <label htmlFor={`risposta-${i}`}>{d.testo}</label>
              <div className={s.riga}>
                <textarea
                  className="casella"
                  id={`risposta-${i}`}
                  rows={2}
                  maxLength={500}
                  value={risposte[d.testo] ?? ""}
                  placeholder={`Es. ${d.esempio}`}
                  disabled={occupato}
                  onChange={(e) => setRisposte((r) => ({ ...r, [d.testo]: e.target.value }))}
                />
                <Microfono
                  etichetta={d.testo}
                  disabilitato={occupato}
                  onTesto={(t) => setRisposte((r) => ({ ...r, [d.testo]: (r[d.testo] ? `${r[d.testo]} ${t}` : t).slice(0, 500) }))}
                />
              </div>
            </div>
          ))}
          <div className={s.comandi}>
            <button className="primario" disabled={occupato}>{attesa === "annuncio" ? "Scrivo…" : "Scrivi l’annuncio"}</button>
            <button type="button" className="secondario" onClick={onChiudi} disabled={occupato}>Annulla</button>
          </div>
        </form>
      )}

      {ultimo && !domande && (
        <div className={s.testo}>
          <div className={s.scheda}>
          <div>
            <div className={s.testa}><h3>Titolo</h3><Copia testo={ultimo.titolo} etichetta="il titolo" /></div>
            <p className={s.titolo}>{ultimo.titolo}</p>
          </div>
          <div>
            <div className={s.testa}><h3>Descrizione</h3><Copia testo={ultimo.descrizione} etichetta="la descrizione" /></div>
            <p className={s.descrizione}>{ultimo.descrizione}</p>
          </div>
          </div>

          <div className={s.rigenera}>
            <h3 id="titolo-rigenera">Vuoi cambiarlo?</h3>
            <div className={s.stili} role="group" aria-labelledby="titolo-rigenera">
              {STILI.map((x) => <button key={x} type="button" className="secondario" onClick={() => riscrivi(x)} disabled={occupato}>{x}</button>)}
            </div>
            <form className={s.altro} onSubmit={(e) => { e.preventDefault(); if (altro.trim()) riscrivi(altro.trim()); }}>
              <label htmlFor="stile-libero">Oppure scrivi come lo vuoi</label>
              <div className={s.riga}>
                <input className="casella" id="stile-libero" value={altro} onChange={(e) => setAltro(e.target.value)} maxLength={200} placeholder="Es. metti in evidenza che è della collezione 2021" disabled={occupato} autoComplete="off" />
                <button className="primario" disabled={occupato || !altro.trim()}>Riscrivi</button>
              </div>
            </form>
            <button type="button" className={s.link} onClick={onDomande} disabled={occupato}>Cambia le risposte alle domande</button>
            {ultimo.stile && <p className={s.nota}>Ultima modifica: “{ultimo.stile}”.</p>}
          </div>
        </div>
      )}

      {inCorso && <Attesa tipo={attesa} />}
      {errore && <Errore errore={errore} disabilitato={occupato} />}
      <p className={s.nota}>Controlla sempre il testo prima di pubblicarlo: l’annuncio usa solo quello che hai scritto e quello che si vede nelle foto.</p>
    </section>
  );
}
