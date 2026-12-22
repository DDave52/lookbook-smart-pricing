import s from "./Sfondo.module.css";

// Lo strato sotto al vetro: gli stessi tessuti in ogni schermata.
export default function Sfondo() {
  return (
    <picture className={s.sfondo} aria-hidden="true">
      <source media="(max-width: 760px)" srcSet="/sfondi/tessuti-alto.webp" />
      <img src="/sfondi/tessuti-largo.webp" alt="" fetchPriority="high" />
    </picture>
  );
}
