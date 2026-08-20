const baseGpio = {
  esp32: [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39],
  esp32s2: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 26, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46],
  esp32s3: Array.from({ length: 45 }, (_, index) => index),
  esp32c2: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 18, 19, 20],
  esp32c3: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 18, 19, 20, 21],
  esp32c5: Array.from({ length: 29 }, (_, index) => index),
  esp32c6: Array.from({ length: 30 }, (_, index) => index),
  esp32c61: Array.from({ length: 30 }, (_, index) => index),
  esp32h2: Array.from({ length: 19 }, (_, index) => index),
  esp32p4: Array.from({ length: 55 }, (_, index) => index)
};

const familyProfiles = {
  esp32: {
    chip: "ESP32",
    cpu: "Xtensa LX6 dual-core",
    radio: "Wi-Fi + BT Classic + BLE",
    usb: "UART/JTAG bridge",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32,
    adcPins: [32, 33, 34, 35, 36, 39]
  },
  esp32s2: {
    chip: "ESP32-S2",
    cpu: "Xtensa LX7 single-core",
    radio: "2.4 GHz Wi-Fi",
    usb: "Native USB OTG",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32s2,
    adcPins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  esp32s3: {
    chip: "ESP32-S3",
    cpu: "Xtensa LX7 dual-core",
    radio: "Wi-Fi + BLE 5",
    usb: "Native USB OTG/JTAG",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32s3,
    adcPins: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  },
  esp32c2: {
    chip: "ESP32-C2",
    cpu: "RISC-V single-core",
    radio: "Wi-Fi + BLE 5",
    usb: "UART/JTAG bridge",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32c2,
    adcPins: [0, 1, 2, 3, 4]
  },
  esp32c3: {
    chip: "ESP32-C3",
    cpu: "RISC-V single-core",
    radio: "Wi-Fi + BLE 5",
    usb: "USB Serial/JTAG on some modules",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32c3,
    adcPins: [0, 1, 2, 3, 4]
  },
  esp32c5: {
    chip: "ESP32-C5",
    cpu: "RISC-V single-core",
    radio: "2.4/5 GHz Wi-Fi 6 + BLE 5 + 802.15.4",
    usb: "USB Serial/JTAG",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32c5,
    adcPins: [0, 1, 2, 3, 4, 5]
  },
  esp32c6: {
    chip: "ESP32-C6",
    cpu: "RISC-V single-core",
    radio: "Wi-Fi 6 + BLE 5 + 802.15.4",
    usb: "USB Serial/JTAG",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32c6,
    adcPins: [0, 1, 2, 3, 4, 5, 6]
  },
  esp32c61: {
    chip: "ESP32-C61",
    cpu: "RISC-V single-core",
    radio: "Wi-Fi 6 + BLE 5",
    usb: "USB Serial/JTAG",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32c61,
    adcPins: [0, 1, 2, 3, 4, 5, 6]
  },
  esp32h2: {
    chip: "ESP32-H2",
    cpu: "RISC-V single-core",
    radio: "BLE 5 + 802.15.4",
    usb: "USB Serial/JTAG",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32h2,
    adcPins: [0, 1, 2, 3, 4]
  },
  esp32p4: {
    chip: "ESP32-P4",
    cpu: "RISC-V dual-core",
    radio: "No integrated radio",
    usb: "USB OTG + Serial/JTAG",
    logicVoltage: 3.3,
    gpioPins: baseGpio.esp32p4,
    adcPins: [0, 1, 2, 3, 4, 5]
  }
};

const moduleRows = [
  ["esp32-wroom-32", "ESP32-WROOM-32", "esp32", "4 MB", "N/A", "PCB antenna"],
  ["esp32-wroom-32d", "ESP32-WROOM-32D", "esp32", "4 MB", "N/A", "PCB antenna"],
  ["esp32-wroom-32u", "ESP32-WROOM-32U", "esp32", "4 MB", "N/A", "IPEX antenna"],
  ["esp32-wroom-32e", "ESP32-WROOM-32E", "esp32", "4/8/16 MB", "N/A", "PCB antenna"],
  ["esp32-wroom-32ue", "ESP32-WROOM-32UE", "esp32", "4/8/16 MB", "N/A", "IPEX antenna"],
  ["esp32-wroom-32se", "ESP32-WROOM-32SE", "esp32", "4 MB", "N/A", "PCB antenna"],
  ["esp32-wrover-b", "ESP32-WROVER-B", "esp32", "4/8/16 MB", "8 MB", "PCB antenna"],
  ["esp32-wrover-ib", "ESP32-WROVER-IB", "esp32", "4/8/16 MB", "8 MB", "IPEX antenna"],
  ["esp32-wrover-e", "ESP32-WROVER-E", "esp32", "4/8/16 MB", "8 MB", "PCB antenna"],
  ["esp32-wrover-ie", "ESP32-WROVER-IE", "esp32", "4/8/16 MB", "8 MB", "IPEX antenna"],
  ["esp32-mini-1", "ESP32-MINI-1", "esp32", "4 MB", "N/A", "PCB antenna"],
  ["esp32-mini-1u", "ESP32-MINI-1U", "esp32", "4 MB", "N/A", "IPEX antenna"],
  ["esp32-pico-mini-02", "ESP32-PICO-MINI-02", "esp32", "8 MB", "2 MB", "PCB antenna"],
  ["esp32-pico-mini-02u", "ESP32-PICO-MINI-02U", "esp32", "8 MB", "2 MB", "IPEX antenna"],
  ["esp32-solo-1", "ESP32-SOLO-1", "esp32", "4 MB", "N/A", "PCB antenna"],

  ["esp32-s2-wroom", "ESP32-S2-WROOM", "esp32s2", "4 MB", "N/A", "PCB antenna"],
  ["esp32-s2-wroom-i", "ESP32-S2-WROOM-I", "esp32s2", "4 MB", "N/A", "IPEX antenna"],
  ["esp32s2-wroom-n16n8", "ESP32-S2-WROOM-N16N8", "esp32s2", "16 MB", "8 MB", "PCB antenna"],
  ["esp32-s2-mini-1", "ESP32-S2-MINI-1", "esp32s2", "4 MB", "N/A", "PCB antenna"],
  ["esp32-s2-mini-1u", "ESP32-S2-MINI-1U", "esp32s2", "4 MB", "N/A", "IPEX antenna"],
  ["esp32-s2-mini-2", "ESP32-S2-MINI-2", "esp32s2", "4 MB", "N/A", "PCB antenna"],
  ["esp32-s2-mini-2u", "ESP32-S2-MINI-2U", "esp32s2", "4 MB", "N/A", "IPEX antenna"],

  ["esp32-s3-wroom-1", "ESP32-S3-WROOM-1", "esp32s3", "8/16 MB", "N/A", "PCB antenna"],
  ["esp32-s3-wroom-1u", "ESP32-S3-WROOM-1U", "esp32s3", "8/16 MB", "N/A", "IPEX antenna"],
  ["esp32-s3-wroom-2", "ESP32-S3-WROOM-2", "esp32s3", "16/32 MB", "8 MB", "PCB antenna"],
  ["esp32-s3-wroom-2u", "ESP32-S3-WROOM-2U", "esp32s3", "16/32 MB", "8 MB", "IPEX antenna"],
  ["esp32-s3-mini-1", "ESP32-S3-MINI-1", "esp32s3", "4/8 MB", "N/A", "PCB antenna"],
  ["esp32-s3-mini-1u", "ESP32-S3-MINI-1U", "esp32s3", "4/8 MB", "N/A", "IPEX antenna"],

  ["esp32-c2-mini-1", "ESP32-C2-MINI-1", "esp32c2", "2/4 MB", "N/A", "PCB antenna"],
  ["esp32-c2-mini-1u", "ESP32-C2-MINI-1U", "esp32c2", "2/4 MB", "N/A", "IPEX antenna"],

  ["esp32-c3-mini-1", "ESP32-C3-MINI-1", "esp32c3", "4 MB", "N/A", "PCB antenna"],
  ["esp32-c3-mini-1u", "ESP32-C3-MINI-1U", "esp32c3", "4 MB", "N/A", "IPEX antenna"],
  ["esp32-c3-wroom-02", "ESP32-C3-WROOM-02", "esp32c3", "4 MB", "N/A", "PCB antenna"],
  ["esp32-c3-wroom-02u", "ESP32-C3-WROOM-02U", "esp32c3", "4 MB", "N/A", "IPEX antenna"],

  ["esp32-c5-wroom-1", "ESP32-C5-WROOM-1", "esp32c5", "4/8 MB", "N/A", "PCB antenna"],
  ["esp32-c5-wroom-1u", "ESP32-C5-WROOM-1U", "esp32c5", "4/8 MB", "N/A", "IPEX antenna"],

  ["esp32-c6-mini-1", "ESP32-C6-MINI-1", "esp32c6", "4 MB", "N/A", "PCB antenna"],
  ["esp32-c6-mini-1u", "ESP32-C6-MINI-1U", "esp32c6", "4 MB", "N/A", "IPEX antenna"],
  ["esp32-c6-wroom-1", "ESP32-C6-WROOM-1", "esp32c6", "4/8 MB", "N/A", "PCB antenna"],
  ["esp32-c6-wroom-1u", "ESP32-C6-WROOM-1U", "esp32c6", "4/8 MB", "N/A", "IPEX antenna"],

  ["esp32-c61-mini-1", "ESP32-C61-MINI-1", "esp32c61", "4/8 MB", "N/A", "PCB antenna"],
  ["esp32-c61-mini-1u", "ESP32-C61-MINI-1U", "esp32c61", "4/8 MB", "N/A", "IPEX antenna"],

  ["esp32-h2-mini-1", "ESP32-H2-MINI-1", "esp32h2", "2/4 MB", "N/A", "PCB antenna"],
  ["esp32-h2-mini-1u", "ESP32-H2-MINI-1U", "esp32h2", "2/4 MB", "N/A", "IPEX antenna"],
  ["esp32-h2-wroom-02", "ESP32-H2-WROOM-02", "esp32h2", "2/4 MB", "N/A", "PCB antenna"],
  ["esp32-h2-wroom-02u", "ESP32-H2-WROOM-02U", "esp32h2", "2/4 MB", "N/A", "IPEX antenna"],
  ["esp32-h2-wroom-02c", "ESP32-H2-WROOM-02C", "esp32h2", "2/4 MB", "N/A", "PCB antenna"],

  ["esp32-p4-function-ev-board", "ESP32-P4 Function EV Module", "esp32p4", "16 MB", "32 MB", "External radio optional"]
];

export const esp32Modules = moduleRows.map(([id, name, family, flash, psram, antenna]) => ({
  id,
  name,
  family,
  flash,
  psram,
  antenna,
  ...familyProfiles[family]
}));

export const esp32s2WroomN16N8 = esp32Modules.find((module) => module.id === "esp32s2-wroom-n16n8");
export const esp32s3Wroom1 = esp32Modules.find((module) => module.id === "esp32-s3-wroom-1");

export function getModuleById(id) {
  return esp32Modules.find((module) => module.id === id) || esp32s3Wroom1;
}

export function moduleFactRows(module) {
  return [
    ["Chip", module.chip],
    ["CPU", module.cpu],
    ["Flash", module.flash],
    ["PSRAM", module.psram],
    ["Radio", module.radio]
  ];
}
