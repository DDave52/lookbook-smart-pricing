import { useCallback, useEffect, useRef, useState } from "react";
import { elenco, invia, rileggi } from "../lib/api.js";

const idNellUrl = () => new URLSearchParams(location.search).get("c");
const scriviUrl = (id) => history.replaceState(null, "", id ? `?c=${id}` : location.pathname);

// Tutto lo stato della conversazione: i componenti si occupano solo di mostrarlo.
export function useValutazione() {
  const [conversazione, setConversazione] = useState(null); // { id, capo, foto, messaggi }
  const [cronologia, setCronologia] = useState([]);
  const [attesa, setAttesa] = useState(() => (idNellUrl() ? "apro" : null)); // null | stima | risposta | apro
  const [errore, setErrore] = useState(null); // { messaggio, riprova }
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
      setErrore({ messaggio: e.message, riprova: () => esegui(tipo, azione) });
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
        scriviUrl(id);
      }),
    [esegui],
  );

  useEffect(() => {
    const id = idNellUrl();
    if (id) apri(id);
    aggiornaCronologia();
  }, [apri, aggiornaCronologia]);

  const valuta = (dati) =>
    esegui("stima", async () => {
      const { conversationId: id, ...stima } = await invia(dati);
      const { foto, ...capo } = dati;
      setConversazione({ id, capo, foto, messaggi: [{ ruolo: "assistente", testo: null, stima }] });
      scriviUrl(id);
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
    scriviUrl(null);
  };

  return { conversazione, cronologia, attesa, errore, valuta, chiedi, apri, ricomincia };
}
