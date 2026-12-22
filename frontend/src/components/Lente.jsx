import s from "./Lente.module.css";

// Mentre l'agente guarda le foto, una lente vera (stessa immagine, ingrandita) scorre sul capo.
export default function Lente({ foto }) {
  return (
    <div className={s.campo} aria-hidden="true">
      <div className={s.lente}><img src={foto} alt="" /></div>
    </div>
  );
}
