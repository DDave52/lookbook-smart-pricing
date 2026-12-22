// Una copia piccola della foto principale resta solo in questo browser, per ritrovarla riaprendo una stima. Il server non la salva.
const CHIAVE = "lookbook-foto";
const MASSIMO = 20;
const leggi = () => {
  try {
    return JSON.parse(localStorage.getItem(CHIAVE)) ?? [];
  } catch {
    return [];
  }
};
export const fotoDi = (id) => leggi().find((x) => x.id === id)?.foto;

export async function tieniFoto(id, foto) {
  const img = new Image();
  img.src = foto;
  await img.decode();
  const scala = Math.min(1, 720 / Math.max(img.width, img.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(img.width * scala);
  tela.height = Math.round(img.height * scala);
  tela.getContext("2d").drawImage(img, 0, 0, tela.width, tela.height);
  let elenco = [{ id, foto: tela.toDataURL("image/jpeg", 0.75) }, ...leggi().filter((x) => x.id !== id)].slice(0, MASSIMO);
  // Se lo spazio del browser è finito si tolgono le più vecchie.
  while (elenco.length) {
    try {
      return localStorage.setItem(CHIAVE, JSON.stringify(elenco));
    } catch {
      elenco = elenco.slice(0, -1);
    }
  }
}
