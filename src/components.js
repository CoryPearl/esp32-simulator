const twoPin = (left = "A", right = "B", width = 80, y = 22) => [
  { id: "a", label: left, x: 0, y, kind: "passive" },
  { id: "b", label: right, x: width, y, kind: "passive" }
];

const powerPins = (width = 96, y = 24) => [
  { id: "plus", label: "+", x: 0, y, kind: "power" },
  { id: "minus", label: "-", x: width, y, kind: "ground" }
];

const threePin = (labels, width = 84, height = 48) => labels.map((label, index) => ({
  id: label.toLowerCase().replace(/[^a-z0-9]+/g, "") || `p${index + 1}`,
  label,
  x: index === 0 ? 0 : index === labels.length - 1 ? width : width / 2,
  y: index === 1 ? height : height / 2,
  kind: label === "GND" ? "ground" : label.includes("V") || label === "+" ? "power" : "passive"
}));

const sidePins = (labels, width = 118, height = 72) => labels.map((label, index) => {
  const left = index < Math.ceil(labels.length / 2);
  const row = left ? index : index - Math.ceil(labels.length / 2);
  const rows = left ? Math.ceil(labels.length / 2) : Math.floor(labels.length / 2);
  return {
    id: label.toLowerCase().replace(/[^a-z0-9]+/g, "") || `p${index + 1}`,
    label,
    x: left ? 0 : width,
    y: 16 + row * ((height - 32) / Math.max(1, rows - 1)),
    kind: label === "GND" || label === "VSS" ? "ground" : /^(VCC|VDD|V\+|VBUS|VIN|VOUT|3V3|5V)$/.test(label) ? "power" : "gpio"
  };
});

const component = ({
  id,
  label,
  category,
  meta,
  color = "#525252",
  width = 92,
  height = 48,
  properties = {},
  editable = [],
  pins = twoPin("A", "B", width, height / 2)
}) => [id, { id, label, category, meta, color, width, height, properties, editable, pins }];

const extraComponentTypes = Object.fromEntries([
  component({ id: "potentiometer", label: "Potentiometer", category: "Basic Electronics", meta: "Variable resistor", color: "#8a5a2b", properties: { resistance: 10000, position: 0.5 }, editable: [{ key: "resistance", label: "Resistance", unit: "ohm", min: 1, max: 10000000, step: 100 }, { key: "position", label: "Wiper", min: 0, max: 1, step: 0.01 }], pins: threePin(["A", "W", "B"]) }),
  component({ id: "inductor", label: "Inductor", category: "Basic Electronics", meta: "10 uH default", properties: { inductance: 0.00001 }, editable: [{ key: "inductance", label: "Inductance", unit: "H", min: 0.000000001, max: 10, step: 0.000001 }] }),
  component({ id: "schottkyDiode", label: "Schottky Diode", category: "Basic Electronics", meta: "0.25 V drop", properties: { forwardVoltage: 0.25 }, editable: [{ key: "forwardVoltage", label: "Forward voltage", unit: "V", min: 0.05, max: 1.2, step: 0.05 }], pins: twoPin("A", "K") }),
  component({ id: "zenerDiode", label: "Zener Diode", category: "Basic Electronics", meta: "3.3 V clamp", properties: { zenerVoltage: 3.3 }, editable: [{ key: "zenerVoltage", label: "Zener voltage", unit: "V", min: 1.8, max: 75, step: 0.1 }], pins: twoPin("A", "K") }),
  component({ id: "npnTransistor", label: "NPN Transistor", category: "Basic Electronics", meta: "BJT", pins: threePin(["C", "B", "E"]) }),
  component({ id: "pnpTransistor", label: "PNP Transistor", category: "Basic Electronics", meta: "BJT", pins: threePin(["C", "B", "E"]) }),
  component({ id: "nMosfet", label: "N-Channel MOSFET", category: "Basic Electronics", meta: "Logic switch", pins: threePin(["G", "D", "S"]) }),
  component({ id: "pMosfet", label: "P-Channel MOSFET", category: "Basic Electronics", meta: "High-side switch", pins: threePin(["G", "D", "S"]) }),
  component({ id: "fuse", label: "Fuse", category: "Basic Electronics", meta: "Resettable fuse", properties: { currentRating: 1 }, editable: [{ key: "currentRating", label: "Current rating", unit: "A", min: 0.05, max: 30, step: 0.05 }] }),

  component({ id: "toggleSwitch", label: "Toggle Switch", category: "Inputs", meta: "SPDT", properties: { on: false }, editable: [{ key: "on", label: "On", type: "checkbox" }], pins: threePin(["COM", "NO", "NC"]) }),
  component({ id: "slideSwitch", label: "Slide Switch", category: "Inputs", meta: "SPDT", properties: { on: false }, editable: [{ key: "on", label: "On", type: "checkbox" }], pins: threePin(["COM", "A", "B"]) }),
  component({ id: "dipSwitch", label: "DIP Switch", category: "Inputs", meta: "4-position", width: 104, height: 62, properties: { switches: 4, states: [false, false, false, false] }, pins: sidePins(["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"], 104, 62) }),
  component({ id: "rotaryEncoder", label: "Rotary Encoder", category: "Inputs", meta: "A/B + push", properties: { position: 0, pressed: false }, editable: [{ key: "position", label: "Position", min: 0, max: 24, step: 1 }, { key: "pressed", label: "Pressed", type: "checkbox" }], pins: sidePins(["A", "B", "SW", "VCC", "GND"], 94, 58) }),
  component({ id: "joystick", label: "Joystick", category: "Inputs", meta: "2-axis analog", properties: { x: 0.5, y: 0.5, pressed: false }, editable: [{ key: "x", label: "X", min: 0, max: 1, step: 0.01 }, { key: "y", label: "Y", min: 0, max: 1, step: 0.01 }, { key: "pressed", label: "Pressed", type: "checkbox" }], pins: sidePins(["VRX", "VRY", "SW", "VCC", "GND"], 94, 58) }),
  component({ id: "keypadMatrix", label: "Keypad / Button Matrix", category: "Inputs", meta: "4x4 matrix", width: 116, height: 76, pins: sidePins(["R1", "R2", "R3", "R4", "C1", "C2", "C3", "C4"], 116, 76) }),
  component({ id: "photoresistor", label: "Photoresistor (LDR)", category: "Inputs", meta: "Light variable resistor", properties: { resistance: 10000 }, editable: [{ key: "resistance", label: "Resistance", unit: "ohm", min: 10, max: 1000000, step: 100 }] }),
  component({ id: "thermistor", label: "Thermistor", category: "Inputs", meta: "NTC 10K", properties: { nominalResistance: 10000, beta: 3950 }, editable: [{ key: "nominalResistance", label: "Nominal resistance", unit: "ohm", min: 100, max: 1000000, step: 100 }, { key: "beta", label: "Beta", unit: "K", min: 1000, max: 6000, step: 10 }] }),

  component({ id: "rgbLed", label: "RGB LED", category: "Outputs", meta: "Common cathode", color: "#7c3aed", width: 76, height: 52, properties: { red: "#ef4444", green: "#22c55e", blue: "#3b82f6" }, editable: [{ key: "red", label: "Red", type: "color" }, { key: "green", label: "Green", type: "color" }, { key: "blue", label: "Blue", type: "color" }], pins: sidePins(["R", "G", "B", "COM"], 76, 52) }),
  component({ id: "ws2812", label: "Addressable RGB LED (WS2812)", category: "Outputs", meta: "NeoPixel style", color: "#7c3aed", width: 126, height: 50, pins: sidePins(["VDD", "GND", "DIN", "DOUT"], 126, 50) }),
  component({ id: "buzzer", label: "Buzzer", category: "Outputs", meta: "Active buzzer", properties: { frequency: 2000 }, editable: [{ key: "frequency", label: "Frequency", unit: "Hz", min: 20, max: 20000, step: 10 }], pins: twoPin("+", "-") }),
  component({ id: "piezoSpeaker", label: "Piezo Speaker", category: "Outputs", meta: "Passive piezo", properties: { frequency: 1000 }, editable: [{ key: "frequency", label: "Frequency", unit: "Hz", min: 20, max: 20000, step: 10 }], pins: twoPin("+", "-") }),
  component({ id: "vibrationMotor", label: "Vibration Motor", category: "Outputs", meta: "DC vibration", pins: twoPin("+", "-") }),
  component({ id: "dcMotor", label: "DC Motor", category: "Outputs", meta: "Brushed motor", properties: { voltage: 5 }, editable: [{ key: "voltage", label: "Voltage", unit: "V", min: 1, max: 24, step: 0.1 }], pins: twoPin("+", "-") }),
  component({ id: "servoMotor", label: "Servo Motor", category: "Outputs", meta: "PWM servo", pins: sidePins(["GND", "V+", "SIG"], 88, 50) }),
  component({ id: "relay", label: "Relay", category: "Outputs", meta: "Coil + contacts", width: 116, height: 66, pins: sidePins(["COIL+", "COIL-", "COM", "NO", "NC"], 116, 66) }),

  component({ id: "sevenSegment", label: "7-Segment Display", category: "Displays", meta: "Single digit", color: "#27272a", width: 106, height: 76, pins: sidePins(["A", "B", "C", "D", "E", "F", "G", "DP", "COM"], 106, 76) }),
  component({ id: "fourDigitSevenSegment", label: "4-Digit 7-Segment Display", category: "Displays", meta: "Multiplexed", color: "#27272a", width: 154, height: 76, pins: sidePins(["A", "B", "C", "D", "E", "F", "G", "DP", "D1", "D2", "D3", "D4"], 154, 76) }),
  component({ id: "charLcd16x2", label: "16x2 Character LCD", category: "Displays", meta: "HD44780 style", color: "#1f2937", width: 150, height: 62, pins: sidePins(["VSS", "VDD", "RS", "E", "D4", "D5", "D6", "D7"], 150, 62) }),
  component({ id: "oled128x64", label: "128x64 OLED", category: "Displays", meta: "I2C display", color: "#111827", width: 130, height: 68, pins: sidePins(["VCC", "GND", "SDA", "SCL"], 130, 68) }),
  component({ id: "glcd128x64", label: "128x64 Graphical LCD", category: "Displays", meta: "Graphic LCD", color: "#1f2937", width: 138, height: 74, pins: sidePins(["VCC", "GND", "SDA", "SCL", "RST"], 138, 74) }),
  component({ id: "tft240x240", label: "240x240 TFT", category: "Displays", meta: "SPI TFT", color: "#202020", width: 124, height: 124, pins: sidePins(["VCC", "GND", "SCK", "MOSI", "CS", "DC", "RST"], 124, 124) }),
  component({ id: "ledMatrix", label: "LED Matrix", category: "Displays", meta: "Matrix module", color: "#27272a", width: 124, height: 84, pins: sidePins(["VCC", "GND", "DIN", "CS", "CLK"], 124, 84) }),

  component({ id: "tempSensor", label: "Temperature Sensor", category: "Sensors", meta: "Analog temp", pins: sidePins(["VCC", "GND", "OUT"], 92, 50) }),
  component({ id: "tempHumiditySensor", label: "Temperature/Humidity Sensor", category: "Sensors", meta: "DHT style", pins: sidePins(["VCC", "DATA", "GND"], 118, 50) }),
  component({ id: "lightSensor", label: "Light Sensor", category: "Sensors", meta: "Analog light", pins: sidePins(["VCC", "GND", "OUT"], 92, 50) }),
  component({ id: "pirMotion", label: "PIR Motion Sensor", category: "Sensors", meta: "Motion detect", pins: sidePins(["VCC", "OUT", "GND"], 104, 54) }),
  component({ id: "ultrasonic", label: "Ultrasonic Distance Sensor", category: "Sensors", meta: "Trigger/echo", width: 132, pins: sidePins(["VCC", "TRIG", "ECHO", "GND"], 132, 54) }),
  component({ id: "hallEffect", label: "Hall Effect Sensor", category: "Sensors", meta: "Magnetic field", pins: sidePins(["VCC", "GND", "OUT"], 108, 50) }),
  component({ id: "accelerometer", label: "Accelerometer", category: "Sensors", meta: "3-axis", pins: sidePins(["VCC", "GND", "SDA", "SCL", "INT"], 112, 58) }),
  component({ id: "gyroscope", label: "Gyroscope", category: "Sensors", meta: "3-axis gyro", pins: sidePins(["VCC", "GND", "SDA", "SCL", "INT"], 104, 58) }),
  component({ id: "imu", label: "Accelerometer + Gyroscope IMU", category: "Sensors", meta: "6-axis IMU", width: 138, pins: sidePins(["VCC", "GND", "SDA", "SCL", "INT"], 138, 58) }),
  component({ id: "pressureSensor", label: "Pressure Sensor", category: "Sensors", meta: "Barometric", pins: sidePins(["VCC", "GND", "SDA", "SCL"], 110, 54) }),
  component({ id: "microphone", label: "Microphone", category: "Sensors", meta: "Analog mic", pins: sidePins(["VCC", "GND", "OUT"], 94, 50) }),
  component({ id: "capacitiveTouchPad", label: "Capacitive Touch Pad", category: "Sensors", meta: "Touch input", pins: sidePins(["PAD", "GND"], 116, 46) }),

  component({ id: "i2cDevice", label: "I2C Device", category: "Communication", meta: "Generic I2C", pins: sidePins(["VCC", "GND", "SDA", "SCL"], 96, 52) }),
  component({ id: "spiDevice", label: "SPI Device", category: "Communication", meta: "Generic SPI", pins: sidePins(["VCC", "GND", "SCK", "MOSI", "MISO", "CS"], 96, 58) }),
  component({ id: "uartDevice", label: "UART Device", category: "Communication", meta: "Serial device", pins: sidePins(["VCC", "GND", "TX", "RX"], 102, 52) }),
  component({ id: "canTransceiver", label: "CAN Transceiver", category: "Communication", meta: "CAN bus", pins: sidePins(["VCC", "GND", "TXD", "RXD", "CANH", "CANL"], 116, 62) }),
  component({ id: "rs485Transceiver", label: "RS-485 Transceiver", category: "Communication", meta: "Differential serial", pins: sidePins(["VCC", "GND", "DI", "RO", "A", "B"], 128, 62) }),
  component({ id: "i2cEeprom", label: "I2C EEPROM", category: "Communication", meta: "External EEPROM", pins: sidePins(["VCC", "GND", "SDA", "SCL", "WP"], 108, 58) }),
  component({ id: "spiFlash", label: "SPI Flash", category: "Communication", meta: "External flash", pins: sidePins(["VCC", "GND", "SCK", "MOSI", "MISO", "CS"], 108, 58) }),
  component({ id: "microSd", label: "MicroSD Card", category: "Communication", meta: "SPI/SDMMC", pins: sidePins(["VCC", "GND", "CLK", "CMD", "D0", "D1", "D2", "D3"], 112, 66) }),
  component({ id: "gpsModule", label: "GPS Module", category: "Communication", meta: "UART GPS", pins: sidePins(["VCC", "GND", "TX", "RX", "PPS"], 104, 58) }),

  component({ id: "liIonBattery", label: "Li-ion / LiPo Battery", category: "Power", meta: "Rechargeable cell", color: "#15803d", width: 110, height: 52, properties: { voltage: 3.7, capacityMah: 1200, storedMah: 1200 }, editable: [{ key: "voltage", label: "Voltage", unit: "V", min: 0, max: 24, step: 0.1 }, { key: "capacityMah", label: "Capacity", unit: "mAh", min: 1, max: 50000, step: 100 }, { key: "storedMah", label: "Stored", unit: "mAh", min: 0, max: 50000, step: 100 }], pins: powerPins(110, 26) }),
  component({ id: "ldoRegulator", label: "LDO Regulator", category: "Power", meta: "Linear regulator", properties: { outputVoltage: 3.3 }, editable: [{ key: "outputVoltage", label: "Output voltage", unit: "V", min: 0.8, max: 12, step: 0.1 }], pins: sidePins(["VIN", "GND", "VOUT"], 108, 52) }),
  component({ id: "buckRegulator", label: "Buck Regulator", category: "Power", meta: "Step-down", properties: { outputVoltage: 3.3 }, editable: [{ key: "outputVoltage", label: "Output voltage", unit: "V", min: 0.8, max: 24, step: 0.1 }], pins: sidePins(["VIN", "GND", "VOUT", "EN"], 112, 54) }),
  component({ id: "boostRegulator", label: "Boost Regulator", category: "Power", meta: "Step-up", properties: { outputVoltage: 5 }, editable: [{ key: "outputVoltage", label: "Output voltage", unit: "V", min: 1.8, max: 24, step: 0.1 }], pins: sidePins(["VIN", "GND", "VOUT", "EN"], 112, 54) }),
  component({ id: "usbPower", label: "USB Power Source", category: "Power", meta: "5 V VBUS", color: "#14532d", properties: { voltage: 5 }, editable: [{ key: "voltage", label: "Voltage", unit: "V", min: 0, max: 20, step: 0.1 }], pins: sidePins(["VBUS", "GND"], 118, 46) }),
  component({ id: "supply33", label: "3.3 V Supply", category: "Power", meta: "Bench supply", color: "#14532d", properties: { voltage: 3.3 }, editable: [{ key: "voltage", label: "Voltage", unit: "V", min: 0, max: 12, step: 0.1 }], pins: powerPins(96, 24) }),
  component({ id: "supply5", label: "5 V Supply", category: "Power", meta: "Bench supply", color: "#14532d", properties: { voltage: 5 }, editable: [{ key: "voltage", label: "Voltage", unit: "V", min: 0, max: 24, step: 0.1 }], pins: powerPins(96, 24) }),
  component({ id: "ground", label: "Ground", category: "Power", meta: "Ground reference", color: "#3f3f46", width: 70, height: 42, pins: [{ id: "gnd", label: "GND", x: 35, y: 42, kind: "ground" }] }),

  component({ id: "shiftRegister595", label: "74HC595 Shift Register", category: "Useful ICs", meta: "Serial to parallel", pins: sidePins(["VCC", "GND", "SER", "SRCLK", "RCLK", "OE", "QA", "QB", "QC", "QD", "QE", "QF", "QG", "QH"], 132, 86) }),
  component({ id: "shiftRegister165", label: "74HC165 Shift Register", category: "Useful ICs", meta: "Parallel to serial", pins: sidePins(["VCC", "GND", "CLK", "LOAD", "QH", "A", "B", "C", "D", "E", "F", "G", "H"], 132, 86) }),
  component({ id: "pcf8574", label: "PCF8574 I/O Expander", category: "Useful ICs", meta: "I2C GPIO", pins: sidePins(["VCC", "GND", "SDA", "SCL", "P0", "P1", "P2", "P3", "P4", "P5", "P6", "P7"], 126, 82) }),
  component({ id: "mcp23017", label: "MCP23017 I/O Expander", category: "Useful ICs", meta: "16-bit I2C GPIO", pins: sidePins(["VCC", "GND", "SDA", "SCL", "A0", "A1", "A2", "GPA0", "GPA1", "GPA2", "GPB0", "GPB1", "GPB2"], 136, 86) }),
  component({ id: "pca9685", label: "PCA9685 PWM Driver", category: "Useful ICs", meta: "16-channel PWM", pins: sidePins(["VCC", "GND", "SDA", "SCL", "V+", "PWM0", "PWM1", "PWM2", "PWM3"], 132, 76) }),
  component({ id: "adc", label: "ADC", category: "Useful ICs", meta: "Analog to digital", pins: sidePins(["VCC", "GND", "SDA", "SCL", "AIN0", "AIN1"], 92, 58) }),
  component({ id: "dac", label: "DAC", category: "Useful ICs", meta: "Digital to analog", pins: sidePins(["VCC", "GND", "SDA", "SCL", "OUT"], 92, 58) }),
  component({ id: "multiplexer", label: "Multiplexer", category: "Useful ICs", meta: "Signal mux", pins: sidePins(["VCC", "GND", "SIG", "S0", "S1", "S2", "CH0", "CH1", "CH2", "CH3"], 118, 78) }),
  component({ id: "levelShifter", label: "Level Shifter", category: "Useful ICs", meta: "Logic level bridge", pins: sidePins(["HV", "LV", "GND", "A1", "A2", "B1", "B2"], 116, 66) }),

  component({ id: "externalPsram", label: "External PSRAM", category: "ESP32 / Advanced", meta: "External memory", pins: sidePins(["VCC", "GND", "CLK", "CS", "D0", "D1", "D2", "D3"], 112, 66) }),
  component({ id: "externalFlash", label: "External Flash", category: "ESP32 / Advanced", meta: "External storage", pins: sidePins(["VCC", "GND", "CLK", "CS", "D0", "D1", "D2", "D3"], 112, 66) }),
  component({ id: "sdCard", label: "SD Card", category: "ESP32 / Advanced", meta: "SDMMC storage", pins: sidePins(["VCC", "GND", "CLK", "CMD", "D0", "D1", "D2", "D3"], 102, 66) }),
  component({ id: "usbDevice", label: "USB Device", category: "ESP32 / Advanced", meta: "D+/D-", pins: sidePins(["VBUS", "GND", "D+", "D-"], 98, 52) }),
  component({ id: "i2sMicrophone", label: "I2S Microphone", category: "ESP32 / Advanced", meta: "Digital mic", pins: sidePins(["VCC", "GND", "BCLK", "LRCLK", "DOUT"], 116, 58) }),
  component({ id: "i2sAmplifier", label: "I2S Audio Amplifier", category: "ESP32 / Advanced", meta: "Class-D audio", pins: sidePins(["VCC", "GND", "BCLK", "LRCLK", "DIN", "SPK+", "SPK-"], 126, 66) }),
  component({ id: "camera", label: "Camera", category: "ESP32 / Advanced", meta: "Parallel camera", width: 116, height: 78, pins: sidePins(["3V3", "GND", "XCLK", "PCLK", "VSYNC", "HREF", "D0", "D1", "D2", "D3"], 116, 78) }),
  component({ id: "touchSensor", label: "Touch Sensor", category: "ESP32 / Advanced", meta: "ESP touch input", pins: sidePins(["PAD", "GND"], 96, 46) }),
  component({ id: "wifiAccessPoint", label: "Wi-Fi Access Point", category: "ESP32 / Advanced", meta: "Virtual network", pins: sidePins(["VCC", "GND"], 118, 46) }),
  component({ id: "bluetoothDevice", label: "Bluetooth Device", category: "ESP32 / Advanced", meta: "Virtual BLE", pins: sidePins(["VCC", "GND"], 116, 46) }),

  component({ id: "virtualMultimeter", label: "Virtual Multimeter", category: "Simulator / Debug", meta: "Voltage/current/ohms", color: "#404040", pins: sidePins(["COM", "V", "A"], 116, 56) }),
  component({ id: "voltmeter", label: "Voltmeter", category: "Simulator / Debug", meta: "Measure voltage", color: "#404040", pins: twoPin("+", "-") }),
  component({ id: "ammeter", label: "Ammeter", category: "Simulator / Debug", meta: "Measure current", color: "#404040", pins: twoPin("+", "-") }),
  component({ id: "oscilloscope", label: "Oscilloscope", category: "Simulator / Debug", meta: "Waveform view", color: "#404040", pins: sidePins(["CH1", "CH2", "GND"], 118, 56) }),
  component({ id: "logicAnalyzer", label: "Logic Analyzer", category: "Simulator / Debug", meta: "Digital capture", color: "#404040", pins: sidePins(["D0", "D1", "D2", "D3", "GND"], 118, 62) }),
  component({ id: "serialMonitor", label: "Serial Monitor", category: "Simulator / Debug", meta: "UART logs", color: "#404040", pins: sidePins(["TX", "RX", "GND"], 116, 56) }),
  component({ id: "i2cAnalyzer", label: "I2C Analyzer", category: "Simulator / Debug", meta: "SDA/SCL capture", color: "#404040", pins: sidePins(["SDA", "SCL", "GND"], 112, 56) }),
  component({ id: "spiAnalyzer", label: "SPI Analyzer", category: "Simulator / Debug", meta: "SPI capture", color: "#404040", pins: sidePins(["SCK", "MOSI", "MISO", "CS", "GND"], 112, 62) }),
  component({ id: "uartTerminal", label: "UART Terminal", category: "Simulator / Debug", meta: "Interactive serial", color: "#404040", pins: sidePins(["TX", "RX", "GND"], 112, 56) }),
  component({ id: "gpioStateIndicator", label: "GPIO State Indicator", category: "Simulator / Debug", meta: "High/low probe", color: "#404040", pins: sidePins(["IN", "GND"], 124, 48) }),
  component({ id: "pwmViewer", label: "PWM Viewer", category: "Simulator / Debug", meta: "Duty/frequency probe", color: "#404040", pins: sidePins(["IN", "GND"], 104, 48) })
]);

export const componentTypes = {
  railPower: {
    id: "railPower",
    label: "3V3/V+ Rail",
    category: "Power",
    meta: "Breadboard power bus",
    color: "#7f1d1d",
    width: 720,
    height: 8,
    hiddenPalette: true,
    locked: true,
    properties: { rail: "power" },
    pins: Array.from({ length: 41 }, (_, index) => ({
      id: `p${index}`,
      label: "V+",
      x: index * 18,
      y: 4,
      kind: "power"
    }))
  },
  railGround: {
    id: "railGround",
    label: "GND Rail",
    category: "Power",
    meta: "Breadboard ground bus",
    color: "#3f3f46",
    width: 720,
    height: 8,
    hiddenPalette: true,
    locked: true,
    properties: { rail: "ground" },
    pins: Array.from({ length: 41 }, (_, index) => ({
      id: `p${index}`,
      label: "GND",
      x: index * 18,
      y: 4,
      kind: "ground"
    }))
  },
  esp32: {
    id: "esp32",
    label: "ESP32 Module",
    category: "ESP32 / Advanced",
    meta: "Select model after placing",
    color: "#2a2a2a",
    width: 180,
    height: 330,
    pins: [
      ...Array.from({ length: 18 }, (_, index) => ({
        id: `left-${index}`,
        label: index === 0 ? "3V3" : index === 1 ? "GND" : `IO${index - 1}`,
        x: 0,
        y: 26 + index * 16,
        kind: index === 0 ? "power" : index === 1 ? "ground" : "gpio"
      })),
      ...Array.from({ length: 18 }, (_, index) => ({
        id: `right-${index}`,
        label: index === 0 ? "5V" : index === 1 ? "GND" : `IO${index + 17}`,
        x: 180,
        y: 26 + index * 16,
        kind: index === 0 ? "power" : index === 1 ? "ground" : "gpio"
      }))
    ]
  },
  resistor: {
    id: "resistor",
    label: "Resistor",
    category: "Basic Electronics",
    meta: "220 ohm default",
    color: "#b7791f",
    width: 90,
    height: 28,
    properties: { resistance: 220 },
    editable: [
      { key: "resistance", label: "Resistance", unit: "ohm", min: 1, max: 10000000, step: 10 }
    ],
    pins: [
      { id: "a", label: "A", x: 0, y: 14, kind: "passive" },
      { id: "b", label: "B", x: 90, y: 14, kind: "passive" }
    ]
  },
  led: {
    id: "led",
    label: "LED",
    category: "Outputs",
    meta: "Red, 2.0 V drop",
    color: "#dc2626",
    width: 70,
    height: 46,
    properties: { forwardVoltage: 2.0, maxCurrent: 0.02, color: "#ef4444" },
    editable: [
      { key: "forwardVoltage", label: "Forward voltage", unit: "V", min: 1.2, max: 4.0, step: 0.1 },
      { key: "maxCurrent", label: "Max current", unit: "A", min: 0.001, max: 0.1, step: 0.001 },
      { key: "color", label: "Color", type: "color" }
    ],
    pins: [
      { id: "anode", label: "+", x: 0, y: 23, kind: "anode" },
      { id: "cathode", label: "-", x: 70, y: 23, kind: "cathode" }
    ]
  },
  button: {
    id: "button",
    label: "Push Button",
    category: "Inputs",
    meta: "Momentary switch",
    color: "#525252",
    width: 74,
    height: 52,
    properties: { pressed: false },
    pins: [
      { id: "a", label: "A", x: 0, y: 26, kind: "switch" },
      { id: "b", label: "B", x: 74, y: 26, kind: "switch" }
    ]
  },
  diode: {
    id: "diode",
    label: "Diode",
    category: "Basic Electronics",
    meta: "0.7 V drop",
    color: "#525252",
    width: 80,
    height: 34,
    properties: { forwardVoltage: 0.7 },
    editable: [
      { key: "forwardVoltage", label: "Forward voltage", unit: "V", min: 0.1, max: 2.5, step: 0.1 }
    ],
    pins: [
      { id: "anode", label: "A", x: 0, y: 17, kind: "anode" },
      { id: "cathode", label: "K", x: 80, y: 17, kind: "cathode" }
    ]
  },
  capacitor: {
    id: "capacitor",
    label: "Capacitor",
    category: "Basic Electronics",
    meta: "10 uF default",
    color: "#525252",
    width: 76,
    height: 44,
    properties: { capacitance: 0.00001, voltageRating: 16, esr: 0.05 },
    editable: [
      { key: "capacitance", label: "Capacitance", unit: "F", min: 0.000000001, max: 1, step: 0.000001 },
      { key: "voltageRating", label: "Voltage rating", unit: "V", min: 1, max: 100, step: 1 },
      { key: "esr", label: "ESR", unit: "ohm", min: 0, max: 10, step: 0.01 }
    ],
    pins: [
      { id: "a", label: "+", x: 0, y: 22, kind: "passive" },
      { id: "b", label: "-", x: 76, y: 22, kind: "passive" }
    ]
  },
  battery: {
    id: "battery",
    label: "Battery",
    category: "Power",
    meta: "Li-ion 3.7 V",
    color: "#15803d",
    width: 82,
    height: 52,
    properties: { voltage: 3.7, capacityMah: 1200, storedMah: 1200 },
    editable: [
      { key: "voltage", label: "Voltage", unit: "V", min: 0, max: 24, step: 0.1 },
      { key: "capacityMah", label: "Capacity", unit: "mAh", min: 1, max: 50000, step: 100 },
      { key: "storedMah", label: "Stored", unit: "mAh", min: 0, max: 50000, step: 100 }
    ],
    pins: [
      { id: "plus", label: "+", x: 0, y: 26, kind: "power" },
      { id: "minus", label: "-", x: 82, y: 26, kind: "ground" }
    ]
  },
  charger: {
    id: "charger",
    label: "Battery Charger",
    category: "Power",
    meta: "USB Li-ion charger",
    color: "#525252",
    width: 104,
    height: 58,
    properties: { chargeCurrent: 0.5 },
    editable: [
      { key: "chargeCurrent", label: "Charge current", unit: "A", min: 0.05, max: 5, step: 0.05 }
    ],
    pins: [
      { id: "vbus", label: "VBUS", x: 0, y: 18, kind: "power" },
      { id: "bat", label: "BAT", x: 104, y: 18, kind: "power" },
      { id: "gnd", label: "GND", x: 52, y: 58, kind: "ground" }
    ]
  },
  buckBoost: {
    id: "buckBoost",
    label: "Buck/Boost Regulator",
    category: "Power",
    meta: "3.3 V output",
    color: "#525252",
    width: 126,
    height: 64,
    properties: { outputVoltage: 3.3, maxCurrent: 1.0 },
    editable: [
      { key: "outputVoltage", label: "Output voltage", unit: "V", min: 0.8, max: 24, step: 0.1 },
      { key: "maxCurrent", label: "Max current", unit: "A", min: 0.05, max: 10, step: 0.05 }
    ],
    pins: [
      { id: "vin", label: "VIN", x: 0, y: 20, kind: "power" },
      { id: "gnd", label: "GND", x: 63, y: 64, kind: "ground" },
      { id: "vout", label: "VOUT", x: 126, y: 20, kind: "power" },
      { id: "en", label: "EN", x: 0, y: 44, kind: "control" }
    ]
  },
  lcd: {
    id: "lcd",
    label: "320x240 ILI9341 LCD",
    category: "Displays",
    meta: "ILI9341 SPI",
    color: "#202020",
    width: 54,
    height: 76,
    properties: { controller: "ILI9341", width: 320, height: 240 },
    pins: [
      { id: "vcc", label: "VCC", x: 0, y: 8, kind: "power" },
      { id: "gnd", label: "GND", x: 0, y: 18, kind: "ground" },
      { id: "sck", label: "SCK", x: 0, y: 28, kind: "spi" },
      { id: "mosi", label: "MOSI", x: 0, y: 38, kind: "spi" },
      { id: "cs", label: "CS", x: 0, y: 48, kind: "spi" },
      { id: "dc", label: "DC", x: 0, y: 58, kind: "gpio" },
      { id: "rst", label: "RST", x: 0, y: 68, kind: "gpio" }
    ]
  },
  ...extraComponentTypes
};

export const defaultComponents = [
  { type: "railPower", x: 66, y: 72 },
  { type: "railGround", x: 66, y: 92 },
  { type: "esp32", x: 96, y: 96 },
  { type: "resistor", x: 338, y: 154 },
  { type: "led", x: 486, y: 145 },
  { type: "battery", x: 636, y: 132 },
  { type: "lcd", x: 344, y: 248 }
];

export function createComponent(type, x, y, id) {
  const definition = componentTypes[type];
  return {
    id,
    type,
    x,
    y,
    rotation: 0,
    properties: { ...(definition.properties || {}) },
    state: {}
  };
}

export function pinsForComponent(component) {
  return component.properties?.pins || componentTypes[component.type].pins;
}
