<?php

namespace Database\Seeders;

use App\Models\Cards;
use Illuminate\Database\Seeder;

class CardSeeder extends Seeder
{
    public function run(): void
    {
        // [nama, rarity, attack, efek, deskripsi]
        $cards = [
            // 3★ (15 kartu: isi Starter Deck)
            ['Phishing', 3, 10, 'damage', 'Umpan email palsu yang menguras HP lawan.'],
            ['Malware', 3, 10, 'damage', 'Program jahat yang menyusup diam-diam.'],
            ['Brute Force', 3, 10, 'damage', 'Menebak password sampai berhasil.'],
            ['Spam Bot', 3, 10, 'damage', 'Banjir pesan yang mengganggu sistem lawan.'],
            ['Keylogger', 3, 10, 'damage', 'Merekam setiap ketikan lawan.'],
            ['Packet Sniffer', 3, 10, 'damage', 'Mengintip lalu lintas jaringan lawan.'],
            ['Typo Bomb', 3, 10, 'damage', 'Satu typo, seluruh build gagal.'],
            ['Hotfix Patch', 3, 8, 'heal', 'Tambalan cepat untuk memulihkan sistem.'],
            ['Console Log', 3, 8, 'heal', 'Debug sederhana untuk menemukan masalah.'],
            ['Git Revert', 3, 8, 'heal', 'Kembali ke commit yang masih sehat.'],
            ['Cache Clear', 3, 8, 'heal', 'Membersihkan sisa data yang bikin lambat.'],
            ['Div Wrapper', 3, 8, 'shield', 'Lapisan pembungkus yang menahan serangan.'],
            ['Input Validator', 3, 8, 'shield', 'Menolak data berbahaya sebelum masuk.'],
            ['Try-Catch Guard', 3, 8, 'shield', 'Menangkap error sebelum merusak sistem.'],
            ['HTTPS Lock', 3, 8, 'shield', 'Enkripsi dasar untuk koneksi aman.'],

            // 4★
            ['SQL Injection', 4, 16, 'damage', 'Query berbahaya yang menembus database lawan.'],
            ['Async Strike', 4, 16, 'damage', 'Serangan cepat tanpa menunggu antrean.'],
            ['Cross-Site Script', 4, 16, 'damage', 'Skrip titipan yang berjalan di sisi lawan.'],
            ['Ransomware', 4, 16, 'damage', 'Mengunci data lawan dan menuntut tebusan.'],
            ['Garbage Collector', 4, 13, 'heal', 'Membersihkan memori dan memulihkan HP.'],
            ['Rollback Migration', 4, 13, 'heal', 'Mengembalikan struktur ke kondisi aman.'],
            ['Rate Limiter', 4, 13, 'shield', 'Membatasi serangan yang datang beruntun.'],
            ['CSRF Token', 4, 13, 'shield', 'Token pelindung dari permintaan palsu.'],

            // 5★
            ['Firewall Breaker', 5, 24, 'damage', 'Menembus pertahanan lawan langsung ke inti.'],
            ['Kernel Panic', 5, 24, 'damage', 'Membuat sistem lawan berhenti total.'],
            ['Zero-Day Exploit', 5, 24, 'damage', 'Celah yang belum pernah ditambal siapa pun.'],
            ['Full Backup Restore', 5, 20, 'heal', 'Memulihkan seluruh sistem dari cadangan.'],
            ['Quantum Firewall', 5, 20, 'shield', 'Dinding pertahanan generasi berikutnya.'],
        ];

        $costByRarity = config('game.cost_by_rarity');

        foreach ($cards as [$name, $rarity, $attack, $effect, $description]) {
            Cards::query()->updateOrCreate(
                ['name' => $name],
                [
                    'rarity' => $rarity,
                    'cost' => $costByRarity[$rarity],
                    'attack' => $attack,
                    'effect_type' => $effect,
                    'description' => $description,
                ]
            );
        }
    }
}
