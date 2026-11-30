require('dotenv').config();

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const { connectDB } = require('./config/db');
const FoodItemListing = require('./models/FoodItemListing');
const User = require('./models/User');

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

const ACTIVE_DAYS = 30;
const ACTIVE_HOURS = ACTIVE_DAYS * 24;

function expiryHours(index) {
  return ACTIVE_HOURS - ((index * 11) % 96);
}

const MAYA = 'usr_9842a7f1';
const BUDI = 'usr_3c1d9e2b';

const UB_LISTINGS = [
  {
    food_id: 'food_ub01', photo: 'nasi_ayam', contributor_id: MAYA,
    title: 'Nasi Kotak Ayam Bakar',
    description: 'Sisa nasi kotak acara seminar, ayam bakar bumbu kecap dengan lalapan. Masih hangat dan dikemas rapi.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 10, quantity_unit: 'kotak',
    location_name: 'Kantin FILKOM UB', address_text: 'Jl. Veteran No. 8, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.95195, longitude: 112.61365, pickup_notes: 'Ambil di meja depan kantin, sebutkan "donasi SpoonShare".',
  },
  {
    food_id: 'food_ub02', photo: 'es_teh_jus', contributor_id: BUDI,
    title: 'Es Teh Manis & Jus Jeruk',
    description: 'Minuman sisa acara himpunan, dikemas gelas plastik tertutup. Disimpan di cooler box berisi es.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 20, quantity_unit: 'botol',
    location_name: 'Selasar Gedung Rektorat UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.95255, longitude: 112.6129, pickup_notes: 'Cooler box biru di dekat tangga selasar.',
  },
  {
    food_id: 'food_ub03', photo: 'roti_bakar', contributor_id: MAYA,
    title: 'Roti Bakar Cokelat Keju',
    description: 'Roti bakar tebal dengan topping cokelat dan keju, dibuat pagi ini oleh kantin. Terbungkus per porsi.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 8, quantity_unit: 'bungkus',
    location_name: 'Kantin Fakultas Teknik UB', address_text: 'Jl. Mayjen Haryono, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9549, longitude: 112.6133, pickup_notes: 'Tanyakan ke penjaga kantin, bilang mengambil donasi roti.',
  },
  {
    food_id: 'food_ub04', photo: 'pecel', contributor_id: BUDI,
    title: 'Nasi Pecel Tumpang Malang',
    description: 'Nasi pecel dengan sayuran rebus, sambal pecel, tempe, dan rempeyek. Cocok untuk makan siang.',
    category: 'Makanan Berat', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 6, quantity_unit: 'porsi',
    location_name: 'Kantin FEB UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9543, longitude: 112.6118, pickup_notes: 'Ambil di warung pojok kiri, atas nama donasi.',
  },
  {
    food_id: 'food_ub05', photo: 'buah_potong', contributor_id: MAYA,
    title: 'Buah Potong Segar',
    description: 'Semangka, melon, dan anggur dalam wadah tertutup. Dipotong siang ini, simpan di tempat sejuk.',
    category: 'Buah & Sayur', dietary_tags: ['Halal', 'Vegetarian', 'Vegan'], quantity_portions: 12, quantity_unit: 'bungkus',
    location_name: 'Taman Fakultas Pertanian UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9516, longitude: 112.61215, pickup_notes: 'Ada di meja kayu dekat taman, dalam tas pendingin.',
  },
  {
    food_id: 'food_ub06', photo: 'donat', contributor_id: BUDI,
    title: 'Donat Kampung Aneka Rasa',
    description: 'Donat gula, cokelat, dan stroberi dari toko kue langganan. Satu kotak berisi 12 buah.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 24, quantity_unit: 'buah',
    location_name: 'Kantin FISIP UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9533, longitude: 112.615, pickup_notes: 'Kotak donat di meja informasi kantin.',
  },
  {
    food_id: 'food_ub07', photo: 'kopi_susu', contributor_id: MAYA,
    title: 'Kopi Susu Gula Aren',
    description: 'Kopi susu gula aren dingin dalam cup tertutup, sisa pesanan acara. Tanpa sedotan plastik tambahan.',
    category: 'Minuman', dietary_tags: ['Halal'], quantity_portions: 14, quantity_unit: 'botol',
    location_name: 'Lobi Perpustakaan Pusat UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.95285, longitude: 112.61415, pickup_notes: 'Di meja lobi sebelah kiri pintu masuk.',
  },
  {
    food_id: 'food_ub08', photo: 'mie_goreng', contributor_id: BUDI,
    title: 'Mie Goreng Telur Pedas',
    description: 'Mie goreng dengan telur mata sapi dan sayuran, level pedas sedang. Dikemas kotak kertas.',
    category: 'Makanan Berat', dietary_tags: ['Halal', 'Pedas'], quantity_portions: 9, quantity_unit: 'kotak',
    location_name: 'Depan Gerbang Utama UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.95365, longitude: 112.61385, pickup_notes: 'Tunggu di pos satpam gerbang, saya bawa ke depan.',
  },
  {
    food_id: 'food_ub09', photo: 'bakso', contributor_id: MAYA,
    title: 'Bakso Kuah Hangat',
    description: 'Bakso sapi dengan mie, bihun, dan kuah kaldu. Dibungkus terpisah antara kuah dan isian.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 7, quantity_unit: 'bungkus',
    location_name: 'Kantin Fakultas Hukum UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.95225, longitude: 112.61185, pickup_notes: 'Ambil di gerobak bakso, bilang donasi SpoonShare.',
  },
  {
    food_id: 'food_ub10', photo: 'pisang_tahu', contributor_id: BUDI,
    title: 'Pisang Goreng & Tahu Isi',
    description: 'Gorengan sore: pisang goreng crispy dan tahu isi sayur. Disertai cabai rawit.',
    category: 'Makanan Ringan', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 15, quantity_unit: 'bungkus',
    location_name: 'Kantin FIA UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9531, longitude: 112.61255, pickup_notes: 'Di meja kasir kantin dalam kantong plastik cokelat.',
  },
  {
    food_id: 'food_ub11', photo: 'susu_yogurt', contributor_id: MAYA,
    title: 'Susu Kotak & Yogurt Cup',
    description: 'Susu UHT dan yogurt cup yang masih lama masa kedaluwarsanya, kelebihan stok koperasi.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 18, quantity_unit: 'buah',
    location_name: 'Koperasi Mahasiswa UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.95395, longitude: 112.6148, pickup_notes: 'Tanyakan ke kasir koperasi, tersedia selama jam buka.',
  },
  {
    food_id: 'food_ub12', photo: 'sandwich_salad', contributor_id: BUDI,
    title: 'Sandwich & Salad Sayur',
    description: 'Sandwich isi telur, sayuran, dan keju, dengan semangkuk salad segar. Dikemas rapi dalam kotak.',
    category: 'Makanan Ringan', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 8, quantity_unit: 'kotak',
    location_name: 'Kantin Sekolah Vokasi UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.95125, longitude: 112.6133, pickup_notes: 'Di meja depan kantin, dalam tas kertas putih.',
  },
  {
    food_id: 'food_ub21', photo: 'pecel', contributor_id: MAYA, verification: 'pending',
    title: 'Lontong Sayur Pagi',
    description: 'Lontong sayur dengan kuah santan dan telur, sisa dagangan pagi. Dikemas per bungkus.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 8, quantity_unit: 'bungkus',
    location_name: 'Taman Kampus UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9541, longitude: 112.6151, pickup_notes: 'Ambil di bangku taman dekat pos satpam.',
  },
  {
    food_id: 'food_ub22', photo: 'roti_bakar', contributor_id: BUDI, verification: 'pending',
    title: 'Roti Isi Cokelat',
    description: 'Roti lembut isi cokelat dari acara bazar, kemasan masih tersegel.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 12, quantity_unit: 'buah',
    location_name: 'Gedung Samantha Krida', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9505, longitude: 112.6143, pickup_notes: 'Ambil di lobi depan.',
  },
  {
    food_id: 'food_ub23', photo: 'es_teh_jus', contributor_id: MAYA, verification: 'pending',
    title: 'Air Mineral & Teh Kotak',
    description: 'Minuman kemasan sisa rapat, belum dibuka.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegan'], quantity_portions: 24, quantity_unit: 'botol',
    location_name: 'Gedung F FILKOM', address_text: 'Jl. Veteran No. 8, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9527, longitude: 112.6149, pickup_notes: 'Tanya resepsionis lantai 1.',
  },
  {
    food_id: 'food_ub24', photo: 'donat', contributor_id: MAYA, verification: 'rejected',
    rejection_reason: 'Foto makanan tidak jelas, mohon unggah ulang.',
    title: 'Kue Basah Aneka Ragam',
    description: 'Kue basah campur dari toko kue langganan.',
    category: 'Bakery', dietary_tags: ['Halal'], quantity_portions: 20, quantity_unit: 'buah',
    location_name: 'Toko Kue Merjosari', address_text: 'Jl. Raya Mulyorejo, Malang',
    latitude: -7.9486, longitude: 112.6020, pickup_notes: 'Ambil di kasir.',
  },
  {
    food_id: 'food_ub25', photo: 'mie_goreng', contributor_id: BUDI, status: 'reserved',
    title: 'Nasi Goreng Kampung',
    description: 'Nasi goreng kampung dengan telur ceplok. Sudah ada yang menyatakan akan mengambil.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 5, quantity_unit: 'porsi',
    location_name: 'Warung Bu Tini', address_text: 'Jl. Tlogomas, Malang',
    latitude: -7.9602, longitude: 112.6078, pickup_notes: 'Sebutkan nama saat mengambil.',
  },
  {
    food_id: 'food_ub26', photo: 'nasi_ayam', contributor_id: MAYA, status: 'picked_up',
    title: 'Bubur Ayam Hangat',
    description: 'Bubur ayam lengkap dengan cakwe. Sudah diambil.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 6, quantity_unit: 'porsi',
    location_name: 'Depan Gedung G FILKOM', address_text: 'Jl. Veteran, Malang',
    latitude: -7.9541, longitude: 112.6153, pickup_notes: 'Ambil di lobi satpam.',
  },
  {
    food_id: 'food_ub27', photo: 'donat', contributor_id: BUDI, status: 'cancelled',
    title: 'Martabak Mini Manis',
    description: 'Martabak mini cokelat keju. Dibatalkan karena tidak jadi dibagikan.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 10, quantity_unit: 'kotak',
    location_name: 'Pasar Dinoyo', address_text: 'Jl. MT Haryono, Dinoyo, Malang',
    latitude: -7.9439, longitude: 112.6120, pickup_notes: 'Ambil di lapak depan.',
  },
  {
    food_id: 'food_ub31', photo: 'nasi_ayam', contributor_id: MAYA,
    title: 'Nasi Kotak Rendang',
    description: 'Nasi kotak lauk rendang daging dengan sambal hijau, sisa katering rapat dosen. Dikemas rapi dan masih hangat.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 12, quantity_unit: 'kotak',
    location_name: 'Kantin FMIPA UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9553, longitude: 112.6118, pickup_notes: 'Ambil di meja depan kantin, sebut donasi SpoonShare.',
  },
  {
    food_id: 'food_ub32', photo: 'mie_goreng', contributor_id: BUDI,
    title: 'Mie Ayam Pangsit',
    description: 'Mie ayam dengan pangsit goreng dan sawi. Kuah dan mie dibungkus terpisah supaya tidak lembek.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 8, quantity_unit: 'bungkus',
    location_name: 'Kantin FIB UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9515, longitude: 112.615, pickup_notes: 'Tanyakan ke penjaga kantin bagian kiri.',
  },
  {
    food_id: 'food_ub33', photo: 'pecel', contributor_id: MAYA,
    title: 'Gado-gado Lontong',
    description: 'Gado-gado sayur rebus, lontong, tahu, dan bumbu kacang yang dipisah. Porsi besar untuk makan siang.',
    category: 'Makanan Berat', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 10, quantity_unit: 'porsi',
    location_name: 'Kantin Fakultas Kedokteran UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9512, longitude: 112.6179, pickup_notes: 'Ambil di warung ujung, bilang mengambil donasi.',
  },
  {
    food_id: 'food_ub34', photo: 'bakso', contributor_id: BUDI,
    title: 'Soto Ayam Lamongan',
    description: 'Soto ayam kuah kuning dengan koya dan telur, dibungkus dua lapis agar tidak tumpah.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 9, quantity_unit: 'bungkus',
    location_name: 'Warung Soto Jl. Gajayana', address_text: 'Jl. Gajayana, Dinoyo, Lowokwaru, Malang',
    latitude: -7.946, longitude: 112.609, pickup_notes: 'Ambil di warung, tanya pemilik atas nama donasi.',
  },
  {
    food_id: 'food_ub35', photo: 'nasi_ayam', contributor_id: MAYA,
    title: 'Nasi Kuning Komplit',
    description: 'Nasi kuning dengan ayam suwir, telur dadar, dan serundeng sisa acara pengajian.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 14, quantity_unit: 'kotak',
    location_name: 'Selasar Masjid Raden Patah UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9507, longitude: 112.6133, pickup_notes: 'Kotak ada di meja panitia selasar masjid.',
  },
  {
    food_id: 'food_ub36', photo: 'mie_goreng', contributor_id: BUDI,
    title: 'Kwetiau Goreng Seafood',
    description: 'Kwetiau goreng dengan udang dan cumi, bumbu ringan, tanpa pedas. Dikemas kotak kertas.',
    category: 'Makanan Berat', dietary_tags: ['Halal'], quantity_portions: 7, quantity_unit: 'kotak',
    location_name: 'Rumah Makan Jl. MT Haryono', address_text: 'Jl. MT Haryono, Dinoyo, Lowokwaru, Malang',
    latitude: -7.9448, longitude: 112.61, pickup_notes: 'Ambil di kasir, sebutkan donasi SpoonShare.',
  },
  {
    food_id: 'food_ub37', photo: 'pecel', contributor_id: MAYA,
    title: 'Nasi Campur Sayur Lodeh',
    description: 'Nasi putih dengan sayur lodeh, tempe orek, dan telur balado. Cocok untuk makan malam.',
    category: 'Makanan Berat', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 11, quantity_unit: 'porsi',
    location_name: 'Kantin Politeknik Negeri Malang', address_text: 'Jl. Soekarno Hatta, Lowokwaru, Malang',
    latitude: -7.9466, longitude: 112.6159, pickup_notes: 'Ambil di warung nomor tiga dari pintu masuk.',
  },
  {
    food_id: 'food_ub38', photo: 'bakso', contributor_id: BUDI,
    title: 'Ayam Geprek Level Sedang',
    description: 'Ayam geprek krispi dengan sambal bawang level sedang dan nasi. Sambal dipisah dalam wadah kecil.',
    category: 'Makanan Berat', dietary_tags: ['Halal', 'Pedas'], quantity_portions: 6, quantity_unit: 'kotak',
    location_name: 'Kantin UIN Maulana Malik Ibrahim', address_text: 'Jl. Gajayana, Dinoyo, Lowokwaru, Malang',
    latitude: -7.9512, longitude: 112.6028, pickup_notes: 'Ambil di kios geprek dekat gerbang kantin.',
  },
  {
    food_id: 'food_ub39', photo: 'pisang_tahu', contributor_id: MAYA,
    title: 'Cireng Bumbu Rujak',
    description: 'Cireng goreng renyah dengan bumbu rujak pedas manis. Dikemas plastik per sepuluh buah.',
    category: 'Makanan Ringan', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 20, quantity_unit: 'bungkus',
    location_name: 'Lobi Gedung A FILKOM', address_text: 'Jl. Veteran No. 8, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9521, longitude: 112.6143, pickup_notes: 'Di meja resepsionis lobi, ambil secukupnya.',
  },
  {
    food_id: 'food_ub40', photo: 'sandwich_salad', contributor_id: BUDI,
    title: 'Risoles Mayones Isi Sayur',
    description: 'Risoles isi sayuran, wortel, dan mayones dari acara bazar. Dikemas kotak plastik.',
    category: 'Makanan Ringan', dietary_tags: ['Halal'], quantity_portions: 18, quantity_unit: 'buah',
    location_name: 'Kantin FTP UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.954, longitude: 112.6175, pickup_notes: 'Ambil di kios minuman sebelah kanan kantin.',
  },
  {
    food_id: 'food_ub41', photo: 'pisang_tahu', contributor_id: MAYA,
    title: 'Keripik Tempe dan Kacang Bawang',
    description: 'Keripik tempe dan kacang bawang kemasan oleh-oleh. Segel masih utuh, masa simpan masih lama.',
    category: 'Makanan Ringan', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 25, quantity_unit: 'bungkus',
    location_name: 'Koperasi KPRI UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9499, longitude: 112.6129, pickup_notes: 'Tanyakan ke kasir koperasi, tersedia selama jam buka.',
  },
  {
    food_id: 'food_ub42', photo: 'pisang_tahu', contributor_id: BUDI,
    title: 'Tahu Walik dan Pisang Molen',
    description: 'Gorengan tahu walik isi sayur dan pisang molen. Digoreng sore ini, dibungkus kertas minyak.',
    category: 'Makanan Ringan', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 16, quantity_unit: 'bungkus',
    location_name: 'Pasar Dinoyo Gerbang Selatan', address_text: 'Jl. MT Haryono, Dinoyo, Lowokwaru, Malang',
    latitude: -7.9449, longitude: 112.6113, pickup_notes: 'Lapak gorengan dekat gerbang, bilang donasi.',
  },
  {
    food_id: 'food_ub43', photo: 'sandwich_salad', contributor_id: MAYA,
    title: 'Lumpia Sayur Goreng',
    description: 'Lumpia isi rebung dan wortel, digoreng garing. Dikemas dengan saus sambal terpisah.',
    category: 'Makanan Ringan', dietary_tags: ['Halal'], quantity_portions: 22, quantity_unit: 'buah',
    location_name: 'Warung Jl. Kertoasri', address_text: 'Jl. Kertoasri, Sumbersari, Lowokwaru, Malang',
    latitude: -7.958, longitude: 112.612, pickup_notes: 'Ambil di meja depan warung.',
  },
  {
    food_id: 'food_ub44', photo: 'es_teh_jus', contributor_id: BUDI,
    title: 'Es Cincau dan Es Jeruk Peras',
    description: 'Es cincau hijau dan es jeruk peras segar dalam gelas tertutup, disimpan dalam cooler box.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 16, quantity_unit: 'gelas',
    location_name: 'Warung Es Jl. Bendungan Sutami', address_text: 'Jl. Bendungan Sutami, Sumbersari, Lowokwaru, Malang',
    latitude: -7.96, longitude: 112.619, pickup_notes: 'Cooler box ada di bawah meja kasir.',
  },
  {
    food_id: 'food_ub45', photo: 'kopi_susu', contributor_id: MAYA,
    title: 'Teh Tarik Dingin Cup',
    description: 'Teh tarik dingin dalam cup tertutup, sisa pesanan acara komunitas. Gula sudah pas.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 15, quantity_unit: 'botol',
    location_name: 'Kafe Jl. Kalpataru', address_text: 'Jl. Kalpataru, Lowokwaru, Malang',
    latitude: -7.9532, longitude: 112.6277, pickup_notes: 'Ambil di bar kafe, sebutkan donasi SpoonShare.',
  },
  {
    food_id: 'food_ub46', photo: 'susu_yogurt', contributor_id: BUDI,
    title: 'Susu Kedelai Hangat',
    description: 'Susu kedelai tanpa susu hewani dalam botol, masih hangat. Cocok untuk sarapan.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegetarian', 'Vegan'], quantity_portions: 20, quantity_unit: 'botol',
    location_name: 'Student Center UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9532, longitude: 112.6162, pickup_notes: 'Meja informasi Student Center lantai satu.',
  },
  {
    food_id: 'food_ub47', photo: 'es_teh_jus', contributor_id: MAYA,
    title: 'Air Kelapa Muda',
    description: 'Air kelapa muda dalam kelapa utuh yang sudah dilubangi dan dibungkus plastik.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegan'], quantity_portions: 12, quantity_unit: 'buah',
    location_name: 'Pasar Merjosari', address_text: 'Jl. Raya Mulyorejo, Merjosari, Lowokwaru, Malang',
    latitude: -7.9472, longitude: 112.6038, pickup_notes: 'Lapak kelapa di dekat pintu pasar.',
  },
  {
    food_id: 'food_ub48', photo: 'kopi_susu', contributor_id: BUDI,
    title: 'Cold Brew Susu Oat',
    description: 'Cold brew susu oat dalam botol kaca kecil, sisa stok kafe yang tutup lebih awal.',
    category: 'Minuman', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 10, quantity_unit: 'botol',
    location_name: 'Kafe Dekat Kampus UM', address_text: 'Jl. Semarang, Sumbersari, Lowokwaru, Malang',
    latitude: -7.9611, longitude: 112.6185, pickup_notes: 'Ambil di bar, bilang donasi.',
  },
  {
    food_id: 'food_ub49', photo: 'roti_bakar', contributor_id: MAYA,
    title: 'Roti Tawar dan Pastry Toko',
    description: 'Roti tawar dan pastry sisa produksi hari ini, kemasan toko, belum dibuka.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 12, quantity_unit: 'kotak',
    location_name: 'Toko Roti Dinoyo', address_text: 'Jl. MT Haryono, Dinoyo, Lowokwaru, Malang',
    latitude: -7.945, longitude: 112.6105, pickup_notes: 'Ambil di kasir, tanyakan kotak donasi.',
  },
  {
    food_id: 'food_ub50', photo: 'donat', contributor_id: BUDI,
    title: 'Brownies Kukus Cokelat',
    description: 'Brownies kukus cokelat lembut dipotong persegi, dikemas mika. Dibuat pagi ini.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 14, quantity_unit: 'buah',
    location_name: 'Kafe Jl. Candi Panggung', address_text: 'Jl. Candi Panggung, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9435, longitude: 112.623, pickup_notes: 'Ambil di kasir kafe.',
  },
  {
    food_id: 'food_ub51', photo: 'roti_bakar', contributor_id: MAYA,
    title: 'Croissant Mini Almond',
    description: 'Croissant mini taburan almond dari pameran roti. Dikemas kotak dua belas buah.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 20, quantity_unit: 'buah',
    location_name: 'Malang Town Square', address_text: 'Jl. Veteran, Penanggungan, Klojen, Malang',
    latitude: -7.9606, longitude: 112.6165, pickup_notes: 'Titik temu di lobi utama lantai dasar.',
  },
  {
    food_id: 'food_ub52', photo: 'donat', contributor_id: BUDI,
    title: 'Bolu Gulung Pandan',
    description: 'Bolu gulung pandan isi krim vanila, satu loyang dipotong delapan.',
    category: 'Bakery', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 8, quantity_unit: 'kotak',
    location_name: 'Toko Kue Jl. Sigura-gura', address_text: 'Jl. Sigura-gura, Sumbersari, Lowokwaru, Malang',
    latitude: -7.957, longitude: 112.616, pickup_notes: 'Ambil di kasir toko.',
  },
  {
    food_id: 'food_ub53', photo: 'buah_potong', contributor_id: MAYA,
    title: 'Pisang Cavendish Sesisir',
    description: 'Pisang cavendish matang sempurna, kondisi bagus, sisa pesanan acara kantor.',
    category: 'Buah & Sayur', dietary_tags: ['Halal', 'Vegetarian', 'Vegan'], quantity_portions: 6, quantity_unit: 'sisir',
    location_name: 'Pasar Oro-oro Dowo', address_text: 'Jl. Brigjen Slamet Riadi, Klojen, Malang',
    latitude: -7.97, longitude: 112.625, pickup_notes: 'Lapak buah nomor dua dari pintu utara.',
  },
  {
    food_id: 'food_ub54', photo: 'buah_potong', contributor_id: BUDI,
    title: 'Jeruk dan Apel Malang',
    description: 'Jeruk dan apel lokal segar, dikemas kantong jaring sepuluh buah per kantong.',
    category: 'Buah & Sayur', dietary_tags: ['Halal', 'Vegetarian', 'Vegan'], quantity_portions: 10, quantity_unit: 'kantong',
    location_name: 'Alun-alun Kota Malang', address_text: 'Jl. Merdeka Selatan, Kiduldalem, Klojen, Malang',
    latitude: -7.9777, longitude: 112.634, pickup_notes: 'Titik temu di dekat air mancur alun-alun.',
  },
  {
    food_id: 'food_ub55', photo: 'pecel', contributor_id: MAYA,
    title: 'Bayam dan Kangkung Segar',
    description: 'Bayam dan kangkung hasil kebun komunitas, dipetik pagi ini dan diikat per seperempat kilo.',
    category: 'Buah & Sayur', dietary_tags: ['Halal', 'Vegetarian', 'Vegan'], quantity_portions: 12, quantity_unit: 'ikat',
    location_name: 'Kebun Sayur Komunitas Lowokwaru', address_text: 'Jl. Candi Panggung, Lowokwaru, Malang',
    latitude: -7.947, longitude: 112.619, pickup_notes: 'Ambil di gazebo kebun.',
  },
  {
    food_id: 'food_ub56', photo: 'pecel', contributor_id: BUDI,
    title: 'Paket Sayur dan Bumbu Pecel Mentah',
    description: 'Paket sayur mentah dan bumbu pecel siap olah untuk masak sendiri. Satu paket cukup untuk empat orang.',
    category: 'Bahan Makanan', dietary_tags: ['Halal', 'Vegetarian'], quantity_portions: 10, quantity_unit: 'paket',
    location_name: 'Warung Sembako Jl. Kertoasri', address_text: 'Jl. Kertoasri, Sumbersari, Lowokwaru, Malang',
    latitude: -7.9588, longitude: 112.6128, pickup_notes: 'Ambil di kasir warung sembako.',
  },
  {
    food_id: 'food_ub57', photo: 'sandwich_salad', contributor_id: MAYA,
    title: 'Telur Ayam dan Minyak Goreng',
    description: 'Paket sembako berisi telur ayam satu rak dan minyak goreng satu liter, kemasan baru.',
    category: 'Bahan Makanan', dietary_tags: ['Halal'], quantity_portions: 8, quantity_unit: 'paket',
    location_name: 'Toko Kelontong Jl. Sigura-gura', address_text: 'Jl. Sigura-gura, Sumbersari, Lowokwaru, Malang',
    latitude: -7.9563, longitude: 112.6168, pickup_notes: 'Ambil di toko, sebutkan donasi SpoonShare.',
  },
  {
    food_id: 'food_ub58', photo: 'pisang_tahu', contributor_id: BUDI,
    title: 'Paket Camilan Campur Acara',
    description: 'Paket camilan campur dari acara kampus: wafer, biskuit, dan kacang kemasan. Segel utuh.',
    category: 'Lainnya', dietary_tags: ['Halal'], quantity_portions: 15, quantity_unit: 'paket',
    location_name: 'Sekretariat BEM UB', address_text: 'Jl. Veteran, Ketawanggede, Lowokwaru, Malang',
    latitude: -7.9528, longitude: 112.6159, pickup_notes: 'Ambil di sekretariat lantai dua.',
  },
];

const PHOTO_SOURCE_DIR = path.join(__dirname, '..', 'dummy', 'photos');
const PHOTO_TARGET_DIR = path.join(__dirname, '..', 'uploads', 'foods');
const PHOTO_URL_PREFIX = '/uploads/foods';

function publishPhoto(name) {
  const fileName = `seed_${name}.jpg`;
  fs.mkdirSync(PHOTO_TARGET_DIR, { recursive: true });
  fs.copyFileSync(path.join(PHOTO_SOURCE_DIR, `${name}.jpg`), path.join(PHOTO_TARGET_DIR, fileName));
  return `${PHOTO_URL_PREFIX}/${fileName}`;
}

function buildUbListings(now = new Date(), photoUrlFor = (name) => `${PHOTO_URL_PREFIX}/seed_${name}.jpg`) {
  return UB_LISTINGS.map((def, index) => {
    const createdAt = new Date(now.getTime() - (index * 9 + 5) * MINUTE);
    const verifiedAt = new Date(createdAt.getTime() + 3 * MINUTE);
    const verification = def.verification || 'approved';
    const reviewed = verification !== 'pending';

    return {
      food_id: def.food_id,
      contributor_id: def.contributor_id,
      created_at: createdAt,
      updated_at: now,

      verification_status: verification,
      verification_details: {
        verified_by_admin_id: reviewed ? 'adm_001' : null,
        verified_at: reviewed ? verifiedAt : null,
        rejection_reason: verification === 'rejected' ? def.rejection_reason : null,
      },

      food_details: {
        title: def.title,
        description: def.description,
        category: def.category,
        dietary_tags: def.dietary_tags,
        quantity_portions: def.quantity_portions,
        quantity_unit: def.quantity_unit,
        expiry_timestamp: new Date(now.getTime() + expiryHours(index) * HOUR),
        photo_urls: [photoUrlFor(def.photo)],
      },

      location: {
        location_name: def.location_name,
        address_text: def.address_text,
        coordinates: { latitude: def.latitude, longitude: def.longitude },
        pickup_notes: def.pickup_notes,
        external_map_url: `https://maps.google.com/?q=${def.latitude},${def.longitude}`,
      },

      status: def.status || 'available',
    };
  });
}

async function removeOldDemoListings() {
  const oldIds = /^food_(demo|live)\d+(~.*)?$/;
  const active = await FoodItemListing.deleteMany({ food_id: oldIds });
  const archived = await FoodItemListing.Expired.deleteMany({ food_id: oldIds });
  console.log(`Removed old demo listings: ${active.deletedCount} active, ${archived.deletedCount} archived.`);
}

const TEST_TITLE = /^(test\b|notification reboot test)/i;

async function removeTestListings() {
  for (const [label, model] of [['active', FoodItemListing], ['archived', FoodItemListing.Expired]]) {
    const rows = await model.find({ 'food_details.title': TEST_TITLE }).select('food_id food_details.title');

    for (const row of rows) {
      console.log(`Removing test listing (${label}): ${row.food_id} "${row.food_details.title}"`);
      await model.deleteOne({ _id: row._id });
    }
  }
}

async function seedUb({ clean, cleanTests }) {
  await connectDB();

  await FoodItemListing.init();

  const ownerIds = [...new Set(UB_LISTINGS.map((def) => def.contributor_id))];
  const owners = await User.find({ user_id: { $in: ownerIds } }).select('user_id');
  const missing = ownerIds.filter((id) => !owners.some((owner) => owner.user_id === id));

  if (missing.length > 0) {
    console.warn(
      `WARNING: no account for ${missing.join(', ')}. Run "npm run seed" first, ` +
        'otherwise the detail screen has no contact number to show.'
    );
  }

  if (clean) {
    await removeOldDemoListings();
  }

  if (cleanTests) {
    await removeTestListings();
  }

  const now = new Date();
  const listings = buildUbListings(now, publishPhoto);

  let created = 0;
  let updated = 0;

  for (const listing of listings) {
    await FoodItemListing.Expired.deleteMany({
      food_id: new RegExp(`^${listing.food_id}(~.*)?$`),
    });

    const existing = await FoodItemListing.findOne({ food_id: listing.food_id });

    if (existing) {
      existing.set(listing);
      await existing.save();
      updated += 1;
    } else {
      await FoodItemListing.create(listing);
      created += 1;
    }

    console.log(`${listing.food_id}: ${listing.food_details.title} @ ${listing.location.location_name}`);
  }

  console.log(`\nSeeded ${listings.length} listings around UB (${created} created, ${updated} updated).`);
  const pins = listings.filter(
    (listing) => listing.verification_status === 'approved' && listing.status === 'available'
  ).length;
  console.log(`${pins} listings are approved + available (pins on the map). food_ub21-23: pending (admin queue).`);
  console.log('food_ub24: rejected. food_ub25: reserved. food_ub26: picked up. food_ub27: cancelled.');
  console.log(`Each stays active for about ${ACTIVE_DAYS} days from now (${now.toISOString()}). Re-run to refresh.`);

  await mongoose.disconnect();
}

module.exports = { UB_LISTINGS, buildUbListings };

if (require.main === module) {
  seedUb({
    clean: process.argv.includes('--clean'),
    cleanTests: process.argv.includes('--clean-tests'),
  }).catch(async (err) => {
    console.error('UB demo seeding failed:', err.message);
    await mongoose.disconnect();
    process.exit(1);
  });
}
