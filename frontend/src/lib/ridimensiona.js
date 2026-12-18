// Riduce la foto nel browser. Ridisegnandola si perdono anche i dati nascosti, come la posizione.
export async function ridimensiona(file, lato = 1024) {
  let img;
  try {
    img = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Non riesco ad aprire questa foto. Usa un file JPEG, PNG o WebP.");
  }
  const scala = Math.min(1, lato / Math.max(img.width, img.height));
  const tela = document.createElement("canvas");
  tela.width = Math.max(1, Math.round(img.width * scala));
  tela.height = Math.max(1, Math.round(img.height * scala));
  const ctx = tela.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.drawImage(img, 0, 0, tela.width, tela.height);
  img.close();
  return tela.toDataURL("image/jpeg", 0.85);
}
