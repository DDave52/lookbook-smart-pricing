// Le foto restano solo in questo browser (IndexedDB), per ritrovarle riaprendo una stima. Il server non le salva.
const MASSIMO = 20; // stime
let apertura;
const archivio = () =>
  (apertura ??= new Promise((ok, ko) => {
    const r = indexedDB.open("lookbook", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("foto", { keyPath: "id" }).createIndex("quando", "quando");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  }));
const attendi = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const deposito = async (modo) => (await archivio()).transaction("foto", modo).objectStore("foto");

export async function fotoDi(id) {
  try {
    return (await attendi((await deposito("readonly")).get(id)))?.foto ?? [];
  } catch {
    return []; // navigazione privata o spazio finito: si vede solo lo sfondo
  }
}

export async function tieniFoto(id, foto) {
  const d = await deposito("readwrite");
  await attendi(d.put({ id, foto, quando: Date.now() }));
  const tutte = await attendi(d.index("quando").getAllKeys());
  tutte.slice(0, -MASSIMO).forEach((vecchia) => d.delete(vecchia));
}
