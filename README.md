# Tristan Hedge Fund Machine
Alat riset dan paper trading dengan keputusan di tangan pengguna. Bukan broker, bukan saran keuangan.

## Deploy (gratis)
1. Upload SEMUA isi ZIP ke repo publik, termasuk folder .github, vendor, research, icons.
2. Pastikan .github/workflows/pages.yml di GitHub sama dengan versi ZIP. Hapus folder "workflows" di root kalau ada.
3. Settings > Pages > Source: GitHub Actions, lalu Actions > data-and-deploy > Run workflow.

## Model
- Rentang dan volatilitas: HAR (Corsi 2009) + downside (Corsi, Reno 2012), digabung EWMA (Bates, Granger 1969),
  rentang split-conformal adaptif (Gibbs, Candes 2021). Varian dibandingkan di research/evaluasi_model.txt.
- Arah harga: hasil uji AUC sekitar 0,5, jadi jangan dipakai untuk keputusan.

## Tes
node test.js

## Status model
- Live di browser: model JavaScript (model.js, vol.js).
- research/*.py hanya evaluator riset. Tidak menghasilkan bobot model untuk browser. ml.py eksperimental.
- Workflow sengaja gagal kalau data atau laporan inti tidak valid. Hanya FinBERT yang opsional.
- Tes offline: python3 tests/test_pipeline.py

## Wajib sekali saja: bobot FinBERT
Buat Release dengan tag `finbert-v1`, lalu unggah `pytorch_model.bin` (440 MB) sebagai asset.
Workflow memeriksa sidik SHA-256 sebelum memakainya. Berita live ditulis ke branch `live` tiap ~10 menit.
