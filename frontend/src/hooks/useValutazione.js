import { useCallback, useEffect, useRef, useState } from "react";
import { elenco, invia, rileggi } from "../lib/api.js";
import { fotoDi, tieniFoto } from "../lib/fotoLocali.js";
import { transizione } from "../lib/transizione.js";

const idNellUrl = () => new URLSearchParams(location.search).get("c");
const vaiA = (id) => idNellUrl() !== id && history.pushState(null, "", id ? `?c=${id}` : location.pathname);

// Tutto lo stato della conversazione: i componenti si occupano solo di mostrarlo.
export function useValutazione() {
  const [conversazione, setConversazione] = useState(null); // { id, capo, foto, messaggi }
  const [cronologia, setCronologia] = useState([]);
  const [attesa, setAttesa] = useState(() => (idNellUrl() ? "apro" : null)); // null | stima | risposta | apro
  const [errore, setErrore] = useState(null); // { tipo, messaggio, riprova }
  const [domande, setDomande] = useState(null); // domande per l'annuncio, solo in pagina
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
      setErrore({ tipo, messaggio: e.message, campo: e.campo, visto: e.visto, fonte: e.fonte, insieme: e.insieme, riprova: () => esegui(tipo, azione) });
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
        const { foto, prima } = await fotoDi(id);
        setConversazione({ id, capo: c.capo, foto, prima, messaggi: c.messaggi });
        setDomande(null);
        vaiA(id);
      }),
    [esegui],
  );

  useEffect(() => {
    // Anche i tasti avanti e indietro del browser cambiano conversazione.
    const segui = () => {
      const id = idNellUrl();
      setErrore(null);
      setDomande(null);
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
      const { conversationId: id, ...stima } = await invia({ azione: "stima", ...dati });
      const { foto, categoria_confermata: _c, brand_confermato: _b, ...capo } = dati;
      transizione(() => setConversazione({ id, capo, foto, messaggi: [{ ruolo: "assistente", testo: null, stima }] }));
      vaiA(id);
      tieniFoto(id, foto).catch(() => {}); // senza copia, riaprendo si vede solo lo sfondo
      aggiornaCronologia();
    });

  const chiedi = (messaggio) =>
    esegui("risposta", async () => {
      const { conversationId: id, reply, ...stima } = await invia({ azione: "domanda", conversationId: conversazione.id, messaggio });
      const nuovi = [{ ruolo: "utente", testo: messaggio, stima: null }, { ruolo: "assistente", testo: reply, stima }];
      setConversazione((c) => (c?.id === id ? { ...c, messaggi: [...c.messaggi, ...nuovi] } : c));
    });

  // Domande per l'annuncio: restano nella pagina, non nella conversazione salvata.
  const chiediDomande = () =>
    esegui("domande", async () => {
      setDomande((await invia({ azione: "domande", conversationId: conversazione.id })).domande);
    });
  const chiudiDomande = () => setDomande(null);

  const scriviAnnuncio = (risposte, stile) =>
    esegui("annuncio", async () => {
      const { conversationId: id, annuncio } = await invia({ azione: "annuncio", conversationId: conversazione.id, risposte, ...(stile && { stile }) });
      setConversazione((c) => (c?.id === id ? { ...c, messaggi: [...c.messaggi, { ruolo: "assistente", testo: null, stima: null, annuncio }] } : c));
      setDomande(null);
    });

  // L'ordine proposto dall'AI: si applica e si toglie solo qui nel browser, il server non ha le foto.
  function ordinaFoto(ordine) {
    const { id, foto, prima } = conversazione;
    const nuove = prima ?? ordine.map((i) => foto[i]);
    const partenza = prima ? null : foto;
    setConversazione((c) => ({ ...c, foto: nuove, prima: partenza }));
    tieniFoto(id, nuove, partenza).catch(() => {});
  }

  const ricomincia = () => {
    setDomande(null);
    setErrore(null);
    transizione(() => setConversazione(null));
    vaiA(null);
  };

  return { conversazione, cronologia, attesa, errore, valuta, chiedi, domande, chiediDomande, chiudiDomande, scriviAnnuncio, apri, ricomincia, ordinaFoto };
}
