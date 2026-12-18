import { useRef, useState } from "react";
import { CATEGORIE, ESEMPI, STATI } from "../lib/opzioni.js";
import { ridimensiona } from "../lib/ridimensiona.js";
import Attesa from "./Attesa.jsx";
import Errore from "./Errore.jsx";
import s from "./FormCapo.module.css";

const VUOTO = { categoria: "", brand: "", stato: "", foto: null };

export default function FormCapo({ onValuta, attesa, errore }) {
  const [capo, setCapo] = useState(VUOTO);
  const [erroreFoto, setErroreFoto] = useState(null);
  const [trascina, setTrascina] = useState(false);
  const inputFoto = useRef(null);
  const inAttesa = !!attesa;
  const cambia = (e) => setCapo((c) => ({ ...c, [e.target.name]: e.target.value }));

  async function carica(file, campi = {}) {
    if (!file || inAttesa) return;
    setErroreFoto(null);
    try {
      const foto = await ridimensiona(file);
      setCapo((c) => ({ ...c, ...campi, foto }));
    } catch (e) {
      setErroreFoto(e.message);
    }
  }

  async function usaEsempio({ nome, ...campi }) {
    try {
      const r = await fetch(`/esempi/${nome}.jpg`);
      await carica(await r.blob(), campi);
    } catch {
      setErroreFoto("Non riesco a caricare l’esempio. Riprova.");
    }
  }

  function invia(e) {
    e.preventDefault();
    if (!capo.foto) {
      setErroreFoto("Manca la foto: scegline una o usa un esempio.");
      inputFoto.current?.focus();
      return;
    }
    onValuta({ ...capo, brand: capo.brand.trim() });
  }

  return (
    <form className={s.form} onSubmit={invia} aria-busy={inAttesa}>
      <div
        className={`${s.foto} ${trascina ? s.sopra : ""}`}
        onDragOver={(e) => { e.preventDefault(); setTrascina(true); }}
        onDragLeave={() => setTrascina(false)}
        onDrop={(e) => { e.preventDefault(); setTrascina(false); carica(e.dataTransfer.files[0]); }}
      >
        {capo.foto && <img className={s.anteprima} src={capo.foto} alt="Anteprima del capo" width="600" height="600" />}
        <div className={capo.foto ? s.azioni : s.scelta}>
          <label className={capo.foto ? s.cambia : s.invito}>
            <input
              ref={inputFoto}
              type="file"
              name="foto"
              accept="image/jpeg,image/png,image/webp"
              disabled={inAttesa}
              aria-invalid={!!erroreFoto}
              aria-describedby={erroreFoto ? "errore-foto" : undefined}
              onChange={(e) => { carica(e.target.files[0]); e.target.value = ""; }}
            />
            {capo.foto ? "Cambia foto" : <><strong>Scegli la foto</strong><span className={s.soloMouse}>oppure trascinala qui</span></>}
          </label>
          {capo.foto && <button type="button" className={s.cambia} onClick={() => setCapo(VUOTO)} disabled={inAttesa}>Ricomincia</button>}
          {erroreFoto && <p id="errore-foto" className={s.errore} role="alert">{erroreFoto}</p>}
        </div>

        {!capo.foto && (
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
          <legend>Stato</legend>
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
          {errore && <Errore errore={errore} disabilitato={inAttesa} />}
        </div>
        <p className={s.privacy}>La foto viene inviata a OpenAI per la stima. Noi non la salviamo: conserviamo solo dati del capo, stima e messaggi.</p>
      </div>
    </form>
  );
}
