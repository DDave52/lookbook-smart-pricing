// Chi ha chiesto al sistema meno trasparenza vede comandi pieni. Può comunque scegliere il vetro solo per questa app.
const CHIAVE = "lookbook-vetro";
const sistema = [matchMedia("(prefers-reduced-transparency: reduce)"), matchMedia("(prefers-contrast: more)")];
export const pocaTrasparenza = () => sistema.some((q) => q.matches);
export const vetroAttivo = () => !pocaTrasparenza() || localStorage.getItem(CHIAVE) === "si";
const applica = () => document.documentElement.toggleAttribute("data-pieno", !vetroAttivo());
export function scegliVetro(si) {
  si ? localStorage.setItem(CHIAVE, "si") : localStorage.removeItem(CHIAVE);
  applica();
}
applica();
sistema.forEach((q) => q.addEventListener("change", applica));
