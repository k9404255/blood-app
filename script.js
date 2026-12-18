const STORAGE_KEY = "daily-blood-pressure-records";
const THEME_STORAGE_KEY = "daily-blood-pressure-theme";
const form = document.querySelector("#record-form");
const recordsList = document.querySelector("#records-list");
const recordCount = document.querySelector("#record-count");
const formMessage = document.querySelector("#form-message");
const themeToggle = document.querySelector("#theme-toggle");
const themeIcon = document.querySelector("#theme-icon");
const themeLabel = document.querySelector("#theme-label");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const measurementFields = ["systolic", "diastolic", "pulse"];

function readThemePreference() {
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : null;
  } catch {
    return null;
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;

  const isDark = theme === "dark";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute("aria-label", `目前為${isDark ? "深色" : "淺色"}主題；切換至${isDark ? "淺色" : "深色"}主題`);
  themeToggle.title = `切換至${isDark ? "淺色" : "深色"}主題`;
  themeIcon.textContent = isDark ? "☾" : "☀";
  themeLabel.textContent = isDark ? "深色" : "淺色";
  themeColorMeta.setAttribute("content", isDark ? "#121915" : "#f5f8f6");
}

let manualTheme = readThemePreference();
applyTheme(manualTheme || (systemTheme.matches ? "dark" : "light"));

themeToggle.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  manualTheme = nextTheme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch {
    // The theme can still change for this visit when storage is unavailable.
  }
  applyTheme(nextTheme);
});

systemTheme.addEventListener("change", (event) => {
  if (manualTheme) return;
  applyTheme(event.matches ? "dark" : "light");
});

function readRecords() {
  const savedRecords = localStorage.getItem(STORAGE_KEY);
  if (!savedRecords) return [];

  const records = JSON.parse(savedRecords);
  if (!Array.isArray(records)) {
    throw new Error("紀錄資料格式不正確。");
  }
  return records;
}

function renderRecords(records) {
  recordsList.replaceChildren();
  recordCount.textContent = `${records.length} 筆紀錄`;

  if (records.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = "尚無測量紀錄，新增一筆開始記錄吧。";
    recordsList.append(emptyState);
    return;
  }

  [...records].sort((a, b) => b.timestamp - a.timestamp).forEach((record) => {
    const card = document.createElement("article");
    card.className = "record-card";

    const date = new Date(record.timestamp);
    const topLine = document.createElement("div");
    topLine.className = "record-topline";
    topLine.textContent = new Intl.DateTimeFormat("zh-TW", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(date);

    const values = document.createElement("div");
    values.className = "record-values";
    values.append(
      document.createTextNode(`${record.systolic} / ${record.diastolic}`),
      Object.assign(document.createElement("span"), { textContent: "mmHg" }),
      document.createTextNode(`　${record.pulse}`),
      Object.assign(document.createElement("span"), { textContent: "次／分鐘" })
    );

    const meta = document.createElement("div");
    meta.className = "record-meta";
    const medication = document.createElement("span");
    medication.className = "medication-tag";
    medication.textContent = record.medication;
    meta.append(medication);
    if (record.note) {
      const note = document.createElement("span");
      note.className = "record-note";
      note.textContent = record.note;
      meta.append(note);
    }

    card.append(topLine, values, meta);
    recordsList.append(card);
  });
}

let records;
try {
  records = readRecords();
  renderRecords(records);
} catch (error) {
  formMessage.textContent = `無法讀取已儲存的紀錄：${error.message}`;
  records = [];
  renderRecords(records);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  formMessage.textContent = "";

  const values = Object.fromEntries(new FormData(form));
  const invalidField = measurementFields.find((field) => !/^[1-9]\d*$/.test(values[field]));
  if (invalidField) {
    const labels = {
      systolic: "收縮壓",
      diastolic: "舒張壓",
      pulse: "脈搏"
    };
    formMessage.textContent = `${labels[invalidField]}必須填寫正整數。`;
    form.elements[invalidField].focus();
    return;
  }

  const record = {
    systolic: Number(values.systolic),
    diastolic: Number(values.diastolic),
    pulse: Number(values.pulse),
    medication: values.medication,
    note: values.note.trim(),
    timestamp: Date.now()
  };

  if (measurementFields.some((field) => !Number.isSafeInteger(record[field]))) {
    formMessage.textContent = "數值過大，請輸入有效的正整數。";
    return;
  }

  const updatedRecords = [record, ...records];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedRecords));
  } catch (error) {
    formMessage.textContent = `儲存失敗，請確認瀏覽器儲存空間：${error.message}`;
    return;
  }

  records = updatedRecords;
  renderRecords(records);
  form.reset();
  formMessage.textContent = "紀錄已儲存。";
});
