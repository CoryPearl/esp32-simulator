import { compileCSource, defaultCSource, resetCompiledC, runCompiledC } from "./c_firmware.js";
import { BrowserEsp32Emulator } from "./cpu_emulator.js";

export class FirmwareManager {
  constructor(log) {
    this.log = log;
    this.mode = "c-source";
    this.artifact = null;
    this.elapsed = 0;
    this.cSource = defaultCSource;
    this.cProgram = null;
    this.emulator = new BrowserEsp32Emulator({ log });
    this.compileC(this.cSource);
  }

  compileC(source) {
    this.cSource = source;
    const result = compileCSource(source);
    if (result.ok) {
      this.cProgram = result.program;
      this.mode = "c-source";
      this.elapsed = 0;
      this.log(`Built ESP-IDF C subset: ${result.program.commands.length} simulator calls.`);
    } else {
      this.log(`C build failed: ${result.diagnostics.join(" ")}`);
    }
    return result;
  }

  async loadArtifact(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    this.artifact = {
      name: file.name,
      size: file.size,
      kind: file.name.endsWith(".elf") ? "elf" : file.name.endsWith(".bin") ? "bin" : "unknown"
    };
    const supported = this.artifact.kind === "elf" || this.artifact.kind === "bin";
    if (supported) {
      const image = this.emulator.loadArtifact(file.name, bytes);
      this.mode = "binary-emulator";
      this.artifact = { ...this.artifact, ...image };
      this.log(`Loaded ${this.artifact.kind.toUpperCase()} artifact: ${file.name} (${file.size} bytes)`);
      this.log(`Browser emulator image: ${image.architecture}, entry 0x${image.entry.toString(16)}, ${image.segments} load segments.`);
    } else {
      this.log(`Unsupported artifact type: ${file.name}`);
    }
    return this.artifact;
  }

  reset() {
    this.elapsed = 0;
    resetCompiledC(this.cProgram);
    this.emulator.reset();
  }

  tick(dtMs, bus) {
    this.elapsed += dtMs;
    if (this.mode === "binary-emulator") {
      this.emulator.step(Math.max(1, Math.round(dtMs * 240)));
      return;
    }
    if (this.mode === "c-source") {
      if (this.cProgram) runCompiledC(this.cProgram, bus, dtMs, this.elapsed);
      return;
    }
  }
}
