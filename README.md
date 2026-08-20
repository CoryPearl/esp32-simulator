# ESP32 Simulator

![Demo](demo.png)
![Demo](demo2.png)
[https://esp32simulator.vercel.app/](https://esp32simulator.vercel.app/)

A browser-only ESP32 simulator with a dark breadboard workspace, component
library, C/ESP-IDF-style code editor, storage model, LCD preview, and early
firmware/emulator layers. It is a static web app: no Python backend, no server
API, and no install step for normal use.

## Run

Open `index.html` directly, or serve the folder with any static file server:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000/index.html`.

## Features

- Drag, snap, rotate, rename, and delete parts on a resizable breadboard.
- Pan and zoom the board; wires stay editable with draggable endpoints, bend
  points, colors, delete keys, and Escape-to-cancel drawing.
- Component palette with search and category sections for basic parts, inputs,
  outputs, displays, sensors, power parts, communication modules, and debug
  tools.
- ESP32 module picker with profiles across ESP32, S2, S3, C, H, and P families;
  one ESP32 module is allowed on the board at a time.
- Editable values for parts such as resistors, capacitors, LEDs, batteries,
  supplies, switches, potentiometers, and displays.
- Basic electrical simulation for rails, batteries, GPIO, LEDs, switches,
  potentiometers, buttons, displays, measurements, warnings, and battery drain.
- VS Code-like editor for multiple `.c`/`.h` project files with syntax
  highlighting, autocomplete, undo/redo, auto-formatting, ZIP import, and ZIP
  download.
- Project save/load in local storage, plus JSON breadboard export/load.
- Storage panel with flash/storage limits and a file-explorer-style upload view.
- Default project uses an ESP32-S3-WROOM-1, a powered blinky circuit, and
  ESP-IDF-style code that blinks GPIO15 and draws `Hello World` on the LCD via
  `esp_lcd_panel_draw_bitmap(...)`.

## Firmware Status

The app runs fully in the browser. Current source execution supports a focused
ESP-IDF-style subset for GPIO, delays, logs, ADC reads, and LCD bitmap preview
calls. ELF/BIN loading, a peripheral bus, and CPU-emulator boundaries are
scaffolded, but full ESP-IDF compilation and instruction-accurate ESP32 CPU
emulation are still roadmap work.

Planned emulator layers:

- WebAssembly ESP-IDF build worker for real C/C++ compilation.
- CMake, `sdkconfig`, partition, and component parsing.
- ELF/flash image loading into full memory maps.
- Xtensa and RISC-V CPU cores for ESP32 families.
- Peripheral register models and ESP-IDF API coverage expanded layer by layer.
