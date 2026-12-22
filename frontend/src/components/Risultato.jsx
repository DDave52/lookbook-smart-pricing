import { useEffect, useState } from "react";
import { euro } from "../lib/opzioni.js";
import { luceInBasso } from "../lib/luce.js";
import Galleria from "./Galleria.jsx";
import Vetro from "./Vetro.jsx";
import s from "./Risultato.module.css";

export default function Risultato({ capo, foto, stima, titolo, occupato, onProva }) {
  const { suggested_price: prezzo, range, motivation, selling_tips: consigli, prezzo_nuovo: nuovo, avvisi } = stima;
  const [mio, setMio] = useState(prezzo);
  useEffect(() => setMio(prezzo), [prezzo]);
  const immagini = foto?.length ? foto : ["/sfondi/tessuti-alto.webp"];
  const [indice, setIndice] = useState(0);
  const [buio, setBuio] = useState(false);
  const attuale = immagini[indice];
  useEffect(() => {
    let vale = true;
    luceInBasso(attuale).then((l) => vale && setBuio(l < 0.42)).catch(() => {});
    return () => { vale = false; };
  }, [attuale]);
  const largo = range.max > range.min;
  const passo = range.max - range.min > 10 ? 1 : 0.5;
  return (
    <section className={s.risultato}>
      <div className={s.palco}>
        <Galleria foto={immagini} nome={foto?.length ? `${capo.brand}, ${capo.categoria}` : ""} indice={indice} onIndice={setIndice} />
        <Vetro forza={90} sfoca={5} className={`${s.cartellino} ${buio ? s.buio : s.luce}`}>
          <h1 ref={titolo} tabIndex={-1}>
            <span className={s.capo}><strong translate="no">{capo.brand}</strong>, {capo.categoria}</span>
            <span className={s.prezzo}>{euro(prezzo)}</span>
          </h1>
          <p className={s.estremi}>{largo && mio !== prezzo ? <>Se lo metti a <b>{euro(mio)}</b></> : <>da {euro(range.min)} a {euro(range.max)}</>}</p>
          {largo && (
            <input className={s.prova} type="range" min={range.min} max={range.max} step={passo} value={mio} onChange={(e) => setMio(Number(e.target.value))} disabled={occupato} style={{ "--p": (mio - range.min) / (range.max - range.min) }} aria-label="Prova un altro prezzo" aria-valuetext={euro(mio)} />
          )}
          {largo && mio !== prezzo && <button type="button" className={`primario ${s.chiedi}`} disabled={occupato} onClick={() => onProva(mio)}>Chiedi cosa cambia a {euro(mio)}</button>}
        </Vetro>
      </div>

      <div className={`foglio ${s.testi}`}>
        {avvisi?.length > 0 && (
          <div className={s.avvisi}>
            <h2>Da controllare</h2>
            <ul>{avvisi.map((a) => <li key={a}>{a}</li>)}</ul>
          </div>
        )}
        <h2>Perché questo prezzo</h2>
        <p>{motivation}</p>
        {nuovo && (
          <p className={s.nuovo}>
            Da nuovo costa <strong>{euro(nuovo.prezzo)}</strong>, secondo{" "}
            <a href={nuovo.url} target="_blank" rel="noopener noreferrer nofollow">{nuovo.sito}</a>.
          </p>
        )}
        <h2>Per venderlo prima</h2>
        <ul className={s.consigli}>{consigli.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className={s.nota}>È una stima dell’AI, non una garanzia di vendita. Lo storico delle vendite LookBook usato qui è simulato.</p>
      </div>
    </section>
  );
}
