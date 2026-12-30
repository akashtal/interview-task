export async function limitedBody(req: Request, maxBytes: number) {
  if (Number(req.headers.get("content-length") || 0) > maxBytes)
    throw Error("Request is too large. Reduce the uploaded file sizes.");
  const reader = req.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw Error("Request is too large. Reduce the uploaded file sizes.");
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}
