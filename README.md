# Smart Closet 3D Studio

Aplikasi web interaktif 3D untuk visualisasi, simulasi fungsi, kontrol suara real-time, serta ekspor model 3D berformat **`.GLB` (glTF 2.0)** dari unit **Smart Closet (GB)** lengkap beserta seluruh sensor, komponen teknis, dan **Wall Remote Control**.

---

## Fitur Utama Smart Closet

### 1. Buka-Tutup Otomatis & Sensor Radar Kehadiran
- **Auto Lid & Seat Kinematics**: Tutup (*lid*) dan dudukan (*seat*) bergerak halus secara otomatis.
- **Simulasi Sensor Radar**:
  - **Mendekat (*Auto Buka*)**: Mendeteksi kehadiran pengguna, membuka tutup closet secara otomatis, dan menyalakan lampu malam LED.
  - **Menjauh (*Auto Flush & Tutup*)**: Saat pengguna menjauh, sistem menghentikan fungsi aktif, menjalankan **Cyclone Auto Flush**, lalu menutup dudukan dan tutup closet secara otomatis.

### 2. Foot Kick Sensor (Sensor Kaki Aktif)
- Terletak di sisi kanan bawah bodi keramik dengan cincin indikator LED responsif (dapat diklik langsung di model 3D maupun melalui panel kontrol).
- Menjalankan **siklus 3 tahap otomatis** setiap kali diaktifkan:
  1. Membuka tutup closet (*Lid*).
  2. Mengangkat dudukan (*Seat*).
  3. Menjalankan **Auto Flush** lalu menutup dudukan & tutup closet kembali.

### 3. Dual Stainless-Steel Bidet Nozzle & Sensor Dalam
- **Nozzle Ganda Paralel (*Brushed Stainless Steel*)**: Terdiri dari *Rear Wash* (Bidet Belakang) dan *Feminine / Lady Wash* (Bidet Wanita) dengan garis sambungan mesin, 2 lubang semprot sejajar di tiap ujung tabung, serta tudung pelindung putih miring (*sloped hood*) yang membuka dan menutup otomatis tanpa bertabrakan dengan tabung.
- **Animasi Semprotan & Pijat**:
  - Semprotan air 3D keluar langsung dari lubang ujung nozzle aktif.
  - **Mode Pijat / Osilasi (*Massage*)**: Nozzle bergerak maju-mundur secara ritmis.
  - **Pengaturan Detail**: 3 level tekanan air, 3 posisi nozzle, dan 4 tingkat suhu air (`Normal`, `34°C`, `37°C`, `40°C`).
- **Sensor Dalam**: Dilengkapi sensor IR bulat cekung di sisi kiri dan jendela sensor/pengering buram bersudut bulat di sisi kanan panel dalam mangkuk.

### 4. Cyclone Auto Flush
- Simulasi pembilasan pusaran air (*cyclone vortex*) di dalam mangkuk keramik lengkap dengan efek suara bilas dan status `FL / FLUSH` pada layar LED digital.
- Dapat dipicu lewat Wall Remote, Side Rotary Knob, Foot Kick Sensor, Sensor Radar (saat menjauh), maupun perintah suara.

### 5. Pemanas Dudukan (*Heated Seat*)
- 4 pilihan suhu dudukan: **`OFF`**, **`34°C`**, **`38°C`** (default), dan **`40°C`**.
- Dilengkapi efek pendar termal hangat pada permukaan dudukan 3D dan indikator suhu real-time di layar LED digital.

### 6. Pengering Udara Hangat (*Warm Air Dryer*)
- 3 tingkat suhu pengering: **`38°C`**, **`45°C`** (default), dan **`52°C`**.
- Menampilkan pendar elemen pemanas keramik di balik jendela pengering serta animasi aliran udara hangat 3D.
- Otomatis saling bergantian (*mutually exclusive*) dengan mode Bidet untuk keamanan simulasi.

### 7. Digital LED Display Dinamis
- Terintegrasi pada dek atas bagian belakang Smart Closet dan selalu sinkron secara real-time.
- Menampilkan suhu aktif (`38°C`, `45°C`, dll.) serta indikator mode: **`AUTO`**, **`ECO`**, **`REAR`**, **`LADY`**, **`DRYER`**, dan **`FL / FLUSH`**.

### 8. Side Rotary Dial / Knob Interaktif
- Terpasang di sisi kiri unit dengan permukaan *spun metal*, tekstur *knurled*, cincin halo LED berwarna dinamis, serta ikon radial.
- Dapat diputar ke **Kiri / Kanan** (melalui panel kontrol maupun klik langsung pada model 3D) melalui **5 mode**:
  1. **Siaga / Flush**
  2. **Bidet Belakang (*Rear Wash*)**
  3. **Bidet Wanita (*Feminine Wash*)**
  4. **Pemanas Dudukan (*Heated Seat*)**
  5. **Pengering Hangat (*Warm Air Dryer*)**

### 9. Wall Remote Control 3D & Panel Sinkron
- Unit **Wall Remote Control** 3D terpasang di dinding lengkap dengan *cradle* dan seluruh tombol interaktif yang tersinkronisasi dengan panel kontrol serta layar LED:
  - **Flush** — Menjalankan Cyclone Flush.
  - **Bidet** — Mengaktifkan/berganti antara Bidet Belakang (*Rear*) dan Bidet Wanita (*Lady*).
  - **Pijat** — Mengaktifkan/mematikan mode osilasi pijat bidet.
  - **Dryer** — Mengaktifkan/mematikan pengering udara hangat.
  - **Stop** — Menghentikan seluruh fungsi aktif (bidet, pijat, pengering, flush).
  - **Buka / Tutup Lid** — Membuka atau menutup tutup closet.
  - **Seat Temp** — Mengubah tingkat suhu pemanas dudukan (`OFF / 34°C / 38°C / 40°C`).
  - **Lampu Malam** — Menyalakan/mematikan pencahayaan LED lembut di dalam mangkuk.
  - **ECO** — Mengaktifkan mode hemat energi.

---

## Kontrol Suara Real-Time (Indonesia & Inggris)

Terintegrasi dengan **Web Speech API** (mikrofon real-time), input teks perintah langsung, tombol frasa cepat, serta umpan balik suara (*Text-to-Speech*) dan efek audio prosedural.

| Kategori | Contoh Perintah Suara (ID / EN) | Aksi |
| --- | --- | --- |
| **Tutup & Dudukan** | `"Buka closet"`, `"Tutup closet"`, `"Angkat dudukan"`, `"Turunkan dudukan"`, `"Open"`, `"Close"` | Membuka/menutup lid atau mengangkat/menurunkan seat |
| **Bidet & Pijat** | `"Nyalakan bidet"`, `"Bidet wanita"`, `"Pijat"`, `"Matikan bidet"`, `"Feminine wash"`, `"Massage"` | Mengeluarkan/memasukkan nozzle ganda & mengaktifkan osilasi |
| **Flush** | `"Flush otomatis"`, `"Siram"`, `"Flush"` | Menjalankan Cyclone Auto Flush |
| **Pengering** | `"Pengering hangat"`, `"Dryer"`, `"Matikan pengering"` | Menyalakan/mematikan pengering udara hangat |
| **Pemanas Dudukan** | `"Ubah suhu pemanas"`, `"Matikan pemanas"`, `"Heated seat"` | Mengatur atau mematikan suhu pemanas dudukan |
| **Sensor Otomatis** | `"Sensor kaki"`, `"Mendekat"`, `"Menjauh"`, `"Foot kick"` | Memicu sensor kaki atau simulasi sensor radar |
| **Rotary Knob** | `"Putar knob"`, `"Rotary dial"` | Memutar knob samping ke mode berikutnya |
| **Lampu & ECO** | `"Lampu malam"`, `"Mode ECO"`, `"Night light"` | Mengubah status lampu malam atau mode hemat energi |
| **Kamera** | `"Detail nozzle"`, `"Layar LED"`, `"Remote dinding"`, `"Tampak belakang"` | Memindahkan sudut kamera inspeksi |
| **Hentikan Semua** | `"Stop"`, `"Berhenti"`, `"Matikan semua"` | Menghentikan seluruh fitur yang sedang berjalan |

---

## Sudut Inspeksi 3D & Interaksi Langsung

Tersedia **11 preset kamera** yang mencakup seluruh sisi unit dan detail komponen (plus kontrol orbit bebas dengan *drag* dan *scroll zoom*):
- **Studio 3/4**, **Tampak Depan**, **Tampak Atas**, **Samping Kiri (Knob & Remote)**, **Samping Kanan (Sensor Kaki)**, dan **Tampak Belakang (Teknis)** *(kabel daya & steker Type-F, selang braided, siphon keramik, louver ventilasi)*.
- **Detail Nozzle & Sensor Dalam**, **Detail Layar LED Digital**, **Detail Rotary Dial / Knob**, **Detail Foot Kick Sensor**, dan **Detail Wall Remote Control**.
- **Interaksi Klik 3D**: Pengguna dapat mengklik langsung tombol pada Wall Remote 3D, Side Rotary Knob, Foot Kick Sensor, maupun tutup closet di kanvas 3D.
- **Galeri Referensi 2D**: Tombol **Referensi** di bilah atas menampilkan seluruh gambar mockup referensi untuk perbandingan langsung.

---

## Ekspor Model 3D (`.GLB` / glTF 2.0)

Model 3D lengkap dapat diunduh langsung dalam format biner **`smart-closet-gb-3d-complete.glb`** yang kompatibel dengan Blender, Unity, Unreal Engine, Three.js, dan glTF Viewer:
- **Opsi Sertakan Wall Remote & Cradle**: Mengekspor unit closet beserta remote dindingnya.
- **Opsi Sertakan 4 Klip Animasi Tertanam**:
  - `Lid_AutoOpen` — Animasi buka-tutup otomatis penutup closet.
  - `Seat_Lift` — Animasi angkat-turun dudukan.
  - `Bidet_NozzleCycle` — Animasi buka tudung pelindung + keluar-masuk dan osilasi nozzle ganda.
  - `RotaryDial_Spin` — Animasi putaran 5 posisi Side Rotary Knob.

---

## Menjalankan Aplikasi

```bash
# Instalasi dependensi
npm install

# Menjalankan server pengembangan (port 3000)
npm run dev

# Build produksi
npm run build

# Pemeriksaan tipe TypeScript
npm run lint

# Menjalankan unit test logika state & eksportir GLB
npx tsx --test src/logic/smartClosetState.test.ts src/three/glbExporter.test.ts
```
