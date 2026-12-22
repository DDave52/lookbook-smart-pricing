import s from "./OrdineFoto.module.css";

// L'ordine delle foto che, secondo l'AI, aiuta a vendere. Lo si applica con un tocco e si può tornare indietro.
export default function OrdineFoto({ foto, proposta, applicato, onCambia }) {
  const { ordine, motivo } = proposta;
  const giaBuono = ordine.every((n, i) => n === i);
  return (
    <div className={s.ordine}>
      <h2>In che ordine mostrare le foto</h2>
      <p>{giaBuono ? "L’ordine che hai scelto va già bene. " : ""}{motivo}</p>
      {!giaBuono && (
        <>
          <ol>{ordine.map((n, i) => <li key={n}><img src={foto[n]} alt={`Posto ${i + 1}: la tua foto ${n + 1}`} width="64" height="64" /><span aria-hidden="true">{i + 1}</span></li>)}</ol>
          <button type="button" className="secondario" aria-pressed={applicato} onClick={() => onCambia(ordine)}>{applicato ? "Torna al mio ordine" : "Usa quest’ordine"}</button>
        </>
      )}
    </div>
  );
}
