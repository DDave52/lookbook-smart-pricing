import { useEffect, useRef, useState } from "react";
import s from "./App.module.css";
import Attesa from "./components/Attesa.jsx";
import Annuncio from "./components/Annuncio.jsx";
import Chat from "./components/Chat.jsx";
import Errore from "./components/Errore.jsx";
import FormCapo from "./components/FormCapo.jsx";
import Risultato from "./components/Risultato.jsx";
import { useValutazione } from "./hooks/useValutazione.js";

const VISIBILI = 4;

export default function App() {
  const { conversazione, cronologia, attesa, errore, valuta, chiedi, domande, chiediDomande, chiudiDomande, scriviAnnuncio, apri, ricomincia } = useValutazione();
  const [tutte, setTutte] = useState(false);
  const titolo = useRef(null);
  const prima = useRef(undefined);
  const id = conversazione?.id;
  const stima = conversazione?.messaggi.findLast((m) => m.stima)?.stima;
  const altre = cronologia.filter((c) => c.id !== id);
  const erroreDi = (tipo) => (errore?.tipo === tipo ? errore : null);

  // Quando cambia schermata si riparte dall'alto e il lettore di schermo legge il nuovo titolo.
  useEffect(() => {
    if (prima.current !== id) {
      scrollTo(0, 0);
      titolo.current?.focus({ preventScroll: true });
    }
    prima.current = id;
  }, [id]);

  function apriLink(e, idScelto) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // nuova scheda: ci pensa il browser
    e.preventDefault();
    apri(idScelto);
  }

  return (
    <>
      <header className={s.testata}>
        <span className={s.marchio} translate="no">LookBook</span>
        {conversazione && <button className="secondario" onClick={ricomincia} disabled={!!attesa}>Valuta un altro capo</button>}
      </header>

      <main className={s.pagina}>
        {attesa === "apro" && <Attesa tipo="apro" />}
        {erroreDi("apro") && <div className={s.avviso}><Errore errore={errore} disabilitato={!!attesa} /></div>}

        {conversazione ? (
          <>
            <h1 ref={titolo} tabIndex={-1} className={s.titoloStima}>La tua stima</h1>
            <Risultato capo={conversazione.capo} foto={conversazione.foto} stima={stima} />
            <Annuncio
              key={`annuncio-${id}`}
              ultimo={conversazione.messaggi.findLast((m) => m.annuncio)?.annuncio}
              attesa={attesa}
              errore={erroreDi("domande") ?? erroreDi("annuncio")}
              domande={domande}
              onDomande={chiediDomande}
              onChiudi={chiudiDomande}
              onScrivi={scriviAnnuncio}
            />
            <Chat key={id} messaggi={conversazione.messaggi} attesa={attesa} errore={erroreDi("risposta")} onChiedi={chiedi} />
          </>
        ) : (
          <>
            <div className={s.intro}>
              <h1 ref={titolo} tabIndex={-1}>Quanto vale il tuo capo?</h1>
              <p>Carica fino a 5 foto, scegli brand e condizioni. Ricevi un prezzo realistico, il perché e un annuncio pronto da pubblicare.</p>
            </div>
            <FormCapo onValuta={valuta} attesa={attesa} errore={erroreDi("stima")} />
          </>
        )}

        {altre.length > 0 && (
          <section className={s.cronologia} aria-labelledby="titolo-cronologia">
            <h2 id="titolo-cronologia">Le tue stime precedenti</h2>
            <ul>
              {(tutte ? altre : altre.slice(0, VISIBILI)).map((c) => (
                <li key={c.id}>
                  <a href={`?c=${c.id}`} onClick={(e) => apriLink(e, c.id)}>
                    <span><strong translate="no">{c.capo.brand}</strong> {c.capo.categoria}, {c.capo.stato}</span>
                    <time dateTime={c.creata_il}>{new Date(c.creata_il).toLocaleString("it-IT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</time>
                  </a>
                </li>
              ))}
            </ul>
            {!tutte && altre.length > VISIBILI && <button className="secondario" onClick={() => setTutte(true)}>Mostra tutte ({altre.length})</button>}
          </section>
        )}
      </main>

      <footer className={s.piede}>Progetto didattico di Davide Aloisi per il Master start2impact. LookBook è un cliente immaginario.</footer>
    </>
  );
}
