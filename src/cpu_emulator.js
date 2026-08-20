import { loadFirmwareImage } from "./elf_loader.js";
import { createEsp32PeripheralBus } from "./peripheral_models.js";

export class BrowserEsp32Emulator {
  constructor({ log = () => {} } = {}) {
    this.log = log;
    this.image = null;
    this.memory = new Map();
    this.pc = 0;
    this.cycles = 0;
    this.running = false;
    this.warnedUnsupported = false;
    this.peripherals = createEsp32PeripheralBus();
  }

  loadArtifact(name, bytes) {
    this.image = loadFirmwareImage(name, bytes);
    this.memory.clear();
    for (const segment of this.image.segments) {
      this.memory.set(segment.virtualAddress >>> 0, segment.data);
    }
    this.pc = this.image.entry >>> 0;
    this.cycles = 0;
    this.running = true;
    this.warnedUnsupported = false;
    return this.describe();
  }

  reset() {
    this.pc = this.image?.entry >>> 0 || 0;
    this.cycles = 0;
    this.running = Boolean(this.image);
    this.warnedUnsupported = false;
    this.peripherals.reset();
  }

  step(cycles = 1) {
    if (!this.running || !this.image) return;
    this.cycles += Math.max(1, cycles);
    if (!this.warnedUnsupported) {
      this.log(`Loaded ${this.image.architecture} ${this.image.kind.toUpperCase()} at entry 0x${this.pc.toString(16)}. Instruction execution is not implemented yet.`);
      this.warnedUnsupported = true;
    }
  }

  describe() {
    if (!this.image) return null;
    return {
      kind: this.image.kind,
      name: this.image.name,
      size: this.image.size,
      architecture: this.image.architecture,
      entry: this.image.entry,
      segments: this.image.segments.length,
      sections: this.image.sections.length
    };
  }
}
