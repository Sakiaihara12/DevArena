<?php

namespace Database\Seeders;

use App\Models\Question;
use Illuminate\Database\Seeder;

class QuestionSeeder extends Seeder
{
    public function run(): void
    {
        // [kategori, soal, A, B, C, D, jawaban benar]
        // 90 soal: 15 per kategori
        $questions = [
            // HTML
            ['HTML', 'Tag HTML untuk membuat hyperlink adalah?', '<link>', '<a>', '<href>', '<url>', 'B'],
            ['HTML', 'Atribut untuk teks alternatif pada gambar adalah?', 'alt', 'src', 'title', 'desc', 'A'],
            ['HTML', 'Tag heading dengan ukuran paling besar adalah?', '<h6>', '<head>', '<header>', '<h1>', 'D'],
            ['HTML', 'Elemen untuk membuat daftar bernomor adalah?', '<ol>', '<ul>', '<li>', '<dl>', 'A'],
            ['HTML', 'Tipe input yang menyembunyikan karakter kata sandi adalah?', 'password', 'hidden', 'text', 'secret', 'A'],
            ['HTML', 'Tag untuk membuat baris baru (line break) adalah?', '<lb>', '<br>', '<break>', '<newline>', 'B'],
            ['HTML', 'Atribut pada <a> agar tautan terbuka di tab baru adalah?', 'rel="new"', 'open="tab"', 'href="_new"', 'target="_blank"', 'D'],
            ['HTML', 'Elemen semantik untuk kumpulan tautan navigasi utama adalah?', '<menu>', '<navigation>', '<nav>', '<links>', 'C'],
            ['HTML', 'Tag untuk sel judul (header) pada tabel adalah?', '<td>', '<th>', '<tr>', '<thead>', 'B'],
            ['HTML', 'Atribut <form> untuk menentukan URL tujuan pengiriman data adalah?', 'method', 'src', 'target', 'action', 'D'],
            ['HTML', 'Tag untuk menampilkan video adalah?', '<media>', '<movie>', '<video>', '<clip>', 'C'],
            ['HTML', 'Baris pertama dokumen HTML5 yang benar adalah?', '<html5>', '<!DOCTYPE html>', '<?xml version="1.0"?>', '<meta html5>', 'B'],
            ['HTML', 'Atribut input agar kolom wajib diisi sebelum form dikirim adalah?', 'required', 'needed', 'mandatory', 'validate', 'A'],
            ['HTML', 'Elemen untuk menghubungkan file CSS eksternal adalah?', '<style>', '<css>', '<link>', '<script>', 'C'],
            ['HTML', 'Tag yang secara semantik menandai teks sebagai sangat penting adalah?', '<b>', '<strong>', '<i>', '<mark>', 'B'],

            // CSS
            ['CSS', 'Properti CSS untuk mengubah warna teks adalah?', 'font-color', 'color', 'text-color', 'foreground', 'B'],
            ['CSS', 'Selector untuk elemen dengan id "menu" adalah?', '.menu', '*menu', '#menu', 'menu', 'C'],
            ['CSS', 'Properti untuk mengatur jarak antar item di dalam flexbox adalah?', 'gap', 'margin-between', 'spacing', 'item-space', 'A'],
            ['CSS', 'Satuan yang relatif terhadap font-size elemen root (html) adalah?', 'em', 'rem', 'px', 'vh', 'B'],
            ['CSS', 'Nilai position yang membuat elemen tetap di tempat saat halaman di-scroll adalah?', 'static', 'relative', 'absolute', 'fixed', 'D'],
            ['CSS', 'Properti untuk mengubah warna latar belakang elemen adalah?', 'bg-color', 'fill', 'color-bg', 'background-color', 'D'],
            ['CSS', 'Nilai display yang menyembunyikan elemen sekaligus tidak memakan ruang adalah?', 'hidden', 'none', 'invisible', 'collapse', 'B'],
            ['CSS', 'Dalam box model, padding adalah?', 'Jarak di luar border', 'Ruang antara konten dan border', 'Ketebalan garis tepi', 'Jarak antar elemen flex', 'B'],
            ['CSS', 'Selector untuk semua elemen dengan class "card" adalah?', '.card', '#card', 'card', '*card', 'A'],
            ['CSS', 'Properti flexbox untuk mengatur posisi item di sepanjang sumbu utama adalah?', 'align-items', 'justify-content', 'flex-direction', 'flex-wrap', 'B'],
            ['CSS', 'Media query untuk layar dengan lebar maksimal 768px adalah?', '@media (min-width: 768px)', '@media screen 768px', '@media (max-width: 768px)', '@screen (768px)', 'C'],
            ['CSS', 'Properti untuk membuat sudut elemen membulat adalah?', 'corner', 'round', 'border-curve', 'border-radius', 'D'],
            ['CSS', 'Pseudo-class yang aktif saat kursor berada di atas elemen adalah?', ':hover', ':focus', ':active', ':visited', 'A'],
            ['CSS', 'Nilai position yang posisinya dihitung dari ancestor terdekat yang position-nya bukan static adalah?', 'static', 'fixed', 'absolute', 'sticky', 'C'],
            ['CSS', 'Properti untuk mengatur elemen mana yang tampil di depan saat bertumpuk adalah?', 'order', 'stack', 'layer', 'z-index', 'D'],

            // JavaScript
            ['JavaScript', "Apa output dari kode berikut?\nconsole.log(typeof null);", '"null"', '"number"', '"undefined"', '"object"', 'D'],
            ['JavaScript', 'Kata kunci untuk variabel yang nilainya tidak bisa di-assign ulang adalah?', 'var', 'let', 'const', 'static', 'C'],
            ['JavaScript', "Apa hasil dari ekspresi berikut?\n\"5\" + 3", '8', '"53"', '35', 'Error', 'B'],
            ['JavaScript', 'Method array untuk menambah elemen di bagian akhir adalah?', 'push()', 'pop()', 'shift()', 'unshift()', 'A'],
            ['JavaScript', 'Operator === membandingkan apa?', 'Nilai saja', 'Tipe data saja', 'Nilai dan tipe data', 'Panjang data', 'C'],
            ['JavaScript', 'Method untuk mengubah string JSON menjadi object adalah?', 'JSON.stringify()', 'JSON.parse()', 'JSON.toObject()', 'Object.fromJSON()', 'B'],
            ['JavaScript', "Apa output dari kode berikut?\nconsole.log([1, 2, 3].map(x => x * 2));", '[2, 4, 6]', '[1, 2, 3]', '6', '[1, 4, 9]', 'A'],
            ['JavaScript', 'Nilai variabel yang dideklarasikan dengan let tanpa nilai awal adalah?', 'null', '0', 'undefined', '""', 'C'],
            ['JavaScript', 'Method array untuk mengambil elemen yang memenuhi suatu kondisi adalah?', 'map()', 'forEach()', 'reduce()', 'filter()', 'D'],
            ['JavaScript', 'Kata kunci untuk menunggu hasil Promise di dalam async function adalah?', 'wait', 'await', 'then', 'yield', 'B'],
            ['JavaScript', "Apa output dari kode berikut?\nconsole.log(0.1 + 0.2 === 0.3);", 'true', 'Error', 'undefined', 'false', 'D'],
            ['JavaScript', 'Penulisan arrow function yang mengembalikan a + b adalah?', '(a, b) => a + b', 'function => (a, b)', '(a, b) -> a + b', '=> (a, b) { a + b }', 'A'],
            ['JavaScript', 'Method untuk mengambil elemen pertama yang cocok dengan selector CSS adalah?', 'document.getElementsByClassName()', 'document.getElementById()', 'document.querySelector()', 'document.selectAll()', 'C'],
            ['JavaScript', "Apa hasil dari ekspresi berikut?\ntypeof []", '"object"', '"array"', '"list"', '"undefined"', 'A'],
            ['JavaScript', 'Nama event yang terjadi saat sebuah tombol diklik adalah?', 'click', 'press', 'tap', 'push', 'A'],

            // React
            ['React', 'Hook untuk menyimpan state di function component adalah?', 'useEffect', 'useState', 'useRef', 'useMemo', 'B'],
            ['React', 'Atribut JSX pengganti "class" di HTML adalah?', 'class', 'cssClass', 'className', 'styleName', 'C'],
            ['React', 'Prop yang wajib diberikan saat me-render list agar React bisa melacak item adalah?', 'id', 'key', 'index', 'ref', 'B'],
            ['React', 'useEffect dengan dependency array kosong [] dijalankan kapan?', 'Setiap render', 'Tidak pernah', 'Sekali setelah komponen pertama kali tampil', 'Setiap state berubah', 'C'],
            ['React', 'Cara mengirim data dari komponen parent ke child adalah lewat?', 'state', 'localStorage', 'useEffect', 'props', 'D'],
            ['React', 'Hook untuk menyimpan referensi ke elemen DOM adalah?', 'useState', 'useMemo', 'useRef', 'useContext', 'C'],
            ['React', 'Hook untuk membaca nilai dari Context adalah?', 'useReducer', 'useEffect', 'useCallback', 'useContext', 'D'],
            ['React', 'Cara yang benar untuk menambah state count sebanyak 1 adalah?', 'count = count + 1', 'setCount(count + 1)', 'this.count++', 'count.set(count + 1)', 'B'],
            ['React', 'Cara membungkus beberapa elemen tanpa menambah div ekstra adalah?', 'Fragment <>...</>', '<wrap>...</wrap>', '<div hidden>...</div>', '<group>...</group>', 'A'],
            ['React', 'Penulisan event handler klik di JSX adalah?', 'onclick', 'click', 'on-click', 'onClick', 'D'],
            ['React', 'Fungsi cleanup yang dikembalikan useEffect dijalankan kapan?', 'Hanya saat render pertama', 'Setiap kali props dibaca', 'Sebelum efek berikutnya dan saat komponen dilepas (unmount)', 'Tidak pernah dijalankan', 'C'],
            ['React', 'Library yang umum dipakai untuk mengatur halaman (routing) di React adalah?', 'React Router', 'Axios', 'Lodash', 'Moment', 'A'],
            ['React', "Arti dari JSX berikut adalah?\n{isLogin && <Dashboard />}", 'Dashboard selalu tampil', 'Menghasilkan error', 'Dashboard tampil jika isLogin false', 'Dashboard tampil hanya jika isLogin bernilai truthy', 'D'],
            ['React', 'Sifat props bagi komponen yang menerimanya adalah?', 'Bisa diubah langsung', 'Hanya boleh berisi angka', 'Read-only (tidak boleh diubah)', 'Sama persis dengan state', 'C'],
            ['React', 'Prop khusus untuk mengakses elemen yang diletakkan di antara tag pembuka dan penutup komponen adalah?', 'content', 'inner', 'slot', 'children', 'D'],

            // Laravel
            ['Laravel', 'Perintah untuk membuat controller baru adalah?', 'php artisan make:controller', 'php artisan new:controller', 'composer make:controller', 'php artisan create:controller', 'A'],
            ['Laravel', 'File tempat mendefinisikan route API adalah?', 'routes/web.php', 'routes/api.php', 'app/routes.php', 'config/routes.php', 'B'],
            ['Laravel', 'Nama ORM bawaan Laravel adalah?', 'Doctrine', 'Hibernate', 'Eloquent', 'Sequelize', 'C'],
            ['Laravel', 'Perintah untuk menjalankan migration adalah?', 'php artisan db:migrate', 'php artisan migrate', 'php artisan run:migration', 'composer migrate', 'B'],
            ['Laravel', 'Package resmi Laravel untuk autentikasi token API yang ringan adalah?', 'Passport', 'Sanctum', 'Breeze', 'Socialite', 'B'],
            ['Laravel', 'File tempat menyimpan pengaturan koneksi database di Laravel adalah?', 'config.php', 'app.ini', 'database.json', '.env', 'D'],
            ['Laravel', 'Perintah untuk membuat model sekaligus file migration-nya adalah?', 'php artisan make:model Post -m', 'php artisan make:model Post --db', 'php artisan new:model Post', 'php artisan make:table Post', 'A'],
            ['Laravel', 'Method Eloquent untuk mengambil semua data dari tabel adalah?', 'Post::getAll()', 'Post::fetch()', 'Post::all()', 'Post::list()', 'C'],
            ['Laravel', 'Relasi Eloquent untuk "satu user memiliki banyak deck" adalah?', 'belongsTo', 'morphTo', 'hasOne', 'hasMany', 'D'],
            ['Laravel', 'Perintah untuk menjalankan seeder adalah?', 'php artisan seed', 'php artisan make:seed', 'composer seed', 'php artisan db:seed', 'D'],
            ['Laravel', 'Properti model yang berisi daftar kolom yang boleh diisi secara massal adalah?', '$fillable', '$hidden', '$casts', '$table', 'A'],
            ['Laravel', 'Method untuk memvalidasi input di dalam controller adalah?', '$request->check()', '$request->validate()', '$request->rules()', '$request->verify()', 'B'],
            ['Laravel', 'Nama template engine bawaan Laravel adalah?', 'Twig', 'Smarty', 'Blade', 'Handlebars', 'C'],
            ['Laravel', 'Kode status HTTP yang dikembalikan Laravel saat validasi request JSON gagal adalah?', '400', '404', '422', '500', 'C'],
            ['Laravel', 'Perintah untuk melihat daftar semua route aplikasi adalah?', 'php artisan route:list', 'php artisan route:show', 'php artisan routes', 'php artisan list:route', 'A'],

            // SQL
            ['SQL', 'Perintah SQL untuk mengambil data dari tabel adalah?', 'GET', 'PULL', 'FETCH', 'SELECT', 'D'],
            ['SQL', 'Klausa untuk menyaring baris data sebelum dikelompokkan adalah?', 'WHERE', 'ORDER BY', 'GROUP BY', 'HAVING', 'A'],
            ['SQL', 'JOIN yang hanya mengembalikan baris yang cocok di kedua tabel adalah?', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL JOIN', 'C'],
            ['SQL', 'Fungsi untuk menghitung jumlah baris adalah?', 'SUM()', 'NUM()', 'TOTAL()', 'COUNT()', 'D'],
            ['SQL', 'Constraint yang memastikan nilai kolom tidak boleh sama (duplikat) adalah?', 'NOT NULL', 'DEFAULT', 'UNIQUE', 'CHECK', 'C'],
            ['SQL', 'Perintah SQL untuk menambah data baru ke tabel adalah?', 'ADD INTO', 'INSERT INTO', 'CREATE ROW', 'PUT INTO', 'B'],
            ['SQL', 'Perintah SQL untuk mengubah data yang sudah ada adalah?', 'MODIFY', 'CHANGE', 'UPDATE', 'REPLACE ROW', 'C'],
            ['SQL', 'Klausa untuk mengurutkan hasil query adalah?', 'ORDER BY', 'SORT BY', 'GROUP BY', 'ARRANGE BY', 'A'],
            ['SQL', 'Kolom yang merujuk ke primary key di tabel lain disebut?', 'Unique key', 'Index', 'Candidate key', 'Foreign key', 'D'],
            ['SQL', 'Fungsi untuk menjumlahkan nilai sebuah kolom adalah?', 'COUNT()', 'SUM()', 'TOTAL()', 'ADD()', 'B'],
            ['SQL', 'Klausa MySQL untuk membatasi jumlah baris hasil query adalah?', 'MAX', 'ROWS', 'LIMIT', 'FIRST', 'C'],
            ['SQL', 'Operator untuk mencari teks dengan pola, misalnya nama berawalan \'A\', adalah?', 'LIKE', 'MATCH', 'SIMILAR', 'CONTAINS', 'A'],
            ['SQL', 'Perintah untuk menghapus seluruh tabel beserta strukturnya adalah?', 'DELETE TABLE', 'DROP TABLE', 'CLEAR TABLE', 'ERASE TABLE', 'B'],
            ['SQL', 'Klausa untuk menyaring hasil setelah data dikelompokkan dengan GROUP BY adalah?', 'WHERE', 'ORDER BY', 'LIMIT', 'HAVING', 'D'],
            ['SQL', 'LEFT JOIN mengembalikan data berupa?', 'Semua baris tabel kiri dan baris yang cocok dari tabel kanan', 'Hanya baris yang cocok di kedua tabel', 'Semua baris tabel kanan saja', 'Semua kombinasi baris kedua tabel', 'A'],
        ];

        foreach ($questions as [$category, $text, $a, $b, $c, $d, $answer]) {
            Question::updateOrCreate(
                ['question_text' => $text],
                [
                    'category'       => $category,
                    'option_a'       => $a,
                    'option_b'       => $b,
                    'option_c'       => $c,
                    'option_d'       => $d,
                    'correct_answer' => $answer,
                ]
            );
        }
    }
}
