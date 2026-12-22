import s from "./Sfondo.module.css";

// Lo strato sotto al vetro: tessuti in apertura, poi la foto del capo, sfocata, che dà il colore a tutta la pagina.
export default function Sfondo({ foto, tenue }) {
  return (
    <div className={`${s.sfondo} ${tenue ? s.tenue : ""}`} aria-hidden="true">
      {foto ? <img src={foto} alt="" /> : (
        <picture>
          <source media="(max-width: 760px)" srcSet="/sfondi/tessuti-alto.webp" />
          <img src="/sfondi/tessuti-largo.webp" alt="" fetchPriority="high" />
        </picture>
      )}
    </div>
  );
}
