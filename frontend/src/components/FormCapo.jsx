import { useState } from "react";
import { CATEGORIE, ESEMPI, STATI } from "../lib/opzioni.js";
import { ridimensiona } from "../lib/ridimensiona.js";
import s from "./FormCapo.module.css";

const VUOTO = { categoria: "", brand: "", stato: "", foto: null };

export default function FormCapo({ onValuta, inAttesa }) {
  const [capo, setCapo] = useState(VUOTO);
  const [erroreFoto, setErroreFoto] = useState(null);
  const [trascina, setTrascina] = useState(false);
  const cambia = (e) => setCapo((c) => ({ ...c, [e.target.name]: e.target.value }));

  async function carica(file, campi = {}) {
    if (!file) return;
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
      setErroreFoto("Non riesco a caricare l'esempio. Riprova.");
    }
  }

  function invia(e) {
    e.preventDefault();
    if (!capo.foto) return setErroreFoto("Aggiungi una foto del capo.");
    onValuta({ ...capo, brand: capo.brand.trim() });
  }

  return (
    <>
      <form className={s.form} onSubmit={invia}>
        <label
          className={`${s.foto} ${trascina ? s.sopra : ""}`}
          onDragOver={(e) => { e.preventDefault(); setTrascina(true); }}
          onDragLeave={() => setTrascina(false)}
          onDrop={(e) => { e.preventDefault(); setTrascina(false); carica(e.dataTransfer.files[0]); }}
        >
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={inAttesa} onChange={(e) => { carica(e.target.files[0]); e.target.value = ""; }} />
          {capo.foto ? <img src={capo.foto} alt="Anteprima del capo" /> : <span className={s.invito}><strong>Scegli la foto</strong>oppure trascinala qui</span>}
          {capo.foto && <span className={s.cambia}>Cambia foto</span>}
        </label>

        <div className={s.campi}>
          {erroreFoto && <p className={s.errore} role="alert">{erroreFoto}</p>}
          <label className={s.campo}>
            Categoria
            <select name="categoria" value={capo.categoria} onChange={cambia} required>
              <option value="" disabled>Scegli</option>
              {CATEGORIE.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
            </select>
          </label>
          <label className={s.campo}>
            Brand
            <input name="brand" value={capo.brand} onChange={cambia} maxLength={60} placeholder="Es. Levi's" autoComplete="off" required />
          </label>
          <fieldset className={s.stati}>
            <legend>Stato</legend>
            {STATI.map(({ valore, aiuto }) => (
              <label key={valore}>
                <input type="radio" name="stato" value={valore} checked={capo.stato === valore} onChange={cambia} required />
                <span><strong>{valore}</strong>{aiuto}</span>
              </label>
            ))}
          </fieldset>
          <button className="primario" disabled={inAttesa}>Valuta</button>
          <p className={s.privacy}>La foto viene inviata a OpenAI per la stima. Noi non la salviamo: conserviamo solo dati del capo, stima e messaggi.</p>
        </div>
      </form>

      <section className={s.esempi} aria-labelledby="titolo-esempi">
        <h2 id="titolo-esempi">Non hai una foto? Prova con un esempio</h2>
        <p>Sono immagini create con l'AI, non capi in vendita.</p>
        <ul>
          {ESEMPI.map((e) => (
            <li key={e.nome}>
              <button type="button" onClick={() => usaEsempio(e)} disabled={inAttesa}>
                <img src={`/esempi/${e.nome}.jpg`} alt="" loading="lazy" width="160" height="160" />
                <span>{e.brand}<small>{e.categoria}, {e.stato}</small></span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
