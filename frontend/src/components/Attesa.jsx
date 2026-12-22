import { useEffect, useState } from "react";
import s from "./Attesa.module.css";

const TESTI = { stima: "Guardo la foto e cerco il prezzo da nuovo. Di solito bastano 15 secondi.", apro: "Riapro la conversazione…", domande: "Preparo qualche domanda sul tuo capo…", annuncio: "Scrivo l’annuncio…" };

export default function Attesa({ tipo }) {
  const [lunga, setLunga] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLunga(true), 20_000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.attesa} role="status">
      <span className={s.filo} aria-hidden="true" />
      <p>{TESTI[tipo]}{lunga && " Il server gratuito si spegne quando nessuno lo usa: per ripartire può impiegare un minuto."}</p>
    </div>
  );
}
