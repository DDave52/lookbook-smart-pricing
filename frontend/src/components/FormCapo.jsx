import { useEffect, useRef, useState } from "react";
import { CATEGORIE, ESEMPI, MAX_FOTO, STATI } from "../lib/opzioni.js";
import { ridimensiona } from "../lib/ridimensiona.js";
import { transizione } from "../lib/transizione.js";
import Attesa from "./Attesa.jsx";
import Errore from "./Errore.jsx";
import Icona from "./Icona.jsx";
import Lente from "./Lente.jsx";
import SceltaFoto from "./SceltaFoto.jsx";
import SceltaCategoria from "./SceltaCategoria.jsx";
import Sfondo from "./Sfondo.jsx";
import Vetro from "./Vetro.jsx";
import s from "./FormCapo.module.css";

const VUOTO = { categoria: "", brand: "", stato: "", foto: [] };
const maiuscola = (t) => t[0].toUpperCase() + t.slice(1);

export default function FormCapo({ onValuta, attesa, errore, titolo }) {
  const [capo, setCapo] = useState(VUOTO);
  const [scelta, setScelta] = useState(0); // foto mostrata in grande
  const [erroreFoto, setErroreFoto] = useState(null);
  const [troppe, setTroppe] = useState(null); // file in attesa di scelta
  const [trascina, setTrascina] = useState(false);
  const palco = useRef(null);
  const esito = useRef(null);
  const inAttesa = !!attesa;
  const valuto = attesa === "stima";
  const piene = capo.foto.length;
  const grande = capo.foto[Math.min(scelta, piene - 1)];
  const posto = STATI.findIndex((x) => x.valore === capo.stato);
  const cambia = (e) => setCapo((c) => ({ ...c, [e.target.name]: e.target.value }));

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
    const file = [...elenco];
    if (!file.length || inAttesa) return;
    if (file.length > MAX_FOTO - piene) setTroppe(file);
    else carica(file);
  }

  async function carica(file, campi) {
    setTroppe(null);
    setErroreFoto(null);
    try {
      // Un file che non si apre non deve far perdere gli altri.
      const esiti = await Promise.allSettled(file.map((f) => ridimensiona(f)));
      const nuove = esiti.filter((x) => x.status === "fulfilled").map((x) => x.value);
      if (!nuove.length) throw esiti[0].reason;
      const rotte = esiti.length - nuove.length;
      if (rotte) setErroreFoto(`${rotte === 1 ? "Una foto non si apre" : `${rotte} foto non si aprono`}: usa JPEG, PNG o WebP. Le altre ci sono.`);
      // Un esempio sostituisce tutto; le foto dell'utente si aggiungono a quelle già scelte.
      const metti = () => setCapo((c) => (campi ? { ...c, ...campi, foto: nuove } : { ...c, foto: [...c.foto, ...nuove].slice(0, MAX_FOTO) }));
      if (piene) return metti();
      transizione(metti);
      scrollTo(0, 0);
    } catch (e) {
      setErroreFoto(e.message);
    }
  }

  async function usaEsempio({ nome, ...campi }) {
    try {
      const r = await fetch(`/esempi/${nome}.jpg`);
      await carica([await r.blob()], campi);
    } catch {
      setErroreFoto("Non riesco a caricare l’esempio. Riprova.");
    }
  }

  // Si manda sempre quello che c'è nel modulo adesso, anche con "Riprova".
  const manda = (extra) => onValuta({ ...capo, brand: capo.brand.trim(), ...extra });
  function scegliCategoria(categoria) {
    setCapo((c) => ({ ...c, categoria }));
    manda({ categoria, categoria_confermata: true }); // ha deciso l'utente: non lo si chiede due volte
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
  const scelteFoto = troppe && <SceltaFoto file={troppe} posti={MAX_FOTO - piene} onConferma={(f) => carica(f)} onAnnulla={() => setTroppe(null)} />;
  const avvisoFoto = erroreFoto && <p id="errore-foto" className={s.errore} role="alert">{erroreFoto}</p>;

  if (!piene)
    return (
      <div className={s.apertura} {...trascinabile}>
        <Sfondo />
        {scelteFoto}
        <div className={s.invito}>
          <h1 ref={titolo} tabIndex={-1}>Quanto vale il tuo capo?</h1>
          <p>Fotografalo. Ti dico a quanto venderlo e ti scrivo l’annuncio.</p>
          <Vetro come="label" forza={110} sfoca={1.2} className={`${s.scatta} ${trascina ? s.sopra : ""}`}>
            {ingresso}
            <Icona nome="foto" />
            <span>{trascina ? "Lasciale qui" : `Scegli fino a ${MAX_FOTO} foto`}</span>
          </Vetro>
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
      <Sfondo foto={capo.foto[0]} tenue />
      {scelteFoto}
      <div className={s.lato}>
        <div ref={palco} className={`${s.palco} ${trascina ? s.sopra : ""}`} {...trascinabile}>
          <img className={s.grande} src={grande} alt="Foto del capo" width="900" height="1100" />
          {valuto && <Lente foto={grande} />}
          {valuto && <Vetro forza={40} sfoca={6} className={`chiaro ${s.sto}`}><Attesa tipo="stima" /></Vetro>}
        </div>
        <ul className={s.miniature} aria-label={`Foto scelte: ${piene} di ${MAX_FOTO}`}>
          {capo.foto.map((f, i) => (
            <li key={f.slice(-40) + i}>
              <button type="button" className={s.mini} onClick={() => setScelta(i)} aria-pressed={f === grande} aria-label={`Mostra la foto ${i + 1}`}><img src={f} alt="" width="64" height="64" /></button>
              <button type="button" className={s.togli} onClick={() => togli(i)} disabled={inAttesa} aria-label={`Togli la foto ${i + 1}`}><Icona nome="chiudi" /></button>
            </li>
          ))}
          {piene < MAX_FOTO && <li><label className={s.altra}>{ingresso}<Icona nome="piu" /></label></li>}
        </ul>
        <p className={s.consiglio} role="status">{piene < MAX_FOTO ? `${piene} di ${MAX_FOTO} foto. Retro, etichetta e difetti rendono la stima più precisa.` : `${piene} foto, sei al massimo.`}</p>
        {avvisoFoto}
      </div>

      <div className={`foglio ${s.campi}`}>
        <h1 ref={titolo} tabIndex={-1}>Raccontami il capo</h1>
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
          <input className="casella" name="brand" value={capo.brand} onChange={cambia} disabled={inAttesa} maxLength={60} placeholder="Es. Levi’s, Zara x Bad Bunny…" autoComplete="off" spellCheck={false} required />
        </label>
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
          {errore?.categoriaVista ? (
            <SceltaCategoria messaggio={errore.messaggio} vista={errore.categoriaVista} scelta={capo.categoria} onScegli={scegliCategoria} />
          ) : (
            errore && <Errore errore={{ ...errore, riprova: () => manda() }} disabilitato={inAttesa} />
          )}
          {!errore?.categoriaVista && <button className={`primario ${s.valuta}`} disabled={inAttesa}>{valuto ? "Guardo le foto…" : "Scopri il prezzo"}</button>}
        </div>
        <p className={s.privacy}>Le foto vengono inviate a OpenAI per la stima. Sui nostri server non le salviamo: conserviamo dati del capo, stima, una breve descrizione di cosa mostrano e i messaggi. Una copia piccola della prima resta solo in questo browser.</p>
      </div>
    </form>
  );
}
