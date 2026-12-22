import { useEffect, useRef, useState } from "react";
import s from "./App.module.css";
import Attesa from "./components/Attesa.jsx";
import Annuncio from "./components/Annuncio.jsx";
import Chat from "./components/Chat.jsx";
import Errore from "./components/Errore.jsx";
import FormCapo from "./components/FormCapo.jsx";
import Icona from "./components/Icona.jsx";
import Risultato from "./components/Risultato.jsx";
import Sfondo from "./components/Sfondo.jsx";
import Storico from "./components/Storico.jsx";
import Vetro from "./components/Vetro.jsx";
import { useValutazione } from "./hooks/useValutazione.js";
import { euro } from "./lib/opzioni.js";
import { pocaTrasparenza, scegliVetro, vetroAttivo } from "./lib/vetro.js";

export default function App() {
  const { conversazione, cronologia, attesa, errore, valuta, chiedi, domande, chiediDomande, chiudiDomande, scriviAnnuncio, apri, ricomincia, ordinaFoto } = useValutazione();
  const [giro, setGiro] = useState(0);
  const [bozza, setBozza] = useState(null); // capo da correggere: il modulo riparte da qui
  const [vetro, setVetro] = useState(vetroAttivo);
  const titolo = useRef(null);
  const prima = useRef(undefined);
  const id = conversazione?.id;
  const stima = conversazione?.messaggi.findLast((m) => m.stima)?.stima;
  const altre = cronologia.filter((c) => c.id !== id);
  // Corregge il capo ripartendo da foto e dati già inseriti. Senza le foto in questo browser non si può.
  const modifica = conversazione?.foto?.length ? () => apriModulo({ ...conversazione.capo, foto: conversazione.foto }) : null;
  const erroreDi = (tipo) => (errore?.tipo === tipo ? errore : null);

  // Quando cambia schermata si riparte dall'alto e il lettore di schermo legge il nuovo titolo.
  useEffect(() => {
    if (prima.current !== id) {
      scrollTo(0, 0);
      titolo.current?.focus({ preventScroll: true });
    }
    prima.current = id;
  }, [id]);

  function apriModulo(daCorreggere = null) {
    setBozza(daCorreggere);
    setGiro((g) => g + 1); // il modulo riparte da capo
    ricomincia();
    scrollTo(0, 0);
  }

  function vaiHome(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // nuova scheda: ci pensa il browser
    e.preventDefault();
    if (!attesa) apriModulo();
  }

  function provaPrezzo(prezzo) {
    document.getElementById("chat")?.scrollIntoView({ block: "center", behavior: "smooth" });
    chiedi(`E se lo metto a ${euro(prezzo)}?`);
  }

  return (
    <>
      <Sfondo />
      <header className={s.testata}>
        <Vetro come="a" href={location.pathname} forza={36} sfoca={4} className={`chiaro ${s.marchio}`} onClick={vaiHome} translate="no" aria-label="LookBook, torna alla home">LookBook</Vetro>
        <div className={conversazione ? s.comandi : ""}>
          {altre.length > 0 && <Storico voci={altre} onApri={apri} disabilitato={!!attesa} />}
          {modifica && (
            <Vetro come="button" type="button" forza={36} sfoca={4} className={`chiaro ${s.modifica}`} onClick={modifica} disabled={!!attesa} aria-label="Modifica il capo"><Icona nome="matita" /><span>Modifica</span></Vetro>
          )}
          {conversazione && (
            <Vetro come="button" type="button" forza={36} sfoca={4} className={`chiaro ${s.nuova}`} onClick={() => apriModulo()} disabled={!!attesa} aria-label="Valuta un altro capo"><Icona nome="piu" /></Vetro>
          )}
        </div>
      </header>

      <main>
        {(attesa === "apro" || erroreDi("apro")) && (
          <div className={`foglio ${s.avviso}`}>
            {attesa === "apro" ? <Attesa tipo="apro" /> : <Errore errore={errore} disabilitato={!!attesa} />}
          </div>
        )}

        {conversazione ? (
          <div className={s.pagina}>
            <Risultato key={`stima-${id}`} capo={conversazione.capo} foto={conversazione.foto} prima={conversazione.prima} stima={stima} titolo={titolo} occupato={!!attesa} onProva={provaPrezzo} onModifica={modifica} onOrdina={ordinaFoto} />
            <Annuncio
              key={`annuncio-${id}`}
              ultimo={conversazione.messaggi.findLast((m) => m.annuncio)?.annuncio}
              attesa={attesa}
              errore={erroreDi("domande") ?? erroreDi("annuncio")}
              domande={domande}
              daSistemare={stima.da_sistemare}
              onDomande={chiediDomande}
              onChiudi={chiudiDomande}
              onScrivi={scriviAnnuncio}
            />
            <Chat key={id} prezzo={conversazione.messaggi.find((m) => m.stima)?.stima.suggested_price} messaggi={conversazione.messaggi} attesa={attesa} errore={erroreDi("risposta")} onChiedi={chiedi} />
          </div>
        ) : (
          <FormCapo key={giro} bozza={bozza} onValuta={valuta} attesa={attesa} errore={erroreDi("stima")} titolo={titolo} />
        )}
      </main>

      <footer className={s.piede}>
        Progetto didattico di Davide Aloisi per il Master start2impact. LookBook è un cliente immaginario.
        {pocaTrasparenza() && (
          <button type="button" className={s.vetro} aria-pressed={vetro} onClick={() => { scegliVetro(!vetro); setVetro(!vetro); }}>{vetro ? "Togli l’effetto vetro" : "Attiva l’effetto vetro"}</button>
        )}
      </footer>
    </>
  );
}
