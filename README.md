# LookBook Smart Pricing AI

Carichi le foto di un capo usato, dici categoria, brand e condizioni, e un agente AI ti propone un prezzo, una forchetta realistica,
il perché e qualche consiglio per venderlo prima. Poi puoi fargli domande e farti scrivere l'annuncio.

Progetto del corso **Agenti AI per Sviluppo** del Master start2impact. LookBook è un cliente immaginario: un marketplace di
abbigliamento di seconda mano.

**App online:** https://lookbook-prezzi-ai.netlify.app
Il server è gratuito e si spegne quando nessuno lo usa: la prima richiesta può impiegare circa un minuto.

![La home](docs/home.jpg)

| La stima | La chat |
| --- | --- |
| ![Prezzo, forchetta e motivazione](docs/stima.jpg) | ![Domande sul prezzo](docs/chat.jpg) |
| **Il radar delle collaborazioni** | **L'annuncio** |
| ![Riconosce Zara x Bad Bunny dall'etichetta](docs/collaborazione.jpg) | ![Titolo e descrizione da copiare](docs/annuncio.jpg) |

<img src="docs/telefono.jpg" alt="L'app sul telefono" width="420">

I capi nelle immagini sono generati con l'AI: nessuna foto viene da annunci di altri.
I brand degli esempi servono solo a provare la stima: non sono foto dei loro prodotti e il progetto non è legato a quei marchi.

## Cosa fa
- **Stima**: prezzo, forchetta, motivazione e consigli, da 1 a 10 foto.
- **Controlla quello che scrivi**: se la foto mostra una categoria diversa si ferma e chiede qual è giusta.
- **Radar delle collaborazioni**: legge l'etichetta, cerca sul web e propone, per esempio, "Zara x Bad Bunny" citando la fonte.
- **Chat**: domande successive sulla stessa stima ("e se lo metto a 25 €?").
- **Annuncio**: fa qualche domanda e scrive titolo e descrizione, da riscrivere in 4 stili o con parole tue. Si può dettare.
- **Ordine delle foto**: propone quello che aiuta a vendere, e lo cambi trascinando.

## Come funziona

```mermaid
flowchart LR
  U[Browser<br>React] -->|foto e dati| E["/api/valuta<br>Express"]
  E --> R[Radar<br>legge le etichette]
  R -->|nomi estranei al brand| W[Ricerca web<br>collaborazioni]
  E --> V[Agente valutatore<br>gpt-6-luna<br>riserva: Claude Sonnet 5.6]
  V <-->|tool| T[storico prezzi<br>stagionalità<br>prezzo da nuovo]
  V --> C{Il codice controlla<br>schema e prezzo}
  C -->|non valido: un altro tentativo| V
  C -->|valido| D[(Neon Postgres)]
  C --> U
```

**Un solo endpoint.** `POST /api/valuta` riceve un campo `azione` (`stima`, `domanda`, `domande`, `annuncio`, `trascrivi`).
`GET /api/valuta` rilegge le conversazioni. La stima risponde così:

```json
{
  "conversationId": "…",
  "suggested_price": 27,
  "range": { "min": 22, "max": 35 },
  "motivation": "…",
  "selling_tips": ["…", "…"]
}
```

Quando servono ci sono altri campi: avvisi, prezzo da nuovo con la fonte, collaborazione, ordine delle foto.

### Perché l'ho costruita così
| Scelta | Motivo |
| --- | --- |
| React + Vite e Node + Express | La traccia chiede front end e back end separati. |
| Niente LangChain | Il flusso è breve: gli SDK ufficiali bastano e si legge meglio. |
| `gpt-6-luna` per la stima | Nel confronto iniziale, sui casi difficili si comportava come `gpt-6.2-sol`, ma era circa 2 volte più veloce e 20 volte più economico. |
| `gpt-6.2-sol` solo per rileggere le etichette | Su un'etichetta sgranata Luna ha letto giusto 0 volte su 8, Sol 8 su 8. Lo uso solo sulle foto in cui c'è un nome. |
| Claude Sonnet 5.6 come riserva | Se OpenAI è ferma, satura o senza credito, stima, chat e annuncio li fa Claude. È di un altro fornitore apposta: un secondo modello OpenAI si fermerebbe insieme al primo. |
| L'AI suggerisce, il codice decide | Prezzo dentro la forchetta, tool ammessi e pagine web citate li controlla il back end. |
| Chi legge il web non decide il prezzo | L'agente di ricerca restituisce un numero e un indirizzo, controllati dal codice. |
| Neon Postgres | Gratuito e fuori dal server: le conversazioni restano anche dopo un riavvio. |

### Dove guardare
| Cosa | File |
| --- | --- |
| System prompt, con versione | `backend/src/ai/prompt.js` |
| Schema e regole sul prezzo | `backend/src/ai/schema.js` |
| Percorso di una stima | `backend/src/services/valutazione.js` |
| Radar delle collaborazioni | `backend/src/ai/radar.js` |
| Modello di riserva | `backend/src/ai/riserva.js`, `backend/src/ai/claude.js` |
| Tool | `backend/src/tools/` |
| Modulo con le foto | `frontend/src/components/FormCapo.jsx` |

## Sicurezza e privacy
- Le chiavi stanno solo nelle variabili d'ambiente del back end.
- Le foto si riducono nel browser, perdendo anche i dati di posizione. Passano da OpenAI per la stima (da Anthropic se OpenAI non risponde) e non le salvo sul server.
- Resta salvata una breve descrizione di cosa mostrano, con stima e messaggi. Ogni conversazione è legata a un id anonimo.
- Testi e scritte nelle foto sono trattati come dati, non come istruzioni. Tre casi di prova cercano di aggirare questa regola.
- C'è un limite di richieste per indirizzo IP e uno giornaliero per tutto il servizio.

## Avvio in locale
Servono Node 22 o successivo e una chiave OpenAI. La chiave Anthropic è facoltativa: serve per il modello di riserva.

```bash
git clone https://github.com/DDave52/lookbook-smart-pricing.git
cd lookbook-smart-pricing/backend
npm ci
cp .env.example .env      # inserisci OPENAI_API_KEY
npm run dev               # http://localhost:3001
```

In un altro terminale:

```bash
cd lookbook-smart-pricing/frontend
npm ci
npm run dev               # http://localhost:5173
```

Senza `DATABASE_URL` le conversazioni restano in memoria fino al riavvio. Per salvarle: crea un database Postgres, metti l'indirizzo in
`.env` ed esegui `npm run migra`.

**Online:** `render.yaml` configura il back end e `netlify.toml` il front end.

## Prove
```bash
cd backend
npm test                                  # 72 test, senza chiamare i modelli
node ../valutazione/valuta.js stime       # stime con il modello vero (a pagamento)
node ../valutazione/valuta.js difficili   # 15 casi difficili (a pagamento)
node ../valutazione/riserva.js            # OpenAI fuori uso, risponde Claude (a pagamento)
npm run valuta                            # riscrive la tabella dei risultati
```

- 51 stime di prova su 51 valide.
- 15 casi difficili superati su 15, di cui 2 giudicati leggendo la risposta: foto che non è un capo, istruzioni nascoste, brand
  inventato, collaborazione non dichiarata e altri.
- Ricerca delle collaborazioni (`valutazione/collaborazioni.js`): 8 vere su 8 riconosciute e 4 nomi estranei su 4 scartati, una prova
  ciascuno. I nomi sono dati come testo: qui si misura la ricerca, non la lettura dell'etichetta.
- Modello di riserva, con OpenAI resa irraggiungibile (`valutazione/riserva.json`): 12 stime valide su 12 e 10 casi difficili superati su 10,
  di cui 2 giudicati leggendo la risposta. Mediana 6,1 secondi, circa 37,5 $ ogni 1.000 stime contro circa 1 $ di `gpt-6-luna`: per questo è solo una riserva.
- Tempo mediano di una stima: 5,1 secondi, senza lettura delle etichette e ricerche web.

Tabelle complete in [`valutazione/RISULTATI.md`](valutazione/RISULTATI.md).

## Limiti
- **Non so quanto i prezzi siano vicini al mercato.** Non ho raccolto prezzi di riferimento: ho misurato stabilità e comportamento, non
  la precisione.
- Le vendite interne di LookBook sono **simulate**, e l'app lo dice.
- Sullo stesso capo in collaborazione il prezzo può cambiare parecchio, anche a seconda che la ricerca trovi il prezzo da nuovo.
- Il radar funziona se nelle foto si legge un nome. Non verifica se un capo è autentico.
- La riserva copre stima, chat e annuncio. Dettatura, lettura delle etichette e ricerche web usano solo OpenAI: se è ferma, l'app lo dice e va avanti senza.
- Se il dispositivo passa al browser solo le foto già scaricate da iCloud, l'app non può sapere che ne mancano altre.

## Prossimi passi
- Prezzi reali con l'API ufficiale di eBay, che in produzione richiede un'approvazione. Non leggo gli annunci in automatico da Vinted o
  Subito, perché i loro termini lo vietano.
- Pubblicazione diretta su LookBook, quando esisterà il marketplace.
