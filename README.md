# Ayam Gepuk Nekman · Sistem Pre-Order

Sistem tempahan dalam talian untuk Nasi Ayam Gepuk Sambal Kacang Gajus dan Teh Tarik Nekman, Gerai MDK Alor Pongsu. Ada dua bahagian: **pembeli** (tempah tanpa perlu log masuk, cuma nama dan no. telefon; bayar QR; semak status) dan **admin** (Cik Mas: pesanan, peta GPS, kaunter jualan live, tetapan).

## Isi folder

| Fail / folder | Fungsi |
|---|---|
| `index.html` | Halaman utama (pembeli + admin) |
| `css/style.css` | Reka bentuk |
| `js/config.js` | **Satu-satunya fail yang perlu diubah**: Firebase, emel admin, tetapan awal |
| `js/store.js` | Lapisan data (Firebase atau mod demo) |
| `js/app.js` | Logik aplikasi |
| `assets/` | Logo, gambar menu, QR DuitNow, ikon apps |
| `firestore.rules` | Peraturan keselamatan pangkalan data Firebase |
| `manifest.webmanifest`, `sw.js` | Supaya boleh dipasang sebagai apps di telefon (ikon, skrin penuh, luar talian) |
| `.nojekyll` | Supaya GitHub Pages tidak mengubah fail |

## Langkah 1: Muat naik ke GitHub (5 minit)

1. Log masuk ke github.com, tekan **New repository**, beri nama contohnya `nekman-preorder`, pilih **Public**, tekan **Create repository**.
2. Tekan **uploading an existing file**, seret **semua isi** folder ini (bukan folder luarnya) termasuk folder `css`, `js`, `assets`, kemudian tekan **Commit changes**.
3. Pergi ke **Settings → Pages**. Di bawah *Build and deployment*, pilih **Deploy from a branch**, branch **main**, folder **/ (root)**, tekan **Save**.
4. Tunggu 1–2 minit. Laman akan aktif di `https://NAMA-AKAUN.github.io/nekman-preorder/`.

Sebaik dimuat naik, sistem terus berfungsi dalam **MOD DEMO**. Repositori ini **tidak menyimpan sebarang kata laluan**. Akaun admin didaftar sendiri melalui butang **Admin → Daftar admin (kali pertama)** menggunakan emel admin yang ditetapkan dalam `js/config.js`.

Pembeli **tidak perlu log masuk atau daftar**. Mereka hanya isi nama dan no. telefon semasa menempah. Nama dan nombor itu diingati oleh telefon mereka untuk tempahan seterusnya, dan tab **Pesanan saya** menyenaraikan tempahan yang dibuat dari telefon itu.

Admin log masuk melalui butang **Admin** di penjuru kanan atas. Dalam mod demo, data disimpan dalam pelayar peranti itu sahaja, jadi sesuai untuk cubaan dan latihan. Untuk kegunaan sebenar (pembeli di telefon masing-masing, admin nampak semua), teruskan ke Langkah 2.

## Langkah 2: Aktifkan mod dalam talian dengan Firebase (percuma, 15 minit)

1. Buka https://console.firebase.google.com, tekan **Add project**, beri nama `nekman`, ikut langkah sehingga selesai (Google Analytics boleh dimatikan).
2. **Authentication → Get started → Sign-in method:**
   - **Email/Password → Enable → Save** (untuk admin).
   - **Anonymous → Enable → Save** (untuk pembeli tanpa log masuk; dengan ini status tempahan di tab Pesanan saya dikemas kini secara langsung).
3. **Firestore Database → Create database →** pilih lokasi `asia-southeast1 (Singapore)` → **Start in production mode**.
4. **Firestore → Rules:** padam semua, tampal isi fail `firestore.rules`, tekan **Publish**.
5. **Project settings (ikon gear) → General → Your apps →** tekan ikon **`</>`** (Web), beri nama, tekan **Register app**. Salin nilai `firebaseConfig`.
6. Di GitHub, buka `js/config.js`, tekan ikon pensel, tampal nilai tadi ke dalam `FIREBASE_CONFIG`, contohnya:
   ```js
   export const FIREBASE_CONFIG = {
     apiKey: "AIza....",
     authDomain: "nekman-xxxx.firebaseapp.com",
     projectId: "nekman-xxxx",
     storageBucket: "nekman-xxxx.appspot.com",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abcd1234"
   };
   ```
   Tekan **Commit changes**.
7. **Authentication → Settings → Authorized domains → Add domain:** tambah `NAMA-AKAUN.github.io`.
8. Buka laman anda, tekan butang **Admin → Daftar admin (kali pertama)** dengan emel **admin@nekman.my** (atau emel admin yang anda tetapkan) dan kata laluan pilihan sendiri. Akaun ini terus menjadi admin dan tab **Admin** akan muncul.

Label **MOD DEMO** di bahagian atas akan hilang apabila Firebase berjaya disambung.

### Tukar atau tambah emel admin

Emel admin mesti ditulis di **dua tempat** yang sama:
- `js/config.js` → `ADMIN_EMAILS`
- `firestore.rules` → baris `request.auth.token.email.lower() in ['admin@nekman.my']` (tekan **Publish** semula di Firebase)

Contoh dua admin: `['admin@nekman.my', 'admin2@nekman.my']`.

## Langkah 3: Tetapan kedai (dalam tab Admin)

- **No. WhatsApp kedai** supaya pembeli boleh sahkan tempahan melalui WhatsApp.
- **Lokasi gerai:** tampal pautan penuh Google Maps, atau tekan **Guna GPS saya** semasa berada di gerai.
- **Titik ambil percuma**, **slot masa**, **caj hantar ikut jarak**, **tarikh cuti**, **harga**.
- **QR DuitNow:** QR kedai sudah dimasukkan. Muat naik gambar QR baharu jika bertukar.
- Tekan **Simpan tetapan**.

## Cara guna harian (Cik Mas)

1. Pagi: tab **Admin → Kaunter jualan live**, isi stok ayam dan teh, tekan **Mula jualan hari ini**. Papan "Jualan di gerai: DIBUKA" dan baki muncul kepada semua pembeli.
2. Setiap jualan di kaunter: tekan **+1** atau **+5**. Tempahan sesi live ditolak automatik.
3. Pilih **tarikh penghantaran** untuk lihat pesanan, peta GPS pelanggan, senarai dapur dan cadangan laluan rider.
4. Semak no. rujukan atau resit QR, tekan butang bayaran untuk tandakan **Dibayar**, dan tukar status (Disahkan → Dimasak → Dalam hantaran → Selesai).
5. **Muat turun CSV** untuk rekod jualan dalam Excel.

## Butang cuti

Di bahagian paling atas tab **Admin**, tekan **Tutup untuk cuti** untuk menghentikan semua tempahan baharu. Isi mesej (contoh "Cuti Hari Raya") dan tarikh buka semula jika mahu. Pembeli akan nampak jalur merah "Kedai sedang bercuti" dan butang Hantar tempahan dikunci. Tekan **Buka semula pre-order** apabila kedai kembali dibuka.

## Iklan WhatsApp Status

Dalam tab **Admin → Iklan WhatsApp Status**:
1. Pilih jenis iklan: **Pre-order dibuka**, **Ada di gerai sekarang**, **Panggilan terakhir** atau **Notis cuti**.
2. Teks iklan dijana sendiri dengan harga, tarikh, baki ayam dan pautan apps. Boleh diubah sebelum dihantar.
3. **Kongsi gambar** (di telefon): pilih WhatsApp → **Status Saya**. Gambar 1080 × 1920 lengkap dengan logo, gambar ayam, harga dan kod QR ke apps.
4. **Salin teks** atau **Hantar ke WhatsApp** untuk group, kenalan atau Facebook.

## Paparan papan LIVE untuk TikTok LIVE / TV

Buka `https://mhh-ppkm.github.io/nekman-preorder/#papan` (atau tekan **Paparan TikTok LIVE / TV** dalam kaunter jualan live). Skrin penuh memaparkan baki **Peha atas + bawah** dan **Dada + sayap** dalam angka besar, status LIVE berkelip dan kod QR untuk tempah. Angka bertukar sendiri setiap kali Cik Mas menekan Jual 1 / Jual 5 di telefon admin. Paparan ini tidak perlu log masuk.

**TikTok LIVE Studio (komputer):** Add source → **Window capture** (atau Link/Browser jika ada) → pilih tetingkap pelayar yang membuka pautan #papan. Tekan F11 atau butang **Skrin penuh** supaya kemas.

**TikTok LIVE dari telefon:** buka #papan pada tablet atau telefon kedua dan letakkan dalam kamera, atau pasang pada TV gerai.

## Peraturan tempahan

- **Pre-order** dibuka sehari awal dan ditutup pada jam yang ditetapkan (lalai 9:00 malam). Pembeli pilih **bayar tunai semasa ambil** (terus hantar tempahan) atau **QR DuitNow** (isi no. rujukan).
- **Sesi live hari ini** hanya dibuka apabila jualan dimulakan dan masih ada baki. Boleh bayar QR atau tunai.
- **Ambil sendiri** di gerai atau titik ambil yang disediakan: percuma.
- **Lokasi pembeli** wajib diaktifkan semasa menempah (boleh ditukar kepada pilihan di Tetapan kedai). Lokasi ini dipaparkan pada **Peta permintaan pembeli** dan **Permintaan ikut radius** di tab Admin, supaya kedai tahu kawasan yang paling ramai pembeli. Lokasi hanya diambil sekali semasa menempah, bukan dijejak sepanjang masa.
- **Penghantaran:** kini **ditutup sementara**. Buka semula di Admin → Tetapan kedai → Penghantaran → Buka. Caj ikut jarak: RM4 sehingga 15 km, RM6 sehingga 20 km, RM8 sehingga 25 km (boleh diubah).

## Pasang sebagai apps di telefon

Sistem ini ialah PWA (Progressive Web App), jadi boleh dipasang terus dari laman tanpa Play Store atau App Store.

**Android (Chrome):** buka pautan apps dalam Chrome. Jalur hitam "Pasang apps Nekman" akan muncul di atas, tekan **Pasang**. Jika tiada, tekan menu **⋮ → Pasang apl / Tambah ke skrin utama**.

**iPhone / iPad (Safari):** buka pautan dalam Safari, tekan butang **Kongsi** (petak dengan anak panah ke atas), pilih **Tambah ke Skrin Utama**, kemudian **Tambah**.

Selepas dipasang:
- ikon logo Nekman muncul di skrin utama bersama apps lain;
- apps dibuka skrin penuh tanpa bar alamat pelayar;
- tekan lama ikon untuk pintasan **Tempah sekarang** dan **Pesanan saya** (Android);
- halaman utama masih boleh dibuka walaupun internet lemah (tempahan tetap memerlukan internet).

Nota: pautan yang dibuka dari dalam WhatsApp, Facebook atau Instagram membuka pelayar dalaman yang tidak boleh memasang apps. Tekan **⋮ → Buka dalam Chrome** (Android) atau **Buka dalam Safari** (iPhone) dahulu.

Butang **Pasang apps di telefon** juga ada dalam tab Akaun.

## Nota teknikal

- Laman statik: HTML, CSS dan JavaScript (ES modules). Tiada pelayan sendiri diperlukan.
- Peta menggunakan Leaflet + OpenStreetMap. Jika peta gagal dimuat, radar ringkas dipaparkan.
- Resit bayaran dimampatkan (±100 KB) dan disimpan dalam Firestore, jadi Firebase Storage (berbayar) tidak diperlukan.
- Pelan percuma Firebase (Spark) mencukupi untuk ratusan pesanan sehari.
- GPS telefon hanya berfungsi di laman `https://` (GitHub Pages sudah https).
