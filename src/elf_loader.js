const ELF_MAGIC = [0x7f, 0x45, 0x4c, 0x46];
const EM_XTENSA = 94;
const EM_RISCV = 243;

export function loadFirmwareImage(name, bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (isElf(data)) return parseElf(name, data);
  return parseFlashImage(name, data);
}

export function isElf(data) {
  return ELF_MAGIC.every((value, index) => data[index] === value);
}

function parseElf(name, data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const elfClass = data[4];
  const endian = data[5];
  if (elfClass !== 1) throw new Error("Only 32-bit ESP-IDF ELF files are supported by the browser loader.");
  if (endian !== 1) throw new Error("Only little-endian ESP-IDF ELF files are supported.");
  const machine = view.getUint16(18, true);
  const entry = view.getUint32(24, true);
  const programOffset = view.getUint32(28, true);
  const sectionOffset = view.getUint32(32, true);
  const programEntrySize = view.getUint16(42, true);
  const programCount = view.getUint16(44, true);
  const sectionEntrySize = view.getUint16(46, true);
  const sectionCount = view.getUint16(48, true);
  const sectionNameIndex = view.getUint16(50, true);
  const segments = [];
  for (let index = 0; index < programCount; index += 1) {
    const offset = programOffset + index * programEntrySize;
    if (offset + 32 > data.byteLength) break;
    const type = view.getUint32(offset, true);
    if (type !== 1) continue;
    const fileOffset = view.getUint32(offset + 4, true);
    const virtualAddress = view.getUint32(offset + 8, true);
    const physicalAddress = view.getUint32(offset + 12, true);
    const fileSize = view.getUint32(offset + 16, true);
    const memorySize = view.getUint32(offset + 20, true);
    const flags = view.getUint32(offset + 24, true);
    segments.push({
      fileOffset,
      virtualAddress,
      physicalAddress,
      fileSize,
      memorySize,
      flags,
      data: data.slice(fileOffset, fileOffset + fileSize)
    });
  }
  return {
    kind: "elf",
    name,
    size: data.byteLength,
    machine,
    architecture: architectureForMachine(machine),
    entry,
    segments,
    sections: parseSectionNames(data, view, sectionOffset, sectionEntrySize, sectionCount, sectionNameIndex),
    bytes: data
  };
}

function parseFlashImage(name, data) {
  return {
    kind: "bin",
    name,
    size: data.byteLength,
    machine: 0,
    architecture: "flash",
    entry: 0,
    segments: [{ fileOffset: 0, virtualAddress: 0, physicalAddress: 0, fileSize: data.byteLength, memorySize: data.byteLength, flags: 0, data }],
    sections: [],
    bytes: data
  };
}

function parseSectionNames(data, view, sectionOffset, sectionEntrySize, sectionCount, sectionNameIndex) {
  if (!sectionOffset || !sectionEntrySize || sectionNameIndex >= sectionCount) return [];
  const stringHeaderOffset = sectionOffset + sectionNameIndex * sectionEntrySize;
  if (stringHeaderOffset + 40 > data.byteLength) return [];
  const stringOffset = view.getUint32(stringHeaderOffset + 16, true);
  const stringSize = view.getUint32(stringHeaderOffset + 20, true);
  const strings = data.slice(stringOffset, stringOffset + stringSize);
  const sections = [];
  for (let index = 0; index < sectionCount; index += 1) {
    const offset = sectionOffset + index * sectionEntrySize;
    if (offset + 40 > data.byteLength) break;
    const nameOffset = view.getUint32(offset, true);
    sections.push({
      name: readCString(strings, nameOffset),
      type: view.getUint32(offset + 4, true),
      address: view.getUint32(offset + 12, true),
      offset: view.getUint32(offset + 16, true),
      size: view.getUint32(offset + 20, true)
    });
  }
  return sections;
}

function readCString(bytes, offset) {
  let end = offset;
  while (end < bytes.length && bytes[end] !== 0) end += 1;
  return new TextDecoder().decode(bytes.slice(offset, end));
}

function architectureForMachine(machine) {
  if (machine === EM_XTENSA) return "xtensa";
  if (machine === EM_RISCV) return "riscv";
  return `machine-${machine}`;
}
