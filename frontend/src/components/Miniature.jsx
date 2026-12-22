import { useLayoutEffect, useRef, useState } from "react";
import { MAX_FOTO } from "../lib/opzioni.js";
import Icona from "./Icona.jsx";
import s from "./Miniature.module.css";

// Le foto scelte: si trascinano con mouse o dito per riordinarle, oppure si spostano con le frecce della tastiera.
export default function Miniature({ foto, scelta, onScegli, onSposta, onTogli, disabilitato, children }) {
  const lista = useRef(null);
  const partenza = useRef(null);
  const posti = useRef(new Map());
  const [mano, setMano] = useState(null); // { i, x, y } mentre si trascina

  // Una chiave che segue la foto e non la posizione, anche se la stessa foto c'è due volte.
  const viste = new Map();
  const chiavi = foto.map((f) => {
    const base = f.slice(-60);
    viste.set(base, (viste.get(base) ?? 0) + 1);
    return base + viste.get(base);
  });

  // Quando l'ordine cambia, le altre foto scivolano al nuovo posto.
  useLayoutEffect(() => {
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nuovi = new Map();
    for (const li of lista.current.querySelectorAll("[data-foto]")) {
      const { offsetLeft: x, offsetTop: y } = li;
      const prima = posti.current.get(li.dataset.foto);
      nuovi.set(li.dataset.foto, { x, y });
      if (!calmo && prima && (prima.x !== x || prima.y !== y))
        li.animate([{ transform: `translate(${prima.x - x}px, ${prima.y - y}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)" });
    }
    posti.current = nuovi;
  }, [foto]);

  function muovi(e) {
    const p = partenza.current;
    if (!p) return;
    if (!mano && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
    let i = mano?.i ?? p.i;
    const sotto = [...lista.current.querySelectorAll("[data-foto]")].findIndex((li) => {
      const r = li.getBoundingClientRect();
      return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    });
    if (sotto >= 0 && sotto !== i) {
      onSposta(i, sotto);
      i = sotto;
    }
    setMano({ i, x: e.clientX, y: e.clientY });
  }
  const lascia = () => { partenza.current = null; setMano(null); };

  function tasto(e, i) {
    const a = { ArrowLeft: i - 1, ArrowRight: i + 1 }[e.key];
    if (a === undefined || a < 0 || a >= foto.length || disabilitato) return;
    e.preventDefault();
    onSposta(i, a);
  }

  return (
    <>
      <ul ref={lista} className={s.miniature} aria-label={`Foto scelte: ${foto.length} di ${MAX_FOTO}`}>
        {foto.map((f, i) => (
          <li key={chiavi[i]} data-foto={chiavi[i]} className={mano?.i === i ? s.vuoto : ""}>
            <button
              type="button"
              className={s.mini}
              aria-pressed={i === scelta}
              aria-label={`Foto ${i + 1}${i ? "" : ", principale"}. Con le frecce sinistra e destra la sposti`}
              onClick={() => onScegli(i)}
              onKeyDown={(e) => tasto(e, i)}
              onPointerDown={(e) => {
                if (disabilitato || e.button) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                partenza.current = { i, x: e.clientX, y: e.clientY };
              }}
              onPointerMove={muovi}
              onPointerUp={lascia}
              onPointerCancel={lascia}
            >
              <img src={f} alt="" width="64" height="64" draggable="false" />
            </button>
            {i === 0 && foto.length > 1 && <span className={s.prima}>1ª</span>}
            <button type="button" className={s.togli} onClick={() => onTogli(i)} disabled={disabilitato} aria-label={`Togli la foto ${i + 1}`}><Icona nome="chiudi" /></button>
          </li>
        ))}
        {children}
      </ul>
      {mano && <img className={s.mano} src={foto[mano.i]} alt="" style={{ left: mano.x, top: mano.y }} />}
    </>
  );
}
