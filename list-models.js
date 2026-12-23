// Menampilkan model Gemini yang bisa dipakai dengan API key Anda.
// Jalankan: npm run models
import "dotenv/config";

const key = process.env.GEMINI_API_KEY;
const base = (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, "");

if (!key) {
  console.error("Isi GEMINI_API_KEY di file .env dulu.");
  process.exit(1);
}

const res = await fetch(`${base}/v1beta/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
if (!res.ok) {
  console.error(`Gagal (${res.status}):`, (await res.text()).slice(0, 300));
  process.exit(1);
}

const { models = [] } = await res.json();
const usable = models
  .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
  .map((m) => m.name.replace(/^models\//, ""))
  .sort();

console.log("Model yang mendukung generateContent:\n");
usable.forEach((name) => console.log("  " + name));
console.log("\nIsi GEMINI_MODEL di .env dengan salah satu nama di atas, mis. GEMINI_MODEL=" + (usable.find((n) => /flash/.test(n)) || usable[0] || "nama-model"));
