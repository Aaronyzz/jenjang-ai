const $ = (s) => document.querySelector(s);

const state = { cv: null, role: "", jd: "", lang: "id", questions: [] };
const MAX_PDF_BYTES = 8 * 1024 * 1024;
const SVG_NS = "http://www.w3.org/2000/svg";

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null && text !== "") node.textContent = text;
  return node;
}

function icon(name, cls) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "ic" + (cls ? " " + cls : ""));
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", "#i-" + name);
  svg.appendChild(use);
  return svg;
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

function setStep(n) {
  document.body.dataset.step = String(n);
}

function fail(message) {
  const box = $("#error");
  box.textContent = message || "";
  box.hidden = !message;
  if (message) box.scrollIntoView({ behavior: "smooth", block: "center" });
}

let busyTimer = null;
function busy(on, labels) {
  clearInterval(busyTimer);
  $("#busy").hidden = !on;
  document.querySelectorAll("button").forEach((b) => (b.disabled = on));
  if (!on) return;

  const list = Array.isArray(labels) ? labels : [labels || "Memproses…"];
  let i = 0;
  $("#busy-label").textContent = list[0];
  if (list.length > 1) {
    busyTimer = setInterval(() => {
      i = (i + 1) % list.length;
      $("#busy-label").textContent = list[i];
    }, 4000);
  }
  $("#busy").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function post(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch { /* abaikan */ }
  if (!res.ok) throw new Error(data.error || "Terjadi kesalahan pada server.");
  return data;
}

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.readAsDataURL(file);
  });
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

/* ---------- unggah ---------- */

const fileInput = $("#cv-file");
const drop = $("#drop");

function showFile() {
  const f = fileInput.files[0];
  drop.classList.toggle("filled", Boolean(f));
  $("#drop-label").textContent = f ? f.name : "Pilih file CV (PDF) atau seret ke sini";
}
fileInput.addEventListener("change", showFile);
["dragenter", "dragover"].forEach((ev) =>
  drop.addEventListener(ev, () => drop.classList.add("over"))
);
["dragleave", "drop"].forEach((ev) =>
  drop.addEventListener(ev, () => drop.classList.remove("over"))
);

/* ---------- tahap 1 ---------- */

$("#cv-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  fail("");

  const file = fileInput.files[0];
  const text = $("#cv-text").value.trim();

  if (!file && text.length < 100) {
    return fail("Unggah CV dalam format PDF atau tempel teks CV (minimal 100 karakter).");
  }
  if (file && file.type !== "application/pdf") return fail("File harus berformat PDF.");
  if (file && file.size > MAX_PDF_BYTES) return fail("Ukuran PDF maksimal 8 MB.");

  busy(true, [
    "Membaca CV-mu…",
    "Mencari bagian yang bisa diperkuat…",
    "Menyusun pertanyaan dari isi CV…",
    "Hampir selesai…",
  ]);
  try {
    state.cv = file ? { type: "pdf", data: await toBase64(file) } : { type: "text", data: text };
    state.role = $("#role").value.trim();
    state.jd = $("#jd").value.trim();
    state.lang = $("#lang").value;

    const out = await post("/api/analyze", {
      cv: state.cv, role: state.role, jd: state.jd, lang: state.lang,
    });
    renderReview(out);
    $("#step-input").hidden = true;
    $("#step-result").hidden = true;
    $("#step-review").hidden = false;
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    fail(err.message);
  } finally {
    busy(false);
  }
});

function renderReview(data) {
  $("#summary").textContent = data.summary || "";

  const strengths = clear($("#strengths"));
  (data.strengths || []).forEach((s) => {
    const li = el("li");
    li.appendChild(icon("check"));
    li.appendChild(el("span", null, s));
    strengths.appendChild(li);
  });

  const list = clear($("#suggestions"));
  (data.suggestions || []).forEach((s) => {
    const card = el("div", `card suggestion ${s.priority}`);
    const head = el("div", "head");
    head.appendChild(el("span", "title", s.section));
    head.appendChild(el("span", `tag ${s.action}`, s.action));
    head.appendChild(el("span", `tag ${s.priority}`, `prioritas ${s.priority}`));
    card.appendChild(head);
    if (s.original) card.appendChild(el("div", "quote", s.original));
    card.appendChild(el("p", null, s.issue));
    card.appendChild(el("div", "fix", s.suggestion));
    list.appendChild(card);
  });

  state.questions = data.questions || [];
  const qbox = clear($("#questions"));
  state.questions.forEach((q, i) => {
    const card = el("div", "card q");
    const title = el("div", "title");
    title.appendChild(el("span", "no", String(i + 1)));
    title.appendChild(el("span", null, q.question));
    card.appendChild(title);
    card.appendChild(el("div", "src", `Dari CV: ${q.source}`));
    const area = el("textarea");
    area.rows = 4;
    area.placeholder = "Tulis jawaban Anda";
    area.dataset.index = String(i);
    card.appendChild(area);
    qbox.appendChild(card);
  });
}

/* ---------- tahap 2 ---------- */

$("#evaluate").addEventListener("click", async () => {
  fail("");
  const areas = [...document.querySelectorAll("#questions textarea")];
  const qa = state.questions.map((q, i) => ({
    question: q.question,
    source: q.source,
    answer: areas[i].value.trim(),
  }));

  if (qa.filter((x) => x.answer).length < 3) {
    return fail("Jawab minimal 3 pertanyaan agar penilaian bermakna.");
  }

  busy(true, [
    "Membaca jawabanmu…",
    "Mencocokkan jawaban dengan CV…",
    "Menilai gaya komunikasi…",
    "Menghitung peluang diterima…",
  ]);
  try {
    const out = await post("/api/evaluate", {
      cv: state.cv, role: state.role, jd: state.jd, lang: state.lang, qa,
    });
    renderResult(out);
    $("#step-result").hidden = false;
    setStep(3);
    $("#step-result").scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    fail(err.message);
  } finally {
    busy(false);
  }
});

function renderResult(r) {
  const pct = Math.round(clamp(r.acceptance_percent, 0, 100));
  $("#percent").textContent = pct;
  const ring = $("#ring");
  ring.classList.remove("low", "mid", "high");
  ring.classList.add(pct < 35 ? "low" : pct < 60 ? "mid" : "high");
  ring.style.setProperty("--p", "0");
  requestAnimationFrame(() => requestAnimationFrame(() => ring.style.setProperty("--p", String(pct))));

  $("#assumed").textContent = r.assumed_role ? `Acuan posisi: ${r.assumed_role}` : "";
  $("#verdict").textContent = r.verdict || "";
  $("#reasoning").textContent = r.reasoning || "";

  const bd = clear($("#breakdown"));
  (r.breakdown || []).forEach((b) => {
    const row = el("div", "bd");
    const top = el("div", "top");
    top.appendChild(el("span", null, b.factor));
    top.appendChild(el("span", null, String(Math.round(clamp(b.score, 0, 100)))));
    row.appendChild(top);
    const mini = el("div", "mini");
    const fill = el("div");
    fill.style.width = clamp(b.score, 0, 100) + "%";
    mini.appendChild(fill);
    row.appendChild(mini);
    row.appendChild(el("p", "note", b.note));
    bd.appendChild(row);
  });

  const points = (id, items, cls) => {
    const box = clear($(id));
    (items || []).forEach((p) => {
      const item = el("div", `item ${cls}`);
      item.appendChild(el("div", "point", p.point));
      if (p.evidence) item.appendChild(el("div", "ev", p.evidence));
      box.appendChild(item);
    });
  };
  points("#positives", r.positives, "plus-item");
  points("#negatives", r.negatives, "minus-item");

  const comm = clear($("#communication"));
  (r.communication || []).forEach((c) => {
    const effect = ["plus", "minus", "netral"].includes(c.effect) ? c.effect : "netral";
    const card = el("div", `card trait ${effect}`);
    const top = el("div", "top");
    top.appendChild(el("span", "name", c.trait));
    top.appendChild(el("span", `tag ${effect}`, effect));
    card.appendChild(top);
    const mini = el("div", "mini");
    const fill = el("div");
    fill.style.width = clamp(c.intensity, 0, 10) * 10 + "%";
    mini.appendChild(fill);
    card.appendChild(mini);
    card.appendChild(el("p", "note", c.note));
    if (c.evidence) card.appendChild(el("div", "ev", c.evidence));
    comm.appendChild(card);
  });

  const fb = clear($("#feedback"));
  (r.answer_feedback || []).forEach((f) => {
    const q = state.questions[f.index - 1];
    const card = el("div", "card");
    const head = el("div", "head");
    head.appendChild(el("span", "no", String(f.index)));
    head.appendChild(el("span", "title", q ? q.question : ""));
    card.appendChild(head);
    const tags = el("div", "head");
    tags.style.marginTop = "10px";
    tags.appendChild(el("span", `tag ${f.rating === "tidak dijawab" ? "lemah" : f.rating}`, f.rating));
    card.appendChild(tags);
    card.appendChild(el("p", null, f.feedback));
    if (f.better_answer) card.appendChild(el("div", "fix", f.better_answer));
    fb.appendChild(card);
  });

  const actions = clear($("#actions"));
  (r.top_actions || []).forEach((a) => actions.appendChild(el("li", null, a)));
}

/* ---------- ulang ---------- */

function restart() {
  fail("");
  state.cv = null;
  state.questions = [];
  fileInput.value = "";
  showFile();
  $("#step-review").hidden = true;
  $("#step-result").hidden = true;
  $("#step-input").hidden = false;
  $("#ring").style.setProperty("--p", "0");
  setStep(1);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$("#restart").addEventListener("click", restart);
$("#restart2").addEventListener("click", restart);
