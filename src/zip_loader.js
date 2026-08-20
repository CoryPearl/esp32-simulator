const textDecoder = new TextDecoder();

export async function loadEspIdfZip(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const entries = [];
  for (const entry of readCentralDirectory(bytes)) {
    if (read32(bytes, entry.localOffset) !== 0x04034b50) continue;
    const nameLength = read16(bytes, entry.localOffset + 26);
    const extraLength = read16(bytes, entry.localOffset + 28);
    const dataStart = entry.localOffset + 30 + nameLength + extraLength;
    const data = bytes.slice(dataStart, dataStart + entry.compressedSize);
    const name = entry.name;
    if (isEspIdfProjectFile(name) && !name.includes("__MACOSX/")) {
      const content = await decodeZipEntry(data, entry.method, entry.uncompressedSize);
      entries.push({ name, content });
    }
  }
  if (!entries.length) throw new Error("No ESP-IDF project files found in ZIP.");
  return entries.sort((a, b) => sourceRank(a.name) - sourceRank(b.name) || a.name.localeCompare(b.name));
}

function isEspIdfProjectFile(name) {
  const base = name.split("/").at(-1);
  return /\.(c|h|cpp|hpp)$/i.test(name) || base === "CMakeLists.txt" || base === "sdkconfig";
}

function readCentralDirectory(bytes) {
  const eocd = findEndOfCentralDirectory(bytes);
  if (eocd < 0) throw new Error("Invalid ZIP: missing central directory.");
  const totalEntries = read16(bytes, eocd + 10);
  let offset = read32(bytes, eocd + 16);
  const entries = [];
  for (let index = 0; index < totalEntries; index++) {
    if (read32(bytes, offset) !== 0x02014b50) break;
    const method = read16(bytes, offset + 10);
    const compressedSize = read32(bytes, offset + 20);
    const uncompressedSize = read32(bytes, offset + 24);
    const nameLength = read16(bytes, offset + 28);
    const extraLength = read16(bytes, offset + 30);
    const commentLength = read16(bytes, offset + 32);
    const localOffset = read32(bytes, offset + 42);
    const nameStart = offset + 46;
    const name = textDecoder.decode(bytes.slice(nameStart, nameStart + nameLength));
    entries.push({ name, method, compressedSize, uncompressedSize, localOffset });
    offset = nameStart + nameLength + extraLength + commentLength;
  }
  return entries;
}

function findEndOfCentralDirectory(bytes) {
  const min = Math.max(0, bytes.length - 65557);
  for (let offset = bytes.length - 22; offset >= min; offset--) {
    if (read32(bytes, offset) === 0x06054b50) return offset;
  }
  return -1;
}

async function decodeZipEntry(data, method, uncompressedSize) {
  if (method === 0) return textDecoder.decode(data);
  if (method !== 8) throw new Error(`Unsupported ZIP compression method ${method}.`);
  if (!("DecompressionStream" in window)) {
    throw new Error("This browser cannot decompress ZIP deflate entries.");
  }
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const buffer = await new Response(stream).arrayBuffer();
  if (uncompressedSize && buffer.byteLength !== uncompressedSize) {
    throw new Error("ZIP entry failed size verification.");
  }
  return textDecoder.decode(buffer);
}

function sourceRank(name) {
  const lower = name.toLowerCase();
  if (lower.endsWith("/main.c") || lower.endsWith("main/main.c")) return 0;
  if (lower.endsWith(".c")) return 1;
  return 2;
}

function read16(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function read32(bytes, offset) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}
