import {
  componentTypes,
  createComponent,
  defaultComponents,
} from './components.js';
import { FirmwareManager } from './firmware.js';
import {
  esp32Modules,
  esp32s3Wroom1,
  getModuleById,
  moduleFactRows,
} from './models.js';
import { componentBounds, componentDimensions, Netlist } from './netlist.js';
import { CircuitRenderer } from './renderer.js';
import { Simulator } from './simulator.js';
import { CodeEditor } from './code_editor.js';
import { loadEspIdfZip } from './zip_loader.js';

const dom = {
  workspace: document.querySelector('.workspace'),
  leftPanel: document.querySelector('.left-panel'),
  rightPanel: document.querySelector('.right-panel'),
  leftSidebarToggle: document.querySelector('#leftSidebarToggle'),
  rightSidebarToggle: document.querySelector('#rightSidebarToggle'),
  palette: document.querySelector('#componentPalette'),
  componentSearch: document.querySelector('#componentSearch'),
  componentTypeFilter: document.querySelector('#componentTypeFilter'),
  partCount: document.querySelector('#partCount'),
  title: document.querySelector('h1'),
  brandMark: document.querySelector('.brand-mark'),
  moduleSubtitle: document.querySelector('#moduleSubtitle'),
  moduleSelect: document.querySelector('#moduleSelect'),
  moduleChip: document.querySelector('#moduleChip'),
  selectedType: document.querySelector('#selectedType'),
  propertyInspector: document.querySelector('#propertyInspector'),
  firmwareState: document.querySelector('#firmwareState'),
  firmwareFile: document.querySelector('#firmwareFile'),
  appUsedInput: document.querySelector('#appUsedInput'),
  appUsedValue: document.querySelector('#appUsedValue'),
  storagePartitionInput: document.querySelector('#storagePartitionInput'),
  storagePartitionValue: document.querySelector('#storagePartitionValue'),
  storageFiles: document.querySelector('#storageFiles'),
  openStorageFilesBtn: document.querySelector('#openStorageFilesBtn'),
  storageModal: document.querySelector('#storageModal'),
  closeStorageModalBtn: document.querySelector('#closeStorageModalBtn'),
  storagePathLabel: document.querySelector('#storagePathLabel'),
  storageExplorerList: document.querySelector('#storageExplorerList'),
  storageUpBtn: document.querySelector('#storageUpBtn'),
  newStorageFolderBtn: document.querySelector('#newStorageFolderBtn'),
  newStorageFileBtn: document.querySelector('#newStorageFileBtn'),
  uploadStorageIntoFolderBtn: document.querySelector('#uploadStorageIntoFolderBtn'),
  storageSummary: document.querySelector('#storageSummary'),
  codeEditor: document.querySelector('#codeEditor'),
  activeFileName: document.querySelector('#activeFileName'),
  projectName: document.querySelector('#projectName'),
  firmwareFileSelect: document.querySelector('#firmwareFileSelect'),
  editorShell: document.querySelector('#editorShell'),
  highlightLayer: document.querySelector('#highlightLayer'),
  lineNumbers: document.querySelector('#lineNumbers'),
  autocomplete: document.querySelector('#autocomplete'),
  cursorStatus: document.querySelector('#cursorStatus'),
  editorStatus: document.querySelector('#editorStatus'),
  compileBtn: document.querySelector('#compileBtn'),
  newCFileBtn: document.querySelector('#newCFileBtn'),
  newHFileBtn: document.querySelector('#newHFileBtn'),
  renameFileBtn: document.querySelector('#renameFileBtn'),
  deleteFileBtn: document.querySelector('#deleteFileBtn'),
  downloadCodeBtn: document.querySelector('#downloadCodeBtn'),
  undoBtn: document.querySelector('#undoBtn'),
  redoBtn: document.querySelector('#redoBtn'),
  breadboardTab: document.querySelector('#breadboardTab'),
  codeTab: document.querySelector('#codeTab'),
  codeWorkbench: document.querySelector('#codeWorkbench'),
  canvasWrap: document.querySelector('.canvas-wrap'),
  canvas: document.querySelector('#circuitCanvas'),
  centerBoardBtn: document.querySelector('#centerBoardBtn'),
  clearBoardBtn: document.querySelector('#clearBoardBtn'),
  exportBoardBtn: document.querySelector('#exportBoardBtn'),
  loadBoardBtn: document.querySelector('#loadBoardBtn'),
  saveProjectBtn: document.querySelector('#saveProjectBtn'),
  loadProjectBtn: document.querySelector('#loadProjectBtn'),
  boardFileInput: document.querySelector('#boardFileInput'),
  lcdCanvas: document.querySelector('#lcdCanvas'),
  screenTitle: document.querySelector('#screenTitle'),
  lcdStatus: document.querySelector('#lcdStatus'),
  screenSelect: document.querySelector('#screenSelect'),
  screenEmpty: document.querySelector('#screenEmpty'),
  lcdModal: document.querySelector('#lcdModal'),
  lcdModalCanvas: document.querySelector('#lcdModalCanvas'),
  lcdModalTitle: document.querySelector('#lcdModalTitle'),
  lcdModalSubtitle: document.querySelector('#lcdModalSubtitle'),
  closeLcdModalBtn: document.querySelector('#closeLcdModalBtn'),
  resetBtn: document.querySelector('#resetBtn'),
  runBtn: document.querySelector('#runBtn'),
  stepBtn: document.querySelector('#stepBtn'),
  moduleFacts: document.querySelector('#moduleFacts'),
  warnings: document.querySelector('#warnings'),
  measurements: document.querySelector('#measurements'),
  pinTooltip: document.querySelector('#pinTooltip'),
  simTime: document.querySelector('#simTime'),
  logOutput: document.querySelector('#logOutput'),
  clearLogBtn: document.querySelector('#clearLogBtn'),
  logModal: document.querySelector('#logModal'),
  logModalOutput: document.querySelector('#logModalOutput'),
  closeLogModalBtn: document.querySelector('#closeLogModalBtn'),
  clearLogModalBtn: document.querySelector('#clearLogModalBtn'),
  moduleModal: document.querySelector('#moduleModal'),
  moduleModalSelect: document.querySelector('#moduleModalSelect'),
  closeModuleModalBtn: document.querySelector('#closeModuleModalBtn'),
  cancelModuleModalBtn: document.querySelector('#cancelModuleModalBtn'),
  applyModuleModalBtn: document.querySelector('#applyModuleModalBtn'),
  projectModal: document.querySelector('#projectModal'),
  savedProjectSelect: document.querySelector('#savedProjectSelect'),
  savedProjectMeta: document.querySelector('#savedProjectMeta'),
  closeProjectModalBtn: document.querySelector('#closeProjectModalBtn'),
  deleteProjectBtn: document.querySelector('#deleteProjectBtn'),
  applyProjectLoadBtn: document.querySelector('#applyProjectLoadBtn'),
};

const savedProjectsKey = 'esp32-sim-saved-projects';

const state = {
  view: 'breadboard',
  components: [],
  netlist: new Netlist(),
  nextComponentId: 1,
  dragging: null,
  draggingWireEndpoint: null,
  draggingWireRoute: null,
  routingWireSegment: null,
  resizingBoard: null,
  panning: null,
  paletteDragType: null,
  selectedComponentId: null,
  selectedWireId: null,
  pendingWire: null,
  sidebars: { left: false, right: false },
  pointer: { x: 0, y: 0 },
  viewport: { x: 0, y: 0, zoom: 1 },
  board: { x: 24, y: 42, width: 980, height: 578 },
  storage: {
    appUsedMb: 0.86,
    appMaxMb: 4,
    storageMaxMb: 8,
    files: [],
    folders: [],
    activeFileName: '',
  },
  storagePath: '',
  storageUploadPath: '',
  firmwareProject: null,
  activeFirmwareFile: null,
  moduleModalComponentId: null,
  selectedScreenId: null,
  screenSelectSignature: '',
  screenPreviewErrorLogged: false,
  animationErrorLogged: false,
  collapsedBlocks: new Set(),
};

const breadboardHistory = {
  undo: [],
  redo: [],
};

let activeModule = null;
let buildWorker = null;
let buildWorkerNextId = 1;
const logs = [];
const log = (message) => {
  const line = `[${new Date().toLocaleTimeString()}] ${message}`;
  logs.push(line);
  syncLogs();
};

for (const starter of defaultComponents) {
  const component = createComponent(
    starter.type,
    starter.x,
    starter.y,
    `part-${state.nextComponentId++}`,
  );
  assignComponentName(component);
  state.components.push(component);
}

syncBreadboardRails();
const defaultEsp32 = state.components.find(
  (component) => component.type === 'esp32',
);
if (defaultEsp32) applyModuleToComponent(defaultEsp32, esp32s3Wroom1);
seedWires();

const firmware = new FirmwareManager(log);
const renderer = new CircuitRenderer(dom.canvas, state);
const codeEditor = new CodeEditor({
  textarea: dom.codeEditor,
  highlightLayer: dom.highlightLayer,
  lineNumbers: dom.lineNumbers,
  autocomplete: dom.autocomplete,
  cursorStatus: dom.cursorStatus,
  editorStatus: dom.editorStatus,
  onChange: () => saveActiveFirmwareFile(),
});
const simulator = new Simulator({
  components: state.components,
  netlist: state.netlist,
  firmware,
  lcdCanvas: dom.lcdCanvas,
  log,
});

renderComponentTypeFilter();
renderPalette();
renderModuleSelector();
renderModuleFacts();
renderStoragePanel();
initializeCollapsibleBlocks();
state.selectedComponentId =
  state.components.find((component) => component.type === 'resistor')?.id ||
  null;
renderPropertyInspector();
bindEvents();
codeEditor.setFormattedValue(firmware.cSource);
state.firmwareProject = {
  name: 'default',
  files: [{ name: 'main/main.c', content: codeEditor.getValue() }],
};
state.activeFirmwareFile = 'main/main.c';
renderFirmwareFileSelector();
dom.firmwareState.textContent = 'C';
simulator.reset();
log(`Default board loaded with ${esp32s3Wroom1.name}.`);
animationLoop();
setView(
  new URLSearchParams(window.location.search).get('view') === 'code'
    ? 'code'
    : 'breadboard',
);
if (new URLSearchParams(window.location.search).get('lcd') === 'large')
  openLcdModal();

function renderPalette() {
  dom.palette.replaceChildren();
  const entries = Object.values(componentTypes);
  const query = dom.componentSearch.value.trim().toLowerCase();
  const category = dom.componentTypeFilter.value;
  const visibleEntries = entries.filter((type) => {
    if (type.hiddenPalette) return false;
    if (category && type.category !== category) return false;
    if (!query) return true;
    return [type.id, type.label, type.meta, type.category].some((value) =>
      String(value || '')
        .toLowerCase()
        .includes(query),
    );
  });
  const totalVisible = entries.filter(
    (type) => !type.hiddenPalette && (!category || type.category === category),
  ).length;
  dom.partCount.textContent =
    query || category
      ? `${visibleEntries.length}/${totalVisible}`
      : visibleEntries.length;
  if (!visibleEntries.length) {
    const empty = document.createElement('div');
    empty.className = 'palette-empty';
    empty.textContent = 'No parts found.';
    dom.palette.append(empty);
    return;
  }
  const grouped = new Map();
  for (const type of visibleEntries) {
    const groupName = type.category || 'Other';
    if (!grouped.has(groupName)) grouped.set(groupName, []);
    grouped.get(groupName).push(type);
  }
  for (const [groupName, types] of grouped) {
    const header = document.createElement('div');
    header.className = 'palette-group-heading';
    header.textContent = groupName;
    dom.palette.append(header);
    for (const type of types) {
      const button = document.createElement('button');
      button.className = 'part-button';
      button.type = 'button';
      button.dataset.type = type.id;
      button.draggable = true;
      button.title = `Drag ${type.label} onto the canvas`;
      button.innerHTML = `
        <span class="part-icon" style="background:${type.color}">${shortLabel(type.label)}</span>
        <span>
          <span class="part-title">${type.label}</span>
          <span class="part-meta">${type.meta}</span>
        </span>
      `;
      button.addEventListener('click', () => addPart(type.id));
      button.addEventListener('dragstart', (event) =>
        onPaletteDragStart(event, type.id),
      );
      button.addEventListener('dragend', onPaletteDragEnd);
      dom.palette.append(button);
    }
  }
}

function renderComponentTypeFilter() {
  const categories = [
    ...new Set(
      Object.values(componentTypes)
        .filter((type) => !type.hiddenPalette)
        .map((type) => type.category || 'Other'),
    ),
  ].sort((a, b) => a.localeCompare(b));
  dom.componentTypeFilter.replaceChildren(new Option('All types', ''));
  for (const category of categories) {
    dom.componentTypeFilter.append(new Option(category, category));
  }
}

function bindEvents() {
  dom.leftSidebarToggle.addEventListener('click', () =>
    setSidebarCollapsed('left', !state.sidebars.left),
  );
  dom.rightSidebarToggle.addEventListener('click', () =>
    setSidebarCollapsed('right', !state.sidebars.right),
  );
  dom.componentSearch.addEventListener('input', renderPalette);
  dom.componentTypeFilter.addEventListener('change', renderPalette);
  dom.breadboardTab.addEventListener('click', () => setView('breadboard'));
  dom.codeTab.addEventListener('click', () => setView('code'));
  dom.undoBtn.addEventListener('click', undoActiveView);
  dom.redoBtn.addEventListener('click', redoActiveView);
  dom.runBtn.addEventListener('click', () => {
    if (simulator.running) {
      simulator.setRunning(false);
      dom.runBtn.textContent = 'Run';
      return;
    }
    const result = buildCurrentFirmwareForSimulation();
    if (!result.ok) {
      log('Run stopped because the current firmware did not build.');
      return;
    }
    simulator.reset();
    simulator.setRunning(true);
    dom.runBtn.textContent = 'Pause';
    syncInspectors();
    renderer.draw();
  });
  dom.stepBtn.addEventListener('click', () => {
    simulator.step();
    syncInspectors();
    renderer.draw();
  });
  dom.resetBtn.addEventListener('click', () => {
    simulator.reset();
    simulator.setRunning(true);
    dom.runBtn.textContent = 'Pause';
    syncInspectors();
    renderer.draw();
  });
  dom.clearLogBtn.addEventListener('click', () => {
    clearLogs();
  });
  dom.clearLogModalBtn.addEventListener('click', clearLogs);
  dom.closeLogModalBtn.addEventListener('click', closeLogModal);
  dom.logModal.addEventListener('click', (event) => {
    if (event.target === dom.logModal) closeLogModal();
  });
  dom.lcdModal.addEventListener('click', (event) => {
    if (event.target === dom.lcdModal) closeLcdModal();
  });
  dom.moduleModal.addEventListener('click', (event) => {
    if (event.target === dom.moduleModal) closeModuleModal();
  });
  dom.projectModal.addEventListener('click', (event) => {
    if (event.target === dom.projectModal) closeProjectModal();
  });
  dom.closeModuleModalBtn.addEventListener('click', closeModuleModal);
  dom.cancelModuleModalBtn.addEventListener('click', closeModuleModal);
  dom.applyModuleModalBtn.addEventListener('click', applyModuleModalSelection);
  dom.closeProjectModalBtn.addEventListener('click', closeProjectModal);
  dom.applyProjectLoadBtn.addEventListener('click', loadSelectedSavedProject);
  dom.deleteProjectBtn.addEventListener('click', deleteSelectedSavedProject);
  dom.savedProjectSelect.addEventListener('change', renderSavedProjectMeta);
  dom.closeLcdModalBtn.addEventListener('click', closeLcdModal);
  dom.screenSelect.addEventListener('change', () => {
    state.selectedScreenId = dom.screenSelect.value;
    renderScreenPanel();
    if (!dom.lcdModal.classList.contains('hidden')) syncLcdModal();
  });
  dom.lcdCanvas.addEventListener('click', openLcdModal);
  dom.lcdCanvas.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openLcdModal();
    }
  });
  dom.logOutput.addEventListener('click', openLogModal);
  dom.logOutput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openLogModal();
    }
  });
  dom.compileBtn.addEventListener('click', () => {
    const result = buildCurrentFirmwareForSimulation();
    simulator.setRunning(false);
    dom.runBtn.textContent = 'Run';
    runBrowserBuildWorker();
  });
  dom.firmwareFileSelect.addEventListener('change', () => {
    openFirmwareProjectFile(dom.firmwareFileSelect.value);
  });
  dom.newCFileBtn.addEventListener('click', () =>
    createFirmwareProjectFile('c'),
  );
  dom.newHFileBtn.addEventListener('click', () =>
    createFirmwareProjectFile('h'),
  );
  dom.renameFileBtn.addEventListener('click', renameActiveFirmwareFile);
  dom.deleteFileBtn.addEventListener('click', deleteActiveFirmwareFile);
  dom.downloadCodeBtn.addEventListener('click', downloadCode);
  dom.firmwareFile.addEventListener('change', async () => {
    const file = dom.firmwareFile.files[0];
    if (!file) return;
    await loadFirmwareFile(file);
  });
  dom.appUsedInput.addEventListener('input', () => {
    state.storage.appMaxMb = Number(dom.appUsedInput.value);
    renderStoragePanel();
  });
  dom.storagePartitionInput.addEventListener('input', () => {
    state.storage.storageMaxMb = Number(dom.storagePartitionInput.value);
    renderStoragePanel();
  });
  dom.storageFiles.addEventListener('change', async () => {
    const files = await Promise.all(Array.from(dom.storageFiles.files).map((file) => readStorageUploadFile(file, state.storageUploadPath)));
    upsertStorageFiles(files);
    state.storageUploadPath = '';
    if (files.length) setSidebarBlockCollapsed('storage-card', false);
    renderStoragePanel();
    renderStorageExplorer();
    log(
      `Uploaded ${files.length} storage file${files.length === 1 ? '' : 's'}.`,
    );
    dom.storageFiles.value = '';
  });
  dom.openStorageFilesBtn.addEventListener('click', openStorageModal);
  dom.closeStorageModalBtn.addEventListener('click', closeStorageModal);
  dom.storageModal.addEventListener('click', (event) => {
    if (event.target === dom.storageModal) closeStorageModal();
  });
  dom.storageUpBtn.addEventListener('click', storageGoUp);
  dom.newStorageFolderBtn.addEventListener('click', createStorageFolder);
  dom.newStorageFileBtn.addEventListener('click', createStorageFile);
  dom.uploadStorageIntoFolderBtn.addEventListener('click', () => {
    state.storageUploadPath = state.storagePath;
    dom.storageFiles.click();
  });
  dom.moduleSelect.addEventListener('change', () => {
    setActiveModule(dom.moduleSelect.value);
  });
  dom.canvas.addEventListener('pointerdown', onPointerDown);
  dom.canvas.addEventListener('pointermove', onPointerMove);
  dom.canvas.addEventListener('pointerup', onPointerUp);
  dom.canvas.addEventListener('pointerleave', onPointerUp);
  dom.canvas.addEventListener('pointerleave', hidePinTooltip);
  dom.canvas.addEventListener('wheel', onCanvasWheel, { passive: false });
  dom.canvas.addEventListener('dragover', onCanvasDragOver);
  dom.canvas.addEventListener('dragleave', onCanvasDragLeave);
  dom.canvas.addEventListener('drop', onCanvasDrop);
  dom.centerBoardBtn.addEventListener('click', () => {
    renderer.centerBoard();
    dom.canvas.focus();
  });
  dom.clearBoardBtn.addEventListener('click', clearBreadboard);
  dom.exportBoardBtn.addEventListener('click', exportBreadboard);
  dom.loadBoardBtn.addEventListener('click', () => dom.boardFileInput.click());
  dom.saveProjectBtn.addEventListener('click', saveProjectToLocalStorage);
  dom.loadProjectBtn.addEventListener('click', openProjectModal);
  dom.boardFileInput.addEventListener('change', async () => {
    const file = dom.boardFileInput.files[0];
    if (file) await loadBreadboardFile(file);
    dom.boardFileInput.value = '';
  });
  window.addEventListener('keydown', onGlobalKeyDown);
}

function addPart(type) {
  const offset = state.components.length * 18;
  const point = snapPoint({ x: 260 + (offset % 460), y: 120 + (offset % 280) });
  addPartAt(type, point.x, point.y);
}

function addPartAt(type, x, y) {
  if (type === 'esp32') {
    const existing = state.components.find(
      (component) => component.type === 'esp32',
    );
    if (existing) {
      selectComponent(existing);
      openModuleModal(existing);
      log('Only one ESP32 module is allowed on the board.');
      return existing;
    }
  }
  saveBreadboardHistory();
  const definition = componentTypes[type];
  const initialPosition = clampComponentPositionToBoard(
    {
      type,
      x: 0,
      y: 0,
      rotation: 0,
      properties: { width: definition.width, height: definition.height },
    },
    snapValue(x - definition.width / 2, 18, 76),
    snapValue(y - definition.height / 2, 18, 128),
  );
  const component = createComponent(
    type,
    initialPosition.x,
    initialPosition.y,
    `part-${state.nextComponentId++}`,
  );
  assignComponentName(component);
  state.components.push(component);
  selectComponent(component);
  log(`Added ${component.properties.name}.`);
  if (component.type === 'esp32') openModuleModal(component);
  renderer.draw();
  return component;
}

function assignComponentName(component) {
  if (component.properties.name) return;
  const base = componentNameBase(component.type);
  const used = state.components
    .filter((item) => item.type === component.type)
    .map((item) =>
      Number(
        String(item.properties.name || '').match(
          new RegExp(`^${base}(\\d+)$`),
        )?.[1] || 0,
      ),
    );
  component.properties.name = `${base}${Math.max(0, ...used) + 1}`;
}

function componentNameBase(type) {
  const label = componentTypes[type].label.replace(/[^A-Za-z0-9]/g, '');
  if (type === 'lcd') return 'LCD';
  if (type === 'buckBoost') return 'Regulator';
  return label || 'Part';
}

function syncBreadboardRails() {
  const railPins = railPinsForBoard();
  for (const rail of state.components.filter(
    (component) =>
      component.type === 'railPower' || component.type === 'railGround',
  )) {
    rail.x = state.board.x + 42;
    rail.y =
      rail.type === 'railPower' ? state.board.y + 30 : state.board.y + 50;
    rail.properties.width = Math.max(0, state.board.width - 84);
    rail.properties.pins = railPins.map((pin) => ({
      ...pin,
      label: rail.type === 'railPower' ? 'V+' : 'GND',
      kind: rail.type === 'railPower' ? 'power' : 'ground',
    }));
  }
}

function railPinsForBoard() {
  const railWidth = Math.max(0, state.board.width - 84);
  const count = Math.max(8, Math.ceil(railWidth / 18) + 1);
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index}`,
    label: 'BUS',
    x: Math.min(index * 18, railWidth),
    y: 4,
    kind: 'power',
  }));
}

function saveBreadboardHistory() {
  pushBreadboardUndo(snapshotBreadboard());
  breadboardHistory.redo = [];
}

function pushBreadboardUndo(snapshot) {
  const last = breadboardHistory.undo.at(-1);
  if (last && JSON.stringify(last) === JSON.stringify(snapshot)) return;
  breadboardHistory.undo.push(snapshot);
  breadboardHistory.redo = [];
  if (breadboardHistory.undo.length > 80) breadboardHistory.undo.shift();
}

function snapshotBreadboard() {
  return {
    board: structuredClone(state.board),
    components: structuredClone(state.components),
    wires: structuredClone(state.netlist.wires),
    nextWireId: state.netlist.nextWireId,
    nextComponentId: state.nextComponentId,
    selectedComponentId: state.selectedComponentId,
    selectedWireId: state.selectedWireId,
  };
}

function restoreBreadboard(snapshot) {
  state.board = structuredClone(snapshot.board || state.board);
  state.components = structuredClone(snapshot.components);
  state.netlist.wires = structuredClone(snapshot.wires);
  state.netlist.nextWireId = snapshot.nextWireId;
  state.nextComponentId = snapshot.nextComponentId;
  state.selectedComponentId = snapshot.selectedComponentId;
  state.selectedWireId = snapshot.selectedWireId;
  state.pendingWire = null;
  state.dragging = null;
  state.draggingWireEndpoint = null;
  state.draggingWireRoute = null;
  state.routingWireSegment = null;
  state.resizingBoard = null;
  syncBreadboardRails();
  simulator.components = state.components;
  simulator.evaluateElectrical();
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  syncInspectors();
  renderer.draw();
}

function undoActiveView() {
  if (state.view === 'code') return codeEditor.undo();
  const snapshot = breadboardHistory.undo.pop();
  if (!snapshot) return false;
  breadboardHistory.redo.push(snapshotBreadboard());
  restoreBreadboard(snapshot);
  log('Breadboard undo.');
  return true;
}

function redoActiveView() {
  if (state.view === 'code') return codeEditor.redo();
  const snapshot = breadboardHistory.redo.pop();
  if (!snapshot) return false;
  breadboardHistory.undo.push(snapshotBreadboard());
  restoreBreadboard(snapshot);
  log('Breadboard redo.');
  return true;
}

function clearBreadboard() {
  saveBreadboardHistory();
  state.components = state.components.filter(
    (component) =>
      component.type === 'railPower' || component.type === 'railGround',
  );
  state.netlist = new Netlist();
  syncBreadboardRails();
  state.selectedComponentId = null;
  state.selectedWireId = null;
  state.pendingWire = null;
  state.dragging = null;
  state.draggingWireEndpoint = null;
  state.draggingWireRoute = null;
  state.routingWireSegment = null;
  state.resizingBoard = null;
  simulator.components = state.components;
  simulator.netlist = state.netlist;
  simulator.evaluateElectrical();
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  syncInspectors();
  renderer.draw();
  log('Breadboard cleared.');
}

function exportBreadboard() {
  const filename = promptForName(
    'Name this breadboard export',
    'esp32-breadboard',
    '.json',
  );
  if (!filename) return;
  const payload = {
    version: 1,
    board: structuredClone(state.board),
    nextComponentId: state.nextComponentId,
    components: structuredClone(state.components),
    netlist: {
      ...state.netlist.toJSON(),
      nextWireId: state.netlist.nextWireId,
    },
  };
  downloadText(filename, JSON.stringify(payload, null, 2), 'application/json');
  log(`Breadboard JSON exported: ${filename}`);
}

function saveProjectToLocalStorage() {
  saveActiveFirmwareFile({ format: isCSourceFile(state.activeFirmwareFile) });
  state.storage.appUsedMb = estimateAppUsedMb();
  const name = promptForName('Name this saved project', projectDisplayName());
  if (!name) return;
  try {
    const projects = readSavedProjects();
    const snapshot = createProjectSnapshot(name);
    projects.unshift(snapshot);
    const trimmed = projects.slice(0, 30);
    window.localStorage.setItem(savedProjectsKey, JSON.stringify(trimmed));
    log(`Project saved locally: ${snapshot.name}`);
  } catch (error) {
    log(`Project save failed: ${error.message}`);
  }
}

function openProjectModal() {
  renderSavedProjectList();
  dom.projectModal.classList.remove('hidden');
  dom.savedProjectSelect.focus();
}

function closeProjectModal() {
  dom.projectModal.classList.add('hidden');
  dom.canvas.focus();
}

function renderSavedProjectList() {
  const projects = readSavedProjects();
  dom.savedProjectSelect.replaceChildren();
  for (const project of projects) {
    const option = document.createElement('option');
    option.value = project.id;
    option.textContent = project.name;
    dom.savedProjectSelect.append(option);
  }
  dom.applyProjectLoadBtn.disabled = projects.length === 0;
  dom.deleteProjectBtn.disabled = projects.length === 0;
  renderSavedProjectMeta();
}

function renderSavedProjectMeta() {
  const project = readSavedProjects().find(
    (item) => item.id === dom.savedProjectSelect.value,
  );
  if (!project) {
    dom.savedProjectMeta.textContent = 'No saved projects.';
    return;
  }
  const fileCount = project.firmwareProject?.files?.length || 0;
  const partCount =
    project.components?.filter(
      (component) => !componentTypes[component.type]?.locked,
    ).length || 0;
  dom.savedProjectMeta.textContent = `${new Date(project.savedAt).toLocaleString()} · ${partCount} parts · ${fileCount} code files`;
}

function loadSelectedSavedProject() {
  const project = readSavedProjects().find(
    (item) => item.id === dom.savedProjectSelect.value,
  );
  if (!project) return;
  restoreWholeProject(project);
  closeProjectModal();
  log(`Project loaded: ${project.name}`);
}

function deleteSelectedSavedProject() {
  const id = dom.savedProjectSelect.value;
  if (!id) return;
  const projects = readSavedProjects().filter((project) => project.id !== id);
  window.localStorage.setItem(savedProjectsKey, JSON.stringify(projects));
  renderSavedProjectList();
  log('Saved project deleted.');
}

function readSavedProjects() {
  try {
    const projects = JSON.parse(
      window.localStorage.getItem(savedProjectsKey) || '[]',
    );
    return Array.isArray(projects) ? projects : [];
  } catch {
    return [];
  }
}

function createProjectSnapshot(name = projectDisplayName()) {
  return {
    version: 1,
    id: `project-${Date.now()}`,
    name,
    savedAt: new Date().toISOString(),
    board: structuredClone(state.board),
    viewport: structuredClone(state.viewport),
    nextComponentId: state.nextComponentId,
    components: structuredClone(state.components),
    netlist: {
      ...state.netlist.toJSON(),
      nextWireId: state.netlist.nextWireId,
    },
    storage: structuredClone(state.storage),
    firmwareProject: structuredClone(state.firmwareProject),
    activeFirmwareFile: state.activeFirmwareFile,
    view: state.view,
  };
}

async function loadBreadboardFile(file) {
  try {
    const payload = JSON.parse(await file.text());
    const nextState = normalizeBreadboardPayload(payload);
    saveBreadboardHistory();
    state.board = nextState.board;
    state.components = nextState.components;
    state.netlist = nextState.netlist;
    state.nextComponentId = nextState.nextComponentId;
    state.selectedComponentId = null;
    state.selectedWireId = null;
    state.pendingWire = null;
    state.dragging = null;
    state.draggingWireEndpoint = null;
    state.draggingWireRoute = null;
    state.routingWireSegment = null;
    state.resizingBoard = null;
    syncBreadboardRails();
    simulator.components = state.components;
    simulator.netlist = state.netlist;
    simulator.setRunning(false);
    dom.runBtn.textContent = 'Run';
    simulator.evaluateElectrical();
    renderPropertyInspector();
    renderModuleSelector();
    renderModuleFacts();
    renderStoragePanel();
    syncInspectors();
    renderer.draw();
    log(`Loaded breadboard JSON: ${file.name}`);
  } catch (error) {
    log(`Breadboard load failed: ${error.message}`);
  }
}

function normalizeBreadboardPayload(payload) {
  if (
    !payload ||
    !Array.isArray(payload.components) ||
    !payload.netlist ||
    !Array.isArray(payload.netlist.wires)
  ) {
    throw new Error('Invalid breadboard JSON.');
  }
  const components = payload.components.map((component) =>
    normalizeComponent(component),
  );
  ensureRailComponent(components, 'railPower');
  ensureRailComponent(components, 'railGround');
  const ids = new Set(components.map((component) => component.id));
  const netlist = new Netlist();
  netlist.wires = payload.netlist.wires
    .filter(
      (wire) =>
        wire?.from &&
        wire?.to &&
        ids.has(wire.from.componentId) &&
        ids.has(wire.to.componentId),
    )
    .map((wire, index) => ({
      id: typeof wire.id === 'string' ? wire.id : `wire-${index + 1}`,
      from: {
        componentId: String(wire.from.componentId),
        pinId: String(wire.from.pinId),
      },
      to: {
        componentId: String(wire.to.componentId),
        pinId: String(wire.to.pinId),
      },
      color: /^#[0-9a-f]{6}$/i.test(wire.color || '') ? wire.color : undefined,
      route: Array.isArray(wire.route)
        ? wire.route
            .filter(
              (point) =>
                Number.isFinite(Number(point?.x)) &&
                Number.isFinite(Number(point?.y)),
            )
            .map((point) => ({ x: Number(point.x), y: Number(point.y) }))
        : [],
    }));
  netlist.nextWireId = Math.max(
    Number(payload.netlist.nextWireId) || 1,
    1 +
      Math.max(
        0,
        ...netlist.wires.map((wire) =>
          Number(String(wire.id).match(/\d+$/)?.[0] || 0),
        ),
      ),
  );
  const nextComponentId = Math.max(
    Number(payload.nextComponentId) || 1,
    1 +
      Math.max(
        0,
        ...components.map((component) =>
          Number(String(component.id).match(/\d+$/)?.[0] || 0),
        ),
      ),
  );
  return {
    board: normalizeBoard(payload.board),
    components,
    netlist,
    nextComponentId,
  };
}

function restoreWholeProject(project) {
  const nextState = normalizeBreadboardPayload(project);
  saveBreadboardHistory();
  state.board = nextState.board;
  state.viewport = structuredClone(project.viewport || { x: 0, y: 0, zoom: 1 });
  state.components = nextState.components;
  state.netlist = nextState.netlist;
  state.nextComponentId = nextState.nextComponentId;
  state.storage = normalizeStorage(project.storage);
  state.firmwareProject = normalizeFirmwareProject(project.firmwareProject);
  state.activeFirmwareFile =
    state.firmwareProject.files.find(
      (file) => file.name === project.activeFirmwareFile,
    )?.name || chooseInitialFirmwareFile(state.firmwareProject.files).name;
  state.selectedComponentId = null;
  state.selectedWireId = null;
  state.pendingWire = null;
  state.dragging = null;
  state.draggingWireEndpoint = null;
  state.draggingWireRoute = null;
  state.routingWireSegment = null;
  state.resizingBoard = null;
  syncBreadboardRails();
  simulator.components = state.components;
  simulator.netlist = state.netlist;
  simulator.setRunning(false);
  dom.runBtn.textContent = 'Run';
  renderFirmwareFileSelector();
  codeEditor.setValue(currentFirmwareFile()?.content || '');
  codeEditor.clearHistory();
  firmware.compileC(simulatorFirmwareSource());
  simulator.reset();
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  syncInspectors();
  renderer.resize();
  setView(project.view === 'code' ? 'code' : 'breadboard');
}

function normalizeStorage(storage) {
  const files = Array.isArray(storage?.files)
    ? storage.files.map((file) => ({
        name: String(file.name || 'file'),
        size: Number(file.size) || 0,
        content: typeof file.content === 'string' ? file.content : '',
        binary: Boolean(file.binary),
        type: String(file.type || ''),
      }))
    : [];
  const folders = Array.isArray(storage?.folders)
    ? storage.folders.map(cleanStoragePath).filter(Boolean)
    : [];
  return {
    appUsedMb: Number(storage?.appUsedMb) || 0.86,
    appMaxMb: Number(storage?.appMaxMb) || 4,
    storageMaxMb: Number(storage?.storageMaxMb) || 8,
    files,
    folders: [...new Set(folders)],
    activeFileName: files.some((file) => file.name === storage?.activeFileName)
      ? storage.activeFileName
      : files[0]?.name || '',
  };
}

function normalizeFirmwareProject(project) {
  if (project?.files?.length) {
    return {
      name: String(project.name || 'esp32-project'),
      files: project.files.map((file) => ({
        name: normalizeZipPath(file.name || 'main/main.c'),
        content: String(file.content || ''),
      })),
    };
  }
  return {
    name: 'default',
    files: [{ name: 'main/main.c', content: codeEditor.getValue() }],
  };
}

function projectDisplayName() {
  const module = panelModule();
  const base =
    state.firmwareProject?.name?.replace(/\.(zip|json)$/i, '') ||
    module?.name ||
    'ESP32 project';
  return `${base} ${new Date().toLocaleString()}`;
}

function ensureRailComponent(components, type) {
  if (components.some((component) => component.type === type)) return;
  const id = `part-${state.nextComponentId++}`;
  const component = createComponent(type, 0, 0, id);
  assignComponentName(component);
  components.unshift(component);
}

function normalizeComponent(component) {
  if (!componentTypes[component?.type])
    throw new Error(`Unknown component type: ${component?.type || 'missing'}.`);
  return {
    id: String(component.id || `part-${state.nextComponentId++}`),
    type: component.type,
    x: Number(component.x) || 0,
    y: Number(component.y) || 0,
    rotation: Number(component.rotation) || 0,
    properties: { ...(component.properties || {}) },
    state: { ...(component.state || {}) },
  };
}

function normalizeBoard(board) {
  return {
    x: Number(board?.x) || 24,
    y: Number(board?.y) || 42,
    width: Math.max(620, Number(board?.width) || 980),
    height: Math.max(360, Number(board?.height) || 578),
  };
}

function renderFirmwareFileSelector() {
  const files = state.firmwareProject?.files || [];
  dom.firmwareFileSelect.replaceChildren();
  for (const file of files) {
    const option = document.createElement('option');
    option.value = file.name;
    option.textContent = file.name;
    dom.firmwareFileSelect.append(option);
  }
  dom.firmwareFileSelect.value = state.activeFirmwareFile || '';
  dom.firmwareFileSelect.disabled = files.length <= 1;
  dom.deleteFileBtn.disabled = files.length <= 1;
  dom.renameFileBtn.disabled = files.length === 0;
  dom.activeFileName.textContent = state.activeFirmwareFile || 'main/main.c';
  dom.projectName.textContent =
    state.firmwareProject?.name || 'ESP-IDF simulated target';
  codeEditor.setFileName(state.activeFirmwareFile || 'main/main.c');
}

function openFirmwareProjectFile(name) {
  if (!state.firmwareProject || name === state.activeFirmwareFile) return;
  saveActiveFirmwareFile({ format: isCSourceFile(state.activeFirmwareFile) });
  const file = state.firmwareProject.files.find((entry) => entry.name === name);
  if (!file) return;
  state.activeFirmwareFile = file.name;
  codeEditor.setValue(file.content);
  codeEditor.clearHistory();
  renderFirmwareFileSelector();
  dom.editorStatus.textContent = `Editing ${file.name}`;
  codeEditor.focus();
}

function saveActiveFirmwareFile({ format = false } = {}) {
  const file = currentFirmwareFile();
  if (!file) return;
  file.content = format ? codeEditor.format() : codeEditor.getValue();
}

function buildCurrentFirmwareForSimulation() {
  saveActiveFirmwareFile({ format: isCSourceFile(state.activeFirmwareFile) });
  const source = simulatorFirmwareSource();
  const result = firmware.compileC(source);
  state.storage.appUsedMb = estimateAppUsedMb();
  renderStoragePanel();
  dom.firmwareState.textContent = result.ok ? 'C' : 'Error';
  dom.editorStatus.textContent = result.ok
    ? 'Simulator build succeeded'
    : 'Build failed';
  return { ...result, source };
}

function runBrowserBuildWorker() {
  ensureFirmwareProject();
  if (!window.Worker) {
    log('Browser build worker unavailable in this browser.');
    return;
  }
  buildWorker ||= new Worker(new URL('./espidf_build_worker.js', import.meta.url), { type: 'module' });
  const id = buildWorkerNextId++;
  buildWorker.onmessage = (event) => {
    if (event.data?.id !== id) return;
    const diagnostics = event.data.diagnostics || [];
    if (diagnostics.length) {
      log(`Browser ESP-IDF project analysis: ${diagnostics.join(' ')}`);
    } else {
      log('Browser ESP-IDF project analysis passed.');
    }
    if (event.data?.message) log(event.data.message);
  };
  buildWorker.postMessage({
    id,
    model: (panelModule() || activeModule || esp32s3Wroom1).id,
    project: state.firmwareProject,
  });
}

function currentFirmwareFile() {
  return (
    state.firmwareProject?.files.find(
      (entry) => entry.name === state.activeFirmwareFile,
    ) || null
  );
}

function simulatorFirmwareSource() {
  const active = currentFirmwareFile();
  const files = state.firmwareProject?.files || [];
  const entry =
    active && isCompilableCFile(active.name)
      ? active
      : files.find((file) => /(^|\/)main\.c$/i.test(file.name)) ||
        files.find((file) => /\.c$/i.test(file.name)) ||
        active || { name: 'main/main.c', content: codeEditor.getValue() };
  return expandProjectIncludes(entry.content, entry.name);
}

function expandProjectIncludes(source, fromName, seen = new Set()) {
  const files = state.firmwareProject?.files || [];
  const currentDir = fromName.includes('/')
    ? fromName.slice(0, fromName.lastIndexOf('/') + 1)
    : '';
  return source.replace(/^\s*#include\s+"([^"]+)"/gm, (line, includeName) => {
    const match =
      files.find((file) => file.name === `${currentDir}${includeName}`) ||
      files.find((file) => file.name === includeName) ||
      files.find((file) => file.name.split('/').at(-1) === includeName);
    if (!match || seen.has(match.name)) return line;
    seen.add(match.name);
    return `/* BEGIN ${match.name} */\n${expandProjectIncludes(match.content, match.name, seen)}\n/* END ${match.name} */`;
  });
}

function isCSourceFile(name) {
  return /\.(c|cpp|h|hpp)$/i.test(name || '');
}

function isCompilableCFile(name) {
  return /\.(c|cpp)$/i.test(name || '');
}

function chooseInitialFirmwareFile(files) {
  return (
    files.find((file) => /(^|\/)main\.c$/i.test(file.name)) ||
    files.find((file) => /\.c$/i.test(file.name)) ||
    files[0]
  );
}

function createFirmwareProjectFile(extension) {
  saveActiveFirmwareFile({ format: isCSourceFile(state.activeFirmwareFile) });
  ensureFirmwareProject();
  const base = extension === 'h' ? 'include/user' : 'main/source';
  const name = uniqueProjectFilename(
    `${base}${nextProjectFileNumber(extension)}.${extension}`,
  );
  const content =
    extension === 'h'
      ? `#pragma once\n\n`
      : `${localHeaderInclude()}\nvoid ${name.split('/').at(-1).replace(/\W+/g, '_').replace(/_c$/, '')}_task(void) {\n    \n}\n`;
  state.firmwareProject.files.push({ name, content });
  state.activeFirmwareFile = name;
  renderFirmwareFileSelector();
  codeEditor.setValue(state.firmwareProject.files.at(-1).content);
  codeEditor.clearHistory();
  dom.editorStatus.textContent = `Created ${name}`;
  setView('code');
  codeEditor.focus();
  log(`Created firmware file: ${name}`);
}

function renameActiveFirmwareFile() {
  saveActiveFirmwareFile({ format: isCSourceFile(state.activeFirmwareFile) });
  const file = currentFirmwareFile();
  if (!file) return;
  const nextName = promptForProjectFilename(
    'Rename file',
    file.name,
    file.name,
  );
  if (!nextName || nextName === file.name) return;
  if (
    state.firmwareProject.files.some(
      (entry) => entry !== file && entry.name === nextName,
    )
  ) {
    dom.editorStatus.textContent = 'Rename failed';
    log(`Rename failed: ${nextName} already exists.`);
    return;
  }
  const oldName = file.name;
  file.name = nextName;
  state.activeFirmwareFile = nextName;
  renderFirmwareFileSelector();
  dom.editorStatus.textContent = `Renamed to ${nextName}`;
  log(`Renamed firmware file: ${oldName} -> ${nextName}`);
}

function deleteActiveFirmwareFile() {
  saveActiveFirmwareFile({ format: isCSourceFile(state.activeFirmwareFile) });
  const files = state.firmwareProject?.files || [];
  if (files.length <= 1) {
    dom.editorStatus.textContent = 'Keep at least one file';
    return;
  }
  const index = files.findIndex(
    (file) => file.name === state.activeFirmwareFile,
  );
  if (index < 0) return;
  const [removed] = files.splice(index, 1);
  const nextFile = files[Math.min(index, files.length - 1)] || files[0];
  state.activeFirmwareFile = nextFile.name;
  renderFirmwareFileSelector();
  codeEditor.setValue(nextFile.content);
  codeEditor.clearHistory();
  dom.editorStatus.textContent = `Deleted ${removed.name}`;
  log(`Deleted firmware file: ${removed.name}`);
}

function ensureFirmwareProject() {
  if (state.firmwareProject?.files?.length) return;
  state.firmwareProject = {
    name: 'esp32-project',
    files: [{ name: 'main/main.c', content: codeEditor.getValue() }],
  };
  state.activeFirmwareFile = 'main/main.c';
}

function nextProjectFileNumber(extension) {
  const count =
    (state.firmwareProject?.files || []).filter((file) =>
      file.name.endsWith(`.${extension}`),
    ).length + 1;
  return count;
}

function uniqueProjectFilename(name) {
  const files = state.firmwareProject?.files || [];
  if (!files.some((file) => file.name === name)) return name;
  const dot = name.lastIndexOf('.');
  const base = dot >= 0 ? name.slice(0, dot) : name;
  const extension = dot >= 0 ? name.slice(dot) : '';
  let index = 2;
  while (files.some((file) => file.name === `${base}-${index}${extension}`))
    index += 1;
  return `${base}-${index}${extension}`;
}

function headerBasename() {
  return (
    state.firmwareProject?.files
      .find((file) => /\.h(pp)?$/i.test(file.name))
      ?.name.split('/')
      .at(-1) || 'driver/gpio.h'
  );
}

function localHeaderInclude() {
  const header = state.firmwareProject?.files.find((file) =>
    /\.h(pp)?$/i.test(file.name),
  );
  return header ? `#include "${header.name.split('/').at(-1)}"\n` : '';
}

function downloadCode() {
  saveActiveFirmwareFile({ format: isCSourceFile(state.activeFirmwareFile) });
  ensureFirmwareProject();
  const filename = promptForName(
    'Name this firmware ZIP',
    projectZipFilename(),
    '.zip',
  );
  if (!filename) return;
  downloadBlob(filename, createZipBlob(state.firmwareProject.files));
  dom.editorStatus.textContent = 'Project ZIP downloaded';
  log(`Firmware project ZIP downloaded: ${filename}`);
}

async function loadFirmwareFile(file) {
  try {
    if (file.name.toLowerCase().endsWith('.zip')) {
      const entries = await loadEspIdfZip(file);
      state.firmwareProject = { name: file.name, files: entries };
      state.activeFirmwareFile = chooseInitialFirmwareFile(entries).name;
      renderFirmwareFileSelector();
      codeEditor.setValue(currentFirmwareFile().content);
      codeEditor.clearHistory();
      const result = firmware.compileC(simulatorFirmwareSource());
      dom.firmwareState.textContent = result.ok ? 'ZIP' : 'Error';
      dom.editorStatus.textContent = `${entries.length} files loaded`;
      setView('code');
      log(`Loaded ESP-IDF ZIP with ${entries.length} C/H files.`);
      return;
    }
    if (/\.(c|h|txt)$/i.test(file.name)) {
      const source = await file.text();
      state.firmwareProject = {
        name: file.name,
        files: [{ name: file.name, content: source }],
      };
      state.activeFirmwareFile = file.name;
      renderFirmwareFileSelector();
      codeEditor.setValue(source);
      codeEditor.clearHistory();
      const result = firmware.compileC(simulatorFirmwareSource());
      dom.firmwareState.textContent = result.ok ? 'C' : 'Error';
      dom.editorStatus.textContent = `${file.name} loaded`;
      setView('code');
      log(`Loaded source file: ${file.name}`);
      return;
    }
    const artifact = await firmware.loadArtifact(file);
    state.firmwareProject = null;
    state.activeFirmwareFile = null;
    renderFirmwareFileSelector();
    dom.firmwareState.textContent = artifact.kind.toUpperCase();
  } catch (error) {
    dom.firmwareState.textContent = 'Error';
    dom.editorStatus.textContent = 'Upload failed';
    log(`Upload failed: ${error.message}`);
  }
}

function renderModuleSelector() {
  const selectedModule = panelModule();
  const esp32OnBoard = Boolean(boardEsp32Component());
  populateModuleSelect(
    dom.moduleSelect,
    selectedModule?.id || '',
    esp32OnBoard ? 'Select ESP32 model' : 'Place ESP32 module',
  );
  dom.moduleSelect.disabled = !esp32OnBoard;
  dom.moduleSelect.classList.toggle('hidden', !esp32OnBoard);
}

function populateModuleSelect(select, selectedId = '', placeholderText = '') {
  const families = new Map();
  for (const module of esp32Modules) {
    if (!families.has(module.chip)) families.set(module.chip, []);
    families.get(module.chip).push(module);
  }
  select.replaceChildren();
  if (placeholderText) {
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = placeholderText;
    placeholder.selected = !selectedId;
    select.append(placeholder);
  }
  for (const [chip, modules] of families) {
    const group = document.createElement('optgroup');
    group.label = chip;
    for (const module of modules) {
      const option = document.createElement('option');
      option.value = module.id;
      option.textContent = module.name;
      option.selected = module.id === selectedId;
      group.append(option);
    }
    select.append(group);
  }
}

function setActiveModule(moduleId) {
  if (!moduleId) return;
  const module = getModuleById(moduleId);
  const component = boardEsp32Component();
  if (component) {
    saveBreadboardHistory();
    applyModuleToComponent(component, module);
    window.localStorage.setItem('esp32-sim-last-module', module.id);
  } else {
    return;
  }
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  log(
    component
      ? `${component.id} model set to ${module.name}.`
      : `Default ESP32 model set to ${module.name}.`,
  );
  renderer.draw();
}

function applyModuleToComponent(component, module) {
  const oldPins = component.properties.pins || componentTypes.esp32.pins;
  const oldLabelsById = new Map(oldPins.map((pin) => [pin.id, pin.label]));
  component.properties.moduleId = module.id;
  component.properties.moduleName = module.name;
  component.properties.family = module.family;
  component.properties.chip = module.chip;
  component.properties.flash = module.flash;
  component.properties.psram = module.psram;
  component.properties.antenna = module.antenna;
  component.properties.radio = module.radio;
  component.properties.usb = module.usb;
  const footprint = buildEsp32Footprint(module);
  component.properties.width = footprint.width;
  component.properties.height = footprint.height;
  component.properties.pins = footprint.pins;
  remapEsp32WirePins(component, oldLabelsById);
}

function selectedEsp32Component() {
  const component = state.components.find(
    (item) => item.id === state.selectedComponentId,
  );
  return component?.type === 'esp32' ? component : null;
}

function boardEsp32Component() {
  return state.components.find((item) => item.type === 'esp32') || null;
}

function panelModule() {
  const component = boardEsp32Component();
  return component
    ? component.properties.moduleId
      ? getModuleById(component.properties.moduleId)
      : null
    : null;
}

function renderModuleFacts() {
  const module = panelModule();
  dom.title.textContent = 'ESP32 simulator';
  if (!module) {
    const hasEsp32 = Boolean(boardEsp32Component());
    dom.moduleSubtitle.textContent = hasEsp32
      ? 'Select a model for this ESP32 module'
      : 'Place an ESP32 module';
    dom.moduleChip.textContent = hasEsp32 ? 'Unselected' : 'Place module';
    dom.moduleFacts.replaceChildren();
    const rows = hasEsp32
      ? [['Model', 'Select from dropdown']]
      : [['Model', 'No ESP32 on board']];
    for (const row of rows) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = row[0];
      dd.textContent = row[1];
      dom.moduleFacts.append(dt, dd);
    }
    return;
  }
  dom.moduleSubtitle.textContent = `${module.name} selected, ${module.radio}, firmware and circuit lab`;
  dom.moduleChip.textContent = module.chip;
  dom.moduleFacts.replaceChildren();
  for (const row of moduleFactRows(module)) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = row[0];
    dd.textContent = row[1];
    dom.moduleFacts.append(dt, dd);
  }
}

function renderStoragePanel() {
  const module = panelModule();
  if (!module) {
    for (const input of [dom.appUsedInput, dom.storagePartitionInput])
      input.disabled = true;
    dom.appUsedValue.textContent = 'MB';
    dom.storagePartitionValue.textContent = 'MB';
    dom.storageSummary.innerHTML = `<div class="storage-line warn">Select ESP32 model for storage limits.</div>`;
    renderStorageFilesPanel();
    return;
  }
  const flashMb = moduleCapacityMb(module.flash);
  const psramMb = moduleCapacityMb(module.psram);
  state.storage.appUsedMb = estimateAppUsedMb();
  state.storage.appMaxMb = clamp(state.storage.appMaxMb, 0, flashMb);
  state.storage.storageMaxMb = clamp(state.storage.storageMaxMb, 0, flashMb);

  dom.appUsedInput.max = flashMb.toFixed(2);
  dom.appUsedInput.disabled = false;
  dom.appUsedInput.value = state.storage.appMaxMb.toFixed(2);
  dom.storagePartitionInput.max = flashMb.toFixed(2);
  dom.storagePartitionInput.disabled = false;
  dom.storagePartitionInput.value = state.storage.storageMaxMb.toFixed(2);

  const filesMb = storageFilesMb();
  const flashReservedMb = state.storage.appMaxMb + state.storage.storageMaxMb;
  const storagePct =
    state.storage.storageMaxMb > 0
      ? Math.min(100, (filesMb / state.storage.storageMaxMb) * 100)
      : 0;
  const appPct =
    state.storage.appMaxMb > 0
      ? Math.min(100, (state.storage.appUsedMb / state.storage.appMaxMb) * 100)
      : 0;
  const status = storageStatus({
    module,
    flashMb,
    psramMb,
    filesMb,
    flashReservedMb,
  });
  const psramUsedMb = estimatePsramUsedMb(psramMb);
  const psramAvailableMb = Math.max(0, psramMb - psramUsedMb);

  dom.appUsedValue.textContent = 'MB';
  dom.storagePartitionValue.textContent = 'MB';
  renderStorageSummary(status, filesMb, flashReservedMb, flashMb, psramMb, psramUsedMb, psramAvailableMb, storagePct, appPct);
  renderStorageFilesPanel();
}

function renderStorageSummary(status, filesMb, flashReservedMb, flashMb, psramMb, psramUsedMb, psramAvailableMb, storagePct, appPct) {
  const flashFreeMb = Math.max(0, flashMb - flashReservedMb);
  dom.storageSummary.innerHTML = `
    <div class="storage-usage-row"><span>App used</span><strong>${formatCompactMb(state.storage.appUsedMb)} / ${formatCompactMb(state.storage.appMaxMb)}</strong></div>
    <div class="storage-meter" aria-label="App usage"><span style="width:${appPct}%"></span></div>
    <div class="storage-usage-row"><span>Files used</span><strong>${formatCompactMb(filesMb)} / ${formatCompactMb(state.storage.storageMaxMb)}</strong></div>
    <div class="storage-meter" aria-label="File storage usage"><span style="width:${storagePct}%"></span></div>
    <div class="storage-line ${status.level}">${status.text}</div>
    <div class="storage-line"><span>Flash</span><strong>${formatCompactMb(flashReservedMb)} reserved · ${formatCompactMb(flashFreeMb)} free</strong></div>
    <div class="storage-line"><span>Files</span><strong>${state.storage.files.length} file${state.storage.files.length === 1 ? '' : 's'} · ${state.storage.folders.length} folder${state.storage.folders.length === 1 ? '' : 's'}</strong></div>
    <div class="storage-line"><span>PSRAM</span><strong>${formatCompactMb(psramAvailableMb)} available of ${formatCompactMb(psramMb)}${psramUsedMb ? ` · ${formatCompactMb(psramUsedMb)} used` : ''}</strong></div>
  `;
}

function renderStorageSummaryOnly() {
  const module = panelModule();
  if (!module) return;
  const flashMb = moduleCapacityMb(module.flash);
  const psramMb = moduleCapacityMb(module.psram);
  const filesMb = storageFilesMb();
  const flashReservedMb = state.storage.appMaxMb + state.storage.storageMaxMb;
  const storagePct = state.storage.storageMaxMb > 0 ? Math.min(100, (filesMb / state.storage.storageMaxMb) * 100) : 0;
  const appPct = state.storage.appMaxMb > 0 ? Math.min(100, (state.storage.appUsedMb / state.storage.appMaxMb) * 100) : 0;
  const psramUsedMb = estimatePsramUsedMb(psramMb);
  const psramAvailableMb = Math.max(0, psramMb - psramUsedMb);
  renderStorageSummary(storageStatus({ module, flashMb, psramMb, filesMb, flashReservedMb }), filesMb, flashReservedMb, flashMb, psramMb, psramUsedMb, psramAvailableMb, storagePct, appPct);
}

function storageFilesMb() {
  return state.storage.files.reduce((total, file) => total + Number(file.size || 0), 0) / 1048576;
}

function estimatePsramUsedMb(psramMb) {
  if (!psramMb) return 0;
  const source = simulatorFirmwareSource();
  let used = 0;
  if (/MALLOC_CAP_SPIRAM|ps_malloc|heap_caps_malloc/i.test(source)) used += 0.5;
  if (/lvgl|LVGL|draw_buf|framebuffer|frame_buffer/i.test(source)) used += 0.75;
  if (/camera|esp_camera|PIXFORMAT|FRAMESIZE/i.test(source) || state.components.some((component) => component.type === 'camera')) used += 1.5;
  if (state.components.some((component) => ['lcd', 'tft240x240', 'glcd128x64'].includes(component.type))) used += 0.25;
  return Math.min(psramMb, used);
}

function renderStorageFilesPanel() {
  const files = state.storage.files;
  if (!files.some((file) => file.name === state.storage.activeFileName)) {
    state.storage.activeFileName = files[0]?.name || '';
  }
  dom.openStorageFilesBtn.textContent = `View files (${files.length})`;
}

function openStorageModal() {
  dom.storageModal.classList.remove('hidden');
  renderStorageExplorer();
}

function closeStorageModal() {
  dom.storageModal.classList.add('hidden');
}

function renderStorageExplorer() {
  if (!dom.storageExplorerList) return;
  const current = cleanStoragePath(state.storagePath);
  state.storagePath = current;
  dom.storagePathLabel.textContent = `/${current}`;
  dom.storageUpBtn.disabled = !current;
  const folders = childStorageFolders(current);
  const files = state.storage.files.filter((file) => storageParentPath(file.name) === current);
  dom.storageExplorerList.replaceChildren();
  if (!folders.length && !files.length) {
    const empty = document.createElement('div');
    empty.className = 'storage-explorer-empty';
    empty.textContent = 'No files in this folder.';
    dom.storageExplorerList.append(empty);
    return;
  }
  for (const folder of folders) {
    dom.storageExplorerList.append(storageExplorerRow({
      icon: '▸',
      name: storageBaseName(folder),
      meta: 'Folder',
      open: () => {
        state.storagePath = folder;
        renderStorageExplorer();
      },
      remove: () => deleteStorageFolder(folder),
    }));
  }
  for (const file of files) {
    dom.storageExplorerList.append(storageExplorerRow({
      icon: file.binary ? '◼' : '□',
      name: storageBaseName(file.name),
      meta: formatBytes(file.size),
      open: null,
      remove: () => deleteStorageFile(file.name),
    }));
  }
}

function storageExplorerRow({ icon, name, meta, open, remove }) {
  const row = document.createElement('div');
  row.className = 'storage-explorer-row';
  const iconEl = document.createElement('span');
  iconEl.textContent = icon;
  const nameButton = document.createElement('button');
  nameButton.className = 'mini-button storage-explorer-name';
  nameButton.type = 'button';
  nameButton.textContent = name;
  nameButton.disabled = !open;
  if (open) nameButton.addEventListener('click', open);
  const metaEl = document.createElement('span');
  metaEl.className = 'storage-explorer-meta';
  metaEl.textContent = meta;
  const deleteButton = document.createElement('button');
  deleteButton.className = 'mini-button danger-button';
  deleteButton.type = 'button';
  deleteButton.textContent = 'Delete';
  deleteButton.addEventListener('click', remove);
  row.append(iconEl, nameButton, metaEl, deleteButton);
  return row;
}

function storageGoUp() {
  state.storagePath = storageParentPath(state.storagePath);
  renderStorageExplorer();
}

function createStorageFolder() {
  const name = promptForName('New storage folder', 'folder');
  if (!name) return;
  const path = uniqueStorageFolder(joinStoragePath(state.storagePath, name));
  state.storage.folders.push(path);
  renderStoragePanel();
  renderStorageExplorer();
  log(`Storage folder created: ${path}`);
}

function createStorageFile() {
  const name = promptForName('New storage file', 'file.txt');
  if (!name) return;
  const path = uniqueStorageFilename(joinStoragePath(state.storagePath, name));
  state.storage.files.push({ name: path, size: 0, type: 'text/plain', binary: false, content: '' });
  state.storage.activeFileName = path;
  renderStoragePanel();
  renderStorageExplorer();
  log(`Storage file added: ${path}`);
}

function deleteStorageFile(name) {
  state.storage.files = state.storage.files.filter((file) => file.name !== name);
  state.storage.activeFileName = state.storage.files[0]?.name || '';
  renderStoragePanel();
  renderStorageExplorer();
  log(`Storage file deleted: ${name}`);
}

function deleteStorageFolder(path) {
  const prefix = `${path}/`;
  state.storage.folders = state.storage.folders.filter((folder) => folder !== path && !folder.startsWith(prefix));
  state.storage.files = state.storage.files.filter((file) => !file.name.startsWith(prefix));
  renderStoragePanel();
  renderStorageExplorer();
  log(`Storage folder deleted: ${path}`);
}

async function readStorageUploadFile(file, basePath = '') {
  const uploadName = file.webkitRelativePath || file.name;
  const name = uniqueStorageFilename(joinStoragePath(basePath, uploadName));
  const binary = !isEditableStorageFile(name, file.type);
  return {
    name,
    size: file.size,
    type: file.type || '',
    binary,
    content: binary ? '' : await file.text(),
  };
}

function isEditableStorageFile(name, type = '') {
  if (type.startsWith('text/')) return true;
  return /\.(txt|json|csv|tsv|log|md|html|css|js|c|h|cpp|hpp|xml|ini|cfg|conf|yaml|yml)$/i.test(name);
}

function upsertStorageFiles(files) {
  for (const file of files) {
    state.storage.files = state.storage.files.filter((item) => item.name !== file.name);
    state.storage.files.push(file);
    for (const folder of storageAncestorFolders(file.name)) {
      if (!state.storage.folders.includes(folder)) state.storage.folders.push(folder);
    }
  }
  state.storage.activeFileName = files[0]?.name || state.storage.files[0]?.name || '';
}

function uniqueStorageFilename(name, currentName = '') {
  const clean = cleanStoragePath(name) || 'file';
  if (clean === currentName) return clean;
  if (!state.storage.files.some((file) => file.name === clean)) return clean;
  const dot = clean.lastIndexOf('.');
  const base = dot >= 0 ? clean.slice(0, dot) : clean;
  const extension = dot >= 0 ? clean.slice(dot) : '';
  let index = 2;
  while (state.storage.files.some((file) => file.name === `${base}-${index}${extension}`)) index += 1;
  return `${base}-${index}${extension}`;
}

function uniqueStorageFolder(path) {
  const clean = cleanStoragePath(path) || 'folder';
  if (!state.storage.folders.includes(clean)) return clean;
  let index = 2;
  while (state.storage.folders.includes(`${clean}-${index}`)) index += 1;
  return `${clean}-${index}`;
}

function childStorageFolders(parent) {
  const prefix = parent ? `${parent}/` : '';
  const folders = new Set();
  for (const folder of state.storage.folders) {
    if (storageParentPath(folder) === parent) folders.add(folder);
  }
  for (const file of state.storage.files) {
    if (!file.name.startsWith(prefix)) continue;
    const rest = file.name.slice(prefix.length);
    if (rest.includes('/')) folders.add(`${prefix}${rest.split('/')[0]}`);
  }
  return [...folders].sort((a, b) => a.localeCompare(b));
}

function storageAncestorFolders(path) {
  const parts = cleanStoragePath(path).split('/').filter(Boolean);
  const folders = [];
  for (let index = 1; index < parts.length; index += 1) {
    folders.push(parts.slice(0, index).join('/'));
  }
  return folders;
}

function storageParentPath(path) {
  const clean = cleanStoragePath(path);
  const slash = clean.lastIndexOf('/');
  return slash > 0 ? clean.slice(0, slash) : '';
}

function storageBaseName(path) {
  const clean = cleanStoragePath(path);
  return clean.split('/').filter(Boolean).pop() || '/';
}

function joinStoragePath(parent, child) {
  return cleanStoragePath([parent, child].filter(Boolean).join('/'));
}

function cleanStoragePath(path) {
  return String(path || '')
    .replace(/\\/g, '/')
    .split('/')
    .filter((part) => part && part !== '.' && part !== '..')
    .join('/');
}

function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value >= 1048576) return `${(value / 1048576).toFixed(2)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${value} B`;
}

function storageStatus({ module, flashMb, psramMb, filesMb, flashReservedMb }) {
  if (state.storage.appUsedMb > state.storage.appMaxMb)
    return { level: 'danger', text: 'App used exceeds app max.' };
  if (filesMb > state.storage.storageMaxMb)
    return { level: 'danger', text: 'Uploaded files exceed storage max.' };
  if (flashReservedMb > flashMb)
    return { level: 'danger', text: 'App max + storage max exceeds flash.' };
  return { level: 'ok', text: 'Storage layout fits selected module.' };
}

function estimateAppUsedMb() {
  const files = state.firmwareProject?.files || [
    { content: codeEditor.getValue() },
  ];
  const sourceBytes = files.reduce(
    (total, file) => total + new Blob([file.content || '']).size,
    0,
  );
  const estimatedBytes = 720 * 1024 + sourceBytes * 3.2;
  return Number((estimatedBytes / 1048576).toFixed(2));
}

function setView(view) {
  if (view !== 'code') view = 'breadboard';
  state.view = view;
  dom.breadboardTab.classList.toggle('active', view === 'breadboard');
  dom.codeTab.classList.toggle('active', view === 'code');
  dom.breadboardTab.setAttribute(
    'aria-selected',
    String(view === 'breadboard'),
  );
  dom.codeTab.setAttribute('aria-selected', String(view === 'code'));
  dom.canvasWrap.classList.toggle('hidden', view === 'code');
  dom.codeWorkbench.classList.toggle('hidden', view !== 'code');
  if (view === 'code') dom.codeEditor.focus();
  renderer.draw();
}

function setSidebarCollapsed(side, collapsed) {
  state.sidebars[side] = collapsed;
  const leftCollapsed = state.sidebars.left;
  const rightCollapsed = state.sidebars.right;
  dom.workspace.classList.toggle('left-collapsed', leftCollapsed);
  dom.workspace.classList.toggle('right-collapsed', rightCollapsed);
  dom.leftSidebarToggle.textContent = leftCollapsed ? '›' : '‹';
  dom.rightSidebarToggle.textContent = rightCollapsed ? '‹' : '›';
  dom.leftSidebarToggle.title = leftCollapsed
    ? 'Open parts sidebar'
    : 'Collapse parts sidebar';
  dom.rightSidebarToggle.title = rightCollapsed
    ? 'Open inspector sidebar'
    : 'Collapse inspector sidebar';
  dom.leftSidebarToggle.setAttribute('aria-label', dom.leftSidebarToggle.title);
  dom.rightSidebarToggle.setAttribute(
    'aria-label',
    dom.rightSidebarToggle.title,
  );
  window.requestAnimationFrame(() => renderer.resize());
}

function initializeCollapsibleBlocks() {
  state.collapsedBlocks = new Set(['storage-card']);
  window.localStorage.setItem(
    'esp32-sim-collapsed-blocks',
    JSON.stringify([...state.collapsedBlocks]),
  );
  for (const heading of document.querySelectorAll('.collapsible-heading')) {
    const block = heading.closest('.sidebar-block, .log-section');
    const key = heading.dataset.collapseTarget || block?.dataset.collapseKey || block?.classList[1] || '';
    if (!block || !key) continue;
    block.dataset.collapseKey = key;
    heading.addEventListener('click', (event) => {
      if (event.target.closest('button') && event.target !== heading) return;
      toggleSidebarBlock(block);
    });
    heading.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      toggleSidebarBlock(block);
    });
    applySidebarBlockCollapsed(block, state.collapsedBlocks.has(key));
  }
}

function toggleSidebarBlock(block) {
  const key = block.dataset.collapseKey;
  if (!key) return;
  const collapsed = !block.classList.contains('collapsed');
  applySidebarBlockCollapsed(block, collapsed);
  if (collapsed) state.collapsedBlocks.add(key);
  else state.collapsedBlocks.delete(key);
  window.localStorage.setItem(
    'esp32-sim-collapsed-blocks',
    JSON.stringify([...state.collapsedBlocks]),
  );
}

function applySidebarBlockCollapsed(block, collapsed) {
  block.classList.toggle('collapsed', collapsed);
  const heading = block.querySelector('.collapsible-heading');
  if (heading) heading.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
}

function setSidebarBlockCollapsed(key, collapsed) {
  const block = document.querySelector(`[data-collapse-key="${key}"]`);
  if (!block) return;
  applySidebarBlockCollapsed(block, collapsed);
  if (collapsed) state.collapsedBlocks.add(key);
  else state.collapsedBlocks.delete(key);
  window.localStorage.setItem(
    'esp32-sim-collapsed-blocks',
    JSON.stringify([...state.collapsedBlocks]),
  );
}

function loadCollapsedBlocks() {
  try {
    const value = JSON.parse(window.localStorage.getItem('esp32-sim-collapsed-blocks') || '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function onPointerDown(event) {
  hidePinTooltip();
  const point = renderer.pointerFromEvent(event);
  state.pointer = point;
  const hit = renderer.hitTest(point);
  if (!hit) {
    state.pendingWire = null;
    state.draggingWireEndpoint = null;
    state.draggingWireRoute = null;
    state.routingWireSegment = null;
    state.panning = renderer.screenPointFromEvent(event);
    dom.canvas.setPointerCapture(event.pointerId);
    clearSelection();
    return;
  }
  dom.canvas.setPointerCapture(event.pointerId);
  if (hit.kind === 'board-resize') {
    state.resizingBoard = {
      snapshot: snapshotBreadboard(),
      side: hit.side || 'right',
      startX: state.board.x,
      startRight: state.board.x + state.board.width,
      startPointerX: point.x,
      startWidth: state.board.width,
      startHeight: state.board.height,
    };
    state.pendingWire = null;
    state.draggingWireEndpoint = null;
    state.draggingWireRoute = null;
    state.routingWireSegment = null;
    clearSelection();
    renderer.draw();
    return;
  }
  if (hit.kind === 'wire-route-point') {
    saveBreadboardHistory();
    selectWire(hit.wire);
    state.pendingWire = null;
    state.draggingWireEndpoint = null;
    state.routingWireSegment = null;
    state.draggingWireRoute = { wireId: hit.wire.id, index: hit.index };
    renderer.draw();
    return;
  }
  if (hit.kind === 'wire-segment') {
    selectWire(hit.wire);
    state.pendingWire = null;
    state.draggingWireEndpoint = null;
    state.draggingWireRoute = null;
    state.routingWireSegment = {
      wireId: hit.wire.id,
      segmentIndex: hit.segmentIndex,
      startPoint: point,
    };
    renderer.draw();
    return;
  }
  if (hit.kind === 'wire') {
    selectWire(hit.wire);
    return;
  }
  if (hit.kind === 'wire-endpoint') {
    saveBreadboardHistory();
    selectWire(hit.wire);
    state.draggingWireEndpoint = {
      wireId: hit.wire.id,
      endpoint: hit.endpoint,
    };
    const fixedEndpoint = hit.endpoint === 'from' ? hit.wire.to : hit.wire.from;
    state.pendingWire = { from: { ...fixedEndpoint } };
    renderer.draw();
    return;
  }
  if (hit.kind === 'pin') {
    if (state.draggingWireEndpoint) {
      saveBreadboardHistory();
      state.netlist.updateWireEndpoint(
        state.draggingWireEndpoint.wireId,
        state.draggingWireEndpoint.endpoint,
        { componentId: hit.component.id, pinId: hit.pin.id },
      );
      state.pendingWire = null;
      state.draggingWireEndpoint = null;
      state.draggingWireRoute = null;
      state.routingWireSegment = null;
      log('Wire endpoint moved.');
    } else if (state.pendingWire) {
      saveBreadboardHistory();
      state.netlist.addWire(state.pendingWire.from, {
        componentId: hit.component.id,
        pinId: hit.pin.id,
      });
      log('Wire connected.');
      state.pendingWire = null;
    } else {
      state.pendingWire = {
        from: { componentId: hit.component.id, pinId: hit.pin.id },
      };
    }
    renderer.draw();
    return;
  }
  if (hit.component.type === 'button') {
    hit.component.properties.pressed = true;
    log('Button pressed.');
  }
  selectComponent(hit.component);
  state.dragging = {
    component: hit.component,
    offsetX: point.x - hit.component.x,
    offsetY: point.y - hit.component.y,
    startX: point.x,
    startY: point.y,
    snapshot: snapshotBreadboard(),
  };
}

function onPointerMove(event) {
  const point = renderer.pointerFromEvent(event);
  state.pointer = point;
  if (state.panning) {
    hidePinTooltip();
    const screenPoint = renderer.screenPointFromEvent(event);
    renderer.panBy(
      screenPoint.x - state.panning.x,
      screenPoint.y - state.panning.y,
    );
    state.panning = screenPoint;
    return;
  }
  if (state.resizingBoard) {
    hidePinTooltip();
    const limits = boardResizeLimits();
    const nextHeight = Math.max(360, limits.minHeight, point.y - state.board.y);
    if (state.resizingBoard.side === 'left') {
      const right = state.resizingBoard.startRight;
      const maxLeft = Math.min(limits.maxLeft, right - 620);
      state.board.x = Math.min(snapValue(point.x, 18, 24), maxLeft);
      state.board.width = right - state.board.x;
      remapRailWirePinsForLeftResize();
    } else {
      state.board.width = Math.max(
        620,
        limits.minWidth,
        point.x - state.board.x,
      );
    }
    state.board.height = nextHeight;
    syncBreadboardRails();
    simulator.evaluateElectrical();
    syncInspectors();
    renderer.draw();
    return;
  }
  if (state.draggingWireRoute) {
    hidePinTooltip();
    state.netlist.updateWireRoutePoint(
      state.draggingWireRoute.wireId,
      state.draggingWireRoute.index,
      snapPoint(point),
    );
    renderer.draw();
    return;
  }
  if (state.routingWireSegment) {
    hidePinTooltip();
    const dx = point.x - state.routingWireSegment.startPoint.x;
    const dy = point.y - state.routingWireSegment.startPoint.y;
    if (Math.hypot(dx, dy) > 6 / state.viewport.zoom) {
      saveBreadboardHistory();
      const routeIndex = state.netlist.insertWireRoutePoint(
        state.routingWireSegment.wireId,
        state.routingWireSegment.segmentIndex,
        snapPoint(point),
      );
      if (routeIndex >= 0) {
        state.draggingWireRoute = {
          wireId: state.routingWireSegment.wireId,
          index: routeIndex,
        };
      }
      state.routingWireSegment = null;
      renderer.draw();
    }
    return;
  }
  if (state.dragging) {
    hidePinTooltip();
    if (!componentTypes[state.dragging.component.type].locked) {
      const nextPosition = clampComponentPositionToBoard(
        state.dragging.component,
        snapValue(point.x - state.dragging.offsetX, 18, 76),
        snapValue(point.y - state.dragging.offsetY, 18, 128),
      );
      state.dragging.component.x = nextPosition.x;
      state.dragging.component.y = nextPosition.y;
    }
  }
  updatePinTooltip(event, point);
  renderer.draw();
}

function boardResizeLimits() {
  const padding = 52;
  let minX = state.board.x + state.board.width - 620;
  let maxX = state.board.x + 620;
  let maxY = state.board.y + 360;
  for (const component of state.components) {
    if (componentTypes[component.type]?.locked) continue;
    const bounds = componentBounds(component);
    const centerX = component.x + bounds.width / 2;
    const left = centerX - bounds.width / 2;
    const right = centerX + bounds.width / 2;
    const bottom = component.y + bounds.height;
    minX = Math.min(minX, left - padding);
    maxX = Math.max(maxX, right + padding);
    maxY = Math.max(maxY, bottom + padding);
  }
  for (const wire of state.netlist.wires) {
    for (const point of wire.route || []) {
      minX = Math.min(minX, Number(point.x) - padding);
      maxX = Math.max(maxX, Number(point.x) + padding);
      maxY = Math.max(maxY, Number(point.y) + padding);
    }
  }
  return {
    maxLeft: minX,
    minWidth: Math.max(620, maxX - state.board.x),
    minHeight: Math.max(360, maxY - state.board.y),
  };
}

function remapRailWirePinsForLeftResize() {
  const snapshot = state.resizingBoard?.snapshot;
  if (!snapshot || state.resizingBoard.side !== 'left') return;
  const offsetPins = Math.round(
    (state.resizingBoard.startX - state.board.x) / 18,
  );
  const railIds = new Set(
    snapshot.components
      .filter(
        (component) =>
          component.type === 'railPower' || component.type === 'railGround',
      )
      .map((component) => component.id),
  );
  const maxRailPinIndex = railPinsForBoard().length - 1;
  state.netlist.wires = snapshot.wires.map((wire) => ({
    ...structuredClone(wire),
    from: remapRailEndpoint(wire.from, railIds, offsetPins, maxRailPinIndex),
    to: remapRailEndpoint(wire.to, railIds, offsetPins, maxRailPinIndex),
  }));
}

function remapRailEndpoint(endpoint, railIds, offsetPins, maxRailPinIndex) {
  if (!railIds.has(endpoint.componentId)) return { ...endpoint };
  const match = String(endpoint.pinId).match(/^p(\d+)$/);
  if (!match) return { ...endpoint };
  const nextIndex = clamp(Number(match[1]) + offsetPins, 0, maxRailPinIndex);
  return { ...endpoint, pinId: `p${nextIndex}` };
}

function clampComponentPositionToBoard(component, x, y) {
  const size = componentDimensions(component);
  const bounds = componentBounds({ ...component, x, y });
  const margin = 12;
  const minCenterX = state.board.x + margin + bounds.width / 2;
  const maxCenterX =
    state.board.x + state.board.width - margin - bounds.width / 2;
  const minCenterY = state.board.y + margin + bounds.height / 2;
  const maxCenterY = state.board.y + state.board.height - margin - bounds.height / 2;
  const fallbackCenterX = state.board.x + state.board.width / 2;
  const fallbackCenterY = state.board.y + state.board.height / 2;
  const centerX = x + size.width / 2;
  const centerY = y + size.height / 2;
  return {
    x:
      clamp(
        centerX,
        Math.min(minCenterX, fallbackCenterX),
        Math.max(maxCenterX, fallbackCenterX),
      ) -
      size.width / 2,
    y:
      clamp(
        centerY,
        Math.min(minCenterY, fallbackCenterY),
        Math.max(maxCenterY, fallbackCenterY),
      ) -
      size.height / 2,
  };
}

function onPointerUp(event) {
  const point = renderer.pointerFromEvent(event);
  state.routingWireSegment = null;
  if (state.draggingWireRoute) {
    state.netlist.updateWireRoutePoint(
      state.draggingWireRoute.wireId,
      state.draggingWireRoute.index,
      snapPoint(point),
    );
    state.draggingWireRoute = null;
    renderer.draw();
  }
  if (state.draggingWireEndpoint) {
    const hit = renderer.hitTest(point);
    if (hit?.kind === 'pin') {
      saveBreadboardHistory();
      state.netlist.updateWireEndpoint(
        state.draggingWireEndpoint.wireId,
        state.draggingWireEndpoint.endpoint,
        { componentId: hit.component.id, pinId: hit.pin.id },
      );
      log('Wire endpoint moved.');
      simulator.evaluateElectrical();
      syncInspectors();
    }
    state.pendingWire = null;
    state.draggingWireEndpoint = null;
    state.draggingWireRoute = null;
    renderer.draw();
  }
  state.panning = null;
  if (state.resizingBoard) {
    if (state.resizingBoard.side === 'left') {
      const right = state.resizingBoard.startRight;
      const limits = boardResizeLimits();
      const maxLeft = Math.min(limits.maxLeft, right - 620);
      state.board.x = Math.min(snapValue(state.board.x, 18, 24), maxLeft);
      state.board.width = right - state.board.x;
      remapRailWirePinsForLeftResize();
    } else {
      state.board.width = snapValue(state.board.width, 18, 980);
    }
    state.board.height = snapValue(state.board.height, 18, 578);
    syncBreadboardRails();
    const before = state.resizingBoard.snapshot;
    if (
      before &&
      JSON.stringify(before.board) !== JSON.stringify(state.board)
    ) {
      pushBreadboardUndo(before);
      log(
        `Breadboard resized to ${state.board.width} x ${state.board.height}.`,
      );
    }
  }
  state.resizingBoard = null;
  if (state.dragging?.component.type === 'button') {
    state.dragging.component.properties.pressed = false;
    log('Button released.');
  }
  if (
    state.dragging &&
    state.dragging.component.type !== 'button' &&
    isInteractiveInput(state.dragging.component)
  ) {
    const moved = Math.hypot(
      point.x - state.dragging.startX,
      point.y - state.dragging.startY,
    );
    if (moved < 6 / state.viewport.zoom) {
      saveBreadboardHistory();
      updateInteractiveInputFromClick(state.dragging.component, point);
      simulator.evaluateElectrical();
      syncInspectors();
      renderer.draw();
    }
  }
  if (
    state.dragging &&
    state.dragging.component.type !== 'button' &&
    !componentTypes[state.dragging.component.type].locked
  ) {
    const before = state.dragging.snapshot;
    if (
      before &&
      JSON.stringify(before.components) !== JSON.stringify(state.components)
    ) {
      pushBreadboardUndo(before);
    }
  }
  state.dragging = null;
  try {
    if (event.pointerId !== undefined)
      dom.canvas.releasePointerCapture(event.pointerId);
  } catch {
    // Pointer capture may already be released by the browser.
  }
}

function isInteractiveInput(component) {
  return [
    'toggleSwitch',
    'slideSwitch',
    'dipSwitch',
    'potentiometer',
    'joystick',
    'rotaryEncoder',
  ].includes(component.type);
}

function updateInteractiveInputFromClick(component, point) {
  if (component.type === 'toggleSwitch' || component.type === 'slideSwitch') {
    component.properties.on = !component.properties.on;
    log(`${component.properties.name || componentTypes[component.type].label} ${component.properties.on ? 'on' : 'off'}.`);
    return;
  }
  const local = localPointForComponent(component, point);
  const width = component.properties.width || componentTypes[component.type].width;
  const height = component.properties.height || componentTypes[component.type].height;
  if (component.type === 'potentiometer') {
    component.properties.position = clamp(local.x / Math.max(1, width), 0, 1);
    log(`Potentiometer wiper set to ${Math.round(component.properties.position * 100)}%.`);
    return;
  }
  if (component.type === 'dipSwitch') {
    const states = Array.isArray(component.properties.states)
      ? [...component.properties.states]
      : [false, false, false, false];
    const index = clamp(Math.floor((local.x / Math.max(1, width)) * 4), 0, 3);
    states[index] = !states[index];
    component.properties.states = states;
    log(`DIP switch ${index + 1} ${states[index] ? 'on' : 'off'}.`);
    return;
  }
  if (component.type === 'joystick') {
    component.properties.x = clamp(local.x / Math.max(1, width), 0, 1);
    component.properties.y = clamp(local.y / Math.max(1, height), 0, 1);
    component.properties.pressed = local.y > height * 0.72;
    log('Joystick position updated.');
    return;
  }
  if (component.type === 'rotaryEncoder') {
    const delta = local.x >= width / 2 ? 1 : -1;
    component.properties.position = Math.max(0, Number(component.properties.position || 0) + delta);
    component.properties.pressed = local.y > height * 0.62;
    log(`Rotary encoder moved to ${component.properties.position}.`);
  }
}

function localPointForComponent(component, point) {
  const width = component.properties.width || componentTypes[component.type].width;
  const height = component.properties.height || componentTypes[component.type].height;
  const cx = component.x + width / 2;
  const cy = component.y + height / 2;
  const rotation = ((((component.rotation || 0) % 360) + 360) % 360 * Math.PI) / 180;
  const dx = point.x - cx;
  const dy = point.y - cy;
  const x = dx * Math.cos(-rotation) - dy * Math.sin(-rotation) + width / 2;
  const y = dx * Math.sin(-rotation) + dy * Math.cos(-rotation) + height / 2;
  return { x, y };
}

function updatePinTooltip(event, point = renderer.pointerFromEvent(event)) {
  if (
    state.pendingWire ||
    state.draggingWireEndpoint ||
    state.draggingWireRoute
  ) {
    hidePinTooltip();
    return;
  }
  const hit = renderer.hitTestPin(point);
  if (!hit) {
    hidePinTooltip();
    return;
  }
  const screen = renderer.screenPointFromEvent(event);
  const stateText = pinStateText(hit.component, hit.pin);
  const componentName =
    hit.component.properties.name || componentTypes[hit.component.type].label;
  const title = document.createElement('strong');
  title.textContent = componentName;
  const line = document.createElement('span');
  line.textContent = `${hit.pin.label}: ${stateText}`;
  dom.pinTooltip.replaceChildren(title, line);
  dom.pinTooltip.style.left = `${screen.x + 12}px`;
  dom.pinTooltip.style.top = `${screen.y + 12}px`;
  dom.pinTooltip.classList.remove('hidden');
}

function hidePinTooltip() {
  dom.pinTooltip.classList.add('hidden');
}

function pinStateText(component, pin) {
  if (component.type === 'esp32' && pin.kind === 'gpio')
    return simulator.gpio.get(pin.label) ? 'HIGH' : 'LOW';
  if (pin.kind === 'power' || pin.kind === 'anode')
    return simulator.readRailVoltage() > 0 ? 'HIGH' : 'LOW';
  if (pin.kind === 'ground' || pin.kind === 'cathode') return 'LOW';
  return 'LOW';
}

function onCanvasWheel(event) {
  event.preventDefault();
  renderer.zoomAt(renderer.screenPointFromEvent(event), event.deltaY);
}

function onPaletteDragStart(event, type) {
  state.paletteDragType = type;
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData('text/plain', type);
  event.currentTarget.classList.add('dragging');
}

function onPaletteDragEnd(event) {
  state.paletteDragType = null;
  event.currentTarget.classList.remove('dragging');
  dom.canvas.classList.remove('drop-target');
}

function onCanvasDragOver(event) {
  const type =
    event.dataTransfer.getData('text/plain') || state.paletteDragType;
  if (!componentTypes[type]) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  dom.canvas.classList.add('drop-target');
}

function onCanvasDragLeave(event) {
  if (event.currentTarget.contains(event.relatedTarget)) return;
  dom.canvas.classList.remove('drop-target');
}

function onCanvasDrop(event) {
  const type =
    event.dataTransfer.getData('text/plain') || state.paletteDragType;
  if (!componentTypes[type]) return;
  event.preventDefault();
  const point = renderer.pointerFromEvent(event);
  const snapped = snapPoint(point);
  addPartAt(type, snapped.x, snapped.y);
  state.paletteDragType = null;
  dom.canvas.classList.remove('drop-target');
}

function selectComponent(component) {
  state.selectedComponentId = component?.id || null;
  state.selectedWireId = null;
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  renderer.draw();
}

function selectWire(wire) {
  state.selectedWireId = wire?.id || null;
  state.selectedComponentId = null;
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  renderer.draw();
}

function clearSelection() {
  state.selectedComponentId = null;
  state.selectedWireId = null;
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  renderer.draw();
}

function renderPropertyInspector() {
  const component = state.components.find(
    (item) => item.id === state.selectedComponentId,
  );
  dom.propertyInspector.replaceChildren();
  if (state.selectedWireId) {
    const wire = state.netlist.wires.find(
      (item) => item.id === state.selectedWireId,
    );
    dom.selectedType.textContent = 'Wire';
    if (wire) {
      const colorRow = document.createElement('div');
      colorRow.className = 'property-row';
      const colorInputId = `prop-${wire.id}-color`;
      const colorLabel = document.createElement('label');
      colorLabel.htmlFor = colorInputId;
      colorLabel.textContent = 'Color';
      const colorInput = document.createElement('input');
      colorInput.id = colorInputId;
      colorInput.type = 'color';
      colorInput.value = /^#[0-9a-f]{6}$/i.test(wire.color || '')
        ? wire.color
        : defaultWireColor(wire);
      colorInput.addEventListener('input', () => {
        saveBreadboardHistory();
        wire.color = colorInput.value;
        renderer.draw();
      });
      colorRow.append(colorLabel, colorInput);
      dom.propertyInspector.append(colorRow);
    }
    const empty = document.createElement('div');
    empty.className = 'empty-inspector';
    empty.textContent =
      'Drag endpoints to pins, or drag a wire segment to route it.';
    dom.propertyInspector.append(empty);
    return;
  }
  if (!component) {
    dom.selectedType.textContent = 'None';
    const empty = document.createElement('div');
    empty.className = 'empty-inspector';
    empty.textContent = 'Select a part on the canvas.';
    dom.propertyInspector.append(empty);
    return;
  }
  const definition = componentTypes[component.type];
  dom.selectedType.textContent = component.properties.name || definition.label;
  const editable = definition.editable || [];
  const nameRow = document.createElement('div');
  nameRow.className = 'property-row';
  const nameInputId = `prop-${component.id}-name`;
  const nameLabel = document.createElement('label');
  nameLabel.htmlFor = nameInputId;
  nameLabel.textContent = 'Name';
  const nameInput = document.createElement('input');
  nameInput.id = nameInputId;
  nameInput.type = 'text';
  nameInput.value = component.properties.name || definition.label;
  nameInput.maxLength = 32;
  nameInput.addEventListener('input', () => {
    saveBreadboardHistory();
    component.properties.name =
      nameInput.value.trim() || componentNameBase(component.type);
    dom.selectedType.textContent = component.properties.name;
    renderer.draw();
  });
  nameRow.append(nameLabel, nameInput);
  dom.propertyInspector.append(nameRow);
  if (component.type === 'esp32') {
    const modelRow = document.createElement('div');
    modelRow.className = 'property-readout';
    const label = document.createElement('span');
    label.textContent = 'Model';
    const value = document.createElement('strong');
    value.textContent = component.properties.moduleName || 'Select model';
    modelRow.append(label, value);
    dom.propertyInspector.append(modelRow);
  }
  const rotationRow = document.createElement('div');
  rotationRow.className = 'rotation-controls';
  rotationRow.innerHTML = `
    <button class="mini-button" type="button" data-rotate="-90">Rotate Left</button>
    <strong>${component.rotation || 0}°</strong>
    <button class="mini-button" type="button" data-rotate="90">Rotate Right</button>
  `;
  for (const button of rotationRow.querySelectorAll('button')) {
    button.addEventListener('click', () =>
      rotateComponent(component, Number(button.dataset.rotate)),
    );
  }
  dom.propertyInspector.append(rotationRow);
  if (!editable.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-inspector';
    empty.textContent = 'No editable values.';
    dom.propertyInspector.append(empty);
    return;
  }
  for (const field of editable) {
    const row = document.createElement('div');
    row.className = 'property-row';
    const id = `prop-${component.id}-${field.key}`;
    const label = document.createElement('label');
    label.htmlFor = id;
    label.textContent = field.unit
      ? `${field.label} (${field.unit})`
      : field.label;
    const input = document.createElement('input');
    input.id = id;
    input.type = field.type || 'number';
    if (field.min !== undefined) input.min = field.min;
    if (field.max !== undefined) input.max = field.max;
    if (isBatteryComponent(component) && field.key === 'storedMah')
      input.max = Number(component.properties.capacityMah);
    if (field.step !== undefined) input.step = field.step;
    if (input.type === 'checkbox') input.checked = Boolean(component.properties[field.key]);
    else input.value = component.properties[field.key];
    input.addEventListener('input', () => {
      saveBreadboardHistory();
      component.properties[field.key] =
        input.type === 'checkbox'
          ? input.checked
          : input.type === 'number'
            ? Number(input.value)
            : input.value;
      normalizeBatteryCharge(component);
      simulator.evaluateElectrical();
      syncInspectors();
      renderer.draw();
    });
    row.append(label, input);
    dom.propertyInspector.append(row);
  }
  if (!definition.locked) {
    const deleteButton = document.createElement('button');
    deleteButton.className = 'secondary-button danger-button';
    deleteButton.type = 'button';
    deleteButton.textContent = 'Delete Component';
    deleteButton.addEventListener('click', () => deleteSelectedComponent());
    dom.propertyInspector.append(deleteButton);
  }
}

function normalizeBatteryCharge(component) {
  if (!isBatteryComponent(component)) return;
  const capacity = Math.max(1, Number(component.properties.capacityMah) || 1);
  const stored = Number(component.properties.storedMah);
  component.properties.capacityMah = capacity;
  component.properties.storedMah = Math.max(
    0,
    Math.min(Number.isFinite(stored) ? stored : capacity, capacity),
  );
}

function isBatteryComponent(component) {
  return component.type === 'battery' || component.type === 'liIonBattery';
}

function rotateComponent(component, delta) {
  saveBreadboardHistory();
  component.rotation =
    ((((component.rotation || 0) + delta) % 360) + 360) % 360;
  component.x = snapValue(component.x, 18, 76);
  component.y = snapValue(component.y, 18, 128);
  renderPropertyInspector();
  renderer.draw();
  log(
    `Rotated ${component.properties.name || componentTypes[component.type].label} to ${component.rotation}°.`,
  );
}

function onGlobalKeyDown(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (event.shiftKey) redoActiveView();
    else undoActiveView();
    return;
  }
  if (event.key === 'Escape' && !dom.logModal.classList.contains('hidden')) {
    closeLogModal();
    return;
  }
  if (event.key === 'Escape' && !dom.lcdModal.classList.contains('hidden')) {
    closeLcdModal();
    return;
  }
  if (event.key === 'Escape' && !dom.moduleModal.classList.contains('hidden')) {
    closeModuleModal();
    return;
  }
  if (event.key === 'Escape' && !dom.storageModal.classList.contains('hidden')) {
    closeStorageModal();
    return;
  }
  if (
    event.key === 'Escape' &&
    !dom.projectModal.classList.contains('hidden')
  ) {
    closeProjectModal();
    return;
  }
  if (state.view === 'code') return;
  if (
    event.target &&
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)
  )
    return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Escape') {
    state.pendingWire = null;
    state.draggingWireEndpoint = null;
    state.draggingWireRoute = null;
    state.routingWireSegment = null;
    renderer.draw();
    return;
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (state.selectedWireId) {
      saveBreadboardHistory();
      if (!state.netlist.removeWire(state.selectedWireId)) return;
      log('Wire deleted.');
      selectWire(null);
      simulator.evaluateElectrical();
      syncInspectors();
      renderer.draw();
      return;
    }
    if (deleteSelectedComponent()) {
      event.preventDefault();
      return;
    }
    return;
  }
  const rotateKey = event.key.toLowerCase() === 'r' || event.key === ' ';
  if (!rotateKey) return;
  const component = state.components.find(
    (item) => item.id === state.selectedComponentId,
  );
  if (!component) return;
  event.preventDefault();
  rotateComponent(component, event.shiftKey ? -90 : 90);
}

function deleteSelectedComponent() {
  const component = state.components.find(
    (item) => item.id === state.selectedComponentId,
  );
  if (!component || componentTypes[component.type].locked) return false;
  saveBreadboardHistory();
  state.netlist.removeWiresForComponent(component.id);
  state.components = state.components.filter(
    (item) => item.id !== component.id,
  );
  state.selectedComponentId = null;
  renderPropertyInspector();
  renderModuleSelector();
  renderModuleFacts();
  renderStoragePanel();
  simulator.components = state.components;
  simulator.evaluateElectrical();
  syncInspectors();
  renderer.draw();
  log(
    `Deleted ${component.properties.name || componentTypes[component.type].label}.`,
  );
  return true;
}

function syncLogs() {
  const text = logs.slice(-80).join('\n');
  dom.logOutput.textContent = text;
  dom.logModalOutput.textContent = logs.join('\n');
  requestAnimationFrame(() => {
    dom.logOutput.scrollTop = dom.logOutput.scrollHeight;
    dom.logModalOutput.scrollTop = dom.logModalOutput.scrollHeight;
  });
}

function clearLogs() {
  logs.length = 0;
  syncLogs();
}

function openLogModal() {
  syncLogs();
  dom.logModal.classList.remove('hidden');
  dom.closeLogModalBtn.focus();
}

function closeLogModal() {
  dom.logModal.classList.add('hidden');
  dom.logOutput.focus();
}

function openLcdModal() {
  if (!selectedScreenComponent()) return;
  syncLcdModal();
  dom.lcdModal.classList.remove('hidden');
  dom.closeLcdModalBtn.focus();
}

function closeLcdModal() {
  dom.lcdModal.classList.add('hidden');
  dom.lcdCanvas.focus();
}

function screenComponents() {
  const screenTypes = new Set([
    'lcd',
    'tft240x240',
    'oled128x64',
    'glcd128x64',
    'charLcd16x2',
    'sevenSegment',
    'fourDigitSevenSegment',
    'ledMatrix',
  ]);
  return state.components.filter((component) => screenTypes.has(component.type));
}

function selectedScreenComponent() {
  const screens = screenComponents();
  if (!screens.length) return null;
  const selected = screens.find((component) => component.id === state.selectedScreenId);
  if (selected) return selected;
  state.selectedScreenId = screens[0].id;
  return screens[0];
}

function renderScreenPanel() {
  const screens = screenComponents();
  const selected = selectedScreenComponent();
  const signature = screens.map((component) => `${component.id}:${component.properties.name || component.type}`).join('|');
  if (signature !== state.screenSelectSignature) {
    state.screenSelectSignature = signature;
    dom.screenSelect?.replaceChildren();
    for (const screen of screens) {
      const option = document.createElement('option');
      option.value = screen.id;
      option.textContent = screen.properties.name || componentTypes[screen.type].label;
      dom.screenSelect?.append(option);
    }
  }
  dom.screenSelect?.classList.toggle('hidden', screens.length <= 1);
  dom.screenEmpty?.classList.toggle('hidden', Boolean(selected));
  dom.lcdCanvas?.classList.toggle('hidden', !selected);
  if (!selected) {
    if (dom.screenTitle) dom.screenTitle.textContent = 'Screen';
    if (dom.lcdStatus) dom.lcdStatus.textContent = 'Place screen';
    return;
  }
  if (dom.screenSelect) dom.screenSelect.value = selected.id;
  if (dom.screenTitle) dom.screenTitle.textContent = componentTypes[selected.type].category === 'Displays' ? 'Screen' : 'Output';
  if (dom.lcdStatus) dom.lcdStatus.textContent = componentTypes[selected.type].label;
  if (dom.lcdCanvas) drawScreenPreview(dom.lcdCanvas, selected);
}

function openModuleModal(component) {
  state.moduleModalComponentId = component.id;
  const saved = window.localStorage.getItem('esp32-sim-last-module') || '';
  const selected = component.properties.moduleId || saved;
  populateModuleSelect(dom.moduleModalSelect, selected, 'Select ESP32 model');
  dom.moduleModal.classList.remove('hidden');
  dom.moduleModalSelect.focus();
}

function closeModuleModal() {
  dom.moduleModal.classList.add('hidden');
  state.moduleModalComponentId = null;
  dom.canvas.focus();
}

function applyModuleModalSelection() {
  const component = state.components.find(
    (item) => item.id === state.moduleModalComponentId,
  );
  const moduleId = dom.moduleModalSelect.value;
  if (!component || component.type !== 'esp32' || !moduleId) return;
  const module = getModuleById(moduleId);
  saveBreadboardHistory();
  applyModuleToComponent(component, module);
  window.localStorage.setItem('esp32-sim-last-module', module.id);
  selectComponent(component);
  simulator.evaluateElectrical();
  syncInspectors();
  log(`${component.properties.name} model set to ${module.name}.`);
  closeModuleModal();
}

function syncLcdModal() {
  const selected = selectedScreenComponent();
  if (!selected) {
    closeLcdModal();
    return;
  }
  dom.lcdModalTitle.textContent = componentTypes[selected.type].label;
  dom.lcdModalSubtitle.textContent = selected.properties.name || 'Live preview';
  drawScreenPreview(dom.lcdCanvas, selected);
  const ctx = dom.lcdModalCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, dom.lcdModalCanvas.width, dom.lcdModalCanvas.height);
  ctx.drawImage(dom.lcdCanvas, 0, 0);
}

function drawScreenPreview(canvas, component) {
  if (component.type === 'lcd') return;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const powered = Boolean(component.state.powered || component.state.active || component.state.lit);
  const active = Boolean(component.state.active || component.state.lit);
  if (component.type === 'oled128x64' || component.type === 'glcd128x64') {
    ctx.fillStyle = powered ? '#06131f' : '#020202';
    ctx.fillRect(20, 24, 280, 192);
    ctx.fillStyle = powered ? '#6ee7ff' : '#1f2937';
    ctx.font = 'bold 24px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(powered ? '128 x 64' : 'OFF', 160, 120);
    return;
  }
  if (component.type === 'tft240x240') {
    ctx.fillStyle = powered ? '#121212' : '#020202';
    ctx.fillRect(40, 0, 240, 240);
    ctx.fillStyle = powered ? '#22c55e' : '#262626';
    ctx.fillRect(58, 34, 204, 42);
    ctx.fillStyle = powered ? '#f5f5f5' : '#525252';
    ctx.font = 'bold 22px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(powered ? 'TFT READY' : 'OFF', 160, 134);
    return;
  }
  if (component.type === 'charLcd16x2') {
    ctx.fillStyle = powered ? '#1b5e20' : '#031006';
    ctx.fillRect(18, 55, 284, 130);
    ctx.fillStyle = powered ? '#d9f99d' : '#31543a';
    ctx.font = 'bold 24px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(powered ? 'ESP32 SIM       ' : '                ', 38, 105);
    ctx.fillText(powered ? 'READY           ' : '                ', 38, 145);
    return;
  }
  if (component.type === 'sevenSegment' || component.type === 'fourDigitSevenSegment') {
    ctx.fillStyle = active || powered ? '#ef4444' : '#3f1111';
    ctx.font = 'bold 96px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(component.type === 'fourDigitSevenSegment' ? '8888' : '8', 160, 120);
    return;
  }
  if (component.type === 'ledMatrix') {
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) {
        ctx.fillStyle = powered && (x === y || x + y === 7) ? '#ef4444' : '#2a0b0b';
        ctx.beginPath();
        ctx.arc(84 + x * 22, 42 + y * 22, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }
  if (component.type === 'led' || component.type === 'rgbLed' || component.type === 'ws2812') {
    const color = component.properties.color || component.properties.red || '#ef4444';
    ctx.shadowBlur = active ? 42 : 0;
    ctx.shadowColor = color;
    ctx.fillStyle = active ? color : dimPreviewColor(color, 0.25);
    ctx.beginPath();
    ctx.arc(160, 120, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f5f5f5';
    ctx.font = 'bold 18px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(active ? 'ON' : 'OFF', 160, 198);
    return;
  }
  ctx.fillStyle = powered ? '#d4d4d8' : '#525252';
  ctx.font = 'bold 22px ui-sans-serif, system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(powered ? 'ACTIVE' : 'OFF', 160, 120);
}

function dimPreviewColor(color, factor) {
  const hex = String(color || '').match(/^#?([0-9a-f]{6})$/i)?.[1];
  if (!hex) return color;
  const channels = [0, 2, 4].map((offset) =>
    Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(offset, offset + 2), 16) * factor))),
  );
  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function animationLoop(now = 0) {
  try {
    simulator.frame(now);
    syncInspectors();
    if (dom.lcdModal && !dom.lcdModal.classList.contains('hidden')) syncLcdModal();
    renderer.draw();
    state.animationErrorLogged = false;
  } catch (error) {
    if (!state.animationErrorLogged) {
      log(`Animation loop recovered: ${error.message}`);
      state.animationErrorLogged = true;
    }
  } finally {
    requestAnimationFrame(animationLoop);
  }
}

function syncInspectors() {
  try {
    renderScreenPanel();
    state.screenPreviewErrorLogged = false;
  } catch (error) {
    if (dom.screenTitle) dom.screenTitle.textContent = 'Screen';
    if (dom.screenEmpty) {
      dom.screenEmpty.classList.remove('hidden');
      dom.screenEmpty.textContent = 'Preview error';
    }
    if (!state.screenPreviewErrorLogged) {
      log(`Screen preview failed: ${error.message}`);
      state.screenPreviewErrorLogged = true;
    }
  }
  if (dom.simTime) dom.simTime.textContent = `${Math.round(simulator.timeMs)} ms`;
  if (!dom.warnings || !dom.measurements) return;
  dom.warnings.replaceChildren(
    ...simulator.warnings.map((warning) => {
      const item = document.createElement('div');
      item.className = `warning ${warning.level === 'danger' ? 'danger' : ''}`;
      item.textContent = warning.text;
      return item;
    }),
  );
  if (!simulator.warnings.length) {
    const ok = document.createElement('div');
    ok.className = 'measurement';
    ok.innerHTML = '<span>Status</span><strong>No warnings</strong>';
    dom.warnings.replaceChildren(ok);
  }
  dom.measurements.replaceChildren(
    ...simulator.measurements.map(([label, value]) => {
      const row = document.createElement('div');
      row.className = 'measurement';
      row.innerHTML = `<span>${label}</span><strong>${value}</strong>`;
      return row;
    }),
  );
}

function seedWires() {
  const byType = Object.fromEntries(
    state.components.map((component) => [component.type, component]),
  );
  const railPower = byType.railPower;
  const railGround = byType.railGround;
  const esp32 = byType.esp32;
  const resistor = byType.resistor;
  const led = byType.led;
  const battery = byType.battery;
  const lcd = byType.lcd;
  const esp32PowerPin = findComponentPinId(esp32, '3V3') || 'left-0';
  const esp32GroundPin = findComponentPinId(esp32, 'GND') || 'left-1';
  const ledGpioPin = findComponentPinId(esp32, 'IO15') || 'left-16';
  const lcdPins = {
    sck: findComponentPinId(esp32, 'IO12'),
    mosi: findComponentPinId(esp32, 'IO13'),
    cs: findComponentPinId(esp32, 'IO10'),
    dc: findComponentPinId(esp32, 'IO9'),
    rst: findComponentPinId(esp32, 'IO8'),
  };
  if (battery) {
    state.netlist.addWire(
      { componentId: battery.id, pinId: 'plus' },
      { componentId: railPower.id, pinId: 'p31' },
    );
    state.netlist.addWire(
      { componentId: battery.id, pinId: 'minus' },
      { componentId: railGround.id, pinId: 'p35' },
    );
  }
  state.netlist.addWire(
    { componentId: esp32.id, pinId: esp32PowerPin },
    { componentId: railPower.id, pinId: 'p0' },
  );
  state.netlist.addWire(
    { componentId: esp32.id, pinId: esp32GroundPin },
    { componentId: railGround.id, pinId: 'p0' },
  );
  state.netlist.addWire(
    { componentId: esp32.id, pinId: ledGpioPin },
    { componentId: resistor.id, pinId: 'a' },
  );
  state.netlist.addWire(
    { componentId: resistor.id, pinId: 'b' },
    { componentId: led.id, pinId: 'anode' },
  );
  state.netlist.addWire(
    { componentId: led.id, pinId: 'cathode' },
    { componentId: railGround.id, pinId: 'p16' },
  );
  if (lcd) {
    state.netlist.addWire(
      { componentId: lcd.id, pinId: 'vcc' },
      { componentId: railPower.id, pinId: 'p20' },
    );
    state.netlist.addWire(
      { componentId: lcd.id, pinId: 'gnd' },
      { componentId: railGround.id, pinId: 'p20' },
    );
    for (const [lcdPin, espPin] of Object.entries(lcdPins)) {
      if (!espPin) continue;
      state.netlist.addWire(
        { componentId: esp32.id, pinId: espPin },
        { componentId: lcd.id, pinId: lcdPin },
      );
    }
  }
}

function buildEsp32Footprint(module) {
  const pins = [
    { id: '3v3', label: '3V3', kind: 'power' },
    { id: 'gnd-left', label: 'GND', kind: 'ground' },
    ...module.gpioPins.map((gpio) => ({
      id: `gpio-${gpio}`,
      label: `IO${gpio}`,
      kind: 'gpio',
    })),
    { id: '5v', label: '5V', kind: 'power' },
    { id: 'gnd-right', label: 'GND', kind: 'ground' },
  ];
  const leftCount = Math.ceil(pins.length / 2);
  const rightCount = pins.length - leftCount;
  const sideCount = Math.max(leftCount, rightCount);
  const width =
    module.name.includes('MINI') || module.name.includes('PICO')
      ? 138
      : module.name.includes('Function')
        ? 220
        : 180;
  const height = Math.max(132, 52 + (sideCount - 1) * 16);
  const placed = pins.map((pin, index) => {
    const left = index < leftCount;
    const sideIndex = left ? index : index - leftCount;
    return {
      ...pin,
      id: left ? `left-${sideIndex}` : `right-${sideIndex}`,
      x: left ? 0 : width,
      y: 26 + sideIndex * 16,
    };
  });
  return { width, height, pins: placed };
}

function remapEsp32WirePins(component, oldLabelsById) {
  const idsByLabel = new Map(
    component.properties.pins.map((pin) => [pin.label, pin.id]),
  );
  for (const wire of state.netlist.wires) {
    for (const endpoint of ['from', 'to']) {
      if (wire[endpoint].componentId !== component.id) continue;
      const oldLabel = oldLabelsById.get(wire[endpoint].pinId);
      const nextId = idsByLabel.get(oldLabel);
      if (nextId) wire[endpoint].pinId = nextId;
    }
  }
}

function findComponentPinId(component, label) {
  return (
    component.properties.pins?.find((pin) => pin.label === label)?.id || null
  );
}

function shortLabel(label) {
  return label
    .split(/[\s/-]+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();
}

function moduleCapacityMb(value) {
  const matches = String(value).match(/\d+(?:\.\d+)?/g);
  if (!matches) return 0;
  return Math.max(...matches.map(Number));
}

function formatCompactMb(value) {
  if (value >= 10) return `${value.toFixed(value % 1 ? 1 : 0)}M`;
  return `${value.toFixed(2).replace(/\.?0+$/, '')}M`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function downloadText(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  downloadBlob(filename, blob);
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename(filename);
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function createZipBlob(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const file of files) {
    const nameBytes = encoder.encode(normalizeZipPath(file.name));
    const data = encoder.encode(file.content || '');
    const crc = crc32(data);
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const local = new DataView(localHeader.buffer);
    write32(local, 0, 0x04034b50);
    write16(local, 4, 20);
    write16(local, 6, 0);
    write16(local, 8, 0);
    write16(local, 10, 0);
    write16(local, 12, 0);
    write32(local, 14, crc);
    write32(local, 18, data.length);
    write32(local, 22, data.length);
    write16(local, 26, nameBytes.length);
    write16(local, 28, 0);
    localHeader.set(nameBytes, 30);
    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const central = new DataView(centralHeader.buffer);
    write32(central, 0, 0x02014b50);
    write16(central, 4, 20);
    write16(central, 6, 20);
    write16(central, 8, 0);
    write16(central, 10, 0);
    write16(central, 12, 0);
    write16(central, 14, 0);
    write32(central, 16, crc);
    write32(central, 20, data.length);
    write32(central, 24, data.length);
    write16(central, 28, nameBytes.length);
    write16(central, 30, 0);
    write16(central, 32, 0);
    write16(central, 34, 0);
    write16(central, 36, 0);
    write32(central, 38, 0);
    write32(central, 42, offset);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }
  const centralSize = centralParts.reduce(
    (total, part) => total + part.length,
    0,
  );
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  write32(endView, 0, 0x06054b50);
  write16(endView, 8, files.length);
  write16(endView, 10, files.length);
  write32(endView, 12, centralSize);
  write32(endView, 16, offset);
  return new Blob([...localParts, ...centralParts, end], {
    type: 'application/zip',
  });
}

function projectZipFilename() {
  const name =
    state.firmwareProject?.name?.replace(/\.zip$/i, '') || 'esp32-project';
  return `${name}.zip`;
}

function promptForName(message, defaultName, extension = '') {
  const raw = window.prompt(message, defaultName);
  if (raw === null) return '';
  const cleaned = safeFilename(raw.trim());
  if (!cleaned) return '';
  if (extension && !cleaned.toLowerCase().endsWith(extension.toLowerCase()))
    return `${cleaned}${extension}`;
  return cleaned;
}

function promptForProjectFilename(
  message,
  defaultName,
  fallbackName = 'main/main.c',
) {
  const raw = window.prompt(message, defaultName);
  if (raw === null) return '';
  const cleaned = normalizeZipPath(raw.trim());
  if (!cleaned || cleaned === '.') return '';
  if (cleaned.startsWith('../') || cleaned.includes('/../'))
    return fallbackName;
  if (
    !/\.(c|h|cpp|hpp|txt)$/i.test(cleaned) &&
    !cleaned.endsWith('CMakeLists.txt') &&
    cleaned !== 'sdkconfig'
  ) {
    return `${cleaned}.c`;
  }
  return cleaned;
}

function normalizeZipPath(name) {
  return String(name || 'main/main.c')
    .replace(/^\/+/, '')
    .replace(/\\/g, '/');
}

function write16(view, offset, value) {
  view.setUint16(offset, value, true);
}

function write32(view, offset, value) {
  view.setUint32(offset, value >>> 0, true);
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function safeFilename(name) {
  return String(name || 'download.txt').replace(/[\\/:*?"<>|]/g, '-');
}

function defaultWireColor(wire) {
  const colors = [
    '#ef4444',
    '#a3a3a3',
    '#16a34a',
    '#f97316',
    '#d4d4d8',
    '#737373',
  ];
  const num = Number(String(wire.id).replace(/\D/g, '')) || 0;
  return colors[num % colors.length];
}

function snapPoint(point) {
  return {
    x: snapValue(point.x, 18, 76),
    y: snapValue(point.y, 18, 128),
  };
}

function snapValue(value, grid, origin) {
  return Math.round((value - origin) / grid) * grid + origin;
}
