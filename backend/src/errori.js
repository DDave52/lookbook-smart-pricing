// Errore con un messaggio che l'utente può leggere. Tutto il resto diventa un 500 generico.
export class ErroreApp extends Error {
  constructor(stato, codice, messaggio) {
    super(messaggio);
    this.stato = stato;
    this.codice = codice;
  }
}
