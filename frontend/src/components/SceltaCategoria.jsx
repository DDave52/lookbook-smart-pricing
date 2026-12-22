import s from "./SceltaCategoria.module.css";

// Le foto mostrano un capo diverso dalla categoria scelta: decide chi vende, con un tocco.
export default function SceltaCategoria({ messaggio, vista, scelta, onScegli }) {
  return (
    <div className={s.scelta} role="alert">
      <p>{messaggio}</p>
      <div>
        <button type="button" className="primario" onClick={() => onScegli(vista)}>Usa “{vista}”</button>
        {scelta !== vista && <button type="button" className="secondario" onClick={() => onScegli(scelta)}>Tieni “{scelta}”</button>}
      </div>
    </div>
  );
}
