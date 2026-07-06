const fromInput = document.getElementById("fromInput");
const toInput = document.getElementById("toInput");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");

window.kvoice.onVocabInit((text) => {
  if (text) {
    fromInput.value = text;
    toInput.focus();
  } else {
    fromInput.focus();
  }
});

async function saveEntry() {
  const fromText = fromInput.value.trim();
  const toText = toInput.value.trim();
  if (!fromText || !toText) return;

  await window.kvoice.addCustomVocabulary({ from: fromText, to: toText });
  window.kvoice.closeVocabPrompt();
}

saveBtn.addEventListener("click", saveEntry);
cancelBtn.addEventListener("click", () => window.kvoice.closeVocabPrompt());

window.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    saveEntry();
  } else if (e.key === "Escape") {
    window.kvoice.closeVocabPrompt();
  }
});
