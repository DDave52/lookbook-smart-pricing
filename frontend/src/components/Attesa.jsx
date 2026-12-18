import { useEffect, useState } from "react";
import s from "./Attesa.module.css";

const TESTI = { stima: "Guardo la foto e cerco vendite simili. Di solito bastano 10 secondi.", apro: "Riapro la conversazione…" };

export default function Attesa({ tipo }) {
  const [lunga, setLunga] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLunga(true), 12_000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={s.attesa} role="status">
      <span className={s.filo} aria-hidden="true" />
      <p>{TESTI[tipo]}{lunga && " Il server gratuito si spegne quando nessuno lo usa: per ripartire può impiegare un minuto."}</p>
    </div>
  );
}
