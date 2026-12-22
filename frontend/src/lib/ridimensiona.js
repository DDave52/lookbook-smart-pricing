const LATO = 1600; // le scritte piccole delle etichette devono restare leggibili
const PESO = 900_000; // caratteri: sotto il limite del server, anche con dieci foto

// Il file c'è ma il contenuto no: succede con le foto di iCloud che il dispositivo sta ancora scaricando.
export class NonArrivata extends Error {}

async function contenuto(file) {
  if (!file.size) throw new NonArrivata();
  try {
    return new Blob([await file.arrayBuffer()], { type: file.type });
  } catch {
    throw new NonArrivata();
  }
}

// Si aprono al massimo due foto per volta: dieci scatti da 12 o 48 megapixel insieme possono far chiudere la pagina su un telefono.
let libere = 2;
const coda = [];
async function aTurno(lavoro) {
  if (libere) libere--;
  else await new Promise((ok) => coda.push(ok));
  try {
    return await lavoro();
  } finally {
    coda.length ? coda.shift()() : libere++;
  }
}

// Riduce la foto nel browser. Ridisegnandola si perdono anche i dati nascosti, come la posizione.
export async function ridimensiona(file) {
  const dati = await contenuto(file);
  return aTurno(() => riduci(dati));
}

async function riduci(dati) {
  let img;
  try {
    img = await createImageBitmap(dati, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Non riesco ad aprire questa foto. Usa un file JPEG, PNG o WebP.");
  }
  let lato = LATO, url;
  do {
    const scala = Math.min(1, lato / Math.max(img.width, img.height));
    const tela = document.createElement("canvas");
    tela.width = Math.max(1, Math.round(img.width * scala));
    tela.height = Math.max(1, Math.round(img.height * scala));
    const ctx = tela.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, tela.width, tela.height);
    ctx.drawImage(img, 0, 0, tela.width, tela.height);
    url = tela.toDataURL("image/jpeg", 0.82);
    tela.width = tela.height = 0; // Safari libera subito la memoria
    lato = Math.round(lato * 0.85);
  } while (url.length > PESO && lato > 600);
  img.close();
  if (url.length < 100) throw new Error("La foto è troppo grande per questo dispositivo.");
  return url;
}

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Aspetta la foto per un minuto, riprovando: se nel frattempo arriva da iCloud si apre da sola.
export async function aspettaFoto(file, smetti = () => false) {
  const fine = Date.now() + 60_000;
  for (;;) {
    try {
      return await ridimensiona(file);
    } catch (e) {
      if (!(e instanceof NonArrivata) || smetti() || Date.now() > fine) throw e;
      await pausa(2000);
    }
  }
}
