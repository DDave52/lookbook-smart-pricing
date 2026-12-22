import s from "./SceltaDato.module.css";

// Le foto dicono una cosa diversa da quella scritta (categoria o brand): decide chi vende, con un tocco.
export default function SceltaDato({ messaggio, visto, scelta, onScegli }) {
  return (
    <div className={s.scelta} role="alert">
      <p>{messaggio}</p>
      <div>
        <button type="button" className="primario" onClick={() => onScegli(visto)}>Usa “{visto}”</button>
        {scelta !== visto && <button type="button" className="secondario" onClick={() => onScegli(scelta)}>Tieni “{scelta}”</button>}
      </div>
    </div>
  );
}
