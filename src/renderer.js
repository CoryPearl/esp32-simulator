import { componentTypes, pinsForComponent } from "./components.js";
import { componentBounds, componentDimensions, pinScreenPosition } from "./netlist.js";

const pinRadius = 5;

export class CircuitRenderer {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.state = state;
    this.pixelRatio = 1;
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.pixelRatio = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(800, Math.floor(rect.width * this.pixelRatio));
    this.canvas.height = Math.max(520, Math.floor(rect.height * this.pixelRatio));
    this.ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    this.draw();
  }

  draw() {
    const width = this.canvas.width / this.pixelRatio;
    const height = this.canvas.height / this.pixelRatio;
    const viewport = this.viewport();
    this.ctx.clearRect(0, 0, width, height);
    this.ctx.fillStyle = "#060606";
    this.ctx.fillRect(0, 0, width, height);
    this.ctx.save();
    this.ctx.translate(viewport.x, viewport.y);
    this.ctx.scale(viewport.zoom, viewport.zoom);
    const worldBounds = {
      left: -viewport.x / viewport.zoom - 120,
      top: -viewport.y / viewport.zoom - 120,
      right: (width - viewport.x) / viewport.zoom + 120,
      bottom: (height - viewport.y) / viewport.zoom + 120,
    };
    this.drawGrid(worldBounds);
    this.drawBreadboard();
    for (const component of this.state.components) {
      this.drawComponent(component);
    }
    this.drawWires();
    if (this.state.pendingWire) this.drawPendingWire();
    this.ctx.restore();
    this.drawViewportBadge(width, height);
  }

  drawGrid(bounds) {
    const gridSize = 24;
    const left = Math.floor(bounds.left / gridSize) * gridSize;
    const top = Math.floor(bounds.top / gridSize) * gridSize;
    const right = Math.ceil(bounds.right / gridSize) * gridSize;
    const bottom = Math.ceil(bounds.bottom / gridSize) * gridSize;
    this.ctx.fillStyle = "#060606";
    this.ctx.fillRect(left, top, right - left, bottom - top);
    this.ctx.strokeStyle = "#171717";
    this.ctx.lineWidth = 1;
    for (let x = left; x <= right; x += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, top);
      this.ctx.lineTo(x, bottom);
      this.ctx.stroke();
    }
    for (let y = top; y <= bottom; y += gridSize) {
      this.ctx.beginPath();
      this.ctx.moveTo(left, y);
      this.ctx.lineTo(right, y);
      this.ctx.stroke();
    }
  }

  drawBreadboard() {
    const board = this.board();
    const boardTop = board.y;
    const boardWidth = board.width;
    const boardBottom = board.y + board.height;
    const boardHeight = board.height;
    this.ctx.fillStyle = "#151515";
    this.ctx.strokeStyle = "#3f3f46";
    this.ctx.lineWidth = 2;
    roundRect(this.ctx, board.x, boardTop, boardWidth, boardHeight, 8, true, true);
    this.ctx.fillStyle = "#7f1d1d";
    this.ctx.fillRect(board.x + 42, board.y + 30, boardWidth - 84, 8);
    this.ctx.fillStyle = "#3f3f46";
    this.ctx.fillRect(board.x + 42, board.y + 50, boardWidth - 84, 8);
    this.ctx.fillStyle = "#5b5b5b";
    for (let x = board.x + 52; x < board.x + boardWidth - 52; x += 18) {
      for (let y = board.y + 86; y < boardBottom - 32; y += 18) {
        this.ctx.beginPath();
        this.ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
    this.drawBreadboardResizeHandle(board);
    if (this.state.resizingBoard) this.drawBreadboardSizePreview(board);
  }

  drawBreadboardResizeHandle(board) {
    const y = board.y + board.height;
    this.ctx.strokeStyle = "#737373";
    this.ctx.lineWidth = 2;
    this.ctx.fillStyle = "rgba(212, 212, 216, 0.08)";
    for (const side of ["left", "right"]) {
      const x = side === "left" ? board.x : board.x + board.width;
      for (let offset = 10; offset <= 26; offset += 8) {
        this.ctx.beginPath();
        if (side === "left") {
          this.ctx.moveTo(x + offset, y - 4);
          this.ctx.lineTo(x + 4, y - offset);
        } else {
          this.ctx.moveTo(x - offset, y - 4);
          this.ctx.lineTo(x - 4, y - offset);
        }
        this.ctx.stroke();
      }
      roundRect(this.ctx, side === "left" ? x + 6 : x - 30, y - 30, 24, 24, 4, true, false);
    }
  }

  drawBreadboardSizePreview(board) {
    const label = `${Math.round(board.width)} x ${Math.round(board.height)}`;
    const x = board.x + board.width / 2;
    const y = board.y + board.height + 20;
    this.ctx.save();
    this.ctx.strokeStyle = "rgba(250, 204, 21, 0.65)";
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([8, 6]);
    roundRect(this.ctx, board.x, board.y, board.width, board.height, 8, false, true);
    this.ctx.setLineDash([]);
    this.ctx.font = "800 11px ui-sans-serif, system-ui";
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    const width = Math.max(82, this.ctx.measureText(label).width + 18);
    this.ctx.fillStyle = "rgba(5, 5, 5, 0.9)";
    this.ctx.strokeStyle = "#737373";
    this.ctx.lineWidth = 1;
    roundRect(this.ctx, x - width / 2, y - 12, width, 24, 5, true, true);
    this.ctx.fillStyle = "#f5f5f5";
    this.ctx.fillText(label, x, y);
    this.ctx.restore();
  }

  drawWires() {
    this.ctx.lineCap = "round";
    for (const wire of this.state.netlist.wires) {
      const from = this.lookupPin(wire.from);
      const to = this.lookupPin(wire.to);
      if (!from || !to) continue;
      const a = pinScreenPosition(from.component, from.pin);
      const b = pinScreenPosition(to.component, to.pin);
      const points = [a, ...wireRoutePoints(wire), b];
      const selected = this.state.selectedWireId === wire.id;
      if (selected) {
        this.ctx.strokeStyle = "rgba(250, 204, 21, 0.28)";
        this.ctx.lineWidth = 10;
        this.drawWirePath(points);
      }
      this.ctx.strokeStyle = wireColor(wire);
      this.ctx.lineWidth = selected ? 5 : 4;
      this.drawWirePath(points);
      if (selected) {
        this.drawWireHandle(a);
        this.drawWireHandle(b);
        for (const point of wireRoutePoints(wire)) {
          this.drawWireBendHandle(point);
        }
      }
    }
  }

  drawWirePath(points) {
    if (points.length < 2) return;
    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) {
      this.ctx.lineTo(point.x, point.y);
    }
    this.ctx.stroke();
  }

  drawWireHandle(point) {
    this.ctx.fillStyle = "#facc15";
    this.ctx.strokeStyle = "#111111";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();
  }

  drawWireBendHandle(point) {
    this.ctx.fillStyle = "#facc15";
    this.ctx.strokeStyle = "#111111";
    this.ctx.lineWidth = 2;
    roundRect(this.ctx, point.x - 6, point.y - 6, 12, 12, 3, true, true);
  }

  drawPendingWire() {
    const from = this.lookupPin(this.state.pendingWire.from);
    if (!from) return;
    const a = pinScreenPosition(from.component, from.pin);
    this.ctx.strokeStyle = "#d4d4d8";
    this.ctx.lineWidth = 3;
    this.ctx.setLineDash([5, 6]);
    this.ctx.beginPath();
    this.ctx.moveTo(a.x, a.y);
    this.ctx.lineTo(this.state.pointer.x, this.state.pointer.y);
    this.ctx.stroke();
    this.ctx.setLineDash([]);
  }

  drawComponent(component) {
    const type = componentTypes[component.type];
    const size = componentDimensions(component);
    if (component.type === "railPower" || component.type === "railGround") {
      this.drawRailTiePoints(component, type);
      return;
    }
    const lit = component.type === "led" && component.state.lit;
    const selected = this.state.selectedComponentId === component.id;
    this.ctx.save();
    this.ctx.translate(component.x + size.width / 2, component.y + size.height / 2);
    this.ctx.rotate(((component.rotation || 0) * Math.PI) / 180);
    this.ctx.translate(-size.width / 2, -size.height / 2);
    const brightness = component.state.brightness || 0;
    const ledColor = component.properties.color || "#ef4444";
    this.ctx.fillStyle = component.type === "led"
      ? (lit ? ledColor : dimColor(ledColor, 0.38))
      : component.state.active
        ? brightenColor(type.color, 1.35)
        : type.color;
    this.ctx.strokeStyle = "#111111";
    this.ctx.lineWidth = selected ? 3 : 2;
    if (component.type === "led" && lit) {
      this.ctx.shadowBlur = 22 * brightness + 8;
      this.ctx.shadowColor = component.properties.color || "#ef4444";
      this.ctx.globalAlpha = 0.55 + brightness * 0.45;
    } else if (component.state.active) {
      this.ctx.shadowBlur = 12;
      this.ctx.shadowColor = "#a3a3a3";
    }
    if (component.type !== "lcd") {
      roundRect(this.ctx, 0, 0, size.width, size.height, 8, true, true);
    }
    this.ctx.shadowBlur = 0;
    this.ctx.globalAlpha = 1;
    if (selected) {
      this.ctx.strokeStyle = "#d4d4d8";
      this.ctx.lineWidth = 2;
      roundRect(this.ctx, -5, -5, size.width + 10, size.height + 10, 10, false, true);
    }

    if (component.type === "esp32") {
      drawEsp32Footprint(this.ctx, component, size);
    }

    if (component.type === "lcd") {
      const powered = Boolean(component.state.powered);
      this.ctx.fillStyle = "#090909";
      roundRect(this.ctx, 10, 6, size.width - 14, size.height - 12, 3, true, false);
      this.ctx.fillStyle = powered ? "#122036" : "#181818";
      roundRect(this.ctx, 15, 12, size.width - 24, size.height - 24, 2, true, false);
      this.ctx.fillStyle = powered ? "#d4d4d8" : "#737373";
      this.ctx.font = "800 6px ui-sans-serif, system-ui";
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.fillText("LCD", size.width / 2 + 4, size.height / 2);
      this.ctx.fillStyle = "#737373";
      this.ctx.fillRect(6, 5, 2, size.height - 10);
    }

    if (component.type === "resistor") {
      this.ctx.fillStyle = "#facc15";
      this.ctx.fillRect(28, 7, 8, 14);
      this.ctx.fillRect(44, 7, 8, 14);
      this.ctx.fillRect(60, 7, 8, 14);
    }

    if (component.type === "capacitor") {
      this.ctx.strokeStyle = "#e2e8f0";
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.moveTo(30, 10);
      this.ctx.lineTo(30, size.height - 10);
      this.ctx.moveTo(46, 10);
      this.ctx.lineTo(46, size.height - 10);
      this.ctx.stroke();
    }

    if (component.type === "button") {
      this.ctx.fillStyle = component.properties.pressed ? "#f5f5f5" : "#3f3f46";
      this.ctx.beginPath();
      this.ctx.arc(size.width / 2, size.height / 2, 14, 0, Math.PI * 2);
      this.ctx.fill();
    }

    if (component.type === "toggleSwitch" || component.type === "slideSwitch") {
      const on = Boolean(component.properties.on);
      this.ctx.strokeStyle = "#d4d4d8";
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.moveTo(24, size.height / 2 + 8);
      this.ctx.lineTo(size.width - 24, size.height / 2 + (on ? -8 : 8));
      this.ctx.stroke();
      this.ctx.fillStyle = on ? "#22c55e" : "#737373";
      this.ctx.beginPath();
      this.ctx.arc(size.width - 24, size.height / 2 + (on ? -8 : 8), 6, 0, Math.PI * 2);
      this.ctx.fill();
    }

    if (component.type === "dipSwitch") {
      const states = Array.isArray(component.properties.states) ? component.properties.states : [];
      for (let index = 0; index < 4; index += 1) {
        const x = 18 + index * 18;
        this.ctx.fillStyle = "#18181b";
        roundRect(this.ctx, x, 14, 12, 34, 3, true, false);
        this.ctx.fillStyle = states[index] ? "#22c55e" : "#737373";
        roundRect(this.ctx, x + 2, states[index] ? 18 : 32, 8, 12, 2, true, false);
      }
    }

    if (component.type === "potentiometer") {
      const position = Math.max(0, Math.min(1, Number(component.properties.position) || 0));
      this.ctx.strokeStyle = "#d4d4d8";
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.arc(size.width / 2, size.height / 2, 15, 0, Math.PI * 2);
      this.ctx.stroke();
      const angle = -Math.PI * 0.75 + position * Math.PI * 1.5;
      this.ctx.beginPath();
      this.ctx.moveTo(size.width / 2, size.height / 2);
      this.ctx.lineTo(size.width / 2 + Math.cos(angle) * 13, size.height / 2 + Math.sin(angle) * 13);
      this.ctx.stroke();
    }

    if (component.type === "joystick") {
      const x = Math.max(0, Math.min(1, Number(component.properties.x) || 0.5));
      const y = Math.max(0, Math.min(1, Number(component.properties.y) || 0.5));
      this.ctx.fillStyle = "#18181b";
      roundRect(this.ctx, 24, 12, size.width - 48, size.height - 24, 5, true, false);
      this.ctx.fillStyle = component.properties.pressed ? "#f5f5f5" : "#a3a3a3";
      this.ctx.beginPath();
      this.ctx.arc(24 + (size.width - 48) * x, 12 + (size.height - 24) * y, 7, 0, Math.PI * 2);
      this.ctx.fill();
    }

    if (component.type === "battery" || component.type === "liIonBattery") {
      const capacity = Number(component.properties.capacityMah) || 1;
      const stored = Math.max(0, Math.min(Number(component.properties.storedMah ?? capacity), capacity));
      const pct = stored / capacity;
      this.ctx.fillStyle = "#052e16";
      roundRect(this.ctx, 18, 16, size.width - 36, 16, 3, true, false);
      this.ctx.fillStyle = pct > 0.2 ? "#22c55e" : "#ef4444";
      roundRect(this.ctx, 18, 16, (size.width - 36) * pct, 16, 3, true, false);
      this.ctx.fillStyle = "#f5f5f5";
      this.ctx.font = "800 9px ui-sans-serif, system-ui";
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.fillText(`${Math.round(pct * 100)}%`, size.width / 2, 24);
    }

    const label = component.properties.name || type.label;
    if (component.type === "esp32") {
      drawLabelBand(this.ctx, fitLabel(label, 22), size.width, 30);
    }
    if (component.type === "led" && lit) {
      this.ctx.fillStyle = "#fff";
      this.ctx.font = "800 10px ui-sans-serif, system-ui";
      this.ctx.fillText(`${Math.round(brightness * 100)}%`, size.width / 2, size.height - 10);
    } else if (component.state.active && size.width >= 70 && size.height >= 38) {
      this.ctx.fillStyle = "#f5f5f5";
      this.ctx.font = "800 9px ui-sans-serif, system-ui";
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      const text = component.type === "gpioStateIndicator" ? "HIGH" : component.type === "relay" ? "ON" : "ACTIVE";
      this.ctx.fillText(text, size.width / 2, size.height / 2);
    }

    for (const pin of pinsForComponent(component)) {
      this.ctx.fillStyle = pin.kind === "ground" ? "#111111" : pin.kind === "power" ? "#ef4444" : "#e5e7eb";
      this.ctx.strokeStyle = "#111111";
      this.ctx.beginPath();
      this.ctx.arc(pin.x, pin.y, pinRadius, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.stroke();
      drawPinLabel(this.ctx, component, type, pin, selected);
    }
    this.ctx.restore();
    if (component.type !== "esp32") {
      drawExternalLabel(this.ctx, component, type, label);
    }
  }

  drawRailTiePoints(component, type) {
    const selected = this.state.selectedComponentId === component.id;
    this.ctx.save();
    this.ctx.translate(component.x, component.y);
    this.ctx.fillStyle = component.type === "railPower" ? "#ef4444" : "#a3a3a3";
    this.ctx.globalAlpha = selected ? 1 : 0.78;
    for (const pin of pinsForComponent(component)) {
      this.ctx.beginPath();
      this.ctx.arc(pin.x, pin.y, selected ? 3.4 : 2.4, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;
    this.ctx.restore();
  }

  hitTest(point) {
    const scale = this.viewport().zoom;
    const board = this.board();
    if (
      point.x >= board.x + board.width - 34 / scale &&
      point.y >= board.y + board.height - 34 / scale &&
      point.x <= board.x + board.width + 10 / scale &&
      point.y <= board.y + board.height + 10 / scale
    ) {
      return { kind: "board-resize", side: "right" };
    }
    if (
      point.x >= board.x - 10 / scale &&
      point.y >= board.y + board.height - 34 / scale &&
      point.x <= board.x + 34 / scale &&
      point.y <= board.y + board.height + 10 / scale
    ) {
      return { kind: "board-resize", side: "left" };
    }
    for (const wire of this.state.netlist.wires) {
      const from = this.lookupPin(wire.from);
      const to = this.lookupPin(wire.to);
      if (!from || !to) continue;
      const a = pinScreenPosition(from.component, from.pin);
      const b = pinScreenPosition(to.component, to.pin);
      const points = [a, ...wireRoutePoints(wire), b];
      if (distance(point, a) <= 14 / scale) return { kind: "wire-endpoint", wire, endpoint: "from" };
      if (distance(point, b) <= 14 / scale) return { kind: "wire-endpoint", wire, endpoint: "to" };
      if (this.state.selectedWireId === wire.id) {
        for (const [index, routePoint] of wireRoutePoints(wire).entries()) {
          if (distance(point, routePoint) <= 12 / scale) return { kind: "wire-route-point", wire, index };
        }
      }
      for (let index = 0; index < points.length - 1; index += 1) {
        if (distanceToSegment(point, points[index], points[index + 1]) <= 8 / scale) {
          return { kind: "wire-segment", wire, segmentIndex: index };
        }
      }
    }
    for (let i = this.state.components.length - 1; i >= 0; i--) {
      const component = this.state.components[i];
      const type = componentTypes[component.type];
      for (const pin of pinsForComponent(component)) {
        const pos = pinScreenPosition(component, pin);
        if (distance(point, pos) <= 10 / scale) return { kind: "pin", component, pin };
      }
      const bounds = componentBounds(component);
      const size = componentDimensions(component);
      const center = { x: component.x + size.width / 2, y: component.y + size.height / 2 };
      if (
        !type.locked &&
        point.x >= center.x - bounds.width / 2 &&
        point.y >= center.y - bounds.height / 2 &&
        point.x <= center.x + bounds.width / 2 &&
        point.y <= center.y + bounds.height / 2
      ) {
        return { kind: "component", component };
      }
    }
    return null;
  }

  hitTestPin(point) {
    const scale = this.viewport().zoom;
    for (let i = this.state.components.length - 1; i >= 0; i--) {
      const component = this.state.components[i];
      for (const pin of pinsForComponent(component)) {
        const pos = pinScreenPosition(component, pin);
        if (distance(point, pos) <= 10 / scale) return { component, pin, position: pos };
      }
    }
    return null;
  }

  pointerFromEvent(event) {
    return this.screenToWorld(this.screenPointFromEvent(event));
  }

  screenPointFromEvent(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  screenToWorld(point) {
    const viewport = this.viewport();
    return {
      x: (point.x - viewport.x) / viewport.zoom,
      y: (point.y - viewport.y) / viewport.zoom
    };
  }

  panBy(dx, dy) {
    const viewport = this.viewport();
    viewport.x += dx;
    viewport.y += dy;
    this.draw();
  }

  zoomAt(screenPoint, delta) {
    const viewport = this.viewport();
    const before = this.screenToWorld(screenPoint);
    const factor = delta < 0 ? 1.05 : 1 / 1.05;
    viewport.zoom = Math.max(0.45, Math.min(2.8, viewport.zoom * factor));
    viewport.x = screenPoint.x - before.x * viewport.zoom;
    viewport.y = screenPoint.y - before.y * viewport.zoom;
    this.draw();
  }

  centerBoard() {
    const width = this.canvas.width / this.pixelRatio;
    const height = this.canvas.height / this.pixelRatio;
    const board = this.board();
    const margin = 42;
    const zoomX = (width - margin * 2) / board.width;
    const zoomY = (height - margin * 2) / board.height;
    const viewport = this.viewport();
    viewport.zoom = Math.max(0.45, Math.min(1.35, Math.min(zoomX, zoomY)));
    viewport.x = (width - board.width * viewport.zoom) / 2 - board.x * viewport.zoom;
    viewport.y = (height - board.height * viewport.zoom) / 2 - board.y * viewport.zoom;
    this.draw();
  }

  viewport() {
    if (!this.state.viewport) this.state.viewport = { x: 0, y: 0, zoom: 1 };
    return this.state.viewport;
  }

  board() {
    if (!this.state.board) this.state.board = { x: 24, y: 42, width: 980, height: 578 };
    return this.state.board;
  }

  drawViewportBadge(width, height) {
    const viewport = this.viewport();
    this.ctx.fillStyle = "rgba(15, 15, 15, 0.86)";
    roundRect(this.ctx, width - 68, height - 26, 58, 20, 5, true, false);
    this.ctx.fillStyle = "#a3a3a3";
    this.ctx.font = "800 10px ui-sans-serif, system-ui";
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(`${Math.round(viewport.zoom * 100)}%`, width - 39, height - 16);
  }

  lookupPin(ref) {
    const component = this.state.components.find((item) => item.id === ref.componentId);
    if (!component) return null;
    const pin = pinsForComponent(component).find((item) => item.id === ref.pinId);
    return pin ? { component, pin } : null;
  }
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function distanceToSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (!lengthSq) return distance(point, a);
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq));
  return distance(point, { x: a.x + t * dx, y: a.y + t * dy });
}

function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function wireColor(wire) {
  const colors = ["#ef4444", "#a3a3a3", "#16a34a", "#f97316", "#d4d4d8", "#737373"];
  if (/^#[0-9a-f]{6}$/i.test(wire.color || "")) return wire.color;
  const num = Number(String(wire.id).replace(/\D/g, "")) || 0;
  return colors[num % colors.length];
}

function wireRoutePoints(wire) {
  return Array.isArray(wire.route)
    ? wire.route.filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y))
    : [];
}

function fitLabel(label, maxLength) {
  return label.length <= maxLength ? label : `${label.slice(0, maxLength - 1)}...`;
}

function dimColor(color, factor) {
  const hex = String(color || "").match(/^#?([0-9a-f]{6})$/i)?.[1];
  if (!hex) return color;
  const channels = [0, 2, 4].map((offset) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(offset, offset + 2), 16) * factor))));
  return `#${channels.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function brightenColor(color, factor) {
  const hex = String(color || "").match(/^#?([0-9a-f]{6})$/i)?.[1];
  if (!hex) return color;
  const channels = [0, 2, 4].map((offset) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(offset, offset + 2), 16) * factor + 18))));
  return `#${channels.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function drawLabelBand(ctx, label, width, height) {
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  roundRect(ctx, 10, 8, width - 20, height, 5, true, false);
  ctx.fillStyle = "#fff";
  ctx.font = "800 11px ui-sans-serif, system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, width / 2, 8 + height / 2);
}

function drawEsp32Footprint(ctx, component, size) {
  const pinCount = pinsForComponent(component).length;
  const moduleName = component.properties.moduleName || "";
  ctx.fillStyle = "#1f1f1f";
  roundRect(ctx, 18, 46, size.width - 36, size.height - 72, 5, true, false);
  ctx.fillStyle = "#737373";
  ctx.fillRect(28, 58, size.width - 56, 7);

  ctx.fillStyle = "#f5f5f5";
  ctx.font = "900 13px ui-sans-serif, system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(component.properties.chip || "ESP32", size.width / 2, size.height / 2 - 18);
  ctx.fillStyle = "#a3a3a3";
  ctx.font = "800 9px ui-sans-serif, system-ui";
  ctx.fillText(component.properties.moduleId ? fitLabel(moduleName, Math.max(14, Math.floor(size.width / 9))) : "SELECT MODEL", size.width / 2, size.height / 2 + 2);
  if (component.properties.moduleId && size.height >= 160) {
    ctx.fillStyle = "#737373";
    ctx.font = "800 8px ui-sans-serif, system-ui";
    ctx.fillText(`${pinCount} pins`, size.width / 2, size.height / 2 + 18);
  }
}

function drawExternalLabel(ctx, component, type, label) {
  const bounds = componentBounds(component);
  const size = componentDimensions(component);
  const x = component.x + size.width / 2;
  const y = component.y + size.height / 2 + bounds.height / 2 + 13;
  const text = fitLabel(label, 18);
  ctx.save();
  ctx.font = "800 10px ui-sans-serif, system-ui";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = Math.min(116, Math.max(42, ctx.measureText(text).width + 12));
  ctx.fillStyle = "rgba(5, 5, 5, 0.82)";
  roundRect(ctx, x - width / 2, y - 8, width, 16, 4, true, false);
  ctx.fillStyle = "#f5f5f5";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawPinLabel(ctx, component, type, pin, selected) {
  const size = componentDimensions(component);
  if (component.type === "esp32") {
    if (!selected) return;
    if (pin.y < 48) return;
    const leftSide = pin.x < size.width / 2;
    ctx.fillStyle = "#a3a3a3";
    ctx.font = "9px ui-sans-serif, system-ui";
    ctx.textAlign = leftSide ? "right" : "left";
    ctx.textBaseline = "middle";
    ctx.fillText(pin.label, leftSide ? pin.x - 8 : pin.x + 8, pin.y);
    return;
  }
  if (component.type === "battery" || component.type === "liIonBattery") {
    ctx.fillStyle = "#e5e5e5";
    ctx.font = "9px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const x = pin.x < size.width / 2 ? 12 : size.width - 12;
    ctx.fillText(pin.label, x, pin.y);
    return;
  }
  if (component.type === "lcd") {
    return;
  }
  if (["resistor", "led", "capacitor", "diode"].includes(component.type)) {
    ctx.fillStyle = "#e5e5e5";
    ctx.font = "9px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const x = Math.max(10, Math.min(size.width - 10, pin.x));
    const y = Math.max(9, Math.min(size.height - 9, pin.y + 10));
    ctx.fillText(pin.label, x, y);
    return;
  }
  ctx.fillStyle = "#e5e5e5";
  ctx.font = "9px ui-sans-serif, system-ui";
  ctx.textAlign = pin.x < size.width / 2 ? "left" : "right";
  ctx.textBaseline = "middle";
  ctx.fillText(pin.label, pin.x < size.width / 2 ? pin.x + 8 : pin.x - 8, pin.y - 8);
}
