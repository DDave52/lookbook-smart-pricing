import { euro } from "../lib/opzioni.js";
import s from "./Risultato.module.css";

export default function Risultato({ capo, foto, stima }) {
  const { suggested_price: prezzo, range, motivation, selling_tips: consigli, prezzo_nuovo: nuovo, avvisi } = stima;
  const posizione = range.max > range.min ? ((prezzo - range.min) / (range.max - range.min)) * 100 : 50;
  return (
    <section className={s.risultato}>
      <div className={s.cartellino}>
        <span className={s.foro} aria-hidden="true" />
        {foto?.[0] && <img src={foto[0]} alt={`${capo.categoria} ${capo.brand}`} width="256" height="160" />}
        <p className={s.capo}><strong translate="no">{capo.brand}</strong>{capo.categoria}, {capo.stato}</p>
        <p className={s.etichetta}>Prezzo consigliato</p>
        <p className={s.prezzo}>{euro(prezzo)}</p>
        <div className={s.forchetta}>
          <div className={s.linea} aria-hidden="true"><i style={{ left: `${posizione}%` }} /></div>
          <p><span>da {euro(range.min)}</span><span>a {euro(range.max)}</span></p>
        </div>
      </div>
      <div className={s.testi}>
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
        <ul>{consigli.map((c) => <li key={c}>{c}</li>)}</ul>
        <p className={s.nota}>È una stima dell’AI, non una garanzia di vendita. Lo storico delle vendite LookBook usato qui è simulato.</p>
      </div>
    </section>
  );
}
