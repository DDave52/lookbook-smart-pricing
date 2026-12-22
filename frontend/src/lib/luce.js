// Quanto è chiara la parte bassa della foto (0 nero, 1 bianco): il vetro sceglie testo scuro o chiaro, come fa quello di Apple.
export async function luceInBasso(foto) {
  const img = new Image();
  img.src = foto;
  await img.decode();
  const tela = document.createElement("canvas");
  tela.width = tela.height = 12;
  const c = tela.getContext("2d");
  c.drawImage(img, 0, img.height * 0.66, img.width, img.height * 0.34, 0, 0, 12, 12);
  const d = c.getImageData(0, 0, 12, 12).data;
  let somma = 0;
  for (let i = 0; i < d.length; i += 4) somma += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  return somma / 144 / 255;
}
