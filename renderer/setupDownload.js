const itemsEl = document.getElementById("items");
const closeBtn = document.getElementById("closeBtn");
const rows = new Map();

function ensureRow(id, label) {
  if (rows.has(id)) return rows.get(id);
  const row = document.createElement("div");
  row.className = "item";
  const name = document.createElement("div");
  name.className = "name";
  name.textContent = label;
  const progress = document.createElement("progress");
  progress.max = 100;
  progress.value = 0;
  const status = document.createElement("div");
  status.className = "status";
  status.textContent = "Wartet...";
  row.append(name, progress, status);
  itemsEl.append(row);
  const refs = { row, progress, status };
  rows.set(id, refs);
  return refs;
}

window.kvoice.onSetupDownloadProgress((event) => {
  const row = ensureRow(event.id, event.label || event.id);
  if (typeof event.percentage === "number") row.progress.value = event.percentage;
  row.status.textContent = event.message || "";
  row.status.classList.toggle("error", event.type === "error");
});

window.kvoice.onSetupDownloadDone(() => {
  closeBtn.style.display = "inline-block";
});

closeBtn.addEventListener("click", () => window.kvoice.closeSetupDownloadWindow());
