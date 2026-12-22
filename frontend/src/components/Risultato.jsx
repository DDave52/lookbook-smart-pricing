import { useEffect, useState } from "react";
import { euro } from "../lib/opzioni.js";
import Galleria from "./Galleria.jsx";
import Icona from "./Icona.jsx";
import Vetro from "./Vetro.jsx";
import s from "./Risultato.module.css";

export default function Risultato({ capo, foto, stima, titolo, occupato, onProva, onModifica }) {
  const { suggested_price: prezzo, range, motivation, selling_tips: consigli, prezzo_nuovo: nuovo, avvisi } = stima;
  const [mio, setMio] = useState(prezzo);
  useEffect(() => setMio(prezzo), [prezzo]);
  const immagini = foto?.length ? foto : ["/sfondi/tessuti-alto.webp"];
  const [indice, setIndice] = useState(0);
  const largo = range.max > range.min;
  const passo = range.max - range.min > 10 ? 1 : 0.5;
  return (
    <section className={s.risultato}>
      <div className={s.lato}>
        <div className={s.palco}><Galleria foto={immagini} nome={foto?.length ? `${capo.brand}, ${capo.categoria}` : ""} indice={indice} onIndice={setIndice} /></div>
        <Vetro forza={90} sfoca={5} className={`chiaro ${s.cartellino}`}>
          <h1 ref={titolo} tabIndex={-1}>
            <span className={s.capo}><strong translate="no">{capo.brand}</strong>, {capo.categoria}</span>
            <span className={s.prezzo}>{euro(prezzo)}</span>
          </h1>
          {onModifica && <button type="button" className={`piccolo ${s.modifica}`} onClick={onModifica} disabled={occupato}><Icona nome="matita" />Modifica</button>}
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
            {onModifica && <button type="button" className="secondario" onClick={onModifica} disabled={occupato}>Correggi il capo</button>}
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
