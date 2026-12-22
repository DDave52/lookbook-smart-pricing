import { flushSync } from "react-dom";

// La foto del capo passa da una schermata all'altra senza stacchi. Dove il browser non lo sa fare, il cambio è immediato.
export function transizione(cambia) {
  if (!document.startViewTransition || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return cambia();
  const t = document.startViewTransition(() => flushSync(cambia));
  t.ready.catch(() => {});
  t.finished.catch(() => {});
}
