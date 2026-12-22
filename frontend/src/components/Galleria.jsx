import { useRef } from "react";
import Icona from "./Icona.jsx";
import Vetro from "./Vetro.jsx";
import s from "./Galleria.module.css";

// Le foto del capo: si scorrono con il dito, con le frecce o con la tastiera.
export default function Galleria({ foto, nome, indice, onIndice }) {
  const nastro = useRef(null);
  const vai = (i) => {
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    nastro.current.scrollTo({ left: i * nastro.current.clientWidth, behavior: calmo ? "auto" : "smooth" });
  };
  const segui = (e) => {
    const i = Math.round(e.target.scrollLeft / e.target.clientWidth);
    if (i !== indice) onIndice(i);
  };
  return (
    <div className={s.galleria} role="group" aria-label="Foto del capo">
      <div ref={nastro} className={s.nastro} onScroll={segui} tabIndex={foto.length > 1 ? 0 : undefined}>
        {foto.map((f, i) => <img key={f.slice(-40) + i} src={f} alt={foto.length > 1 ? `${nome}, foto ${i + 1} di ${foto.length}` : nome} width="900" height="1100" />)}
      </div>
      {foto.length > 1 && (
        <>
          <Vetro come="button" type="button" forza={34} sfoca={3} className={`chiaro ${s.freccia} ${s.prima}`} onClick={() => vai(indice - 1)} disabled={indice === 0} aria-label="Foto precedente"><Icona nome="indietro" /></Vetro>
          <Vetro come="button" type="button" forza={34} sfoca={3} className={`chiaro ${s.freccia} ${s.dopo}`} onClick={() => vai(indice + 1)} disabled={indice === foto.length - 1} aria-label="Foto successiva"><Icona nome="avanti" /></Vetro>
          <Vetro forza={24} sfoca={4} className={`chiaro ${s.conto}`} aria-live="polite">{indice + 1} di {foto.length}</Vetro>
        </>
      )}
    </div>
  );
}
