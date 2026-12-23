import { useEffect, useRef, useState } from "react";
import { CATEGORIE, ESEMPI, MAX_FOTO, STATI } from "../lib/opzioni.js";
import { aspettaFoto, NonArrivata } from "../lib/ridimensiona.js";
import { transizione } from "../lib/transizione.js";
import Attesa from "./Attesa.jsx";
import Errore from "./Errore.jsx";
import Icona from "./Icona.jsx";
import Lente from "./Lente.jsx";
import Miniature from "./Miniature.jsx";
import SceltaFoto from "./SceltaFoto.jsx";
import SceltaDato from "./SceltaDato.jsx";
import Vetro from "./Vetro.jsx";
import s from "./FormCapo.module.css";

// Riconosce lo stesso file se lo si sceglie una seconda volta. Conta il peso esatto e non il nome: Safari converte le foto HEIC
// dell'iPhone e a ogni scelta aggiunge al nome un codice diverso. Il nome serve solo se il file è ancora vuoto.
const ESEMPIO = "esempio";
const chiaveDi = (f) => (!f.name ? ESEMPIO : f.size ? `peso ${f.size}` : `nome ${f.name}`);
const VUOTO = { categoria: "", brand: "", con: "", stato: "", foto: [] };
// Il brand e chi ha collaborato si scrivono in due campi e viaggiano in uno: "Zara x Bad Bunny".
const dividi = (brand) => {
  const [primo, ...altri] = brand.split(/\s+x\s+|\s*×\s*/i);
  return { brand: primo, con: altri.join(" x ") };
};
// "zara" → "Zara", "h&m" → "H&M": solo se è scritto tutto minuscolo.
const inOrdine = (t = "") => (t === t.toLowerCase() ? t.replace(/\S+/g, (p) => (p.length < 4 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1))) : t);
const unisci = (brand, con) => [brand, con].map(inOrdine).map((x) => (x ?? "").trim()).filter(Boolean).join(" x ");
const maiuscola = (t) => t[0].toUpperCase() + t.slice(1);

export default function FormCapo({ onValuta, attesa, errore, titolo, bozza }) {
  const [capo, setCapo] = useState(bozza ? { ...bozza, ...dividi(bozza.brand) } : VUOTO);
  const [conAltri, setConAltri] = useState(false); // campo "Con chi?" aperto
  const [arrivo, setArrivo] = useState([]); // foto scelte ma non ancora lette
  const [lento, setLento] = useState(false); // nessuna foto pronta subito: si apre il modulo e intanto si compila
  const rinunciate = useRef(new Set());
  const origine = useRef(new Map()); // foto → file da cui viene
  const ordine = useRef({ n: 0, posti: new Map(), aMano: false }); // file → posto nell'ordine scelto
  const [scelta, setScelta] = useState(0); // foto mostrata in grande
  const [erroreFoto, setErroreFoto] = useState(null);
  const [conferme, setConferme] = useState({});
  const [troppe, setTroppe] = useState(null); // file in attesa di scelta
  const [trascina, setTrascina] = useState(false);
  const palco = useRef(null);
  const esito = useRef(null);
  const inAttesa = !!attesa;
  const valuto = attesa === "stima";
  const piene = capo.foto.length;
  const grande = capo.foto[Math.min(scelta, piene - 1)];
  const attese = arrivo.filter((x) => x.stato === "attesa").length;
  const ferme = arrivo.length - attese;
  const collabora = conAltri || !!capo.con;
  const posto = STATI.findIndex((x) => x.valore === capo.stato);
  const cambia = (e) => {
    setCapo((c) => ({ ...c, [e.target.name]: e.target.value }));
    setConferme({}); // dato cambiato: si ricontrolla
  };

  // Sul telefono il modulo è lungo: si torna alla foto mentre l'agente guarda, e sul messaggio se c'è da decidere.
  useEffect(() => {
    if (valuto) palco.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [valuto]);
  useEffect(() => {
    if (errore) esito.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [errore]);

  function togli(i) {
    const resta = () => setCapo((c) => ({ ...c, foto: c.foto.filter((_, j) => j !== i) }));
    setScelta(0);
    piene === 1 ? transizione(resta) : resta();
  }

  // Troppe foto: non se ne scarta nessuna di nascosto, si sceglie quali tenere.
  function scegliFile(elenco) {
    if (!elenco.length || inAttesa) return;
    const o = ordine.current;
    for (const f of elenco) o.posti.set(chiaveDi(f), ++o.n);
    // Chi risceglie tutto perché mancava qualche foto di iCloud non deve ritrovarsi doppioni, né occupare posti due volte.
    const presenti = new Set([...capo.foto.map((f) => origine.current.get(f)), ...arrivo.filter((x) => x.stato === "attesa").map((x) => x.chiave)]);
    const file = [...elenco].filter((f) => !presenti.has(chiaveDi(f)));
    if (!file.length) return setErroreFoto("Queste foto ci sono già.");
    if (file.length > MAX_FOTO - piene - attese) setTroppe(file);
    else carica(file);
  }

  function sposta(da, a) {
    ordine.current.aMano = true;
    setCapo((c) => {
      const foto = [...c.foto];
      foto.splice(a, 0, ...foto.splice(da, 1));
      return { ...c, foto };
    });
    setScelta(a);
  }

  // Ogni foto entra appena è pronta. Quelle che iCloud sta ancora scaricando restano in attesa, e si vede.
  async function carica(file, campi) {
    setTroppe(null);
    setErroreFoto(null);
    setLento(false);
    const giro = file.map((f) => ({ id: `${Date.now()}-${Math.random()}`, chiave: chiaveDi(f), nome: f.name, stato: "attesa" }));
    const riscelte = new Set(giro.map((x) => x.chiave));
    setArrivo((a) => [...a.filter((x) => x.stato === "attesa" || !riscelte.has(x.chiave)), ...giro]);
    const via = (id) => setArrivo((a) => a.filter((x) => x.id !== id));
    const pronte = [];
    let rotte = 0, insieme = true;
    const metti = (nuove) => {
      if (!nuove.length) return;
      // Un esempio sostituisce tutto; le foto dell'utente si aggiungono. Una foto già presente non si ripete: si possono risceglierle tutte.
      setCapo((c) => {
        if (campi) return { ...c, ...campi, foto: nuove };
        const { posti, aMano } = ordine.current;
        const posto = (f) => posti.get(origine.current.get(f));
        const foto = [...c.foto];
        for (const f of nuove) {
          if (foto.includes(f)) continue;
          // Una foto arrivata tardi va al posto in cui l'utente l'aveva scelta, a meno che non abbia già riordinato a mano.
          const dopo = aMano ? -1 : foto.findIndex((x) => posto(x) > posto(f));
          foto.splice(dopo < 0 ? foto.length : dopo, 0, f);
        }
        return { ...c, foto: foto.slice(0, MAX_FOTO) };
      });
    };
    const lavori = file.map(async (f, i) => {
      const { id } = giro[i];
      try {
        const url = await aspettaFoto(f, () => rinunciate.current.has(id));
        if (rinunciate.current.has(id)) return;
        origine.current.set(url, giro[i].chiave);
        insieme ? (pronte[i] = url) : metti([url]);
        via(id);
      } catch (e) {
        if (rinunciate.current.has(id)) return;
        if (e instanceof NonArrivata) return setArrivo((a) => a.map((x) => (x.id === id ? { ...x, stato: "ferma" } : x)));
        rotte++;
        via(id);
      }
    });
    // Quelle già sul dispositivo si aprono in un attimo: entrano insieme, nell'ordine scelto.
    await Promise.race([Promise.allSettled(lavori), new Promise((ok) => setTimeout(ok, 2500))]);
    insieme = false;
    const subito = pronte.filter(Boolean);
    if (piene) metti(subito);
    else if (subito.length) {
      transizione(() => metti(subito));
      scrollTo(0, 0);
    } else if (!rotte) {
      transizione(() => setLento(true));
      scrollTo(0, 0);
    }
    await Promise.allSettled(lavori);
    if (rotte) setErroreFoto(`${rotte === 1 ? "Una foto non si apre" : `${rotte} foto non si aprono`}: usa JPEG, PNG o WebP.`);
  }

  // Si va avanti senza le foto che non sono arrivate.
  function rinuncia() {
    arrivo.forEach((x) => rinunciate.current.add(x.id));
    setArrivo([]);
  }

  async function usaEsempio({ nome, ...campi }) {
    campi.con = "";
    try {
      const r = await fetch(`/esempi/${nome}.jpg`);
      await carica([await r.blob()], campi);
    } catch {
      setErroreFoto("Non riesco a caricare l’esempio. Riprova.");
    }
  }

  // Si manda sempre quello che c'è nel modulo adesso, anche con "Riprova".
  const manda = (extra) => {
    const { con, ...dati } = capo;
    onValuta({ ...dati, brand: unisci(capo.brand, con), ...extra });
  };
  function scegliDato(valore) {
    const { campo } = errore;
    // Ha deciso l'utente: non lo si chiede due volte. Se ha tenuto la categoria, vale anche al giro dopo sul brand.
    const nuove = { ...conferme, [campo === "brand" ? "brand_confermato" : "categoria_confermata"]: true };
    setConferme(nuove);
    setCapo((c) => ({ ...c, ...(campo === "brand" ? dividi(valore) : { [campo]: valore }) }));
    manda({ [campo]: valore, ...nuove });
  }

  const trascinabile = {
    onDragOver: (e) => { e.preventDefault(); setTrascina(true); },
    onDragLeave: () => setTrascina(false),
    onDrop: (e) => { e.preventDefault(); setTrascina(false); scegliFile(e.dataTransfer.files); },
  };
  const ingresso = (
    <input
      type="file"
      name="foto"
      multiple
      accept="image/jpeg,image/png,image/webp"
      disabled={inAttesa}
      aria-label={piene ? "Aggiungi altre foto" : "Scegli le foto del capo"}
      aria-describedby={erroreFoto ? "errore-foto" : undefined}
      onChange={(e) => { scegliFile(e.target.files); e.target.value = ""; }}
    />
  );
  const scelteFoto = troppe && <SceltaFoto file={troppe} posti={Math.max(1, MAX_FOTO - piene - attese)} onConferma={(f) => carica(f)} onAnnulla={() => setTroppe(null)} />;
  const avvisoFoto = erroreFoto && <p id="errore-foto" className={s.errore} role="alert">{erroreFoto}</p>;

  const avvisoArrivo = arrivo.length > 0 && (
    <div className={s.arrivo} role="status">
      <p>
        {attese > 0 && <><span className={s.gira} aria-hidden="true" />{attese === 1 ? "Aspetto una foto" : `Aspetto ${attese} foto`}. Se sono su iCloud, il dispositivo le sta scaricando. </>}
        {ferme > 0 && <>{ferme === 1 ? "Una foto non è arrivata" : `${ferme} foto non sono arrivate`} da iCloud. Aprile nell’app Foto, poi sceglile di nuovo: quelle già caricate non si ripetono.</>}
      </p>
      <div>
        {ferme > 0 && <label className={`piccolo ${s.ancora}`}>{ingresso}Scegli di nuovo</label>}
        <button type="button" className="piccolo" onClick={rinuncia}>Continua senza</button>
      </div>
    </div>
  );

  if (!piene && !(lento && arrivo.length))
    return (
      <div className={s.apertura} {...trascinabile}>
        {scelteFoto}
        <div className={s.invito}>
          <h1 ref={titolo} tabIndex={-1}>Quanto vale il tuo capo?</h1>
          <p>Fotografalo. Ti dico a quanto venderlo e ti scrivo l’annuncio.</p>
          <Vetro come="label" forza={110} sfoca={1.2} className={`${s.scatta} ${trascina ? s.sopra : ""}`}>
            {ingresso}
            <Icona nome="foto" />
            <span>{trascina ? "Lasciale qui" : `Scegli fino a ${MAX_FOTO} foto`}</span>
          </Vetro>
          {avvisoArrivo}
          {avvisoFoto}
        </div>
        <section className={s.prova} aria-labelledby="titolo-esempi">
          <h2 id="titolo-esempi">Oppure prova con un capo di esempio, creato con l’AI</h2>
          <Vetro forza={60} sfoca={5} className={s.dock}>
            <ul>
              {ESEMPI.map((e) => (
                <li key={e.nome}>
                  <button type="button" onClick={() => usaEsempio(e)} disabled={inAttesa} aria-label={`Usa l’esempio: ${e.categoria} ${e.brand}, ${e.stato}`}>
                    <img src={`/esempi/${e.nome}.jpg`} alt="" width="120" height="120" />
                  </button>
                </li>
              ))}
            </ul>
          </Vetro>
        </section>
      </div>
    );

  return (
    <form className={s.form} onSubmit={(e) => { e.preventDefault(); manda(); }} aria-busy={inAttesa}>
      {scelteFoto}
      <div className={s.lato}>
        <div ref={palco} className={`${s.palco} ${trascina ? s.sopra : ""}`} {...trascinabile}>
          {grande ? <img className={s.grande} src={grande} alt="Foto del capo" width="900" height="1100" />
            : <p className={s.vuoto}>{attese > 0 && <span className={s.gira} aria-hidden="true" />}{attese ? "Le foto stanno arrivando. Intanto compila il resto." : "Le foto non sono arrivate."}</p>}
          {!valuto && scelta > 0 && scelta < piene && <Vetro come="button" type="button" forza={36} sfoca={5} className={`chiaro ${s.principale}`} onClick={() => sposta(scelta, 0)}>Usa come principale</Vetro>}
          {valuto && <Lente foto={grande} />}
          {valuto && <Vetro forza={40} sfoca={6} className={`chiaro ${s.sto}`}><Attesa tipo="stima" /></Vetro>}
        </div>
        <Miniature foto={capo.foto} scelta={Math.max(0, Math.min(scelta, piene - 1))} onScegli={setScelta} onSposta={sposta} onTogli={togli} disabilitato={inAttesa}>
          {arrivo.map((x) => <li key={x.id} className={`${s.posto} ${x.stato === "ferma" ? s.fermo : ""}`} aria-label={`${x.nome}: ${x.stato === "ferma" ? "non arrivata" : "in arrivo"}`}>{x.stato === "attesa" ? <span className={s.gira} /> : "!"}</li>)}
          {piene + arrivo.length < MAX_FOTO && <li><label className={s.altra}>{ingresso}<Icona nome="piu" /></label></li>}
        </Miniature>
        <p className={s.consiglio} role="status">{!piene ? "Ancora nessuna foto pronta." : piene < MAX_FOTO ? `${piene} di ${MAX_FOTO} foto. ${piene > 1 ? "Trascinale per cambiare l’ordine." : "Retro, etichetta e difetti rendono la stima più precisa."}` : `${piene} foto, sei al massimo.`}</p>
        {avvisoArrivo}
        {avvisoFoto}
        {!arrivo.length && piene < MAX_FOTO && capo.foto.some((f) => (origine.current.get(f) ?? ESEMPIO) !== ESEMPIO) && (
          <details className={s.mancano}>
            <summary>Ne avevi scelte di più?</summary>
            <p>Le foto ancora su iCloud a volte non vengono passate al sito. Aprile nell’app Foto e aspetta che si scarichino, poi tocca + e risceglile tutte: aggiungo solo quelle che mancano.</p>
          </details>
        )}
      </div>

      <div className={`foglio ${s.campi}`}>
        <h1 ref={titolo} tabIndex={-1}>{bozza ? "Correggi il capo" : "Raccontami il capo"}</h1>
        <fieldset className={s.gruppo} disabled={inAttesa}>
          <legend>Che cos’è?</legend>
          <div className={s.categorie}>
            {CATEGORIE.map((c) => (
              <label key={c}>
                <input type="radio" name="categoria" value={c} checked={capo.categoria === c} onChange={cambia} required />
                <span>{maiuscola(c)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className={s.gruppo}>
          <span className={s.legenda}>Di che brand?</span>
          <input className="casella" name="brand" value={capo.brand} onChange={cambia} disabled={inAttesa} maxLength={38} placeholder="Es. Levi’s, Zara…" autoComplete="off" spellCheck={false} required />
        </label>
        {collabora ? (
          <label className={`${s.gruppo} ${s.con}`}>
            <span className={s.legenda}>In collaborazione con chi?</span>
            <input className="casella" name="con" value={capo.con} onChange={cambia} disabled={inAttesa} maxLength={38} placeholder="Es. Bad Bunny. Lascia vuoto se non lo è" autoComplete="off" spellCheck={false} autoFocus={conAltri} />
          </label>
        ) : (
          <button type="button" className={`piccolo ${s.con}`} onClick={() => setConAltri(true)} disabled={inAttesa}><Icona nome="piu" />È una collaborazione</button>
        )}
        <fieldset className={s.gruppo} disabled={inAttesa}>
          <legend>In che condizioni è?</legend>
          <div className={s.scala} style={{ "--posto": posto }}>
            {posto >= 0 && <span className={s.cursore} aria-hidden="true" />}
            {STATI.map(({ valore, breve }) => (
              <label key={valore}>
                <input type="radio" name="stato" value={valore} checked={capo.stato === valore} onChange={cambia} aria-label={valore} required />
                <span>{breve}</span>
              </label>
            ))}
          </div>
          <p className={s.spiega} aria-live="polite">{posto >= 0 ? <><strong>{maiuscola(capo.stato)}.</strong> {STATI[posto].aiuto}.</> : "Dal più usato al mai messo, con il cartellino ancora attaccato."}</p>
        </fieldset>

        <div className={s.invio} ref={esito}>
          {errore?.campo ? (
            <SceltaDato messaggio={errore.messaggio} visto={errore.visto} fonte={errore.fonte} insieme={errore.insieme} scelta={errore.campo === "brand" ? unisci(capo.brand, capo.con) : capo[errore.campo]} onScegli={scegliDato} />
          ) : (
            errore && <Errore errore={{ ...errore, riprova: () => manda() }} disabilitato={inAttesa} />
          )}
          {!errore?.campo && <button className={`primario ${s.valuta}`} disabled={inAttesa || attese > 0 || !piene}>{valuto ? "Guardo le foto…" : attese ? `Aspetto ${attese === 1 ? "una foto" : `${attese} foto`}…` : "Scopri il prezzo"}</button>}
        </div>
        <p className={s.privacy}>Le foto vengono inviate a OpenAI per la stima o, se non risponde, ad Anthropic. Sui nostri server non le salviamo: conserviamo dati del capo, stima, una breve descrizione di cosa mostrano e i messaggi. Una copia resta solo in questo browser.</p>
      </div>
    </form>
  );
}
