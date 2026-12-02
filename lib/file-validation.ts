export const MAX_FILE_BYTES = 3 * 1024 * 1024;
export function validateAttachment(bytes: Uint8Array, mime: string) {
  if (!bytes.length || bytes.length > MAX_FILE_BYTES)
    throw new Error("الملف فارغ أو يتجاوز 3MB.");
  const starts = (magic: number[]) => magic.every((n, i) => bytes[i] === n);
  const text = (a: number, b: number) =>
    new TextDecoder().decode(bytes.slice(a, b));
  if (mime === "application/pdf" && text(0, 5) === "%PDF-") return "pdf";
  if (mime === "image/png" && starts([137, 80, 78, 71, 13, 10, 26, 10]))
    return "png";
  if (mime === "image/jpeg" && starts([255, 216, 255])) return "jpg";
  if (mime === "image/webp" && text(0, 4) === "RIFF" && text(8, 12) === "WEBP")
    return "webp";
  throw new Error(
    "يُسمح بملفات PDF وPNG وJPEG وWebP فقط، ويجب أن يطابق محتواها النوع.",
  );
}
export async function limitedBody(req: Request, max: number) {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("طلب فارغ.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) {
        await reader.cancel();
        throw new Error("حجم الطلب كبير.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
