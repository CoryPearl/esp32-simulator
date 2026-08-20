self.onmessage = (event) => {
  const { id, project, model } = event.data || {};
  try {
    const result = analyzeProject(project, model);
    self.postMessage({ id, ok: result.diagnostics.length === 0, ...result });
  } catch (error) {
    self.postMessage({ id, ok: false, diagnostics: [error.message], artifacts: [] });
  }
};

function analyzeProject(project, model) {
  const files = Array.isArray(project?.files) ? project.files : [];
  const names = files.map((file) => String(file.name || ""));
  const diagnostics = [];
  if (!names.some((name) => /(^|\/)CMakeLists\.txt$/i.test(name))) {
    diagnostics.push("Missing CMakeLists.txt. Full ESP-IDF browser build requires project metadata.");
  }
  if (!names.some((name) => /\.c$/i.test(name))) {
    diagnostics.push("No C source files found.");
  }
  if (!model) diagnostics.push("No ESP32 target model selected.");
  return {
    diagnostics,
    artifacts: [],
    toolchain: "browser-wasm-pending",
    message: "Project analyzed in a browser worker. WebAssembly ESP-IDF toolchain integration is the next implementation step."
  };
}
