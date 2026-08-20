const completions = [
  { label: "app_main", insert: "void app_main(void) {\n    \n}", detail: "entry" },
  { label: "gpio_set_direction", insert: "gpio_set_direction(GPIO_NUM_15, GPIO_MODE_OUTPUT);", detail: "gpio" },
  { label: "gpio_set_level", insert: "gpio_set_level(GPIO_NUM_15, 1);", detail: "gpio" },
  { label: "gpio_get_level", insert: "gpio_get_level(GPIO_NUM_0)", detail: "gpio" },
  { label: "vTaskDelay", insert: "vTaskDelay(pdMS_TO_TICKS(100));", detail: "rtos" },
  { label: "pdMS_TO_TICKS", insert: "pdMS_TO_TICKS(100)", detail: "rtos" },
  { label: "adc1_get_raw", insert: "adc1_get_raw(ADC1_CHANNEL_0)", detail: "adc" },
  { label: "esp_lcd_new_panel_io_spi", insert: "esp_lcd_new_panel_io_spi((esp_lcd_spi_bus_handle_t)LCD_HOST, &io_config, &io_handle);", detail: "lcd" },
  { label: "esp_lcd_new_panel_ili9341", insert: "esp_lcd_new_panel_ili9341(io_handle, &panel_config, &panel_handle);", detail: "lcd" },
  { label: "esp_lcd_panel_draw_bitmap", insert: "esp_lcd_panel_draw_bitmap(panel_handle, 0, 0, LCD_H_RES, LCD_V_RES, buffer);", detail: "lcd" },
  { label: "ESP_LOGI", insert: "ESP_LOGI(\"app\", \"message\");", detail: "log" },
  { label: "GPIO_NUM_0", insert: "GPIO_NUM_0", detail: "pin" },
  { label: "GPIO_NUM_15", insert: "GPIO_NUM_15", detail: "pin" },
  { label: "GPIO_MODE_OUTPUT", insert: "GPIO_MODE_OUTPUT", detail: "mode" },
  { label: "GPIO_MODE_INPUT", insert: "GPIO_MODE_INPUT", detail: "mode" },
  { label: "while", insert: "while (1) {\n    \n}", detail: "loop" },
  { label: "if", insert: "if () {\n    \n}", detail: "branch" },
  { label: "#include", insert: "#include \"driver/gpio.h\"", detail: "preproc" }
];

export class CodeEditor {
  constructor({ textarea, highlightLayer, lineNumbers, autocomplete, cursorStatus, editorStatus, onChange = () => {} }) {
    this.textarea = textarea;
    this.highlightLayer = highlightLayer;
    this.lineNumbers = lineNumbers;
    this.autocomplete = autocomplete;
    this.cursorStatus = cursorStatus;
    this.editorStatus = editorStatus;
    this.onChange = onChange;
    this.fileName = "main/main.c";
    this.language = languageFromFilename(this.fileName);
    this.activeCompletion = 0;
    this.matches = [];
    this.undoStack = [];
    this.redoStack = [];
    this.beforeInputSnapshot = null;
    this.bind();
  }

  setValue(value) {
    this.textarea.value = value;
    this.render();
  }

  setFileName(fileName) {
    this.fileName = fileName || "main/main.c";
    this.language = languageFromFilename(this.fileName);
    this.render();
  }

  clearHistory() {
    this.undoStack = [];
    this.redoStack = [];
    this.beforeInputSnapshot = null;
  }

  setFormattedValue(value) {
    this.setValue(formatCSource(value));
  }

  getValue() {
    return this.textarea.value;
  }

  focus() {
    this.textarea.focus();
  }

  undo() {
    const entry = this.undoStack.pop();
    if (!entry) return false;
    this.redoStack.push(this.snapshot());
    this.restoreSnapshot(entry);
    this.editorStatus.textContent = "Undo";
    this.onChange(this.textarea.value);
    return true;
  }

  redo() {
    const entry = this.redoStack.pop();
    if (!entry) return false;
    this.undoStack.push(this.snapshot());
    this.restoreSnapshot(entry);
    this.editorStatus.textContent = "Redo";
    this.onChange(this.textarea.value);
    return true;
  }

  format({ announce = false } = {}) {
    if (this.language !== "c") return this.textarea.value;
    const cursor = this.cursorLocation();
    const formatted = formatCSource(this.textarea.value);
    if (formatted === this.textarea.value) return this.textarea.value;
    this.recordUndo();
    this.textarea.value = formatted;
    this.restoreCursor(cursor);
    this.render();
    if (announce) this.editorStatus.textContent = "Autoformatted";
    this.onChange(this.textarea.value);
    return formatted;
  }

  bind() {
    this.textarea.addEventListener("beforeinput", () => {
      this.beforeInputSnapshot = this.snapshot();
    });
    this.textarea.addEventListener("input", () => {
      if (this.beforeInputSnapshot && this.beforeInputSnapshot.value !== this.textarea.value) {
        this.pushUndo(this.beforeInputSnapshot);
      }
      this.beforeInputSnapshot = null;
      this.render();
      this.updateAutocomplete();
      this.onChange(this.textarea.value);
    });
    this.textarea.addEventListener("paste", () => {
      window.setTimeout(() => this.format({ announce: true }), 0);
    });
    this.textarea.addEventListener("blur", () => this.format());
    this.textarea.addEventListener("keydown", (event) => this.onKeyDown(event));
    this.textarea.addEventListener("keyup", () => this.updateCursor());
    this.textarea.addEventListener("click", () => {
      this.updateCursor();
      this.hideAutocomplete();
    });
    this.textarea.addEventListener("scroll", () => this.syncScroll());
  }

  onKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }

    if (this.matches.length && ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(event.key)) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        this.activeCompletion = Math.min(this.matches.length - 1, this.activeCompletion + 1);
        this.renderAutocomplete();
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        this.activeCompletion = Math.max(0, this.activeCompletion - 1);
        this.renderAutocomplete();
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        this.acceptCompletion(this.matches[this.activeCompletion]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        this.hideAutocomplete();
        return;
      }
    }

    if ((event.ctrlKey || event.metaKey) && event.key === " ") {
      event.preventDefault();
      this.updateAutocomplete(true);
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      this.insertText("    ");
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      this.insertText(`\n${this.currentIndent()}${this.previousChar() === "{" ? "    " : ""}`);
      return;
    }

    const pairs = { "(": ")", "[": "]", "{": "}", "\"": "\"", "'": "'" };
    if (pairs[event.key]) {
      event.preventDefault();
      const start = this.textarea.selectionStart;
      const end = this.textarea.selectionEnd;
      const selected = this.textarea.value.slice(start, end);
      this.replaceRange(`${event.key}${selected}${pairs[event.key]}`, start, end, start + 1 + selected.length);
    }
  }

  render() {
    this.highlightLayer.innerHTML = `${highlightSource(this.textarea.value, this.language)}\n`;
    this.lineNumbers.innerHTML = Array.from(
      { length: this.textarea.value.split("\n").length },
      (_, index) => `<div>${index + 1}</div>`
    ).join("");
    this.syncScroll();
    this.updateCursor();
  }

  syncScroll() {
    this.highlightLayer.scrollTop = this.textarea.scrollTop;
    this.highlightLayer.scrollLeft = this.textarea.scrollLeft;
    this.lineNumbers.scrollTop = this.textarea.scrollTop;
  }

  updateCursor() {
    const cursor = this.cursorLocation();
    this.cursorStatus.textContent = `Ln ${cursor.line + 1}, Col ${cursor.column + 1}`;
  }

  updateAutocomplete(force = false) {
    const prefix = this.currentToken();
    if (!force && prefix.length < 2) {
      this.hideAutocomplete();
      return;
    }
    this.matches = completions.filter((item) => item.label.toLowerCase().startsWith(prefix.toLowerCase())).slice(0, 8);
    this.activeCompletion = 0;
    if (!this.matches.length) {
      this.hideAutocomplete();
      return;
    }
    this.renderAutocomplete();
  }

  renderAutocomplete() {
    this.autocomplete.replaceChildren();
    for (const [index, item] of this.matches.entries()) {
      const option = document.createElement("button");
      option.type = "button";
      option.className = index === this.activeCompletion ? "active" : "";
      option.innerHTML = `<span>${escapeHtml(item.label)}</span><small>${escapeHtml(item.detail)}</small>`;
      option.addEventListener("mousedown", (event) => {
        event.preventDefault();
        this.acceptCompletion(item);
      });
      this.autocomplete.append(option);
    }
    const caret = this.estimateCaretPosition();
    this.autocomplete.style.left = `${Math.min(caret.x, this.textarea.clientWidth - 260) + 48}px`;
    this.autocomplete.style.top = `${Math.min(caret.y + 28, this.textarea.clientHeight - 230) + 38}px`;
    this.autocomplete.classList.remove("hidden");
  }

  hideAutocomplete() {
    this.matches = [];
    this.autocomplete.classList.add("hidden");
  }

  acceptCompletion(item) {
    const token = this.currentToken();
    const end = this.textarea.selectionStart;
    const start = end - token.length;
    this.replaceRange(item.insert, start, end, start + item.insert.length);
    this.hideAutocomplete();
    this.editorStatus.textContent = `Inserted ${item.label}`;
  }

  insertText(text) {
    this.replaceRange(text, this.textarea.selectionStart, this.textarea.selectionEnd, this.textarea.selectionStart + text.length);
  }

  replaceRange(text, start, end, cursor) {
    this.recordUndo();
    this.textarea.value = `${this.textarea.value.slice(0, start)}${text}${this.textarea.value.slice(end)}`;
    this.textarea.selectionStart = cursor;
    this.textarea.selectionEnd = cursor;
    this.render();
    this.onChange(this.textarea.value);
  }

  currentToken() {
    const before = this.textarea.value.slice(0, this.textarea.selectionStart);
    return before.match(/[A-Za-z_#][A-Za-z0-9_#]*$/)?.[0] || "";
  }

  currentIndent() {
    const before = this.textarea.value.slice(0, this.textarea.selectionStart);
    return before.split("\n").at(-1).match(/^\s*/)[0];
  }

  previousChar() {
    return this.textarea.value[this.textarea.selectionStart - 1];
  }

  estimateCaretPosition() {
    const before = this.textarea.value.slice(0, this.textarea.selectionStart);
    const lines = before.split("\n");
    return {
      x: Math.max(0, lines.at(-1).length * 7.2 - this.textarea.scrollLeft),
      y: Math.max(0, (lines.length - 1) * 18.6 - this.textarea.scrollTop)
    };
  }

  cursorLocation() {
    const before = this.textarea.value.slice(0, this.textarea.selectionStart);
    const lines = before.split("\n");
    return { line: lines.length - 1, column: lines.at(-1).length };
  }

  restoreCursor({ line, column }) {
    const lines = this.textarea.value.split("\n");
    const clampedLine = Math.min(line, lines.length - 1);
    const clampedColumn = Math.min(column, lines[clampedLine].length);
    const index = lines.slice(0, clampedLine).reduce((sum, item) => sum + item.length + 1, 0) + clampedColumn;
    this.textarea.selectionStart = index;
    this.textarea.selectionEnd = index;
  }

  recordUndo() {
    this.pushUndo(this.snapshot());
  }

  pushUndo(snapshot) {
    if (!snapshot || this.undoStack.at(-1)?.value === snapshot.value) return;
    this.undoStack.push(snapshot);
    this.redoStack = [];
    if (this.undoStack.length > 100) this.undoStack.shift();
  }

  snapshot() {
    return {
      value: this.textarea.value,
      start: this.textarea.selectionStart,
      end: this.textarea.selectionEnd
    };
  }

  restoreSnapshot(snapshot) {
    this.textarea.value = snapshot.value;
    this.textarea.selectionStart = Math.min(snapshot.start, snapshot.value.length);
    this.textarea.selectionEnd = Math.min(snapshot.end, snapshot.value.length);
    this.render();
    this.textarea.focus();
  }
}

function formatCSource(source) {
  const lines = source.split("\n");
  let depth = 0;
  return lines.map((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("}")) depth = Math.max(0, depth - 1);
    const next = trimmed ? `${"    ".repeat(depth)}${trimmed}` : "";
    if (trimmed.endsWith("{")) depth += 1;
    return next;
  }).join("\n");
}

function languageFromFilename(fileName) {
  const name = String(fileName || "").split("/").at(-1);
  if (/\.(c|h|cpp|hpp)$/i.test(name)) return "c";
  if (name === "CMakeLists.txt" || /\.cmake$/i.test(name)) return "cmake";
  if (name === "sdkconfig" || /^sdkconfig\./i.test(name)) return "sdkconfig";
  if (/\.json$/i.test(name)) return "json";
  return "text";
}

function highlightSource(source, language) {
  if (language === "c") return highlightC(source);
  if (language === "cmake") return highlightCMake(source);
  if (language === "sdkconfig") return highlightSdkconfig(source);
  if (language === "json") return highlightJson(source);
  return highlightText(source);
}

function highlightC(source) {
  const lines = source.split("\n");
  return lines.map((line) => {
    const tokenPattern = /\/\/.*|\/\*.*?\*\/|#\s*[A-Za-z_][A-Za-z0-9_]*|"(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?(?:[uUlLfF]+)?\b|\b(?:alignas|alignof|auto|bool|char|char8_t|char16_t|char32_t|const|constexpr|double|enum|extern|float|int|int8_t|int16_t|int32_t|int64_t|long|short|signed|size_t|ssize_t|static|struct|typedef|uint8_t|uint16_t|uint32_t|uint64_t|union|unsigned|void|volatile)\b|\b(?:break|case|continue|default|do|else|for|goto|if|return|sizeof|switch|while|true|false|nullptr|NULL)\b|\b[A-Z_][A-Z0-9_]{2,}\b|\b[A-Za-z_][A-Za-z0-9_]*(?=\s*\()/g;
    let output = "";
    let lastIndex = 0;
    for (const match of line.matchAll(tokenPattern)) {
      const token = match[0];
      output += escapeHtml(line.slice(lastIndex, match.index));
      if (token.startsWith("//") || token.startsWith("/*")) output += wrap("tok-comment", token);
      else if (token.startsWith("#")) output += wrap("tok-preproc", token);
      else if (token.startsWith("\"") || token.startsWith("'")) output += wrap("tok-string", token);
      else if (/^(?:0x[0-9a-fA-F]+|\d)/.test(token)) output += wrap("tok-number", token);
      else if (/^(alignas|alignof|auto|bool|char|char8_t|char16_t|char32_t|const|constexpr|double|enum|extern|float|int|int8_t|int16_t|int32_t|int64_t|long|short|signed|size_t|ssize_t|static|struct|typedef|uint8_t|uint16_t|uint32_t|uint64_t|union|unsigned|void|volatile)$/.test(token)) output += wrap("tok-type", token);
      else if (/^(break|case|continue|default|do|else|for|goto|if|return|sizeof|switch|while|true|false|nullptr|NULL)$/.test(token)) output += wrap("tok-keyword", token);
      else if (/^[A-Z_][A-Z0-9_]{2,}$/.test(token)) output += wrap("tok-macro", token);
      else output += wrap("tok-function", token);
      lastIndex = match.index + token.length;
    }
    return output + escapeHtml(line.slice(lastIndex));
  }).join("\n");
}

function highlightCMake(source) {
  const lines = source.split("\n");
  return lines.map((line) => {
    if (/^\s*#/.test(line)) return wrap("tok-comment", line);
    return highlightLine(line, /#.*|"(?:\\.|[^"])*"|\b\d+(?:\.\d+)?\b|\b(?:if|else|elseif|endif|foreach|endforeach|function|endfunction|macro|endmacro|set|project|include|idf_component_register|cmake_minimum_required)\b|\b[A-Za-z_][A-Za-z0-9_]*(?=\s*\()/gi);
  }).join("\n");
}

function highlightSdkconfig(source) {
  return source.split("\n").map((line) => {
    if (/^\s*#/.test(line)) return wrap("tok-comment", line);
    const match = line.match(/^([A-Z0-9_]+)(=)(.*)$/);
    if (!match) return escapeHtml(line);
    return `${wrap("tok-preproc", match[1])}${escapeHtml(match[2])}${highlightValue(match[3])}`;
  }).join("\n");
}

function highlightJson(source) {
  return source.split("\n").map((line) =>
    highlightLine(line, /"(?:\\.|[^"])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?\b/g)
  ).join("\n");
}

function highlightText(source) {
  return source.split("\n").map((line) =>
    highlightLine(line, /#.*|\/\/.*|"(?:\\.|[^"])*"|\b\d+(?:\.\d+)?\b/g)
  ).join("\n");
}

function highlightLine(line, tokenPattern) {
  let output = "";
  let lastIndex = 0;
  for (const match of line.matchAll(tokenPattern)) {
    const token = match[0];
    output += escapeHtml(line.slice(lastIndex, match.index));
    output += classifyToken(token);
    lastIndex = match.index + token.length;
  }
  return output + escapeHtml(line.slice(lastIndex));
}

function classifyToken(token) {
  if (token.startsWith("#") || token.startsWith("//")) return wrap("tok-comment", token);
  if (token.startsWith("\"") || token.startsWith("'")) return wrap("tok-string", token);
  if (/^-?\d/.test(token)) return wrap("tok-number", token);
  if (/^(true|false|null)$/i.test(token)) return wrap("tok-keyword", token);
  if (/^(if|else|elseif|endif|foreach|endforeach|function|endfunction|macro|endmacro)$/i.test(token)) return wrap("tok-keyword", token);
  if (/^(set|project|include|idf_component_register|cmake_minimum_required)$/i.test(token)) return wrap("tok-function", token);
  return wrap("tok-function", token);
}

function highlightValue(value) {
  if (/^".*"$/.test(value)) return wrap("tok-string", value);
  if (/^\d/.test(value)) return wrap("tok-number", value);
  return escapeHtml(value);
}

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function wrap(className, value) {
  return `<span class="${className}">${escapeHtml(value)}</span>`;
}
