import { useEffect, useMemo, useRef, useState } from "react";
import s from "./SceltaFoto.module.css";

// La finestra dei file è del sistema e non accetta un numero massimo: se le foto sono troppe si sceglie qui, prima di caricarle.
export default function SceltaFoto({ file, posti, onConferma, onAnnulla }) {
  const finestra = useRef(null);
  const [tenute, setTenute] = useState(() => file.slice(0, posti).map((_, i) => i));
  const [rotte, setRotte] = useState([]);
  const anteprime = useMemo(() => file.map((f) => URL.createObjectURL(f)), [file]);
  const piene = tenute.length >= posti;

  useEffect(() => { finestra.current.showModal(); finestra.current.querySelector("footer .primario").focus(); }, []);
  const tocca = (i) => setTenute((t) => (t.includes(i) ? t.filter((x) => x !== i) : t.length < posti ? [...t, i] : t));
  const rotta = (i) => { setRotte((r) => [...r, i]); setTenute((t) => t.filter((x) => x !== i)); };

  return (
    <dialog ref={finestra} className={s.finestra} aria-labelledby="titolo-scelta" onCancel={(e) => { e.preventDefault(); onAnnulla(); }}>
      <header>
        <h2 id="titolo-scelta">Puoi tenerne {posti}</h2>
        <p>Ne hai scelte {file.length}. Tocca una foto per toglierla o metterla: la prima sarà la principale.</p>
      </header>
      <ul>
        {file.map((f, i) => {
          const n = tenute.indexOf(i) + 1;
          return (
            <li key={anteprime[i]}>
              <button type="button" aria-pressed={n > 0} aria-label={`Foto ${i + 1}, ${f.name}`} disabled={rotte.includes(i) || (piene && !n)} onClick={() => tocca(i)}>
                {rotte.includes(i) ? <span className={s.rotta}>Non si apre</span> : <img src={anteprime[i]} alt="" width="160" height="160" loading="lazy" onError={() => rotta(i)} />}
                {n > 0 && <b>{n}</b>}
              </button>
            </li>
          );
        })}
      </ul>
      <footer>
        <p role="status">{piene ? `${tenute.length} su ${posti}: sei al massimo. Togline una per cambiarla.` : `${tenute.length} su ${posti}`}</p>
        <div>
          <button type="button" className="secondario" onClick={onAnnulla}>Annulla</button>
          <button type="button" className="primario" disabled={!tenute.length} onClick={() => onConferma(tenute.map((i) => file[i]))}>Usa {tenute.length === 1 ? "questa foto" : `queste ${tenute.length}`}</button>
        </div>
      </footer>
    </dialog>
  );
}
