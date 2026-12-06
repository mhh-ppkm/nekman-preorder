// =====================================================================
//  AYAM GEPUK NEKMAN · TETAPAN SISTEM
//  Ubah fail ini sahaja untuk menyambung ke Firebase (mod dalam talian).
// =====================================================================

// 1) KONFIGURASI FIREBASE
//    Biarkan apiKey kosong ("") untuk MOD DEMO (data disimpan dalam pelayar
//    peranti itu sahaja). Isi dengan konfigurasi projek Firebase anda untuk
//    MOD DALAM TALIAN (semua pembeli dan admin berkongsi data yang sama).
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDFf6CmRnCjpKEQV_rxw1z0jTDXzKLwpR8",
  authDomain: "nekman-preorder.firebaseapp.com",
  projectId: "nekman-preorder",
  storageBucket: "nekman-preorder.firebasestorage.app",
  messagingSenderId: "362924193323",
  appId: "1:362924193323:web:369b4fa132de30188d9c6e"
};

// 2) EMEL ADMIN
//    Akaun yang didaftar dengan emel di bawah akan menjadi ADMIN.
//    Senarai yang SAMA mesti ditulis dalam fail firestore.rules.
export const ADMIN_EMAILS = [
  "admin@nekman.my"
];

// 3) AKAUN LALAI UNTUK MOD DEMO SAHAJA
//    (Dalam mod dalam talian, akaun dicipta melalui borang Daftar.)
// Tiada akaun atau kata laluan disimpan dalam kod. Admin didaftar sendiri
// melalui butang Admin → Daftar admin (kali pertama).
export const DEMO_ACCOUNTS = [];

// 4) TETAPAN AWAL KEDAI (boleh diubah kemudian dalam tab Admin > Tetapan)
export const DEFAULT_SETTINGS = {
  open: true,
  requireGeo: true,                // pembeli wajib aktifkan lokasi semasa menempah
  delivery: false,                 // penghantaran: false = ditutup sementara (ambil sendiri sahaja)
  cutoff: "21:00",                 // tempahan esok ditutup pada jam ini
  wa: "",                          // no. WhatsApp kedai, contoh 60123456789
  maxPerDay: 150,
  priceAla: 12,
  priceSet: 15,
  priceTeh: 3,
  stallName: "Gerai MDK Alor Pongsu",
  lat: 5.0499324,
  lng: 100.5876831,
  slots: ["11:00 pagi – 12:00 tengah hari", "12:00 – 1:00 petang", "1:00 – 2:00 petang", "2:00 – 3:00 petang", "3:00 – 4:00 petang"],
  slotsVer: 3,
  bands: [ { max: 15, fee: 4 }, { max: 20, fee: 6 }, { max: 25, fee: 8 } ],
  pickups: ["Gerai MDK Alor Pongsu"],
  closed: "",
  bank: "Ayam Gepuk Nekman (DuitNow QR / Touch 'n Go eWallet)",
  qrImage: "assets/qr.jpg"
};
