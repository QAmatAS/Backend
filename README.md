<p align="center">
  <img src="docs/assets/banner.svg" alt="SpoonShare - One meal shared is one life cared" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A5%2020.19-339933?logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" alt="Express 5">
  <img src="https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white" alt="MongoDB">
  <img src="https://img.shields.io/badge/Auth-JWT-000000?logo=jsonwebtokens&logoColor=white" alt="JWT">
  <img src="https://img.shields.io/badge/Postman-3%20koleksi-FF6C37?logo=postman&logoColor=white" alt="Postman">
  <img src="https://img.shields.io/badge/Lisensi-MIT-1FB9AA" alt="MIT">
</p>

<p align="center">
  <a href="https://github.com/QAmatAS/Spoonshare-App"><img src="https://img.shields.io/badge/App-Spoonshare--App-3DDC84?logo=android&logoColor=white" alt="App repo"></a>
  <img src="https://img.shields.io/badge/Mata%20Kuliah-PAPB-1FB9AA" alt="PAPB">
  <img src="https://img.shields.io/badge/Kelompok-5-FF6F61" alt="Kelompok 5">
  <img src="https://img.shields.io/badge/FILKOM-Universitas%20Brawijaya-0D7C66" alt="FILKOM UB">
</p>

# SpoonShare Backend

REST API untuk **SpoonShare**, aplikasi berbagi makanan layak konsumsi. Pengguna memasang donasi
makanan, pengguna lain menemukannya di peta dan menghubungi pemberi donasi untuk mengambilnya.
Admin memverifikasi setiap donasi dan pendaftaran relawan sebelum tampil ke publik.

> Proyek akhir **Pengembangan Aplikasi Perangkat Bergerak (PAPB)**, Kelompok 5, FILKOM Universitas
> Brawijaya. Klien Android ada di repositori
> [Spoonshare-App](https://github.com/QAmatAS/Spoonshare-App).

## Daftar isi

- [Fitur](#fitur)
- [Tech stack](#tech-stack)
- [Arsitektur hybrid: lokal dan cloud](#arsitektur-hybrid-lokal-dan-cloud)
- [Struktur proyek](#struktur-proyek)
- [Memulai](#memulai)
- [Konfigurasi environment](#konfigurasi-environment)
- [Skrip npm](#skrip-npm)
- [Autentikasi dan peran](#autentikasi-dan-peran)
- [Referensi endpoint](#referensi-endpoint)
- [Relawan (NGO)](#relawan-ngo)
- [Format error](#format-error)
- [Memperbarui database lama](#memperbarui-database-lama)
- [Postman dan uji cepat](#postman-dan-uji-cepat)
- [Tunnel publik](#tunnel-publik)
- [Catatan deployment](#catatan-deployment)

## Fitur

| Area | Penjelasan |
| ---- | ---------- |
| **Akun dan sesi** | Registrasi, login JWT, profil sendiri (nama, bio, nomor WhatsApp), unggah dan hapus foto profil |
| **Donasi makanan** | Buat (JSON atau multipart dengan foto), ubah, ganti status, dan hapus; filter kategori, pencarian teks, radius jarak, dan paging |
| **Moderasi** | Setiap donasi baru berstatus `pending` sampai admin menyetujui atau menolak (dengan alasan). Donasi yang belum disetujui tidak terlihat publik |
| **Kedaluwarsa otomatis** | Donasi yang lewat tenggat dipindah ke koleksi arsip `Expired` sehingga koleksi aktif hanya berisi makanan yang masih bisa diambil |
| **Notifikasi sekitar** | `GET /api/foods/new` memberi daftar donasi yang baru disetujui di dalam radius, dipakai klien untuk notifikasi lokal |
| **Relawan (NGO)** | Pendaftaran dengan foto KTP, tinjauan admin, dan foto KTP disimpan privat |
| **Data demo** | Skrip seed untuk akun, 40 donasi di sekitar UB dan Kota Malang, relawan, dan data hari demo |

## Tech stack

<p>
  <img src="https://skillicons.dev/icons?i=nodejs,express,mongodb,js,postman,npm,git,github,vscode" alt="Tech stack">
</p>

| Lapisan | Teknologi |
| ------- | --------- |
| Runtime | Node.js 20.19 atau lebih baru |
| Framework | Express 5 |
| Database | MongoDB dengan Mongoose 9 (indeks geospasial `2dsphere` untuk pencarian radius) |
| Autentikasi | JSON Web Token (`jsonwebtoken`), kata sandi di-hash dengan `bcryptjs` |
| Unggah berkas | `multer` (penyimpanan disk, validasi tipe dan ukuran) |
| Keamanan HTTP | `helmet`, `cors`, validasi input manual, galat 500 disamarkan |
| Log | `morgan` (nonaktif saat `NODE_ENV=test`) |
| Konfigurasi | `dotenv` |
| Pengembangan | `localtunnel` untuk alamat publik sementara, `node --watch` untuk reload |

## Arsitektur hybrid: lokal dan cloud

Backend ini dirancang **hybrid**: satu basis kode yang berjalan di komputer lokal maupun di server
cloud, dan dipilih hanya lewat konfigurasi, tanpa mengubah kode. Penyesuaian dilakukan sesuai kebutuhan
masing-masing tahap, yaitu pengembangan, demo, dan produksi.

```mermaid
flowchart LR
    APP["Aplikasi Android<br/>Room lokal + sinkronisasi"]
    subgraph MODE["Satu kode, tiga cara menjalankan"]
        LOCAL["Lokal<br/>npm run dev<br/>localhost:3000"]
        TUNNEL["Tunnel publik<br/>npm run tunnel<br/>loca.lt"]
        CLOUD["Cloud<br/>ralwa.honeyotu.my.id"]
    end
    DB[("MongoDB<br/>MONGODB_URI")]
    FS[("Berkas server<br/>uploads/ dan private_uploads/")]
    APP -->|"adb reverse"| LOCAL
    APP --> TUNNEL
    APP -->|"HTTPS (bawaan)"| CLOUD
    LOCAL --> DB
    TUNNEL --> DB
    CLOUD --> DB
    LOCAL --> FS
    CLOUD --> FS
```

| Aspek | Lokal | Cloud |
| ----- | ----- | ----- |
| Alamat | `http://localhost:3000` (perangkat memakai `adb reverse tcp:3000 tcp:3000`) atau tunnel `https://spoonshare-test-tunnel.loca.lt` | `https://ralwa.honeyotu.my.id` (alamat bawaan aplikasi Android) |
| Database | `MONGODB_URI` bawaan `mongodb://localhost:27017/backend` | `MONGODB_URI` cukup diganti ke database tujuan |
| Mode | `NODE_ENV=development`: daftar endpoint `GET /api` aktif | `NODE_ENV=production` (disarankan): `GET /api` mati dan server menolak boot tanpa `JWT_SECRET` |
| Kegunaan | Pengembangan, debugging, dan uji dengan data seed | Dipakai klien Android secara langsung |

Pembagian tanggung jawab data juga hybrid:

- **Di server (cloud atau lokal):** dokumen di MongoDB (`users`, `food_items`, arsip `Expired`,
  `volunteers`) dan berkas unggahan: foto donasi dan avatar di `uploads/` (publik, dilayani di
  `/uploads`) serta **foto KTP di `private_uploads/ktp/`** (tidak pernah dilayani statis, hanya lewat
  endpoint yang memeriksa otorisasi).
- **Di perangkat:** aplikasi Android menyimpan salinan lokal di Room dan bekerja *offline-first*, lalu
  menyinkronkannya ke API ini saat ada internet (pull feed dan antrean tulis). Karena itu API
  dibuat tahan terhadap pengiriman ulang: `food_id` yang sudah ada menjawab `409` dan donasi yang sudah
  terhapus menjawab `404`, yang oleh klien dianggap sukses.
- **Waktu server sebagai acuan:** `GET /api/foods/new` mengembalikan `server_time` yang dipakai klien
  sebagai `since` berikutnya, sehingga tidak bergantung pada jam perangkat.

## Struktur proyek

```
.
├── .env.example               Contoh variabel environment
├── DEMO.md                    Panduan hari demo: persiapan, uji kunci, cadangan
├── dummy/                     Data dan foto demo untuk skrip seed
├── postman/                   Koleksi Postman (Auth, Foods, Volunteers)
├── scripts/
│   └── smoke-volunteers.js    Uji asap alur relawan
├── uploads/                   Foto donasi dan avatar (tidak masuk Git, dilayani di /uploads)
├── private_uploads/           Foto KTP relawan (privat, tidak pernah dilayani statis)
└── src
    ├── server.js              Koneksi MongoDB dan HTTP server
    ├── app.js                 Middleware dan pemasangan rute
    ├── tunnel.js              Pembantu localtunnel
    ├── config
    │   ├── db.js              Koneksi Mongoose
    │   └── jwt.js             Rahasia, penandatanganan, dan verifikasi token
    ├── models
    │   ├── User.js            Identitas, peran, info pribadi
    │   ├── FoodItemListing.js Donasi (koleksi aktif dan arsip Expired)
    │   └── Volunteer.js       Pendaftaran relawan
    ├── routes
    │   ├── index.js           /api (khusus non-produksi) dan /api/health
    │   ├── auth.js            POST /register, POST /login
    │   ├── me.js              Profil, avatar, donasi milik sendiri
    │   ├── foods.js           Jelajah, buat, aksi pemilik, moderasi
    │   └── volunteers.js      Pendaftaran dan tinjauan relawan
    ├── middleware
    │   ├── auth.js            authenticate, optionalAuth, requireRole
    │   ├── upload.js          multer untuk foto donasi dan avatar
    │   ├── uploadKtp.js       multer untuk foto KTP (penyimpanan privat)
    │   ├── notFound.js, errorHandler.js
    ├── utils/validation.js    Pembantu validasi query dan parameter
    ├── seed.js                Akun demo
    ├── seedFoods.js           Donasi demo (tanggal digeser agar tetap aktual)
    ├── seedUb.js              40 donasi demo di sekitar UB dan Malang, plus contoh status lain
    ├── seedVolunteers.js      Contoh pendaftaran relawan
    ├── seedAdmin.js           Menjadikan satu akun sebagai admin
    ├── seedDemo.js            Donasi berumur pendek untuk demo langsung
    ├── migrateUserIds.js      Mengisi user_id untuk data lama
    └── migrateGeo.js          Mengisi location.geo untuk data lama
```

## Memulai

**Prasyarat:** Node.js 20.19 atau lebih baru dan MongoDB yang berjalan di port `27017`
(atau `MONGODB_URI` ke database lain).

```bash
git clone https://github.com/QAmatAS/Spoonshare-Backend.git
cd Spoonshare-Backend
npm install
cp .env.example .env      # lalu isi nilainya (Windows: copy .env.example .env)
npm run seed              # akun demo (aman diulang)
npm run seed:admin        # menjadikan ADMIN_EMAIL sebagai admin
npm run seed:ub           # 40 donasi demo di sekitar UB dan Malang, aktif sekitar 30 hari
npm run dev               # http://localhost:3000
```

Untuk menjalankan tanpa mode pantau, gunakan `npm start`. Cek kesehatan server:
`GET http://localhost:3000/api/health`.

> Di Windows PowerShell, bila `npm` diblokir execution policy, pakai `npm.cmd` atau jalankan
> `Set-ExecutionPolicy -Scope Process Bypass`.

## Konfigurasi environment

Salin `.env.example` menjadi `.env`. Berkas `.env` tidak masuk ke Git.

| Variabel | Bawaan | Fungsi |
| -------- | ------ | ------ |
| `NODE_ENV` | `development` | `production` mematikan `GET /api` dan mewajibkan `JWT_SECRET` |
| `PORT` | `3000` | Port HTTP (server mendengarkan di `0.0.0.0`) |
| `MONGODB_URI` | `mongodb://localhost:27017/backend` | Alamat database |
| `JWT_SECRET` | (contoh di `.env.example`) | Rahasia penandatangan token. **Ganti dengan nilai acak** |
| `JWT_EXPIRES_IN` | `1d` | Masa berlaku token |
| `ADMIN_EMAIL` | `alice@example.com` | Akun yang dijadikan admin oleh `npm run seed:admin` |
| `TUNNEL_SUBDOMAIN` | `spoonshare-test-tunnel` | Subdomain tetap untuk `npm run tunnel` |

Membuat `JWT_SECRET` acak:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Skrip npm

| Skrip | Fungsi |
| ----- | ------ |
| `npm start` | Menjalankan server sekali |
| `npm run dev` | Menjalankan dengan `node --watch` |
| `npm run tunnel` | Menjalankan API dan membukanya lewat localtunnel |
| `npm run seed` | Membuat akun demo (idempoten) |
| `npm run seed:foods` | Memuat `dummy/food-listings.json` (idempoten) |
| `npm run seed:ub` | 40 donasi demo di sekitar UB dan Malang plus contoh status lain (`--clean` dan `--clean-tests` untuk membersihkan data demo lama) |
| `npm run seed:volunteers` | Contoh pendaftaran relawan dengan foto KTP contoh |
| `npm run seed:admin` | Menjadikan `ADMIN_EMAIL` sebagai admin |
| `npm run seed:demo` | Donasi disetujui yang kedaluwarsa dalam 2, 3, dan 5 menit (untuk demo langsung) |
| `npm run migrate:user-ids` | Mengisi `user_id` untuk pengguna lama |
| `npm run migrate:geo` | Mengisi `location.geo` untuk donasi lama |

## Autentikasi dan peran

`POST /api/login` mengembalikan JWT. Kirim sebagai `Authorization: Bearer <token>`.

- Token ditandatangani dengan `JWT_SECRET` dan berlaku selama `JWT_EXPIRES_IN` (bawaan `1d`).
- Di produksi, `JWT_SECRET` yang kosong menghentikan server saat boot. Di semua mode, server mencetak
  peringatan bila `JWT_SECRET` kosong atau masih berupa contoh dari `.env.example`, karena nilai
  itu publik dan siapa pun bisa memalsukan token.
- Semua endpoint `/api/foods` dan `/api/volunteers` memerlukan token.
- Pengguna dibaca ulang dari database di setiap permintaan, sehingga menghapus akun langsung
  membatalkan tokennya.

| Peran | Dapat |
| ----- | ----- |
| `contributor` (bawaan) | Membuat donasi, mengubah status dan menghapus donasi **miliknya**, mendaftar sebagai relawan |
| `admin` | Semua di atas, ditambah menyetujui atau menolak donasi dan pendaftaran relawan |

Tidak ada yang menjadi admin secara implisit: naikkan akun dengan `npm run seed:admin`.

Aturan kata sandi pada `POST /api/register`: `name`, `email`, dan `password` harus berupa string
(selain itu `400`, bukan `500`); kata sandi minimal 6 karakter dan maksimal **72 byte**, karena
bcrypt mengabaikan byte setelah ke-72. Login tidak menerapkan batas atas sehingga akun lama tetap bisa masuk.

### Akun demo

| Email | Kata sandi | Peran |
| ----- | ---------- | ----- |
| `alice@example.com` | `password123` | admin |
| `bob@example.com` | `password123` | contributor |
| `maya@example.com` | `password123` | contributor (`usr_9842a7f1`) |
| `budi@example.com` | `password123` | contributor (`usr_3c1d9e2b`) |

Maya dan Budi memakai `user_id` tetap karena donasi demo (`dummy/food-listings.json` dan `seed:ub`)
merujuknya sebagai `contributor_id`. Tanpa akun itu, layar detail tidak punya nomor kontak untuk ditampilkan.

## Referensi endpoint

`GET /api` (daftar endpoint) hanya ada di luar produksi.

| Metode | Path | Auth | Deskripsi |
| ------ | ---- | ---- | --------- |
| GET | `/api/health` | - | Cek kesehatan dan status database |
| POST | `/api/register` | - | Membuat akun (`name`, `email`, `password` 6 sampai 72 byte) |
| POST | `/api/login` | - | Mengembalikan JWT |
| GET | `/api/me` | Bearer | Pengguna saat ini, peran, kontak, statistik turunan |
| PATCH | `/api/me` | Bearer | Mengubah profil sendiri |
| POST | `/api/me/avatar` | Bearer | Unggah foto profil (multipart) |
| DELETE | `/api/me/avatar` | Bearer | Menghapus foto profil |
| GET | `/api/me/listings` | Bearer | Donasi milik sendiri (aktif dan arsip) |
| GET | `/api/foods` | Bearer | Jelajah: pencarian, filter, radius, paging (hanya donasi disetujui; admin dapat memfilter status verifikasi) |
| GET | `/api/foods/new` | Bearer | Polling notifikasi: donasi baru di sekitar sejak kursor |
| GET | `/api/foods/:id` | Bearer | Satu donasi (`food_id` atau ObjectId) beserta kontributornya |
| POST | `/api/foods` | Bearer | Membuat donasi (JSON atau multipart dengan foto) |
| PATCH | `/api/foods/:id` | Bearer, pemilik | Mengubah isi donasi |
| PATCH | `/api/foods/:id/status` | Bearer, pemilik | Mengubah status ketersediaan |
| PATCH | `/api/foods/:id/verify` | Bearer, **admin** | Menyetujui atau menolak donasi |
| DELETE | `/api/foods/:id` | Bearer, pemilik | Menghapus donasi beserta fotonya |
| POST | `/api/volunteers` | Bearer | Mendaftar sebagai relawan dengan foto KTP |
| GET | `/api/volunteers/me` | Bearer | Pendaftaran milik sendiri (atau `null`) |
| GET | `/api/volunteers` | Bearer, **admin** | Daftar pendaftaran beserta ringkasan |
| GET | `/api/volunteers/:id/ktp` | Bearer, pemilik atau admin | Foto KTP |
| PATCH | `/api/volunteers/:id/review` | Bearer, **admin** | Menyetujui atau menolak pendaftaran |

### Mengubah profil: `PATCH /api/me`

Pembaruan parsial: hanya field yang dikirim yang diubah.

```http
PATCH /api/me
{ "name": "Maya Lin",
  "personal_info": { "display_name": "Maya L.", "bio": "...", "phone": "+6281234567890" } }
```

| Field | Catatan |
| ----- | ------- |
| `name` | 1 sampai 100 karakter, dipangkas spasi |
| `personal_info.display_name` | Maks. 100, kembali ke `name` bila kosong |
| `personal_info.avatar_url` | Maks. 500 |
| `personal_info.bio` | Maks. 500 |
| `personal_info.phone` | Maks. 32, ini adalah nomor WhatsApp |

- `personal_info` **digabung**, jadi mengubah bio tidak menghapus nomor telepon.
- `null` mengosongkan field.
- `email`, `role`, `user_id`, `passwordHash`, dan `stats` **tidak bisa diubah** lewat sini dan diabaikan
  bila dikirim, sehingga endpoint ini tidak bisa dipakai untuk menaikkan hak akses.
- Respons sama dengan `GET /api/me`, termasuk `stats` turunan.
- `400` untuk body kosong, `name` kosong, atau nilai yang terlalu panjang.

#### Foto profil

```http
POST   /api/me/avatar      multipart/form-data, field `avatar`
DELETE /api/me/avatar
```

- Satu gambar per permintaan: JPEG, PNG, WEBP, atau GIF, maks. 5 MB.
- Disimpan di `uploads/avatars/` sebagai `avatar_<user_id>_<acak>.<ext>` dan dilayani dari
  `/uploads/avatars/...`. `personal_info.avatar_url` berisi path **relatif**, sehingga klien menambahkan
  base URL-nya sendiri seperti pada foto lain.
- Akhiran acak menghindari cache gambar di klien; unggahan sebelumnya dihapus saat diganti dan juga
  oleh `DELETE /api/me/avatar`.
- `PATCH /api/me` tetap menerima `avatar_url` biasa untuk gambar yang dihosting di tempat lain.

### Bentuk donasi

```jsonc
{
  "food_id": "food_8821",
  "contributor_id": "usr_9842a7f1",
  "created_at": "2026-11-22T09:00:00.000Z",
  "updated_at": "2026-11-22T09:00:00.000Z",
  "verification_status": "pending",
  "verification_details": {
    "verified_by_admin_id": null,
    "verified_at": null,
    "rejection_reason": null
  },
  "food_details": {
    "title": "Nasi Kotak Ayam Geprek",
    "description": "",
    "category": "Makanan Berat",
    "dietary_tags": ["Halal"],
    "quantity_portions": 8,
    "quantity_unit": "porsi",
    "expiry_timestamp": "2026-11-23T16:00:00.000Z",
    "photo_urls": ["/uploads/foods/Image_food_8821.jpg"]
  },
  "location": {
    "location_name": "Kantin Pusat Universitas Brawijaya",
    "address_text": "Jl. Veteran, Lowokwaru, Malang",
    "coordinates": { "latitude": -7.9526, "longitude": 112.6144 },
    "pickup_notes": "Datang ke kantin lantai 1.",
    "external_map_url": "https://maps.google.com/?q=-7.9526,112.6144"
  },
  "status": "available"
}
```

- `verification_status`: `pending`, `approved`, atau `rejected`.
- `quantity_unit` bebas (`porsi`, `kotak`, `bungkus`, dan seterusnya).
- `quantity_portions` dan `quantity_unit` hanya label tampilan, tidak ada yang dikurangi.
  **`status` adalah satu-satunya sumber kebenaran ketersediaan.**

`GET /api/foods/:id` juga mengembalikan blok `contributor` yang diambil dari akun pemilik saat dibaca:

```json
"contributor": { "user_id": "usr_9842a7f1", "display_name": "Maya Lin",
                 "avatar_url": "", "phone": "+6281234567890" }
```

Nilainya `null` bila akun sudah tidak ada, dan tidak pernah berisi email. Endpoint daftar tidak
menyertakannya agar feed tetap ringan.

### Siapa yang dapat melihat donasi

| Donasi | Jelajah (`GET /api/foods`) | Detail (`GET /api/foods/:id`) | Polling notifikasi |
| ------ | -------------------------- | ----------------------------- | ------------------ |
| `approved` | semua pengguna yang login | semua pengguna yang login | ya |
| `pending` atau `rejected` | tidak pernah (admin dapat memintanya) | pemilik dan admin; **404** untuk yang lain | tidak |

- Donasi tersembunyi menjawab `404`, sama persis dengan yang tidak ada.
- Pemilik memantau donasi `pending` atau `rejected` miliknya lewat `GET /api/me/listings`.
- Admin bekerja dari antrean moderasi: `GET /api/foods?verification_status=pending`. Untuk pengguna
  lain, parameter `verification_status` diabaikan (bukan error).

### Transisi status

```
available -> reserved | cancelled | expired
reserved  -> available | picked_up | cancelled | expired
picked_up -> final
cancelled -> final
expired   -> final (diarsipkan pada pembacaan berikutnya)
```

Perubahan lain mengembalikan `400`. Mengirim status yang sama lagi adalah `200` tanpa efek.

**Kedaluwarsa dijalankan otomatis.** Setiap donasi `available` atau `reserved` yang
`expiry_timestamp`-nya sudah lewat **dipindah dari `food_items` ke koleksi `Expired`** pada
pembacaan berikutnya, sehingga koleksi aktif hanya berisi makanan yang masih bisa diambil. Donasi
`picked_up` atau `cancelled` tetap dengan statusnya karena itu hasil akhir, bukan batas waktu.

Akibat arsip:

- Feed Jelajah tidak pernah mengembalikannya.
- `GET /api/foods/:id` tetap menemukannya dan menjawab `200` dengan `status: "expired"`, sehingga tautan
  yang kedaluwarsa saat dibuka menampilkan "kedaluwarsa" dan bukan 404.
- `GET /api/me/listings` menggabungkan kedua koleksi, jadi pemilik tetap punya riwayat
  (`summary.expired` menghitung yang diarsipkan).
- `stats.total_shared_submitted` dan `total_shared_approved` adalah total seumur hidup dan mencakup arsip.
- Donasi arsip bersifat **hanya-baca**: `PATCH` dan `DELETE` hanya melihat `food_items`, jadi yang sudah
  kedaluwarsa mengembalikan `404`.

### Jelajah: `GET /api/foods`

| Query | Bawaan | Catatan |
| ----- | ------ | ------- |
| `q` | - | Pencarian teks pada judul dan deskripsi (tidak peka huruf besar-kecil, di-escape) |
| `category` | - | Cocok persis, tidak peka huruf besar-kecil |
| `status` | `available` | Nilai enum tervalidasi. Feed publik hanya menampilkan makanan yang masih bisa diambil |
| `verification_status` | `approved` (admin: semua kecuali `rejected`) | Hanya admin yang dapat mengubahnya; nilainya divalidasi untuk admin dan diabaikan untuk yang lain |
| `contributor_id` | - | Filter berdasarkan pemilik |
| `lat`, `lng` | - | Harus dikirim berpasangan |
| `radiusKm` | `5` | Hanya bersama `lat` dan `lng`, maks. `100` |
| `page` | `1` | Mulai dari 1 |
| `limit` | `20` | Maks. `100` |

Respons: `{ count, total, page, limit, hasMore, data }`. Dengan `lat` dan `lng`, hasil diurutkan dari yang
terdekat; tanpa itu, dari yang terbaru.

### Notifikasi: `GET /api/foods/new`

```
GET /api/foods/new?lat=-7.9526&lng=112.6144&radiusKm=5&since=2026-11-22T09:00:00.000Z
-> { server_time, count, items: [{ food_id, title, quantity_portions, quantity_unit, created_at }] }
```

Hanya donasi `available` dan **approved**, bukan milik pemanggil, di dalam radius, **disetujui setelah**
`since` (`verification_details.verified_at`), dan yang tenggatnya lebih dari **45 menit** lagi.

Kursornya adalah waktu persetujuan, bukan waktu pembuatan. Donasi yang dibuat lebih dulu tetapi disetujui
setelah polling terakhir akan diumumkan; yang disetujui sebelumnya tidak. Item tetap membawa `created_at`
untuk tampilan. Donasi yang kedaluwarsa dalam 45 menit tidak diumumkan, tetapi tetap muncul di Jelajah.

- **Tanpa `since`** berarti inisialisasi: `count` bernilai `0` dan Anda mendapat `server_time` untuk
  disimpan. Ini mencegah instalasi baru menotifikasi makanan yang sudah ada.
- **Selalu pakai `server_time` sebagai `since` berikutnya**, jangan jam perangkat, supaya jam yang melenceng
  tidak membuat donasi terlewat atau terulang.
- `items` adalah pratinjau maks. 20; `count` adalah jumlah kecocokan sebenarnya.

Frekuensi notifikasi (jeda, jam tenang, batas harian) diputuskan oleh klien, karena notifikasinya lokal.

### Membuat donasi

`POST /api/foods` menerima JSON, atau `multipart/form-data` dengan field teks `data` berisi JSON yang sama
ditambah maksimal lima berkas `photos`:

```bash
curl -X POST http://localhost:3000/api/foods \
  -H "Authorization: Bearer $TOKEN" \
  -F 'data={"food_details":{"title":"Nasi Box","category":"Makanan Berat","quantity_portions":3,"expiry_timestamp":"2026-12-01T12:00:00Z"},"location":{"location_name":"Kantin UB","coordinates":{"latitude":-7.9526,"longitude":112.6144}}}' \
  -F 'photos=@nasi.jpg'
```

- `contributor_id` diambil dari token; nilai di body diabaikan.
- Donasi baru selalu `status: "available"` dan `verification_status: "pending"`. Menyetujui diri sendiri tidak mungkin.
- `food_details.expiry_timestamp` **harus di masa depan** (`400` bila tidak), begitu juga saat mengubah isi.
- `food_id` opsional (`food_<8hex>` bila kosong) dan unik di koleksi aktif **dan** arsip `Expired` (`409` bila bentrok).
- `location.external_map_url` diturunkan dari koordinat bila kosong.
- Foto: JPEG, PNG, WEBP, atau GIF, maks. 5 MB per berkas, maks. 5 per donasi. Disimpan di `uploads/foods/`
  sebagai `Image_<food_id>.<ext>` dan dilayani dari `/uploads/...`. `photo_urls` bersifat **relatif**.
- `DELETE` menghapus berkas foto milik donasi itu dari disk.
- `PATCH` mensyaratkan `food_details` dan `location` berupa objek bila dikirim (`400` untuk `null`, array, atau string).

## Relawan (NGO)

Pengguna dapat mendaftar sebagai relawan; admin meninjau dan memutuskan.

```bash
curl -X POST http://localhost:3000/api/volunteers \
  -H "Authorization: Bearer $TOKEN" \
  -F 'data={"full_name":"Budi Santoso","whatsapp":"081255500011","email":"budi@example.com"}' \
  -F 'ktp=@ktp.png'
```

| Aturan | Rincian |
| ------ | ------- |
| Siapa yang dapat mendaftar | Pengguna non-admin (admin mendapat `403`) |
| Field | `full_name` (2 sampai 100 karakter), `whatsapp`, `email`; foto KTP wajib pada field multipart `ktp` |
| Nomor WhatsApp | Dinormalisasi ke format internasional (`08...`, `62...`, dan `00...` menjadi `+62...`) lalu divalidasi 8 sampai 15 digit |
| Foto KTP | JPEG, PNG, atau WEBP, maks. 5 MB, disimpan privat di `private_uploads/ktp/` |
| Status | `pending`, `approved`, `rejected` |
| Daftar ulang | Satu pendaftaran per pengguna. Yang `rejected` boleh mengirim ulang (kembali `pending`, KTP lama dihapus); `pending` atau `approved` mengembalikan `409` |
| Tinjauan admin | `PATCH /api/volunteers/:id/review` dengan `{ "decision": "approved" }` atau `{ "decision": "rejected", "reason": "..." }` (alasan wajib saat menolak, maks. 500 karakter). Keputusan hanya diambil dari status `pending`; mengulang keputusan yang sama aman |
| Daftar admin | `GET /api/volunteers?status=pending` (bawaan), `approved`, `rejected`, atau `all`, dengan `page` dan `limit`; respons memuat `summary` jumlah per status |
| Akses KTP | `GET /api/volunteers/:id/ktp` hanya untuk pemilik dan admin, dengan `Cache-Control: private, no-store`. Pihak lain mendapat `404` |

Uji asap alurnya (server harus sudah berjalan):

```bash
node scripts/smoke-volunteers.js http://localhost:3000
```

## Format error

Semua error memakai bentuk yang sama:

```json
{ "error": { "message": "Food listing not found" } }
```

| Status | Kapan |
| ------ | ----- |
| 400 | Validasi gagal, tipe salah (misalnya kata sandi bukan string), nilai enum atau query tidak valid, transisi status ilegal |
| 401 | Token hilang, tidak valid, atau kedaluwarsa |
| 403 | Sudah login tetapi bukan pemilik atau bukan admin |
| 404 | Rute atau donasi tidak ada, atau donasi `pending` atau `rejected` yang tidak boleh dilihat |
| 409 | Email, `user_id`, atau `food_id` duplikat, atau pendaftaran relawan sudah ada |
| 500 | Disamarkan menjadi `Internal server error` |

## Memperbarui database lama

Dua field ditambahkan setelah versi pertama. Jalankan sekali pada database yang dibuat sebelumnya
(idempoten):

```bash
npm run migrate:user-ids   # pengguna yang dibuat sebelum user_id ada
npm run migrate:geo        # donasi yang dibuat sebelum location.geo ada
```

Tanpa `migrate:geo`, donasi lama tidak terlihat oleh query radius. Tanpa `migrate:user-ids`, pengguna
tidak bisa dicocokkan dengan donasinya.

## Postman dan uji cepat

Impor koleksi dari folder `postman/`:

| Koleksi | Isi | Jumlah request |
| ------- | --- | -------------- |
| `Backend-Auth.postman_collection.json` | Health, register, login, `/api/me` | 18 |
| `Backend-Foods.postman_collection.json` | Jelajah, kontribusi, aksi pemilik, moderasi, pembersihan | 48 |
| `Backend-Volunteers.postman_collection.json` | Pendaftaran relawan, KTP, tinjauan admin | 48 |

Koleksi memerlukan data demo lebih dulu: `npm run seed`, `npm run seed:foods`, dan `npm run seed:admin`
(alice adalah admin; koleksi Foods juga login sebagai maya dan bob). Atur variabel `baseUrl`
(`http://localhost:3000`, IP LAN, atau URL tunnel) lalu jalankan setiap koleksi **dari atas ke bawah**:
koleksi Auth menyimpan token, dan koleksi Foods membuat donasinya sendiri lalu menghapusnya di folder
terakhir, sehingga aman diulang.

Untuk hari demo, [`DEMO.md`](DEMO.md) berisi checklist persiapan, **uji kunci 5 menit** (skrip PowerShell
yang memeriksa login, hak akses, alur donasi dari posting sampai moderasi, notifikasi, dan arsip
kedaluwarsa), serta langkah cadangan.

## Tunnel publik

```bash
npm run tunnel
```

Menjalankan server dan membukanya di alamat publik **tetap**:

```
https://spoonshare-test-tunnel.loca.lt
```

Karena namanya tetap, aplikasi cukup memakai satu base URL tanpa perlu diatur ulang setiap restart.
Ubah dengan `TUNNEL_SUBDOMAIN` di `.env` bila nama itu sudah dipakai (skrip memberi peringatan bila
localtunnel memberi nama lain). Bila peramban menampilkan halaman pengingat localtunnel, klien API dapat
mengirim header `bypass-tunnel-reminder: true`.

Tunnel bersifat publik: ganti `JWT_SECRET` contoh dengan nilai acak sebelum memakainya. Fitur ini hanya
untuk pengembangan dan demo, bukan deployment.

## Catatan deployment

- Atur `NODE_ENV=production` dan `JWT_SECRET` acak (server menolak boot di produksi tanpa `JWT_SECRET`).
- Arahkan `MONGODB_URI` ke database tujuan.
- Berkas unggahan disimpan di disk lokal server (`uploads/` dan `private_uploads/`). Pastikan folder ini
  berada di penyimpanan yang persisten dan ikut dicadangkan. Untuk menskalakan ke beberapa server,
  dibutuhkan penyimpanan bersama atau object storage.
- Server mendengarkan di `0.0.0.0` pada `PORT`, sehingga dapat ditaruh di belakang reverse proxy dengan HTTPS.

## Tim pengembang

**Kelompok 5, PAPB, FILKOM Universitas Brawijaya**

| Nama | NIM |
| ---- | --- |
| Muhammad Hasan Fadhlillah | 225150207111026 |
| Muhammad Husain Fadhlillah | 225150207111027 |
| Hilda Tri Fatikasari Hilal | 225150207111023 |
| Narendra Atha Abhinaya | 225150200111005 |

<p align="center">
  <sub>One meal shared is one life cared.</sub>
</p>
