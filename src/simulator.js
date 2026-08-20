import { componentTypes, pinsForComponent } from "./components.js";

export class Simulator {
  constructor({ components, netlist, firmware, lcdCanvas, log }) {
    this.components = components;
    this.netlist = netlist;
    this.firmware = firmware;
    this.log = log;
    this.timeMs = 0;
    this.running = false;
    this.lastFrame = 0;
    this.warnings = [];
    this.measurements = [];
    this.gpio = new Map();
    this.loggedOnce = new Set();
    this.powered = false;
    this.lcd = new LcdDevice(lcdCanvas);
  }

  reset() {
    this.timeMs = 0;
    this.gpio.clear();
    this.loggedOnce.clear();
    this.firmware.reset();
    this.powered = this.readRailVoltage() > 0;
    if (this.powered) this.lcd.boot();
    else this.lcd.powerOff();
    this.evaluateElectrical();
    this.log("Simulation reset.");
  }

  setRunning(running) {
    this.running = running;
    this.log(running ? "Simulation running." : "Simulation paused.");
  }

  step(dtMs = 100) {
    this.advance(dtMs);
  }

  frame(now) {
    if (!this.running) {
      this.lastFrame = now;
      return;
    }
    const dt = this.lastFrame ? Math.min(64, now - this.lastFrame) : 16;
    this.lastFrame = now;
    this.advance(dt);
  }

  advance(dtMs) {
    this.timeMs += dtMs;
    const railVoltage = this.readRailVoltage();
    if (railVoltage <= 0) {
      if (this.powered) this.log("Power removed; firmware halted.");
      this.powered = false;
      this.gpio.clear();
      this.firmware.reset();
      this.lcd.powerOff();
      this.evaluateElectrical();
      return;
    }
    if (!this.powered) {
      this.powered = true;
      this.gpio.clear();
      this.firmware.reset();
      this.lcd.boot();
      this.log("Power applied; firmware rebooted.");
    }
    const bus = this.createBus();
    this.firmware.tick(dtMs, bus);
    this.evaluateElectrical();
    this.drainActiveBattery(dtMs);
    this.evaluateElectrical();
  }

  drainActiveBattery(dtMs) {
    const nets = this.netlist.getNets(this.components);
    const source = resolvePowerRailSource(nets);
    if (!source || source.voltage <= 0 || !isBatterySource(source.item)) return;
    const battery = source.item.component;
    const capacity = Math.max(1, Number(battery.properties.capacityMah) || 1);
    const stored = Math.max(0, Math.min(Number(battery.properties.storedMah ?? capacity), capacity));
    const loadCurrentA = estimateLoadCurrent(this.components, nets);
    const usedMah = loadCurrentA * (dtMs / 3600000) * 1000;
    battery.properties.storedMah = Math.max(0, stored - usedMah);
    if (stored > 0 && battery.properties.storedMah <= 0) {
      this.log("Battery depleted; power removed.");
    }
  }

  createBus() {
    return {
      gpioWrite: (pinLabel, value) => this.gpio.set(pinLabel, this.readRailVoltage() > 0 ? Boolean(value) : false),
      gpioRead: (pinLabel) => Boolean(this.gpio.get(pinLabel)),
      readButtonPressed: () => this.components.some((c) => c.type === "button" && c.properties.pressed),
      readAnalogVoltage: () => this.readAnalogVoltage(),
      readRailVoltage: () => this.readRailVoltage(),
      espLcdPanelDrawBitmap: (region) => this.lcd.drawBitmap(region),
      logOnce: (key, text) => {
        if (this.loggedOnce.has(key)) return;
        this.loggedOnce.add(key);
        this.log(text);
      }
    };
  }

  readRailVoltage() {
    const nets = this.netlist.getNets(this.components);
    const railVoltage = resolvePowerRailVoltage(nets);
    if (railVoltage !== null) return railVoltage;
    return 0;
  }

  readAnalogVoltage() {
    const nets = this.netlist.getNets(this.components);
    const railVoltage = resolvePowerRailVoltage(nets) ?? 0;
    for (const component of this.components) {
      if (component.type === "potentiometer") {
        const net = findNet(nets, component.id, "w");
        if (net && net.length > 1) return netVoltage(net, this.gpio, railVoltage, nets);
      }
      if (component.type === "joystick") {
        for (const pinId of ["vrx", "vry"]) {
          const net = findNet(nets, component.id, pinId);
          if (net && net.length > 1) return netVoltage(net, this.gpio, railVoltage, nets);
        }
      }
    }
    return railVoltage;
  }

  evaluateElectrical() {
    this.warnings = [];
    this.measurements = [];
    const nets = this.netlist.getNets(this.components);
    const railVoltage = resolvePowerRailVoltage(nets) ?? this.readRailVoltage();
    const leds = this.components.filter((component) => component.type === "led");
    const resistors = this.components.filter((component) => component.type === "resistor");
    this.measurements.push(["V+ rail", `${railVoltage.toFixed(2)} V`]);
    warnUnconnectedSources(nets, this.warnings);
    evaluateRelayStates(this.components, nets, this.gpio, railVoltage);

    for (const led of leds) {
      const drive = resolveLedDrive(led, resistors, nets, this.gpio, railVoltage);
      const current = drive.resistance > 0
        ? Math.max(0, (drive.anodeVoltage - drive.cathodeVoltage - Number(led.properties.forwardVoltage)) / drive.resistance)
        : drive.anodeVoltage > drive.cathodeVoltage + Number(led.properties.forwardVoltage)
          ? 0.08
          : 0;
      led.state.lit = current > 0.001;
      led.state.current = current;
      led.state.brightness = Math.max(0, Math.min(1, current / Number(led.properties.maxCurrent)));
      if (!drive.resistor && led.state.lit) this.warnings.push({ level: "danger", text: "LED is active without a current-limiting resistor." });
      if (current > Number(led.properties.maxCurrent)) this.warnings.push({ level: "danger", text: "LED current exceeds its configured limit." });
    }

    const capacitors = this.components.filter((component) => component.type === "capacitor");
    for (const capacitor of capacitors) {
      const capacitanceUf = Number(capacitor.properties.capacitance) * 1000000;
      if (railVoltage > Number(capacitor.properties.voltageRating)) {
        this.warnings.push({ level: "danger", text: "Rail voltage exceeds a capacitor voltage rating." });
      }
      capacitor.state.voltage = railVoltage;
    }

    evaluateComponentStates(this.components, nets, this.gpio, railVoltage, this.measurements, this.warnings);

    const battery = this.components.find((component) => component.type === "battery" || component.type === "liIonBattery");
    if (battery) {
      const capacity = Number(battery.properties.capacityMah) || 1;
      const stored = Math.max(0, Math.min(Number(battery.properties.storedMah ?? capacity), capacity));
      const percent = Math.round((stored / capacity) * 100);
      this.measurements.push(["Battery", `${Number(battery.properties.voltage).toFixed(2)} V, ${stored.toFixed(2)}/${capacity.toFixed(2)} mAh (${percent}%)`]);
      if (stored <= 0) this.warnings.push({ level: "warn", text: "Battery is empty." });
    }
    this.measurements.push(["Nets", `${nets.filter((net) => net.length > 1).length} connected`]);
  }
}

function resolveLedDrive(led, resistors, nets, gpio, railVoltage) {
  const anodeNet = findNet(nets, led.id, "anode");
  const cathodeNet = findNet(nets, led.id, "cathode");
  const directAnode = netVoltage(anodeNet, gpio, railVoltage, nets);
  const directCathode = netVoltage(cathodeNet, gpio, railVoltage, nets);
  if (directAnode > directCathode) {
    return { anodeVoltage: directAnode, cathodeVoltage: directCathode, resistance: 0, resistor: null };
  }
  for (const resistor of resistors) {
    const pinA = findNet(nets, resistor.id, "a");
    const pinB = findNet(nets, resistor.id, "b");
    if (pinA === anodeNet) {
      return {
        anodeVoltage: netVoltage(pinB, gpio, railVoltage, nets),
        cathodeVoltage: directCathode,
        resistance: Number(resistor.properties.resistance) || 0,
        resistor
      };
    }
    if (pinB === anodeNet) {
      return {
        anodeVoltage: netVoltage(pinA, gpio, railVoltage, nets),
        cathodeVoltage: directCathode,
        resistance: Number(resistor.properties.resistance) || 0,
        resistor
      };
    }
  }
  return { anodeVoltage: directAnode, cathodeVoltage: directCathode, resistance: 0, resistor: null };
}

function netVoltage(net, gpio, railVoltage, nets = []) {
  if (!net) return 0;
  if (net.some((item) => item.component.type === "railGround" || item.pin.kind === "ground")) return 0;
  if (net.some((item) => item.component.type === "railPower")) return railVoltage;
  for (const item of net) {
    if (item.component.type !== "esp32" || item.pin.kind !== "gpio") continue;
    if (gpio.get(item.pin.label)) return railVoltage;
  }
  for (const item of net) {
    if (item.component.type === "potentiometer" && item.pin.id === "w") {
      return potentiometerWiperVoltage(item.component, nets, gpio, railVoltage);
    }
    if (item.component.type === "joystick" && (item.pin.id === "vrx" || item.pin.id === "vry")) {
      const vcc = pinVoltageByLabel(item.component, "VCC", nets, gpio, railVoltage);
      const gnd = pinVoltageByLabel(item.component, "GND", nets, gpio, railVoltage);
      const value = item.pin.id === "vrx" ? Number(item.component.properties.x) : Number(item.component.properties.y);
      return gnd + (vcc - gnd) * Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0.5));
    }
  }
  return 0;
}

function potentiometerWiperVoltage(component, nets, gpio, railVoltage) {
  const a = netVoltage(findNet(nets, component.id, "a"), gpio, railVoltage, nets);
  const b = netVoltage(findNet(nets, component.id, "b"), gpio, railVoltage, nets);
  const position = Math.max(0, Math.min(1, Number(component.properties.position) || 0));
  return a + (b - a) * position;
}

function componentPinVoltage(component, pinId, nets, gpio, railVoltage) {
  return netVoltage(findNet(nets, component.id, pinId), gpio, railVoltage, nets);
}

function pinVoltageByLabel(component, label, nets, gpio, railVoltage) {
  const pin = pinsForComponent(component).find((item) => item.label === label || item.id === label.toLowerCase());
  return pin ? componentPinVoltage(component, pin.id, nets, gpio, railVoltage) : 0;
}

function evaluateRelayStates(components, nets, gpio, railVoltage) {
  for (const relay of components.filter((component) => component.type === "relay")) {
    const coilVoltage = Math.abs(pinVoltageByLabel(relay, "COIL+", nets, gpio, railVoltage) - pinVoltageByLabel(relay, "COIL-", nets, gpio, railVoltage));
    relay.state.energized = coilVoltage >= 3;
    relay.state.active = relay.state.energized;
  }
}

function evaluateComponentStates(components, nets, gpio, railVoltage, measurements, warnings) {
  const poweredTypes = new Set([
    "ws2812", "servoMotor", "sevenSegment", "fourDigitSevenSegment", "charLcd16x2",
    "oled128x64", "glcd128x64", "tft240x240", "ledMatrix", "tempSensor",
    "tempHumiditySensor", "lightSensor", "pirMotion", "ultrasonic", "hallEffect",
    "accelerometer", "gyroscope", "imu", "pressureSensor", "microphone",
    "i2cDevice", "spiDevice", "uartDevice", "canTransceiver", "rs485Transceiver",
    "i2cEeprom", "spiFlash", "microSd", "gpsModule", "shiftRegister595",
    "shiftRegister165", "pcf8574", "mcp23017", "pca9685", "adc", "dac",
    "multiplexer", "levelShifter", "externalPsram", "externalFlash", "sdCard",
    "usbDevice", "i2sMicrophone", "i2sAmplifier", "camera", "touchSensor",
    "wifiAccessPoint", "bluetoothDevice"
  ]);
  for (const component of components) {
    component.state.powered = componentPowered(component, nets);
    if (poweredTypes.has(component.type)) component.state.active = component.state.powered;
    if (["buzzer", "piezoSpeaker", "vibrationMotor", "dcMotor"].includes(component.type)) {
      const voltage = Math.abs(componentPinVoltage(component, "a", nets, gpio, railVoltage) - componentPinVoltage(component, "b", nets, gpio, railVoltage));
      component.state.voltage = voltage;
      component.state.active = voltage >= 1;
      component.state.brightness = Math.max(0, Math.min(1, voltage / Math.max(1, Number(component.properties.voltage) || 5)));
    }
    if (component.type === "rgbLed") {
      const common = pinVoltageByLabel(component, "COM", nets, gpio, railVoltage);
      const channels = ["R", "G", "B"].map((label) => pinVoltageByLabel(component, label, nets, gpio, railVoltage) > common + 1.6);
      component.state.channels = channels;
      component.state.active = channels.some(Boolean);
      component.state.brightness = component.state.active ? 1 : 0;
    }
    if (component.type === "ws2812") {
      component.state.active = component.state.powered && pinVoltageByLabel(component, "DIN", nets, gpio, railVoltage) > 1.6;
      component.state.brightness = component.state.active ? 1 : 0;
    }
    if (component.type === "servoMotor") {
      component.state.active = component.state.powered && pinVoltageByLabel(component, "SIG", nets, gpio, railVoltage) > 1.6;
    }
    if (component.type === "voltmeter") {
      const voltage = componentPinVoltage(component, "a", nets, gpio, railVoltage) - componentPinVoltage(component, "b", nets, gpio, railVoltage);
      component.state.voltage = voltage;
      measurements.push([component.properties.name || "Voltmeter", `${formatNumber(voltage)} V`]);
    }
    if (component.type === "virtualMultimeter") {
      const voltage = pinVoltageByLabel(component, "V", nets, gpio, railVoltage) - pinVoltageByLabel(component, "COM", nets, gpio, railVoltage);
      component.state.voltage = voltage;
      measurements.push([component.properties.name || "Multimeter", `${formatNumber(voltage)} V`]);
    }
    if (component.type === "gpioStateIndicator" || component.type === "pwmViewer") {
      const inputVoltage = pinVoltageByLabel(component, "IN", nets, gpio, railVoltage);
      component.state.active = inputVoltage > 1.6;
      component.state.voltage = inputVoltage;
      measurements.push([component.properties.name || component.type, `${component.state.active ? "HIGH" : "LOW"} (${formatNumber(inputVoltage)} V)`]);
    }
    if (component.type === "ammeter") {
      warnings.push({ level: "warn", text: "Ammeter is a visual probe; series current is estimated in measurements, not inserted into the circuit path yet." });
    }
  }
}

function findNet(nets, componentId, pinId) {
  return nets.find((net) => net.some((item) => item.component.id === componentId && item.pin.id === pinId)) || null;
}

function resolvePowerRailVoltage(nets) {
  return resolvePowerRailSource(nets)?.voltage ?? null;
}

function resolvePowerRailSource(nets) {
  const powerNet = nets.find((net) => net.some((item) => item.component.type === "railPower"));
  if (!powerNet) return null;
  let zeroVoltageSource = null;
  for (const item of powerNet) {
    if (!sourceHasGroundReference(item, nets)) continue;
    const voltage = sourceVoltageForItem(item);
    if (voltage === null) continue;
    if (voltage > 0) return { item, voltage };
    zeroVoltageSource ||= { item, voltage };
  }
  return zeroVoltageSource;
}

function sourceHasGroundReference(item, nets) {
  const componentPins = pinsForComponent(item.component);
  const groundPins = componentPins.filter((pin) => pin.kind === "ground");
  if (!groundPins.length) return true;
  return nets.some((net) =>
    net.some((netItem) => netItem.component.type === "railGround") &&
    net.some((netItem) =>
      netItem.component.id === item.component.id &&
      groundPins.some((pin) => pin.id === netItem.pin.id)
    )
  );
}

function sourceVoltageForItem(item) {
  if (isBatterySource(item)) {
    const capacity = Number(item.component.properties.capacityMah) || 1;
    const stored = Number(item.component.properties.storedMah ?? capacity);
    return stored > 0 ? Number(item.component.properties.voltage) : 0;
  }
  if (["buckBoost", "ldoRegulator", "buckRegulator", "boostRegulator"].includes(item.component.type) && item.pin.id === "vout") {
    return Number(item.component.properties.outputVoltage);
  }
  if (item.component.type === "charger" && item.pin.id === "vbus") return 5;
  if (item.component.type === "usbPower" && item.pin.id === "vbus") return Number(item.component.properties.voltage);
  if ((item.component.type === "supply33" || item.component.type === "supply5") && item.pin.id === "plus") {
    return Number(item.component.properties.voltage);
  }
  return null;
}

function isBatterySource(item) {
  return (item.component.type === "battery" || item.component.type === "liIonBattery") && item.pin.id === "plus";
}

function estimateLoadCurrent(components, nets) {
  const ledCurrent = components
    .filter((component) => component.type === "led")
    .reduce((total, led) => total + Math.max(0, Number(led.state.current) || 0), 0);
  const esp32Current = components.some((component) => component.type === "esp32" && componentPowered(component, nets)) ? 0.08 : 0;
  const lcdCurrent = components.some((component) => component.type === "lcd" && componentPowered(component, nets)) ? 0.025 : 0;
  const activeLoadCurrent = components.reduce((total, component) => total + componentLoadCurrent(component, nets), 0);
  return ledCurrent + esp32Current + lcdCurrent + activeLoadCurrent;
}

function componentLoadCurrent(component, nets) {
  if (!component.state?.active && !component.state?.powered) return 0;
  const category = componentTypes[component.type]?.category;
  if (component.type === "buzzer" || component.type === "piezoSpeaker") return component.state.active ? 0.025 : 0;
  if (component.type === "vibrationMotor") return component.state.active ? 0.08 : 0;
  if (component.type === "dcMotor") return component.state.active ? 0.18 : 0;
  if (component.type === "servoMotor") return component.state.powered ? 0.12 : 0;
  if (component.type === "relay") return component.state.energized ? 0.07 : 0;
  if (component.type === "rgbLed") return component.state.active ? 0.02 * (component.state.channels || []).filter(Boolean).length : 0;
  if (component.type === "ws2812") return component.state.powered ? 0.015 + (component.state.active ? 0.045 : 0) : 0;
  if (["sevenSegment", "fourDigitSevenSegment", "ledMatrix"].includes(component.type)) return component.state.powered ? 0.04 : 0;
  if (["charLcd16x2", "oled128x64", "glcd128x64", "tft240x240"].includes(component.type)) return component.state.powered ? 0.025 : 0;
  if (category === "Sensors") return component.state.powered ? 0.004 : 0;
  if (category === "Communication" || category === "Useful ICs" || category === "ESP32 / Advanced") {
    return component.state.powered ? 0.01 : 0;
  }
  return 0;
}

function componentPowered(component, nets) {
  const hasPower = nets.some((net) =>
    net.some((item) => item.component.type === "railPower") &&
    net.some((item) => item.component.id === component.id && item.pin.kind === "power")
  );
  const hasGround = nets.some((net) =>
    net.some((item) => item.component.type === "railGround" || item.pin.kind === "ground") &&
    net.some((item) => item.component.id === component.id && item.pin.kind === "ground")
  );
  return hasPower && hasGround;
}

function warnUnconnectedSources(nets, warnings) {
  const poweredRailNet = nets.find((net) => net.some((item) => item.component.type === "railPower"));
  for (const net of nets) {
    for (const item of net) {
      if (sourceVoltageForItem(item) !== null && net !== poweredRailNet) {
        warnings.push({ level: "warn", text: `${item.component.type} output is not connected to the V+ rail.` });
      }
    }
  }
}

function formatNumber(value) {
  if (value >= 100) return value.toFixed(0);
  if (value >= 10) return value.toFixed(1);
  return value.toFixed(2);
}

class LcdDevice {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.boot();
  }

  boot() {
    this.fill("#111111");
    this.text("ILI9341 READY");
  }

  powerOff() {
    this.fill("#030303");
  }

  fill(color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  text(text) {
    this.ctx.fillStyle = "#f5f5f5";
    this.ctx.font = "bold 22px ui-sans-serif, system-ui";
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(text, this.canvas.width / 2, this.canvas.height / 2);
  }

  drawBitmap(region) {
    const bufferName = String(region?.buffer ?? "");
    if (/hello/i.test(bufferName)) {
      this.fill("#101010");
      this.ctx.fillStyle = "#22c55e";
      this.ctx.fillRect(0, 100, this.canvas.width, 20);
      this.text("Hello World");
      return;
    }
    const width = Math.max(1, this.canvas.width);
    const height = Math.max(1, this.canvas.height);
    const x0 = Math.max(0, Math.min(width, (Number(region?.x0) / 320) * width));
    const y0 = Math.max(0, Math.min(height, (Number(region?.y0) / 240) * height));
    const x1 = Math.max(0, Math.min(width, (Number(region?.x1) / 320) * width));
    const y1 = Math.max(0, Math.min(height, (Number(region?.y1) / 240) * height));
    this.ctx.fillStyle = "#22c55e";
    this.ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
  }

  bar(pct, voltage) {
    this.fill("#111111");
    this.ctx.fillStyle = "#737373";
    this.ctx.fillRect(40, 104, 240 * pct, 32);
    this.ctx.strokeStyle = "#e5e5e5";
    this.ctx.lineWidth = 3;
    this.ctx.strokeRect(40, 104, 240, 32);
    this.text(`${voltage.toFixed(2)}V ADC`);
  }
}
