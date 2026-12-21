# LOKA RUPA

<p align="center">
  <b>Mobile Geographic Information System for Mural Exploration</b>
</p>

<p align="center">
  <i>Setiap dinding punya cerita, setiap ruang punya rupa.</i>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-212227?style=for-the-badge&logo=react&logoColor=61DAFB">
  <img src="https://img.shields.io/badge/Expo-212227?style=for-the-badge&logo=expo&logoColor=white">
  <img src="https://img.shields.io/badge/Firebase-FFCE5C?style=for-the-badge&logo=firebase&logoColor=black">
  <img src="https://img.shields.io/badge/TypeScript-F3688B?style=for-the-badge&logo=typescript&logoColor=white">
  <img src="https://img.shields.io/badge/Android-212227?style=for-the-badge&logo=android&logoColor=white">
</p>

---

## 1. Nama Produk

**Loka Rupa — Aplikasi Pemetaan dan Eksplorasi Mural Berbasis Mobile GIS**

Nama Loka Rupa menggabungkan dua konsep, yaitu *loka* yang merepresentasikan tempat atau ruang dan *rupa* yang merepresentasikan bentuk serta ekspresi visual. Nama tersebut mencerminkan konsep aplikasi yang menghubungkan karya seni visual dengan lokasi geografisnya melalui pemanfaatan teknologi Sistem Informasi Geografis (SIG).

## 2. Deskripsi Produk

Loka Rupa dikembangkan sebagai aplikasi mobile berbasis Sistem Informasi Geografis (SIG) untuk mendokumentasikan, memetakan, dan mengeksplorasi keberadaan mural di berbagai wilayah Indonesia. Pengembangan aplikasi ini dilatarbelakangi oleh keberadaan mural sebagai bentuk ekspresi seni di ruang publik yang memiliki nilai estetika, sosial, dan budaya, tetapi belum seluruhnya terdokumentasi secara sistematis berdasarkan lokasi geografisnya.

Loka Rupa mengintegrasikan data spasial berupa koordinat geografis dengan data atribut berupa nama mural, nama seniman, deskripsi, alamat, kondisi mural, serta dokumentasi foto. Integrasi tersebut disajikan melalui peta interaktif yang membantu pengguna mengetahui persebaran mural, memperoleh informasi mengenai karya seni, serta mengakses navigasi menuju lokasi mural.

Aplikasi ini juga menyediakan fasilitas pengelolaan data secara real-time, eksplorasi berdasarkan provinsi, autentikasi pengguna, dan penyimpanan mural pilihan melalui fitur bookmark. Loka Rupa diharapkan dapat menjadi media eksplorasi seni visual sekaligus sarana dokumentasi digital mural di Indonesia.

### Fitur Utama

| Fitur | Deskripsi |
| --- | --- |
| Beranda | Menampilkan ringkasan koleksi mural, statistik kondisi mural, dan eksplorasi berdasarkan provinsi. |
| Daftar Mural | Menampilkan koleksi mural yang dilengkapi fitur pencarian dan penyaringan berdasarkan kondisi serta provinsi. |
| Peta Interaktif | Memvisualisasikan persebaran mural dalam bentuk marker berdasarkan koordinat geografis. |
| Navigasi Lokasi | Mengarahkan pengguna menuju lokasi mural melalui Google Maps. |
| Input Data Mural | Menambahkan informasi mural, koordinat geografis, dan dokumentasi foto. |
| Detail Mural | Menampilkan informasi lengkap mural, galeri foto, dan identitas pengunggah. |
| Pengelolaan Data | Mendukung operasi Create, Read, Update, dan Delete (CRUD) terhadap data mural. |
| Galeri Foto | Mendukung penyimpanan beberapa foto dalam satu data mural serta pemilihan foto sampul. |
| Autentikasi | Menyediakan fasilitas registrasi, login, dan logout pengguna. |
| Profil Pengguna | Menampilkan informasi akun pengguna sebagai identitas dalam aplikasi. |
| Bookmark | Menyimpan mural pilihan ke dalam koleksi pribadi pengguna. |

## 3. Komponen Pembangun Produk

Pengembangan Loka Rupa memanfaatkan berbagai framework, library, layanan basis data, dan teknologi geospasial yang saling terintegrasi untuk mendukung fungsionalitas aplikasi.

| No. | Komponen | Fungsi |
| --- | --- | --- |
| 1 | React Native | Framework utama dalam pengembangan aplikasi mobile. |
| 2 | Expo | Mendukung pengembangan, pengujian, dan pembangunan aplikasi Android. |
| 3 | TypeScript | Bahasa pemrograman untuk pengembangan logika dan komponen aplikasi dengan pemeriksaan tipe data. |
| 4 | Expo Router | Mengelola navigasi dan perpindahan antarhalaman aplikasi. |
| 5 | Firebase Realtime Database | Menyimpan dan menyinkronkan data mural, dokumentasi foto, serta bookmark secara real-time. |
| 6 | Firebase Authentication | Mengelola registrasi, autentikasi, dan identitas pengguna. |
| 7 | React Native Maps | Menampilkan peta interaktif dan marker lokasi mural. |
| 8 | Google Maps | Menyediakan peta dasar dan akses navigasi menuju lokasi mural. |
| 9 | Expo Location | Memperoleh koordinat geografis perangkat dan melakukan reverse geocoding untuk identifikasi provinsi. |
| 10 | Expo Image Picker | Mengakses dan memilih dokumentasi foto dari galeri perangkat. |
| 11 | Expo Image Manipulator | Mengolah dan mengompresi foto sebelum disimpan ke basis data. |
| 12 | Expo Image | Menampilkan dokumentasi foto mural pada antarmuka aplikasi. |
| 13 | AsyncStorage | Mendukung penyimpanan lokal untuk mempertahankan sesi autentikasi pengguna. |
| 14 | Visual Studio Code | Lingkungan pengembangan dan pengelolaan kode aplikasi. |
| 15 | Git dan GitHub | Mendukung pengelolaan versi serta penyimpanan repositori kode aplikasi. |

### Arsitektur Produk

Loka Rupa menggunakan arsitektur aplikasi mobile yang terhubung dengan layanan Firebase sebagai backend. React Native dan Expo digunakan untuk membangun antarmuka serta mengelola interaksi pengguna, sedangkan Firebase Realtime Database berperan dalam penyimpanan dan sinkronisasi data. Firebase Authentication digunakan untuk mengelola identitas dan sesi pengguna.

Komponen geospasial dikembangkan melalui integrasi React Native Maps, Google Maps, dan Expo Location untuk mendukung akuisisi koordinat, visualisasi lokasi, identifikasi wilayah administratif, serta navigasi menuju lokasi mural.

Dokumentasi foto mural dikompresi sebelum dikonversi ke dalam format Base64 dan disimpan pada Firebase Realtime Database.

### Identitas Visual

Identitas visual Loka Rupa mengusung konsep minimalis, modern, dan artistik dengan kombinasi warna netral serta aksen warna yang merepresentasikan kreativitas seni mural.

| Warna | Kode HEX | Penggunaan |
| --- | --- | --- |
| Charcoal | `#212227` | Warna utama teks dan elemen antarmuka. |
| Off White | `#FFFCF9` | Warna dasar antarmuka aplikasi. |
| Orange Yellow | `#F9A620` | Aksen visual pendukung. |
| Soft Yellow | `#FFCE5C` | Aksen dan penekanan elemen antarmuka. |
| Pink | `#F3688B` | Aksen utama dan identitas visual aplikasi. |

<p align="center">
  <img src="https://img.shields.io/badge/212227-212227?style=for-the-badge">
  <img src="https://img.shields.io/badge/FFFCF9-FFFCF9?style=for-the-badge&logoColor=black">
  <img src="https://img.shields.io/badge/F9A620-F9A620?style=for-the-badge">
  <img src="https://img.shields.io/badge/FFCE5C-FFCE5C?style=for-the-badge">
  <img src="https://img.shields.io/badge/F3688B-F3688B?style=for-the-badge">
</p>

## 4. Sumber Data

Data yang digunakan dalam Loka Rupa mencakup data spasial, data atribut, dokumentasi visual, dan peta dasar yang diperoleh melalui beberapa sumber.

| No. | Sumber Data | Jenis Data | Keterangan |
| --- | --- | --- | --- |
| 1 | Input pengguna | Data atribut | Nama mural, nama seniman, deskripsi, alamat, dan kondisi mural. |
| 2 | GPS perangkat | Data spasial | Koordinat geografis berupa latitude dan longitude untuk menentukan lokasi mural. |
| 3 | Reverse geocoding | Data administratif | Informasi provinsi yang diperoleh berdasarkan koordinat geografis mural. |
| 4 | Galeri perangkat | Data visual | Dokumentasi foto mural yang ditambahkan oleh pengguna. |
| 5 | Google Maps | Peta dasar | Referensi visualisasi spasial dan navigasi menuju lokasi mural. |
| 6 | Data simulasi | Data spasial dan atribut | Data mural fiktif untuk pengujian fungsionalitas, visualisasi persebaran, dan demonstrasi aplikasi. |

Data simulasi yang digunakan dalam demonstrasi aplikasi terdiri atas 12 data mural yang tersebar di enam kota di Pulau Jawa, yaitu Yogyakarta, Semarang, Jakarta, Bandung, Surabaya, dan Magelang.

Data tersebut digunakan untuk mendemonstrasikan fitur pemetaan, pencarian, penyaringan, pengelompokan berdasarkan provinsi, pengelolaan data, serta penyajian informasi mural.

**Catatan:** Nama mural, nama seniman, deskripsi, dan lokasi mural pada data simulasi tidak merepresentasikan inventarisasi mural aktual yang telah diverifikasi di lapangan.

Seluruh data mural dan dokumentasi pendukung disimpan dalam Firebase Realtime Database sehingga informasi dapat diperbarui dan ditampilkan secara real-time melalui aplikasi.

## 5. Tangkapan Layar Komponen Penting Produk

### 5.1 Beranda

Halaman Beranda menyajikan informasi ringkas mengenai koleksi mural, statistik kondisi mural, serta fasilitas eksplorasi mural berdasarkan provinsi. Halaman ini menjadi titik awal pengguna dalam menjelajahi informasi mural yang tersedia pada aplikasi.

<p align="center">
  <img src="assets/screenshots/beranda1.jpeg" alt="Beranda Loka Rupa Bagian 1" width="30%">
  <img src="assets/screenshots/beranda2.jpeg" alt="Beranda Loka Rupa Bagian 2" width="30%">
</p>

<p align="center">
  <i>Tampilan halaman Beranda Loka Rupa</i>
</p>

### 5.2 Daftar, Peta, dan Input Mural

Halaman Daftar menampilkan koleksi mural yang dilengkapi fitur pencarian dan penyaringan data. Halaman Peta menyajikan persebaran mural dalam bentuk marker interaktif berdasarkan koordinat geografis. Halaman Input menyediakan formulir penambahan informasi mural beserta lokasi dan dokumentasi foto.

<p align="center">
  <img src="assets/screenshots/daftar.jpeg" alt="Daftar Mural" width="30%">
  <img src="assets/screenshots/peta.jpeg" alt="Peta Interaktif" width="30%">
  <img src="assets/screenshots/input.jpeg" alt="Input Data Mural" width="30%">
</p>

<p align="center">
  <i>Tampilan halaman Daftar, Peta, dan Input Mural</i>
</p>

### 5.3 Detail dan Edit Mural

Halaman Detail menampilkan informasi lengkap mengenai mural, meliputi nama mural, nama seniman, deskripsi, alamat, kondisi, dokumentasi foto, dan identitas pengunggah. Halaman Edit menyediakan fasilitas pembaruan informasi mural serta pengelolaan dokumentasi foto.

<p align="center">
  <img src="assets/screenshots/detail.jpeg" alt="Detail Mural" width="30%">
  <img src="assets/screenshots/edit.jpeg" alt="Edit Data Mural" width="30%">
</p>

<p align="center">
  <i>Tampilan halaman Detail dan Edit Mural</i>
</p>

### 5.4 Autentikasi, Profil, dan Bookmark

Fitur autentikasi menyediakan fasilitas login dan registrasi pengguna. Halaman Profil menampilkan informasi identitas akun, sedangkan halaman Bookmark menyajikan koleksi mural yang telah disimpan oleh pengguna untuk mempermudah akses kembali terhadap mural pilihan.

<p align="center">
  <img src="assets/screenshots/login.jpeg" alt="Login Pengguna" width="30%">
  <img src="assets/screenshots/profil.jpeg" alt="Profil Pengguna" width="30%">
  <img src="assets/screenshots/bookmark.jpeg" alt="Bookmark Mural" width="30%">
</p>

<p align="center">
  <i>Tampilan halaman Login, Profil, dan Bookmark</i>
</p>

---

<p align="center">
  <b>LOKA RUPA</b>
  <br>
  <i>Setiap dinding punya cerita, setiap ruang punya rupa.</i>
  <br><br>
  Developed with React Native, Expo, and Firebase.
</p>
