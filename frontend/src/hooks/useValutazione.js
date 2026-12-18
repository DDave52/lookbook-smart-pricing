import { useCallback, useEffect, useRef, useState } from "react";
import { elenco, invia, rileggi } from "../lib/api.js";

const idNellUrl = () => new URLSearchParams(location.search).get("c");
const vaiA = (id) => idNellUrl() !== id && history.pushState(null, "", id ? `?c=${id}` : location.pathname);

// Tutto lo stato della conversazione: i componenti si occupano solo di mostrarlo.
export function useValutazione() {
  const [conversazione, setConversazione] = useState(null); // { id, capo, foto, messaggi }
  const [cronologia, setCronologia] = useState([]);
  const [attesa, setAttesa] = useState(() => (idNellUrl() ? "apro" : null)); // null | stima | risposta | apro
  const [errore, setErrore] = useState(null); // { tipo, messaggio, riprova }
  const occupato = useRef(false);

  const esegui = useCallback(async (tipo, azione) => {
    if (occupato.current) return false;
    occupato.current = true;
    setAttesa(tipo);
    setErrore(null);
    try {
      await azione();
      return true;
    } catch (e) {
      setErrore({ tipo, messaggio: e.message, riprova: () => esegui(tipo, azione) });
      return false;
    } finally {
      occupato.current = false;
      setAttesa(null);
    }
  }, []);

  const aggiornaCronologia = useCallback(() => elenco().then((r) => setCronologia(r.conversazioni)).catch(() => {}), []);

  const apri = useCallback(
    (id) =>
      esegui("apro", async () => {
        const c = await rileggi(id);
        setConversazione({ id, capo: c.capo, foto: null, messaggi: c.messaggi });
        vaiA(id);
      }),
    [esegui],
  );

  useEffect(() => {
    // Anche i tasti avanti e indietro del browser cambiano conversazione.
    const segui = () => {
      const id = idNellUrl();
      setErrore(null);
      if (id) apri(id);
      else setConversazione(null);
    };
    segui();
    aggiornaCronologia();
    addEventListener("popstate", segui);
    return () => removeEventListener("popstate", segui);
  }, [apri, aggiornaCronologia]);

  const valuta = (dati) =>
    esegui("stima", async () => {
      const { conversationId: id, ...stima } = await invia(dati);
      const { foto, ...capo } = dati;
      setConversazione({ id, capo, foto, messaggi: [{ ruolo: "assistente", testo: null, stima }] });
      vaiA(id);
      aggiornaCronologia();
    });

  const chiedi = (messaggio) =>
    esegui("risposta", async () => {
      const { conversationId: id, reply, ...stima } = await invia({ conversationId: conversazione.id, messaggio });
      const nuovi = [{ ruolo: "utente", testo: messaggio, stima: null }, { ruolo: "assistente", testo: reply, stima }];
      setConversazione((c) => (c?.id === id ? { ...c, messaggi: [...c.messaggi, ...nuovi] } : c));
    });

  const ricomincia = () => {
    setConversazione(null);
    setErrore(null);
    vaiA(null);
  };

  return { conversazione, cronologia, attesa, errore, valuta, chiedi, apri, ricomincia };
}
