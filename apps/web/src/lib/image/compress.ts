/**
 * Square-crops and compresses a photo in the browser before upload: centre crop, 320×320,
 * WebP (JPEG where the browser cannot encode WebP). A 6 MB phone photo becomes ~20–40 KB.
 */
export async function compressAvatar(file: File, size = 320, quality = 0.82): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That image is larger than 15 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That image could not be read. Try a JPEG or PNG.");
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser cannot process images.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
  const webp = await toBlob("image/webp");
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpg = await toBlob("image/jpeg");
  if (!jpg) throw new Error("The photo could not be compressed.");
  return { blob: jpg, ext: "jpg" };
}
