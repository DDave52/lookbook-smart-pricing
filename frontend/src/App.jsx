import s from "./App.module.css";
import Attesa from "./components/Attesa.jsx";
import Chat from "./components/Chat.jsx";
import FormCapo from "./components/FormCapo.jsx";
import Risultato from "./components/Risultato.jsx";
import { useValutazione } from "./hooks/useValutazione.js";

export default function App() {
  const { conversazione, cronologia, attesa, errore, valuta, chiedi, apri, ricomincia } = useValutazione();
  const stima = conversazione?.messaggi.findLast((m) => m.stima)?.stima;

  return (
    <>
      <header className={s.testata}>
        <span className={s.marchio}>LookBook</span>
        {conversazione && <button className="secondario" onClick={ricomincia} disabled={!!attesa}>Valuta un altro capo</button>}
      </header>

      <main className={s.pagina}>
        {!conversazione && (
          <div className={s.intro}>
            <h1>Quanto vale il tuo capo?</h1>
            <p>Carica una foto, dimmi brand e stato. Ti propongo un prezzo realistico e ti spiego da dove arriva.</p>
          </div>
        )}

        {attesa && attesa !== "risposta" && <Attesa tipo={attesa} />}
        {errore && (
          <div className={s.errore} role="alert">
            <p>{errore.messaggio}</p>
            <button className="secondario" onClick={errore.riprova} disabled={!!attesa}>Riprova</button>
          </div>
        )}

        {conversazione ? (
          <>
            <h1 className={s.titoloStima}>La tua stima</h1>
            <Risultato capo={conversazione.capo} foto={conversazione.foto} stima={stima} />
            <Chat key={conversazione.id} messaggi={conversazione.messaggi} inAttesa={!!attesa} onChiedi={chiedi} />
          </>
        ) : (
          <FormCapo onValuta={valuta} inAttesa={!!attesa} />
        )}

        {cronologia.some((c) => c.id !== conversazione?.id) && (
          <section className={s.cronologia} aria-labelledby="titolo-cronologia">
            <h2 id="titolo-cronologia">Le tue stime precedenti</h2>
            <ul>
              {cronologia.filter((c) => c.id !== conversazione?.id).map((c) => (
                <li key={c.id}>
                  <button onClick={() => apri(c.id)} disabled={!!attesa}>
                    <strong>{c.capo.brand}</strong> {c.capo.categoria}, {c.capo.stato}
                    <time dateTime={c.creata_il}>{new Date(c.creata_il).toLocaleDateString("it-IT", { day: "numeric", month: "long" })}</time>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className={s.piede}>Progetto didattico di Davide Aloisi per il Master start2impact. LookBook è un cliente immaginario.</footer>
    </>
  );
}
