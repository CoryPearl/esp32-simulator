import { componentTypes, pinsForComponent } from "./components.js";

export class Netlist {
  constructor() {
    this.wires = [];
    this.nextWireId = 1;
  }

  addWire(from, to) {
    if (!from || !to || samePin(from, to)) return null;
    const existing = this.wires.find((wire) =>
      (samePin(wire.from, from) && samePin(wire.to, to)) ||
      (samePin(wire.from, to) && samePin(wire.to, from))
    );
    if (existing) return existing;
    const wire = { id: `wire-${this.nextWireId++}`, from: { ...from }, to: { ...to }, route: [] };
    this.wires.push(wire);
    return wire;
  }

  removeWiresForComponent(componentId) {
    this.wires = this.wires.filter(
      (wire) => wire.from.componentId !== componentId && wire.to.componentId !== componentId
    );
  }

  removeWire(wireId) {
    const before = this.wires.length;
    this.wires = this.wires.filter((wire) => wire.id !== wireId);
    return this.wires.length !== before;
  }

  updateWireEndpoint(wireId, endpoint, pinRef) {
    const wire = this.wires.find((item) => item.id === wireId);
    if (!wire || !pinRef || samePin(wire[endpoint], pinRef)) return false;
    wire[endpoint] = { ...pinRef };
    return true;
  }

  insertWireRoutePoint(wireId, index, point) {
    const wire = this.wires.find((item) => item.id === wireId);
    if (!wire || !point) return -1;
    if (!Array.isArray(wire.route)) wire.route = [];
    const routeIndex = Math.max(0, Math.min(Number(index) || 0, wire.route.length));
    wire.route.splice(routeIndex, 0, { x: Number(point.x), y: Number(point.y) });
    return routeIndex;
  }

  updateWireRoutePoint(wireId, index, point) {
    const wire = this.wires.find((item) => item.id === wireId);
    if (!wire || !Array.isArray(wire.route) || !wire.route[index] || !point) return false;
    wire.route[index] = { x: Number(point.x), y: Number(point.y) };
    return true;
  }

  getNets(components) {
    const pins = [];
    const parent = new Map();
    for (const component of components) {
      for (const pin of pinsForComponent(component)) {
        const key = pinKey(component.id, pin.id);
        pins.push({ key, component, pin });
        parent.set(key, key);
      }
    }
    const find = (key) => {
      const current = parent.get(key);
      if (current === key) return key;
      const root = find(current);
      parent.set(key, root);
      return root;
    };
    const join = (a, b) => {
      if (!parent.has(a) || !parent.has(b)) return;
      const rootA = find(a);
      const rootB = find(b);
      if (rootA !== rootB) parent.set(rootB, rootA);
    };
    for (const component of components) {
      if (component.type !== "railPower" && component.type !== "railGround") continue;
      const pins = pinsForComponent(component);
      const first = pins[0];
      if (!first) continue;
      const firstKey = pinKey(component.id, first.id);
      for (const pin of pins.slice(1)) {
        join(firstKey, pinKey(component.id, pin.id));
      }
    }
    for (const component of components) {
      for (const [a, b] of internalConnectionsForComponent(component)) {
        join(pinKey(component.id, a), pinKey(component.id, b));
      }
    }
    for (const wire of this.wires) {
      join(pinKey(wire.from.componentId, wire.from.pinId), pinKey(wire.to.componentId, wire.to.pinId));
    }
    const nets = new Map();
    for (const item of pins) {
      const root = find(item.key);
      if (!nets.has(root)) nets.set(root, []);
      nets.get(root).push(item);
    }
    return [...nets.values()];
  }

  toJSON() {
    return {
      wires: this.wires.map((wire) => ({
        ...wire,
        from: { ...wire.from },
        to: { ...wire.to },
        route: Array.isArray(wire.route) ? wire.route.map((point) => ({ ...point })) : []
      }))
    };
  }
}

export function pinKey(componentId, pinId) {
  return `${componentId}:${pinId}`;
}

export function samePin(a, b) {
  return a.componentId === b.componentId && a.pinId === b.pinId;
}

function internalConnectionsForComponent(component) {
  if (component.type === "button" && component.properties.pressed) return [["a", "b"]];
  if (component.type === "toggleSwitch") return [["com", component.properties.on ? "no" : "nc"]];
  if (component.type === "slideSwitch") return [["com", component.properties.on ? "b" : "a"]];
  if (component.type === "dipSwitch") {
    const states = Array.isArray(component.properties.states) ? component.properties.states : [];
    return [0, 1, 2, 3]
      .filter((index) => Boolean(states[index]))
      .map((index) => [`a${index + 1}`, `b${index + 1}`]);
  }
  if (component.type === "rotaryEncoder" && component.properties.pressed) return [["sw", "gnd"]];
  if (component.type === "joystick" && component.properties.pressed) return [["sw", "gnd"]];
  if (component.type === "relay" && component.state?.energized) return [["com", "no"]];
  if (component.type === "relay") return [["com", "nc"]];
  return [];
}

export function pinScreenPosition(component, pin) {
  const bounds = componentDimensions(component);
  const rotation = ((component.rotation || 0) % 360 + 360) % 360;
  const cx = bounds.width / 2;
  const cy = bounds.height / 2;
  const dx = pin.x - cx;
  const dy = pin.y - cy;
  if (rotation === 90) {
    return {
      x: component.x + cx - dy,
      y: component.y + cy + dx
    };
  }
  if (rotation === 180) {
    return {
      x: component.x + cx - dx,
      y: component.y + cy - dy
    };
  }
  if (rotation === 270) {
    return {
      x: component.x + cx + dy,
      y: component.y + cy - dx
    };
  }
  return {
    x: component.x + pin.x,
    y: component.y + pin.y
  };
}

export function componentBounds(component) {
  const type = componentDimensions(component);
  const rotation = ((component.rotation || 0) % 180 + 180) % 180;
  return {
    width: rotation === 90 ? type.height : type.width,
    height: rotation === 90 ? type.width : type.height
  };
}

export function componentDimensions(component) {
  const type = componentTypes[component.type];
  if (component.type === "lcd") {
    return {
      width: type.width,
      height: type.height
    };
  }
  return {
    width: component.properties?.width || type.width,
    height: component.properties?.height || type.height
  };
}
