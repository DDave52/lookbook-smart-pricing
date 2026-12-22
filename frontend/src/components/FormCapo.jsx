import { useRef, useState } from "react";
import { CATEGORIE, ESEMPI, MAX_FOTO, STATI } from "../lib/opzioni.js";
import { ridimensiona } from "../lib/ridimensiona.js";
import Attesa from "./Attesa.jsx";
import Errore from "./Errore.jsx";
import SceltaCategoria from "./SceltaCategoria.jsx";
import s from "./FormCapo.module.css";

const VUOTO = { categoria: "", brand: "", stato: "", foto: [] };

export default function FormCapo({ onValuta, attesa, errore }) {
  const [capo, setCapo] = useState(VUOTO);
  const [erroreFoto, setErroreFoto] = useState(null);
  const [trascina, setTrascina] = useState(false);
  const inputFoto = useRef(null);
  const inAttesa = !!attesa;
  const cambia = (e) => setCapo((c) => ({ ...c, [e.target.name]: e.target.value }));

  const piene = capo.foto.length;
  const togli = (i) => setCapo((c) => ({ ...c, foto: c.foto.filter((_, j) => j !== i) }));

  async function carica(elenco, campi) {
    const file = [...elenco].slice(0, MAX_FOTO - (campi ? 0 : piene));
    if (!file.length || inAttesa) return;
    setErroreFoto(elenco.length > file.length ? `Puoi caricare al massimo ${MAX_FOTO} foto: ho tenuto le prime.` : null);
    try {
      const nuove = await Promise.all(file.map((f) => ridimensiona(f)));
      // Un esempio sostituisce tutto; le foto dell'utente si aggiungono a quelle già scelte.
      setCapo((c) => (campi ? { ...c, ...campi, foto: nuove } : { ...c, foto: [...c.foto, ...nuove].slice(0, MAX_FOTO) }));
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

  function invia(e) {
    e.preventDefault();
    if (!piene) {
      setErroreFoto("Manca la foto: scegline almeno una o usa un esempio.");
      inputFoto.current?.focus();
      return;
    }
    manda();
  }

  return (
    <form className={s.form} onSubmit={invia} aria-busy={inAttesa}>
      <div
        className={`${s.foto} ${trascina ? s.sopra : ""}`}
        onDragOver={(e) => { e.preventDefault(); setTrascina(true); }}
        onDragLeave={() => setTrascina(false)}
        onDrop={(e) => { e.preventDefault(); setTrascina(false); carica(e.dataTransfer.files); }}
      >
        {piene > 0 && <img className={s.anteprima} src={capo.foto[0]} alt="Foto principale del capo" width="600" height="600" />}
        {piene > 0 && (
          <ul className={s.miniature} aria-label={`Foto scelte: ${piene} di ${MAX_FOTO}`}>
            {capo.foto.map((f, i) => (
              <li key={f.slice(-40) + i}>
                <img src={f} alt={i ? `Foto ${i + 1}` : "Foto 1, principale"} width="72" height="72" />
                <button type="button" onClick={() => togli(i)} disabled={inAttesa} aria-label={`Togli la foto ${i + 1}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className={piene ? s.azioni : s.scelta}>
          {piene < MAX_FOTO && (
            <label className={piene ? s.cambia : s.invito}>
              <input
                ref={inputFoto}
                type="file"
                name="foto"
                multiple
                accept="image/jpeg,image/png,image/webp"
                disabled={inAttesa}
                aria-invalid={!!erroreFoto}
                aria-describedby={erroreFoto ? "errore-foto" : "aiuto-foto"}
                onChange={(e) => { carica(e.target.files); e.target.value = ""; }}
              />
              {piene ? `Aggiungi foto (${piene}/${MAX_FOTO})` : <><strong>Scegli le foto</strong><span id="aiuto-foto">Fino a {MAX_FOTO}: davanti, retro, etichetta, dettagli<span className={s.soloMouse}>. Puoi anche trascinarle qui</span></span></>}
            </label>
          )}
          {piene > 0 && <button type="button" className={s.cambia} onClick={() => setCapo(VUOTO)} disabled={inAttesa}>Ricomincia</button>}
          {erroreFoto && <p id="errore-foto" className={s.errore} role="alert">{erroreFoto}</p>}
        </div>

        {!piene && (
          <div className={s.esempi}>
            <p id="titolo-esempi">Non hai una foto? Prova con un capo di esempio, creato con l’AI.</p>
            <ul aria-labelledby="titolo-esempi">
              {ESEMPI.map((e) => (
                <li key={e.nome}>
                  <button type="button" onClick={() => usaEsempio(e)} disabled={inAttesa} aria-label={`Usa l’esempio: ${e.categoria} ${e.brand}, ${e.stato}`}>
                    <img src={`/esempi/${e.nome}.jpg`} alt="" width="120" height="120" />
                    <span translate="no">{e.brand}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className={s.campi}>
        <label className={s.campo}>
          Categoria
          <select name="categoria" value={capo.categoria} onChange={cambia} disabled={inAttesa} required>
            <option value="" disabled>Scegli…</option>
            {CATEGORIE.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
          </select>
        </label>
        <label className={s.campo}>
          Brand
          <input name="brand" value={capo.brand} onChange={cambia} disabled={inAttesa} maxLength={60} placeholder="Es. Levi’s…" autoComplete="off" spellCheck={false} required />
        </label>
        <fieldset className={s.stati} disabled={inAttesa}>
          <legend>Condizioni</legend>
          {STATI.map(({ valore, aiuto }) => (
            <label key={valore}>
              <input type="radio" name="stato" value={valore} checked={capo.stato === valore} onChange={cambia} required />
              <span><strong>{valore}</strong>{aiuto}</span>
            </label>
          ))}
        </fieldset>
        <div className={s.invio}>
          <button className="primario" disabled={inAttesa}>{attesa === "stima" ? "Calcolo il prezzo…" : "Valuta"}</button>
          {attesa === "stima" && <Attesa tipo="stima" />}
          {errore?.categoriaVista ? (
            <SceltaCategoria messaggio={errore.messaggio} vista={errore.categoriaVista} scelta={capo.categoria} onScegli={scegliCategoria} />
          ) : (
            errore && <Errore errore={{ ...errore, riprova: () => manda() }} disabilitato={inAttesa} />
          )}
        </div>
        <p className={s.privacy}>Le foto vengono inviate a OpenAI per la stima. Noi non le salviamo: conserviamo dati del capo, stima, una breve descrizione di cosa mostrano e i messaggi.</p>
      </div>
    </form>
  );
}
