const elements = {
  graphTitle: document.getElementById("graphTitle"),
  xName: document.getElementById("xName"),
  xUnit: document.getElementById("xUnit"),
  yName: document.getElementById("yName"),
  yUnit: document.getElementById("yUnit"),
  errorMode: document.getElementById("errorMode"),
  errorType: document.getElementById("errorType"),
  dx: document.getElementById("dx"),
  dy: document.getElementById("dy"),
  dxField: document.getElementById("dxField"),
  dyField: document.getElementById("dyField"),
  connectPoints: document.getElementById("connectPoints"),
  fitLine: document.getElementById("fitLine"),
  forceOrigin: document.getElementById("forceOrigin"),
  sigFigs: document.getElementById("sigFigs"),
  exportMode: document.getElementById("exportMode"),
  showModebar: document.getElementById("showModebar"),
  dataInput: document.getElementById("dataInput"),
  dataHint: document.getElementById("dataHint"),
  dataBody: document.getElementById("dataBody"),
  addRowTable: document.getElementById("addRowTable"),
  headerRow: document.getElementById("headerRow"),
  loadExample: document.getElementById("loadExample"),
  insertTemplate: document.getElementById("insertTemplate"),
  clearData: document.getElementById("clearData"),
  resetSettings: document.getElementById("resetSettings"),
  generatePlot: document.getElementById("generatePlot"),
  downloadPng: document.getElementById("downloadPng"),
  errorMessage: document.getElementById("errorMessage"),
  warningMessage: document.getElementById("warningMessage"),
  constantErrors: document.getElementById("constantErrors"),
  plot: document.getElementById("plot"),
  fitResult: document.getElementById("fitResult"),
  lockOverlay: document.getElementById("lockOverlay"),
  lockPassword: document.getElementById("lockPassword"),
  unlockButton: document.getElementById("unlockButton"),
  lockError: document.getElementById("lockError"),
};

const defaultState = {
  graphTitle: "",
  xName: "",
  xUnit: "",
  yName: "",
  yUnit: "",
  errorMode: "none",
  errorType: "constant",
  dx: "",
  dy: "",
  connectPoints: false,
  fitLine: false,
  forceOrigin: false,
  sigFigs: 3,
  exportMode: true,
  showModebar: false,
  dataInput: "",
  headerRow: "no",
};

let lastPlotData = null;
let lastPlotLayout = null;
let lastFitSummary = null; // kept for future use
let lastFitAnnotation = null;
let freeGraphsUsed = 0;
let isUnlocked = false;

const UNLOCK_PASSWORD = "tutorias2026";
const FREE_GRAPHS = 3;
const PREVIEW_WIDTH = 1000;
const PREVIEW_HEIGHT = 650;

const exampleData = {
  example1: {
    text: `X,Y,Yerr\n1,0,0.2\n3,15,1.0\n5,55,2.0\n10,250,8.0\n12.5,385,18\n15,550,25`,
    settings: {
      graphTitle: "Distance vs Time",
      xName: "Time",
      xUnit: "s",
      yName: "Distance",
      yUnit: "m",
      errorMode: "y",
      errorType: "per-point",
      headerRow: "yes",
      dx: "",
      dy: "",
      connectPoints: false,
    },
  },
  example2: {
    text: `1 0\n3 15\n5 55\n10 250\n12.5 385\n15 550`,
    settings: {
      graphTitle: "Current vs Voltage",
      xName: "Voltage",
      xUnit: "V",
      yName: "Current",
      yUnit: "A",
      errorMode: "both",
      errorType: "constant",
      headerRow: "no",
      dx: "0.1",
      dy: "5",
      connectPoints: false,
    },
  },
  example3: {
    text: `X,Y,Xerr,Yerr\n0,0.1,0.05,0.2\n1,2.1,0.05,0.2\n2,4.2,0.05,0.3\n3,6.1,0.05,0.3\n4,8.2,0.05,0.4\n5,10.0,0.05,0.4`,
    settings: {
      errorMode: "both",
      errorType: "per-point",
      headerRow: "yes",
      dx: "",
      dy: "",
      graphTitle: "Figure 1: Velocity vs time with error bars and linear regression.",
      xName: "Time",
      xUnit: "s",
      yName: "Velocity",
      yUnit: "m/s",
      connectPoints: true,
      fitLine: true,
      forceOrigin: false,
      sigFigs: 3,
      exportMode: true,
    },
  },
};

/* -------------------- messages -------------------- */
function setMessage(target, text) {
  if (!target) return;
  if (!text) {
    target.textContent = "";
    target.hidden = true;
    return;
  }
  target.textContent = text;
  target.hidden = false;
}

function clearMessages() {
  setMessage(elements.errorMessage, "");
  setMessage(elements.warningMessage, "");
}

/* -------------------- parsing helpers -------------------- */
function mapHeaderKey(header) {
  const normalized = header.trim().toLowerCase();
  const compact = normalized.replace(/[^a-z]/g, "");
  if (compact === "x") return "x";
  if (compact === "y") return "y";
  if (compact === "xerr" || compact === "xerror") return "xerr";
  if (compact === "yerr" || compact === "yerror") return "yerr";
  if (compact === "dx" || compact === "deltax") return "xerr";
  if (compact === "dy" || compact === "deltay") return "yerr";
  return null;
}

function splitLine(line) {
  if (line.includes(",")) return line.split(",").map((part) => part.trim());
  if (line.includes("\t")) return line.split("\t").map((part) => part.trim());
  return line.trim().split(/\s+/);
}

function parseNumeric(value, lineNumber) {
  if (value === undefined || value === "") {
    return { error: `Row ${lineNumber}: "${value}" is not numeric.` };
  }
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return { error: `Row ${lineNumber}: "${value}" is not numeric.` };
  }
  return { value: number };
}

function formatSig(value, sig = 3) {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  return Number(value).toPrecision(sig);
}

/* kept for future use */
function formatSlopeUnit(yUnit, xUnit) {
  const y = (yUnit || "").trim();
  const x = (xUnit || "").trim();
  if (!y) return "";
  if (!x) return y;
  if (x === "s") {
    if (y === "m/s" || y === "m/s^1") return "m/s^2";
    if (y === "m s^-1") return "m s^-2";
  }
  return `${y}/${x}`;
}

/* -------------------- styling -------------------- */
function applyExportStyle(traces, layout, captionText) {
  traces.forEach((trace) => {
    const role = trace.meta?.role;

    if (trace.marker) {
      trace.marker.size = 9;
      if (trace.marker.line) trace.marker.line.width = 1.2;
      trace.marker.symbol = "circle";
    }

    if (trace.line) {
      if (role === "fit") trace.line.width = 2;
      else if (role === "trend") trace.line.width = 2;
      else trace.line.width = 2;
    }

    if (trace.error_x) {
      trace.error_x.thickness = 2.5;
      trace.error_x.width = 8;
    }
    if (trace.error_y) {
      trace.error_y.thickness = 2.5;
      trace.error_y.width = 8;
    }
  });

  layout.paper_bgcolor = "#ffffff";
  layout.plot_bgcolor = "#ffffff";
  layout.font = {
    color: "#111827",
    family: "Times New Roman, Georgia, serif",
  };

  const defaultTitle = "Figure 1: Velocity vs time with error bars and linear regression.";
  const rawTitle = (captionText || "").trim();
  const titleText = rawTitle
    ? /^figure\s*\d+/i.test(rawTitle)
      ? rawTitle
      : `Figure 1: ${rawTitle}`
    : defaultTitle;

  layout.title = {
    text: `<b>${titleText}</b>`,
    x: 0.5,
    xanchor: "center",
    y: 0.98,
    yanchor: "top",
    font: { size: 18, color: "#111827" },
  };

  layout.xaxis = layout.xaxis || {};
  layout.yaxis = layout.yaxis || {};

  if (layout.xaxis.title?.text && !layout.xaxis.title.text.startsWith("<b>")) {
    layout.xaxis.title.text = `<b>${layout.xaxis.title.text}</b>`;
  }
  if (layout.yaxis.title?.text && !layout.yaxis.title.text.startsWith("<b>")) {
    layout.yaxis.title.text = `<b>${layout.yaxis.title.text}</b>`;
  }

  layout.xaxis = {
    ...layout.xaxis,
    domain: [0, 1],
    showline: true,
    linewidth: 1.5,
    linecolor: "#111827",
    mirror: true,
    ticks: "outside",
    ticklen: 6,
    tickwidth: 1,
    tickcolor: "#111827",
    tickfont: { size: 13, color: "#111827" },
    showgrid: false,
    gridcolor: "rgba(0,0,0,0.10)",
    gridwidth: 1,
    zeroline: false,
  };

  layout.yaxis = {
    ...layout.yaxis,
    showline: true,
    linewidth: 1.5,
    linecolor: "#111827",
    mirror: true,
    ticks: "outside",
    ticklen: 6,
    tickwidth: 1,
    tickcolor: "#111827",
    tickfont: { size: 13, color: "#111827" },
    showgrid: true,
    gridcolor: "rgba(0,0,0,0.10)",
    gridwidth: 1,
    zeroline: false,
  };

  layout.xaxis.title = layout.xaxis.title || {};
  layout.yaxis.title = layout.yaxis.title || {};
  layout.xaxis.title.font = { size: 16, color: "#111827" };
  layout.yaxis.title.font = { size: 16, color: "#111827" };

  layout.margin = layout.margin || { l: 90, r: 40, t: 90, b: 80 };
  layout.margin.l = Math.max(layout.margin.l ?? 0, 90);
  layout.margin.t = Math.max(layout.margin.t ?? 0, 90);
  layout.margin.r = Math.max(layout.margin.r ?? 0, 40);
  layout.margin.b = Math.max(layout.margin.b ?? 0, 80);

  layout.showlegend = false;
  layout.shapes = [];
}

function applyDisplayStyle(traces, layout, captionText) {
  applyExportStyle(traces, layout, captionText);
}

function setPlotSize() {
  if (!elements.plot) return;
  elements.plot.style.width = "100%";
  elements.plot.style.height = "100%";
  elements.plot.style.maxWidth = "100%";
}

/* -------------------- lock overlay -------------------- */
function showLockOverlay() {
  if (!elements.lockOverlay) return;
  elements.lockOverlay.hidden = false;
  if (elements.lockError) elements.lockError.hidden = true;
  if (elements.lockPassword) {
    elements.lockPassword.value = "";
    setTimeout(() => elements.lockPassword.focus(), 50);
  }
}

function hideLockOverlay() {
  if (!elements.lockOverlay) return;
  elements.lockOverlay.hidden = true;
}

/* -------------------- math: linear fit -------------------- */
function computeLinearFit(x, y, forceOrigin = false) {
  const n = x.length;
  if (n < 2) return { error: "At least 2 points are required for a fit." };

  const xMean = x.reduce((sum, val) => sum + val, 0) / n;
  const yMean = y.reduce((sum, val) => sum + val, 0) / n;

  let m = 0;
  let b = 0;
  let s_m = null;
  let s_b = null;

  if (forceOrigin) {
    let sumX2 = 0;
    let sumXY = 0;
    for (let i = 0; i < n; i += 1) {
      sumX2 += x[i] * x[i];
      sumXY += x[i] * y[i];
    }
    if (sumX2 === 0) return { error: "Fit failed: all X values are identical." };

    m = sumXY / sumX2;
    b = 0;

    let sse = 0;
    for (let i = 0; i < n; i += 1) {
      const residual = y[i] - m * x[i];
      sse += residual * residual;
    }
    if (n >= 2) {
      const s_yx = Math.sqrt(sse / (n - 1));
      s_m = s_yx / Math.sqrt(sumX2);
      s_b = 0;
    }
  } else {
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < n; i += 1) {
      const dx = x[i] - xMean;
      sxx += dx * dx;
      sxy += dx * (y[i] - yMean);
    }
    if (sxx === 0) return { error: "Fit failed: all X values are identical." };

    m = sxy / sxx;
    b = yMean - m * xMean;

    let sse = 0;
    for (let i = 0; i < n; i += 1) {
      const residual = y[i] - (m * x[i] + b);
      sse += residual * residual;
    }
    if (n >= 3) {
      const s_yx = Math.sqrt(sse / (n - 2));
      s_m = s_yx / Math.sqrt(sxx);
      s_b = s_yx * Math.sqrt(1 / n + (xMean * xMean) / sxx);
    }
  }

  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i += 1) {
    const yHat = m * x[i] + b;
    ssRes += (y[i] - yHat) ** 2;
    ssTot += (y[i] - yMean) ** 2;
  }
  const r2 = ssTot === 0 ? 1 : 1 - ssRes / ssTot;

  return { m, b, s_m, s_b, r2 };
}

function computeRange(values, errors) {
  let min = Math.min(...values);
  let max = Math.max(...values);

  if (Array.isArray(errors)) {
    errors.forEach((err, index) => {
      if (!Number.isFinite(err)) return;
      min = Math.min(min, values[index] - err);
      max = Math.max(max, values[index] + err);
    });
  } else if (Number.isFinite(errors)) {
    min -= errors;
    max += errors;
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;

  if (min === max) {
    const delta = Math.abs(min) || 1;
    return [min - delta * 0.5, max + delta * 0.5];
  }

  const span = max - min;
  const pad = span * 0.08;
  return [min - pad, max + pad];
}

/* -------------------- parse data (FIXED) -------------------- */
function parseData(rawText, hasHeader, errorMode, errorType) {
  const rawLines = rawText.split(/\r?\n/);
  const lines = rawLines
    .map((line, index) => ({ line, lineNumber: index + 1 }))
    .filter((entry) => entry.line.trim().length > 0);

  if (lines.length === 0) {
    return { error: "Please add at least two rows of numeric data." };
  }

  const needsXerr = errorMode === "x" || errorMode === "both";
  const needsYerr = errorMode === "y" || errorMode === "both";

  let headerMap = null;
  let startIndex = 0;

  if (hasHeader) {
    const headerParts = splitLine(lines[0].line);
    headerMap = {};
    headerParts.forEach((header, index) => {
      const key = mapHeaderKey(header);
      if (key) headerMap[key] = index;
    });
    startIndex = 1;
  }

  const columnIndexes = { x: 0, y: 1, xerr: 2, yerr: 3 };

  // FIX: per-point without header depends on error mode (3rd column could be Δx or Δy)
  if (!hasHeader && errorType === "per-point") {
    columnIndexes.x = 0;
    columnIndexes.y = 1;

    if (needsXerr && needsYerr) {
      columnIndexes.xerr = 2;
      columnIndexes.yerr = 3;
    } else if (needsXerr && !needsYerr) {
      columnIndexes.xerr = 2; // X Y Δx
    } else if (!needsXerr && needsYerr) {
      columnIndexes.yerr = 2; // X Y Δy
    }
  }

  if (hasHeader) {
    if (headerMap.x === undefined || headerMap.y === undefined) {
      return { error: "Header row enabled. Include X and Y columns." };
    }

    if (errorType === "per-point") {
      if (needsXerr && !needsYerr && headerMap.xerr === undefined) {
        return { error: "Per-point X uncertainty selected. Include a Δx column." };
      }
      if (needsYerr && !needsXerr && headerMap.yerr === undefined) {
        return { error: "Per-point Y uncertainty selected. Include a Δy column." };
      }
      if (needsXerr && needsYerr) {
        if (headerMap.xerr === undefined || headerMap.yerr === undefined) {
          return { error: "Per-point X and Y uncertainties selected. Include Δx and Δy columns." };
        }
      }
    }

    columnIndexes.x = headerMap.x;
    columnIndexes.y = headerMap.y;
    if (headerMap.xerr !== undefined) columnIndexes.xerr = headerMap.xerr;
    if (headerMap.yerr !== undefined) columnIndexes.yerr = headerMap.yerr;
  }

  const x = [];
  const y = [];
  const xerr = [];
  const yerr = [];

  for (let i = startIndex; i < lines.length; i += 1) {
    const { line, lineNumber } = lines[i];
    const parts = splitLine(line);

    const requiredCount =
      errorType === "per-point"
        ? 2 + (needsXerr ? 1 : 0) + (needsYerr ? 1 : 0)
        : 2;

    if (!hasHeader && parts.length < requiredCount) {
      if (errorType === "per-point") {
        if (needsXerr && !needsYerr) return { error: "Per-point X uncertainty selected. Include a Δx column." };
        if (needsYerr && !needsXerr) return { error: "Per-point Y uncertainty selected. Include a Δy column." };
        if (needsXerr && needsYerr) return { error: "Per-point X and Y uncertainties selected. Include Δx and Δy columns." };
      }
      return { error: `Row ${lineNumber}: expected at least ${requiredCount} columns.` };
    }

    const xValue = parseNumeric(parts[columnIndexes.x], lineNumber);
    if (xValue.error) return { error: xValue.error };
    const yValue = parseNumeric(parts[columnIndexes.y], lineNumber);
    if (yValue.error) return { error: yValue.error };

    x.push(xValue.value);
    y.push(yValue.value);

    if (errorType === "per-point") {
      if (needsXerr) {
        const xErrValue = parseNumeric(parts[columnIndexes.xerr], lineNumber);
        if (xErrValue.error) return { error: xErrValue.error };
        if (xErrValue.value < 0) return { error: `Row ${lineNumber}: Δx must be ≥ 0 (got ${xErrValue.value}).` };
        xerr.push(xErrValue.value);
      }

      if (needsYerr) {
        const yErrValue = parseNumeric(parts[columnIndexes.yerr], lineNumber);
        if (yErrValue.error) return { error: yErrValue.error };
        if (yErrValue.value < 0) return { error: `Row ${lineNumber}: Δy must be ≥ 0 (got ${yErrValue.value}).` };
        yerr.push(yErrValue.value);
      }
    }
  }

  if (x.length < 2) return { error: "Please provide at least two data rows." };

  return { x, y, xerr, yerr };
}

/* -------------------- UI helpers -------------------- */
function getAxisLabel(name, unit, fallback) {
  const trimmedName = (name || "").trim();
  const trimmedUnit = (unit || "").trim();
  const label = trimmedName || fallback;
  return trimmedUnit ? `${label} (${trimmedUnit})` : label;
}

function updateConstantVisibility() {
  const mode = elements.errorMode.value;
  const type = elements.errorType.value;

  const usingErrors = mode !== "none";
  const showConstants = usingErrors && type === "constant";

  elements.errorType.disabled = !usingErrors;
  if (elements.constantErrors) {
    elements.constantErrors.style.display = showConstants ? "grid" : "none";
  }

  if (showConstants) {
    const showDx = mode === "x" || mode === "both";
    const showDy = mode === "y" || mode === "both";
    if (elements.dxField) elements.dxField.style.display = showDx ? "flex" : "none";
    if (elements.dyField) elements.dyField.style.display = showDy ? "flex" : "none";
  } else {
    if (elements.dxField) elements.dxField.style.display = "none";
    if (elements.dyField) elements.dyField.style.display = "none";
  }
}

function updateDataHint() {
  const mode = elements.errorMode.value;
  const type = elements.errorType.value;
  const usePerPoint = mode !== "none" && type === "per-point";
  if (!elements.dataHint) return;

  if (usePerPoint) {
    elements.dataHint.textContent = "Table: X | Y | Δx | Δy.";
    return;
  }
  elements.dataHint.textContent = "Table: X | Y | Δx | Δy (optional).";
}

/* -------------------- table -------------------- */
function createEmptyRow() {
  const tr = document.createElement("tr");
  const columns = ["x", "y", "xerr", "yerr"];
  const labels = { x: "X", y: "Y", xerr: "Δx", yerr: "Δy" };

  columns.forEach((column) => {
    const td = document.createElement("td");
    td.className = `col-${column}`;
    td.dataset.label = labels[column] || column.toUpperCase();

    const input = document.createElement("input");
    input.type = "number";
    input.step = "any";
    input.placeholder = labels[column] || column.toUpperCase();

    td.appendChild(input);
    tr.appendChild(td);
  });

  return tr;
}

function resetTable(rowCount = 5) {
  if (!elements.dataBody) return;
  elements.dataBody.innerHTML = "";
  for (let i = 0; i < rowCount; i += 1) {
    elements.dataBody.appendChild(createEmptyRow());
  }
  updateTableColumns();
}

function updateTableColumns() {
  const mode = elements.errorMode.value;
  const type = elements.errorType.value;
  const usePerPoint = mode !== "none" && type === "per-point";
  const enableXerr = usePerPoint && (mode === "x" || mode === "both");
  const enableYerr = usePerPoint && (mode === "y" || mode === "both");

  const setOptional = (selector, enabled, label) => {
    document.querySelectorAll(selector).forEach((cell) => {
      const input = cell.querySelector("input");
      if (input) {
        input.disabled = false;
        input.placeholder = enabled ? label : `${label} (optional)`;
      }
    });
  };

  document.querySelectorAll(".col-xerr, .col-yerr").forEach((cell) => {
    cell.classList.remove("col-disabled");
  });

  document.querySelectorAll("th.col-xerr").forEach((th) => {
    th.textContent = "Δx";
  });
  document.querySelectorAll("th.col-yerr").forEach((th) => {
    th.textContent = "Δy";
  });

  setOptional(".col-xerr", enableXerr, "Δx");
  setOptional(".col-yerr", enableYerr, "Δy");
}

/* -------------------- template -------------------- */
function buildTemplate() {
  const mode = elements.errorMode.value;
  const type = elements.errorType.value;
  const hasHeader = elements.headerRow.value === "yes";
  const needsXerr = mode === "x" || mode === "both";
  const needsYerr = mode === "y" || mode === "both";

  const columns = ["X", "Y"];
  if (mode !== "none" && type === "per-point") {
    if (needsXerr) columns.push("Xerr");
    if (needsYerr) columns.push("Yerr");
  }

  const rows = [
    ["1", "2"],
    ["2", "4"],
    ["3", "6"],
  ];

  const extraCount = columns.length - 2;
  if (mode !== "none" && type === "per-point") {
    rows.forEach((row) => {
      for (let i = 0; i < extraCount; i += 1) row.push("0.1");
    });
  }

  const lines = [];
  if (hasHeader) lines.push(columns.join(","));
  rows.forEach((row) => lines.push(row.join(",")));
  return lines.join("\n");
}

function insertTemplate() {
  elements.dataInput.value = buildTemplate();
  populateTableFromText(elements.dataInput.value, elements.headerRow.value === "yes");
  clearMessages();
}

/* -------------------- table -> csv -------------------- */
function collectTableData(errorMode, errorType) {
  const needsXerr = errorMode === "x" || errorMode === "both";
  const needsYerr = errorMode === "y" || errorMode === "both";
  const usePerPoint = errorMode !== "none" && errorType === "per-point";

  const columns = ["X", "Y", "Xerr", "Yerr"];

  const rows = Array.from(elements.dataBody.querySelectorAll("tr"));
  let anyEntry = false;
  let dataCount = 0;

  const lines = [columns.join(",")];

  for (let i = 0; i < rows.length; i += 1) {
    const inputs = rows[i].querySelectorAll("input");
    const xVal = inputs[0].value.trim();
    const yVal = inputs[1].value.trim();
    const xerrVal = inputs[2].value.trim();
    const yerrVal = inputs[3].value.trim();

    if (xVal === "" && yVal === "" && xerrVal === "" && yerrVal === "") continue;
    anyEntry = true;

    if (xVal === "" || yVal === "") return { error: `Row ${i + 1}: enter both X and Y.` };
    if (!Number.isFinite(Number(xVal))) return { error: `Row ${i + 1}: X must be numeric.` };
    if (!Number.isFinite(Number(yVal))) return { error: `Row ${i + 1}: Y must be numeric.` };

    if (usePerPoint && needsXerr) {
      if (xerrVal === "") return { error: `Row ${i + 1}: enter Δx.` };
      const xErrNum = Number(xerrVal);
      if (!Number.isFinite(xErrNum) || xErrNum < 0) return { error: `Row ${i + 1}: Δx must be ≥ 0.` };
    }

    if (usePerPoint && needsYerr) {
      if (yerrVal === "") return { error: `Row ${i + 1}: enter Δy.` };
      const yErrNum = Number(yerrVal);
      if (!Number.isFinite(yErrNum) || yErrNum < 0) return { error: `Row ${i + 1}: Δy must be ≥ 0.` };
    }

    lines.push([xVal, yVal, xerrVal, yerrVal].join(","));
    dataCount += 1;
  }

  if (!anyEntry) return { used: false };
  if (dataCount < 2) return { error: "Add at least 2 points." };

  return { used: true, text: lines.join("\n") };
}

function populateTableFromText(text, hasHeader) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const targetRows = Math.max(5, dataLines.length);
  resetTable(targetRows);

  dataLines.forEach((line, index) => {
    const parts = splitLine(line);
    const rowInputs = elements.dataBody.querySelectorAll("tr")[index].querySelectorAll("input");
    rowInputs[0].value = parts[0] ?? "";
    rowInputs[1].value = parts[1] ?? "";
    rowInputs[2].value = parts[2] ?? "";
    rowInputs[3].value = parts[3] ?? "";
  });

  updateTableColumns();
}

/* -------------------- Plotly config -------------------- */
function buildConfig() {
  return {
    responsive: true,
    displaylogo: false,
    displayModeBar: false,
    modeBarButtonsToRemove: ["select2d", "lasso2d"],
  };
}

/* -------------------- build plot (FIXED) -------------------- */
function buildPlot() {
  clearMessages();

  if (freeGraphsUsed >= FREE_GRAPHS && !isUnlocked) {
    showLockOverlay();
    return;
  }

  if (elements.fitResult) {
    elements.fitResult.hidden = true;
    elements.fitResult.textContent = "";
  }

  lastFitSummary = null;
  lastFitAnnotation = null;

  const errorMode = elements.errorMode.value;
  const errorType = elements.errorType.value;
  const sigFigs = Math.min(6, Math.max(2, Number(elements.sigFigs?.value) || 3));

  let hasHeader = elements.headerRow.value === "yes";
  let rawText = elements.dataInput.value;

  const tableResult = collectTableData(errorMode, errorType);
  if (tableResult.error) {
    setMessage(elements.errorMessage, tableResult.error);
    return;
  }
  if (tableResult.used) {
    rawText = tableResult.text;
    hasHeader = true;
  }

  // Validate constant uncertainties
  if (errorMode !== "none" && errorType === "constant") {
    if ((errorMode === "x" || errorMode === "both") && elements.dx.value.trim() === "") {
      setMessage(elements.errorMessage, "Enter a non-negative Δx.");
      return;
    }
    if ((errorMode === "y" || errorMode === "both") && elements.dy.value.trim() === "") {
      setMessage(elements.errorMessage, "Enter a non-negative Δy.");
      return;
    }
  }

  const parsed = parseData(rawText, hasHeader, errorMode, errorType);
  if (parsed.error) {
    setMessage(elements.errorMessage, parsed.error);
    return;
  }

  const warnings = [];
  if ((elements.xUnit?.value || "").trim() === "") warnings.push("Missing unit on X-axis");
  if ((elements.yUnit?.value || "").trim() === "") warnings.push("Missing unit on Y-axis");

  const dataColor = "#111827";
  const errorColor = "#4b5563";
  const fitColor = "#0f766e";

  // Main trace with markers (error bars will attach here)
  const markerTrace = {
    x: parsed.x,
    y: parsed.y,
    type: "scatter",
    mode: "markers",
    name: "Graph",
    showlegend: false,
    marker: {
      size: 9,
      color: dataColor,
      line: { width: 1.2, color: dataColor },
    },
    legendrank: 1,
    meta: { role: "data" },
  };

  // Attach error bars to markerTrace (more reliable than a separate "invisible" trace)
  if (errorMode !== "none") {
    const needsX = errorMode === "x" || errorMode === "both";
    const needsY = errorMode === "y" || errorMode === "both";

    if (needsX) {
      if (errorType === "per-point") {
        markerTrace.error_x = {
          type: "data",
          array: parsed.xerr,
          symmetric: true,
          visible: true,
          thickness: 2.2,
          width: 7,
          color: errorColor,
        };
      } else {
        const dx = Number(elements.dx.value);
        if (!Number.isFinite(dx) || dx < 0) {
          setMessage(elements.errorMessage, "Enter a non-negative Δx.");
          return;
        }
        markerTrace.error_x = {
          type: "constant",
          value: dx,
          symmetric: true,
          visible: true,
          thickness: 2.2,
          width: 7,
          color: errorColor,
        };
      }
    }

    if (needsY) {
      if (errorType === "per-point") {
        markerTrace.error_y = {
          type: "data",
          array: parsed.yerr,
          symmetric: true,
          visible: true,
          thickness: 2.2,
          width: 7,
          color: errorColor,
        };
      } else {
        const dy = Number(elements.dy.value);
        if (!Number.isFinite(dy) || dy < 0) {
          setMessage(elements.errorMessage, "Enter a non-negative Δy.");
          return;
        }
        markerTrace.error_y = {
          type: "constant",
          value: dy,
          symmetric: true,
          visible: true,
          thickness: 2.2,
          width: 7,
          color: errorColor,
        };
      }
    }
  }

  const traces = [];

  // Optional line connecting points
  if (elements.connectPoints.checked) {
    traces.push({
      x: parsed.x,
      y: parsed.y,
      type: "scatter",
      mode: "lines",
      showlegend: false,
      line: { color: dataColor, width: 2 },
      meta: { role: "trend" },
    });
  }

  // Optional linear fit
  let fitResult = null;
  if (elements.fitLine.checked) {
    fitResult = computeLinearFit(parsed.x, parsed.y, elements.forceOrigin?.checked);
    if (fitResult.error) {
      warnings.push(fitResult.error);
      fitResult = null;
    }
  }

  if (fitResult) {
    const minX = Math.min(...parsed.x);
    const maxX = Math.max(...parsed.x);

    traces.push({
      x: [minX, maxX],
      y: [fitResult.m * minX + fitResult.b, fitResult.m * maxX + fitResult.b],
      type: "scatter",
      mode: "lines",
      name: "Linear fit",
      showlegend: false,
      legendrank: 2,
      line: { color: fitColor, width: 2, dash: "dash" },
      meta: { role: "fit" },
    });
  }

  // Add markers last so they sit on top
  traces.push(markerTrace);

  // Fit annotation (uses sig figs)
  if (fitResult) {
    const fmt = (v) => formatSig(v, sigFigs);
    const fmtR2 = (v) => formatSig(v, Math.min(6, Math.max(3, sigFigs)));
    const sign = (value) => (value < 0 ? " − " : " + ");
    const eqLine = `<span style="font-style:italic;">y</span> = ${fmt(fitResult.m)}x${sign(fitResult.b)}${fmt(Math.abs(fitResult.b))}`;
    const r2Line = `<span style="font-weight:700;">R²</span> = ${fmtR2(fitResult.r2)}`;

    lastFitAnnotation = {
      name: "fit_text",
      xref: "paper",
      yref: "paper",
      x: 0.68,
      y: 0.92,
      text: `${eqLine}<br>${r2Line}`,
      showarrow: false,
      align: "left",
      font: { size: 15, family: "Times New Roman, serif", color: "#111827" },
      bgcolor: "rgba(255,255,255,0.92)",
      bordercolor: "rgba(0,0,0,0.2)",
      borderwidth: 1,
      borderpad: 8,
    };
  }

  // Axis ranges considering uncertainties
  let xErrorRange = null;
  let yErrorRange = null;

  if (errorMode === "x" || errorMode === "both") {
    xErrorRange = errorType === "per-point" ? parsed.xerr : Number(elements.dx.value);
  }
  if (errorMode === "y" || errorMode === "both") {
    yErrorRange = errorType === "per-point" ? parsed.yerr : Number(elements.dy.value);
  }

  const xRange = computeRange(parsed.x, xErrorRange);
  const yRange = computeRange(parsed.y, yErrorRange);

  const layout = {
    autosize: true,
    xaxis: {
      title: {
        text: getAxisLabel(elements.xName.value, elements.xUnit.value, "X"),
        standoff: 14,
      },
      showline: true,
      linewidth: 1.2,
      mirror: true,
      ticks: "outside",
      ticklen: 6,
      tickwidth: 1,
      showgrid: false,
      gridcolor: "rgba(0,0,0,0.12)",
      zeroline: false,
      linecolor: "#111827",
      tickcolor: "#111827",
      tickfont: { size: 13, color: "#111827" },
      range: xRange || undefined,
    },
    yaxis: {
      title: {
        text: getAxisLabel(elements.yName.value, elements.yUnit.value, "Y"),
        standoff: 14,
      },
      showline: true,
      linewidth: 1.2,
      mirror: true,
      ticks: "outside",
      ticklen: 6,
      tickwidth: 1,
      showgrid: true,
      gridcolor: "rgba(0,0,0,0.12)",
      zeroline: false,
      linecolor: "#111827",
      tickcolor: "#111827",
      tickfont: { size: 13, color: "#111827" },
      range: yRange || undefined,
    },
    margin: { l: 90, r: 40, t: 90, b: 80 },
    paper_bgcolor: "#ffffff",
    plot_bgcolor: "#ffffff",
    font: { color: "#111827", family: "Times New Roman, serif" },
    showlegend: false,
  };

  const captionText = (elements.graphTitle?.value || "").trim();
  applyDisplayStyle(traces, layout, captionText);

  if (lastFitAnnotation) {
    layout.annotations = (layout.annotations || []).filter((a) => a.name !== "fit_text");
    layout.annotations.push(lastFitAnnotation);
  }

  setPlotSize();
  const config = buildConfig();

  Plotly.newPlot(elements.plot, traces, layout, config).then(() => {
    Plotly.Plots.resize(elements.plot);
    freeGraphsUsed += 1;
    if (freeGraphsUsed >= FREE_GRAPHS && !isUnlocked) showLockOverlay();
  });

  lastPlotData = traces;
  lastPlotLayout = layout;

  if (warnings.length) setMessage(elements.warningMessage, warnings.join(" • "));
}

/* -------------------- download PNG -------------------- */
async function downloadPNG() {
  clearMessages();
  try {
    if (!lastPlotData || !lastPlotLayout) {
      setMessage(elements.errorMessage, "Generate the graph first.");
      return;
    }

    const captionText = (elements.graphTitle?.value || "").trim();
    const exportData = JSON.parse(JSON.stringify(lastPlotData));
    const exportLayout = JSON.parse(JSON.stringify(lastPlotLayout));

    applyExportStyle(exportData, exportLayout, captionText);

    if (lastFitAnnotation) {
      exportLayout.annotations = (exportLayout.annotations || []).filter((a) => a.name !== "fit_text");
      exportLayout.annotations.push(lastFitAnnotation);
    }

    const temp = document.createElement("div");
    temp.style.position = "fixed";
    temp.style.left = "-9999px";
    temp.style.top = "0";
    document.body.appendChild(temp);

    await Plotly.newPlot(temp, exportData, exportLayout, {
      displaylogo: false,
      responsive: false,
    });

    const dataUrl = await Plotly.toImage(temp, {
      format: "png",
      width: PREVIEW_WIDTH,
      height: PREVIEW_HEIGHT,
      scale: 2,
    });

    Plotly.purge(temp);
    temp.remove();

    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = "IA_errorbars_plot.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch (error) {
    setMessage(elements.errorMessage, "Export failed. Generate the graph first.");
  }
}

/* -------------------- examples + reset -------------------- */
function loadExample() {
  const example = exampleData.example3;
  if (!example) return;

  elements.dataInput.value = example.text;
  populateTableFromText(example.text, example.settings.headerRow === "yes");

  elements.graphTitle.value = example.settings.graphTitle ?? "";
  elements.xName.value = example.settings.xName ?? "";
  elements.xUnit.value = example.settings.xUnit ?? "";
  elements.yName.value = example.settings.yName ?? "";
  elements.yUnit.value = example.settings.yUnit ?? "";
  elements.errorMode.value = example.settings.errorMode;
  elements.errorType.value = example.settings.errorType;
  elements.headerRow.value = example.settings.headerRow;
  elements.dx.value = example.settings.dx;
  elements.dy.value = example.settings.dy;

  elements.connectPoints.checked = example.settings.connectPoints ?? false;
  elements.fitLine.checked = example.settings.fitLine ?? false;
  elements.forceOrigin.checked = example.settings.forceOrigin ?? false;

  elements.sigFigs.value = example.settings.sigFigs ?? defaultState.sigFigs;
  elements.exportMode.checked = example.settings.exportMode ?? false;

  updateConstantVisibility();
  updateDataHint();
  updateTableColumns();
  clearMessages();
  buildPlot();
}

function clearAll() {
  elements.dataInput.value = "";
  elements.dataBody.querySelectorAll("input").forEach((input) => {
    input.value = "";
  });
  clearMessages();
}

function resetAll() {
  elements.graphTitle.value = defaultState.graphTitle;
  elements.xName.value = defaultState.xName;
  elements.xUnit.value = defaultState.xUnit;
  elements.yName.value = defaultState.yName;
  elements.yUnit.value = defaultState.yUnit;

  elements.errorMode.value = defaultState.errorMode;
  elements.errorType.value = defaultState.errorType;
  elements.dx.value = defaultState.dx;
  elements.dy.value = defaultState.dy;

  elements.connectPoints.checked = defaultState.connectPoints;
  elements.fitLine.checked = defaultState.fitLine;
  elements.forceOrigin.checked = defaultState.forceOrigin;

  elements.sigFigs.value = defaultState.sigFigs;
  elements.exportMode.checked = defaultState.exportMode;
  elements.showModebar.checked = defaultState.showModebar;

  elements.dataInput.value = defaultState.dataInput;
  elements.headerRow.value = defaultState.headerRow;

  resetTable();
  updateConstantVisibility();
  updateDataHint();
  updateTableColumns();

  if (elements.fitResult) {
    elements.fitResult.hidden = true;
    elements.fitResult.textContent = "";
  }

  clearMessages();
  lastPlotData = null;
  lastPlotLayout = null;

  try {
    Plotly.purge(elements.plot);
  } catch (error) {
    // ignore
  }
  elements.plot.innerHTML = "";
}

function refreshPlotWithConfig() {
  if (!lastPlotData || !lastPlotLayout) return;
  Plotly.newPlot(elements.plot, lastPlotData, lastPlotLayout, buildConfig());
}

/* -------------------- event wiring -------------------- */
elements.errorMode.addEventListener("change", updateConstantVisibility);
elements.errorType.addEventListener("change", updateConstantVisibility);

elements.errorMode.addEventListener("change", updateDataHint);
elements.errorType.addEventListener("change", updateDataHint);
elements.headerRow.addEventListener("change", updateDataHint);

elements.errorMode.addEventListener("change", updateTableColumns);
elements.errorType.addEventListener("change", updateTableColumns);

elements.connectPoints.addEventListener("change", () => {
  if (lastPlotData) buildPlot();
});
elements.fitLine.addEventListener("change", () => {
  if (lastPlotData) buildPlot();
});
elements.forceOrigin?.addEventListener("change", () => {
  if (lastPlotData) buildPlot();
});
elements.sigFigs?.addEventListener("change", () => {
  if (lastPlotData) buildPlot();
});

elements.generatePlot.addEventListener("click", buildPlot);
elements.downloadPng.addEventListener("click", downloadPNG);
elements.loadExample.addEventListener("click", loadExample);
elements.insertTemplate.addEventListener("click", insertTemplate);
elements.clearData.addEventListener("click", clearAll);
elements.resetSettings.addEventListener("click", resetAll);
elements.showModebar.addEventListener("change", refreshPlotWithConfig);

elements.addRowTable.addEventListener("click", () => {
  elements.dataBody.appendChild(createEmptyRow());
  updateTableColumns();
});

if (elements.unlockButton) {
  elements.unlockButton.addEventListener("click", () => {
    const value = elements.lockPassword?.value ?? "";
    if (value === UNLOCK_PASSWORD) {
      isUnlocked = true;
      hideLockOverlay();
    } else if (elements.lockError) {
      elements.lockError.hidden = false;
    }
  });
}

if (elements.lockPassword) {
  elements.lockPassword.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      elements.unlockButton?.click();
    }
  });
}

window.addEventListener("resize", () => {
  if (lastPlotData) Plotly.Plots.resize(elements.plot);
});

/* -------------------- init -------------------- */
resetAll();
