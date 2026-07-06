const tbody = document.getElementById("vocabTbody");
const addFrom = document.getElementById("addFrom");
const addTo = document.getElementById("addTo");
const addBtn = document.getElementById("addBtn");
const statusLine = document.getElementById("statusLine");
const storagePath = document.getElementById("storagePath");

let currentConfig = null;

function showStatus(msg, isError = false) {
  statusLine.textContent = msg;
  statusLine.className = "status " + (isError ? "error" : "ok");
  if (!isError && msg) {
    setTimeout(() => {
      statusLine.textContent = "";
    }, 2500);
  }
}

async function loadData() {
  currentConfig = await window.kvoice.getConfig();
  storagePath.textContent = currentConfig.configPath || "Speicherort nicht verfuegbar";
  renderTable();
}

function renderTable() {
  const vocab = currentConfig.customVocabulary || [];
  tbody.replaceChildren();

  if (vocab.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 3;
    td.className = "empty-state";
    td.textContent = "Keine Wörter angelegt.";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  for (let i = 0; i < vocab.length; i++) {
    const entry = vocab[i];
    const tr = document.createElement("tr");

    const tdFrom = document.createElement("td");
    tdFrom.className = "col-from";
    tdFrom.textContent = entry.from;

    const tdTo = document.createElement("td");
    tdTo.className = "col-to";
    tdTo.textContent = entry.to;

    const tdAction = document.createElement("td");
    tdAction.className = "col-action";
    const delBtn = document.createElement("button");
    delBtn.className = "del-btn";
    delBtn.innerHTML = "&times;";
    delBtn.title = "Löschen";
    delBtn.addEventListener("click", () => deleteEntry(i));
    tdAction.appendChild(delBtn);

    tr.appendChild(tdFrom);
    tr.appendChild(tdTo);
    tr.appendChild(tdAction);
    tbody.appendChild(tr);
  }
}

async function deleteEntry(index) {
  const newVocab = [...(currentConfig.customVocabulary || [])];
  newVocab.splice(index, 1);
  const res = await window.kvoice.setCustomVocabulary(newVocab);
  if (res.success) {
    currentConfig.customVocabulary = newVocab;
    renderTable();
    showStatus("Eintrag gelöscht.");
  } else {
    showStatus("Fehler beim Löschen.", true);
  }
}

async function addEntry() {
  const fromText = addFrom.value.trim();
  const toText = addTo.value.trim();
  if (!fromText || !toText) {
    showStatus("Bitte beide Felder ausfüllen.", true);
    return;
  }

  const res = await window.kvoice.addCustomVocabulary({ from: fromText, to: toText });
  if (res.success) {
    if (!currentConfig.customVocabulary) currentConfig.customVocabulary = [];
    currentConfig.customVocabulary.push({ from: fromText, to: toText });
    
    addFrom.value = "";
    addTo.value = "";
    addFrom.focus();
    
    renderTable();
    showStatus("Eintrag hinzugefügt.");
  } else {
    showStatus("Fehler beim Hinzufügen.", true);
  }
}

addBtn.addEventListener("click", addEntry);

addFrom.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTo.focus();
});
addTo.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addEntry();
});

loadData();
