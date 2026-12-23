# Jenjang: Asisten Karier AI

Aplikasi web open source untuk membantu kandidat kerja. Tanpa login, tanpa database. Memakai Gemini Flash-Lite (paket gratis, tanpa kartu) secara bawaan, dan bisa diganti ke Claude.

Alurnya:

1. Unggah CV (PDF) atau tempel teksnya, opsional isi posisi yang dilamar dan deskripsi lowongan.
2. AI menelaah CV dan memberi saran bagian mana yang perlu diganti, diperkuat, ditambah, atau dihapus, lengkap dengan kutipan dari CV dan contoh perbaikannya.
3. AI mengajukan 8 pertanyaan wawancara yang disusun dari isi CV Anda sendiri: alasan bergabung dan keluar dari perusahaan, permintaan klarifikasi klaim yang kabur, capaian, dan kesenjangan waktu.
4. Setelah Anda menjawab, AI memberi persentase peluang diterima yang jujur, nilai plus dan minus beserta buktinya, analisis gaya komunikasi (kesopanan, nada memerintah, rasa percaya diri, keramahan, kejelasan, antusiasme, konsistensi dengan CV), umpan balik tiap jawaban, dan langkah perbaikan paling berdampak.

## Menjalankan

Butuh Node.js 18 atau lebih baru dan API key Gemini gratis dari https://aistudio.google.com (tombol "Get API key").

```bash
npm install
cp .env.example .env      # di Windows: copy .env.example .env
# isi GEMINI_API_KEY di file .env
npm start
```

Buka http://localhost:3000.

## Konfigurasi

Semua lewat environment variable (lihat `.env.example`):

- `AI_PROVIDER`: `gemini` (bawaan) atau `anthropic`.
- `GEMINI_API_KEY`: wajib bila memakai Gemini. Disimpan di server, tidak pernah dikirim ke browser.
- `GEMINI_MODEL`: opsional, bawaan `gemini-3.5-flash-lite`. Jika muncul galat "model tidak ditemukan", jalankan `npm run models` untuk melihat model yang tersedia untuk key Anda.
- `ANTHROPIC_API_KEY` dan `ANTHROPIC_MODEL`: dipakai bila `AI_PROVIDER=anthropic` (berbayar, butuh saldo kredit).
- `RATE_LIMIT_PER_HOUR`: batas permintaan API per IP per jam, bawaan 100. Satu kali pakai penuh memakai dua permintaan.
- `PORT`: bawaan 3000.
- `TRUST_PROXY`: isi `1` bila dijalankan di belakang reverse proxy agar pembatas per IP membaca IP asli.

## Struktur

```
server.js           server Express, prompt, skema keluaran AI, pemanggil Gemini dan Claude
list-models.js      skrip bantu untuk melihat model Gemini yang tersedia
public/             tampilan web (HTML, CSS, JavaScript tanpa framework)
public/logo.svg     logo lengkap Jenjang (lambang + nama)
public/favicon.svg  lambang saja, dipakai sebagai ikon tab dan logo di halaman
```

Keluaran AI dipaksa berbentuk JSON sesuai skema, sehingga bentuk datanya konsisten dan tampilan tidak bergantung pada parsing teks bebas.

## Catatan

- Aplikasi ini tidak menyimpan CV. CV dikirim ke penyedia AI yang dipilih hanya untuk diproses. Ketentuan paket gratis Gemini bisa mengizinkan Google memakai data untuk perbaikan produk, jadi hindari mengunggah CV dengan data sensitif seperti nomor KTP.
- Paket gratis punya batas permintaan per menit dan per hari yang berbeda tiap model, dan Google bisa mengubahnya. Model Flash-Lite umumnya mendapat jatah harian jauh lebih besar daripada model Flash biasa. Cek batas yang berlaku di https://aistudio.google.com/rate-limit. Jika muncul pesan kuota habis, tunggu sebentar lalu coba lagi.
- Karena tanpa login, siapa pun yang bisa membuka situs Anda memakai kuota API Anda. Jika dipublikasikan, pertahankan pembatas per jam atau taruh di belakang autentikasi milik hosting Anda.
- Persentase adalah perkiraan berdasarkan CV dan jawaban, bukan jaminan hasil seleksi.

## Lisensi

MIT. Lihat `LICENSE`.
