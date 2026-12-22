import { useEffect, useRef, useState } from "react";
import { fotoDi } from "../lib/fotoLocali.js";
import Icona from "./Icona.jsx";
import Vetro from "./Vetro.jsx";
import s from "./Storico.module.css";

function Miniatura({ id }) {
  const [foto, setFoto] = useState(null);
  useEffect(() => { fotoDi(id).then((x) => setFoto(x.foto[0])); }, [id]);
  return <img src={foto ?? "/sfondi/tessuti-alto.webp"} alt="" width="56" height="56" />;
}

// Le stime precedenti stanno in un foglio a parte: si aprono da ogni schermata senza allungare la pagina.
export default function Storico({ voci, onApri, disabilitato }) {
  const foglio = useRef(null);
  const [aperto, setAperto] = useState(false);
  const chiudi = () => foglio.current?.close();
  function apri(e, id) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // nuova scheda: ci pensa il browser
    e.preventDefault();
    chiudi();
    onApri(id);
  }
  return (
    <>
      <Vetro come="button" type="button" forza={36} sfoca={4} className={`chiaro ${s.tasto}`} onClick={() => { setAperto(true); foglio.current.showModal(); }} disabled={disabilitato} aria-haspopup="dialog" aria-label="Le tue stime">
        <Icona nome="storico" /><span>Le tue stime</span>
      </Vetro>
      <dialog ref={foglio} className={s.foglio} aria-labelledby="titolo-storico" onClick={(e) => e.target === foglio.current && chiudi()}>
        <div className={s.dentro}>
          <header>
            <h2 id="titolo-storico">Le tue stime</h2>
            <button type="button" className={s.chiudi} onClick={chiudi} aria-label="Chiudi"><Icona nome="chiudi" /></button>
          </header>
          <ul>
            {voci.map((c) => (
              <li key={c.id}>
                <a href={`?c=${c.id}`} onClick={(e) => apri(e, c.id)}>
                  {aperto && <Miniatura id={c.id} />}
                  <strong translate="no">{c.capo.brand}</strong>
                  <span>{c.capo.categoria}, {c.capo.stato}</span>
                  <time dateTime={c.creata_il}>{new Date(c.creata_il).toLocaleString("it-IT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</time>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
