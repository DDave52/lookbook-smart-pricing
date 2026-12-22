import { useEffect, useState } from "react";
import { euro } from "../lib/opzioni.js";
import Vetro from "./Vetro.jsx";
import s from "./Risultato.module.css";

export default function Risultato({ capo, foto, stima, titolo, occupato, onProva }) {
  const { suggested_price: prezzo, range, motivation, selling_tips: consigli, prezzo_nuovo: nuovo, avvisi } = stima;
  const [mio, setMio] = useState(prezzo);
  useEffect(() => setMio(prezzo), [prezzo]);
  const largo = range.max > range.min;
  const passo = range.max - range.min > 10 ? 1 : 0.5;
  return (
    <section className={s.risultato}>
      <div className={s.palco}>
        <img className={s.foto} src={foto?.[0] ?? "/sfondi/tessuti-alto.webp"} alt={foto?.[0] ? `${capo.categoria} ${capo.brand}` : ""} width="900" height="1100" />
        <Vetro forza={80} sfoca={7} className={`chiaro ${s.cartellino}`}>
          <h1 ref={titolo} tabIndex={-1}>
            <span className={s.capo}><strong translate="no">{capo.brand}</strong>, {capo.categoria}</span>
            <span className={s.prezzo}>{euro(prezzo)}</span>
          </h1>
          {largo && (
            <label className={s.prova}>
              <span>{mio === prezzo ? "Prova un altro prezzo" : <>Se lo metti a <b>{euro(mio)}</b></>}</span>
              <input type="range" min={range.min} max={range.max} step={passo} value={mio} onChange={(e) => setMio(Number(e.target.value))} disabled={occupato} style={{ "--p": (mio - range.min) / (range.max - range.min) }} aria-label="Prova un altro prezzo" aria-valuetext={euro(mio)} />
            </label>
          )}
          <p className={s.estremi}><span>da {euro(range.min)}</span><span>a {euro(range.max)}</span></p>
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
