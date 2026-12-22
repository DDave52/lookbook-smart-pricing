import s from "./SceltaDato.module.css";

// Le foto dicono una cosa diversa da quella scritta (categoria, brand o collaborazione): decide chi vende, con un tocco.
export default function SceltaDato({ messaggio, visto, scelta, fonte, onScegli }) {
  return (
    <div className={`${s.scelta} ${fonte ? s.scoperta : ""}`} role="alert">
      <p>{messaggio}</p>
      {fonte && <a href={fonte.url} target="_blank" rel="noopener noreferrer nofollow">Ne parla {fonte.sito}</a>}
      <div>
        <button type="button" className="primario" onClick={() => onScegli(visto)}>Usa “{visto}”</button>
        {scelta !== visto && <button type="button" className="secondario" onClick={() => onScegli(scelta)}>Tieni “{scelta}”</button>}
      </div>
    </div>
  );
}
