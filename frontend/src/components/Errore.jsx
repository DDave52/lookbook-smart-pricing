import s from "./Errore.module.css";

export default function Errore({ errore, disabilitato }) {
  return (
    <div className={s.errore} role="alert">
      <p>{errore.messaggio}</p>
      <button type="button" className="secondario" onClick={errore.riprova} disabled={disabilitato}>Riprova</button>
    </div>
  );
}
