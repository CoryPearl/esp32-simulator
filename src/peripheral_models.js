export class PeripheralBus {
  constructor() {
    this.regions = [];
    this.gpioLevels = new Map();
  }

  reset() {
    this.gpioLevels.clear();
    for (const region of this.regions) region.device.reset?.();
  }

  map(base, size, device) {
    this.regions.push({ base, size, device });
  }

  read32(address) {
    const mapped = this.resolve(address);
    if (!mapped) return 0;
    return mapped.region.device.read32?.(mapped.offset) ?? 0;
  }

  write32(address, value) {
    const mapped = this.resolve(address);
    if (!mapped) return;
    mapped.region.device.write32?.(mapped.offset, value >>> 0);
  }

  resolve(address) {
    const unsigned = address >>> 0;
    const region = this.regions.find((item) => unsigned >= item.base && unsigned < item.base + item.size);
    return region ? { region, offset: unsigned - region.base } : null;
  }
}

export class EspGpioPeripheral {
  constructor({ onWrite = () => {} } = {}) {
    this.registers = new Map();
    this.onWrite = onWrite;
  }

  reset() {
    this.registers.clear();
  }

  read32(offset) {
    return this.registers.get(offset) || 0;
  }

  write32(offset, value) {
    this.registers.set(offset, value >>> 0);
    this.onWrite(offset, value >>> 0);
  }
}

export function createEsp32PeripheralBus({ onGpioWrite = () => {} } = {}) {
  const bus = new PeripheralBus();
  bus.map(0x60004000, 0x1000, new EspGpioPeripheral({ onWrite: onGpioWrite }));
  bus.map(0x60091000, 0x1000, new EspGpioPeripheral({ onWrite: onGpioWrite }));
  return bus;
}
