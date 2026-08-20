export const defaultCSource = `#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "driver/spi_master.h"
#include "esp_lcd_panel_io.h"
#include "esp_lcd_panel_ops.h"
#include "esp_lcd_panel_vendor.h"
#include "esp_log.h"

#define LED_GPIO GPIO_NUM_15
#define LCD_HOST SPI2_HOST
#define LCD_PIXEL_CLOCK_HZ (20 * 1000 * 1000)
#define LCD_H_RES 320
#define LCD_V_RES 240
#define PIN_NUM_MOSI GPIO_NUM_13
#define PIN_NUM_CLK GPIO_NUM_12
#define PIN_NUM_CS GPIO_NUM_10
#define PIN_NUM_DC GPIO_NUM_9
#define PIN_NUM_RST GPIO_NUM_8

static const char *TAG = "app";

void app_main(void) {
    gpio_set_direction(LED_GPIO, GPIO_MODE_OUTPUT);

    spi_bus_config_t buscfg = {
        .sclk_io_num = PIN_NUM_CLK,
        .mosi_io_num = PIN_NUM_MOSI,
        .miso_io_num = -1,
        .quadwp_io_num = -1,
        .quadhd_io_num = -1,
        .max_transfer_sz = LCD_H_RES * 40 * sizeof(uint16_t),
    };
    ESP_ERROR_CHECK(spi_bus_initialize(LCD_HOST, &buscfg, SPI_DMA_CH_AUTO));

    esp_lcd_panel_io_handle_t io_handle = NULL;
    esp_lcd_panel_io_spi_config_t io_config = {
        .dc_gpio_num = PIN_NUM_DC,
        .cs_gpio_num = PIN_NUM_CS,
        .pclk_hz = LCD_PIXEL_CLOCK_HZ,
        .lcd_cmd_bits = 8,
        .lcd_param_bits = 8,
        .spi_mode = 0,
        .trans_queue_depth = 10,
    };
    ESP_ERROR_CHECK(esp_lcd_new_panel_io_spi((esp_lcd_spi_bus_handle_t)LCD_HOST, &io_config, &io_handle));

    esp_lcd_panel_handle_t panel_handle = NULL;
    esp_lcd_panel_dev_config_t panel_config = {
        .reset_gpio_num = PIN_NUM_RST,
        .rgb_ele_order = LCD_RGB_ELEMENT_ORDER_BGR,
        .bits_per_pixel = 16,
    };
    ESP_ERROR_CHECK(esp_lcd_new_panel_ili9341(io_handle, &panel_config, &panel_handle));
    ESP_ERROR_CHECK(esp_lcd_panel_reset(panel_handle));
    ESP_ERROR_CHECK(esp_lcd_panel_init(panel_handle));
    ESP_ERROR_CHECK(esp_lcd_panel_disp_on_off(panel_handle, true));

    uint16_t hello_world_bitmap[LCD_H_RES];
    for (int i = 0; i < LCD_H_RES; i++) {
        hello_world_bitmap[i] = 0x07E0;
    }
    ESP_ERROR_CHECK(esp_lcd_panel_draw_bitmap(panel_handle, 0, 100, LCD_H_RES, 120, hello_world_bitmap));
    ESP_LOGI(TAG, "Hello World");

    while (1) {
        gpio_set_level(LED_GPIO, 1);
        vTaskDelay(pdMS_TO_TICKS(500));
        gpio_set_level(LED_GPIO, 0);
        vTaskDelay(pdMS_TO_TICKS(500));
    }
}`;

export function compileCSource(source) {
  const diagnostics = [];
  const commands = [];
  const defines = parseDefines(source);
  if (!/app_main\s*\(\s*void\s*\)/.test(source)) {
    diagnostics.push("Missing app_main(void).");
  }
  const withoutComments = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
  const lines = withoutComments.split(/\n|;/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    parseLine(line, commands, diagnostics, defines);
  }
  if (!commands.length) diagnostics.push("No supported simulator calls found.");
  return {
    ok: diagnostics.length === 0,
    diagnostics,
    program: { commands }
  };
}

function parseLine(line, commands, diagnostics, defines) {
  const gpioSet = line.match(/gpio_set_level\s*\(\s*([A-Za-z_][A-Za-z0-9_]*|GPIO_NUM_\d+|\d+)\s*,\s*(.+)\s*\)$/);
  if (gpioSet) {
    const pin = normalizePin(gpioSet[1], defines);
    if (pin) commands.push({ op: "gpio_set_level", pin, expr: gpioSet[2] });
    else diagnostics.push(`Unsupported GPIO pin expression: ${gpioSet[1]}.`);
    return;
  }
  const drawBitmap = line.match(/esp_lcd_panel_draw_bitmap\s*\(\s*[^,]+\s*,\s*(.+?)\s*,\s*(.+?)\s*,\s*(.+?)\s*,\s*(.+?)\s*,\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)/);
  if (drawBitmap) {
    commands.push({
      op: "esp_lcd_panel_draw_bitmap",
      x0: substituteDefines(drawBitmap[1], defines),
      y0: substituteDefines(drawBitmap[2], defines),
      x1: substituteDefines(drawBitmap[3], defines),
      y1: substituteDefines(drawBitmap[4], defines),
      buffer: drawBitmap[5]
    });
    return;
  }
  const log = line.match(/ESP_LOG[IWED]\s*\(\s*[^,]+,\s*"([^"]+)"/);
  if (log) {
    commands.push({ op: "log_once", text: log[1] });
    return;
  }
  const taskDelay = line.match(/vTaskDelay\s*\(\s*(?:pdMS_TO_TICKS\s*\(\s*)?(.+?)\s*\)?\s*\)$/);
  if (taskDelay) {
    commands.push({ op: "delay", expr: taskDelay[1] });
    return;
  }
  if (
    /^(#include|#define|static\s+const|void app_main|while|for|if|else|\{|\}|gpio_set_direction|pdMS_TO_TICKS|ESP_ERROR_CHECK|spi_bus_config_t|esp_lcd_|uint16_t|\.[A-Za-z_])/ .test(line)
  ) {
    return;
  }
  // Full ESP-IDF projects contain many APIs outside the browser simulator subset.
  // Keep those lines loadable and execute the calls this milestone understands.
}

function parseDefines(source) {
  const defines = new Map();
  for (const match of source.matchAll(/^\s*#define\s+([A-Za-z_][A-Za-z0-9_]*)\s+(GPIO_NUM_)?(\d+)\b/gm)) {
    defines.set(match[1], match[3]);
  }
  return defines;
}

function normalizePin(pin, defines) {
  if (/^\d+$/.test(pin)) return `IO${pin}`;
  const gpioNumber = pin.match(/^GPIO_NUM_(\d+)$/)?.[1];
  if (gpioNumber) return `IO${gpioNumber}`;
  const defined = defines.get(pin);
  return defined ? `IO${defined}` : null;
}

function substituteDefines(expr, defines) {
  return String(expr).replace(/\b[A-Za-z_][A-Za-z0-9_]*\b/g, (name) => defines.get(name) ?? name);
}

export function resetCompiledC(program) {
  if (!program) return;
  program.pc = 0;
  program.waitMs = 0;
}

export function runCompiledC(program, bus, dtMs, elapsedMs) {
  if (!program.commands.length) return;
  program.pc ??= 0;
  program.waitMs ??= 0;
  program.waitMs = Math.max(0, program.waitMs - dtMs);
  let guard = 0;
  while (program.waitMs <= 0 && guard < 200) {
    const command = program.commands[program.pc % program.commands.length];
    program.pc = (program.pc + 1) % program.commands.length;
    guard += 1;
    if (command.op === "gpio_set_level") {
      bus.gpioWrite(command.pin, Boolean(evaluateExpression(command.expr, bus, elapsedMs)));
    }
    if (command.op === "esp_lcd_panel_draw_bitmap") {
      bus.espLcdPanelDrawBitmap?.({
        x0: Number(evaluateExpression(command.x0, bus, elapsedMs)) || 0,
        y0: Number(evaluateExpression(command.y0, bus, elapsedMs)) || 0,
        x1: Number(evaluateExpression(command.x1, bus, elapsedMs)) || 0,
        y1: Number(evaluateExpression(command.y1, bus, elapsedMs)) || 0,
        buffer: command.buffer
      });
    }
    if (command.op === "log_once") bus.logOnce(`c-log-${command.text}`, command.text);
    if (command.op === "delay") {
      program.waitMs += Math.max(0, Number(evaluateExpression(command.expr, bus, elapsedMs)) || 0);
    }
  }
}

function evaluateExpression(expr, bus, elapsedMs) {
  const source = foldIntegerDivision(expr
    .replace(/\bmillis\s*\(\s*\)/g, String(Math.floor(elapsedMs)))
    .replace(/\badc1_get_raw\s*\([^)]*\)/g, String(Math.round((bus.readAnalogVoltage() / 3.3) * 4095)))
    .replace(/\bgpio_get_level\s*\(\s*(GPIO_NUM_)?(\d+)\s*\)/g, (_, __, pin) => bus.gpioRead(`IO${pin}`) ? "1" : "0")
    .replace(/\btrue\b/g, "1")
    .replace(/\bfalse\b/g, "0"));
  if (!/^[\d\s()+\-*/%.<>=!&|?:]+$/.test(source)) return Number(source) || 0;
  try {
    return Function(`"use strict"; return Number(${source});`)();
  } catch {
    return 0;
  }
}

function foldIntegerDivision(source) {
  let next = source;
  let previous;
  do {
    previous = next;
    next = next.replace(/(?<![\d.])(-?\d+)\s*\/\s*(-?\d+)(?![\d.])/g, (_, left, right) => {
      const denominator = Number(right);
      if (!denominator) return "0";
      return String(Math.trunc(Number(left) / denominator));
    });
  } while (next !== previous);
  return next;
}
