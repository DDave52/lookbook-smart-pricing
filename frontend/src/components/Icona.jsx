// Icone disegnate con lo stesso tratto, un solo colore.
const TRATTI = {
  foto: "M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1.2-1.8h6.2L16.3 6h1.2A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.500zM15.400 12.300a3.400 3.400 0 1 1-6.800 0 3.400 3.400 0 0 1 6.800 0z",
  indietro: "M14.500 5.500L8 12l6.500 6.500",
  avanti: "M9.500 5.500L16 12l-6.500 6.500",
  piu: "M12 5v14M5 12h14",
  chiudi: "M6 6l12 12M18 6 6 18",
  storico: "M4.500 12a7.500 7.500 0 1 0 2.300-5.400L4.500 8.800M4.500 4.500v4.300h4.300M12 8v4.300l2.800 1.700",
  chat: "M5 18.500V7.500A2.500 2.500 0 0 1 7.500 5h9A2.500 2.500 0 0 1 19 7.500v6a2.500 2.500 0 0 1-2.500 2.500H8.500zM8.500 9.200h7M8.500 12h4.500",
  invia: "M12 19V5M6 11l6-6 6 6",
  spunta: "M5 12.500l4.500 4.500L19 7.500",
};
export default function Icona({ nome }) {
  return <svg className="icona" viewBox="0 0 24 24" aria-hidden="true"><path d={TRATTI[nome]} /></svg>;
}
