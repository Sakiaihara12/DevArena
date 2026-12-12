<?php

// Semua angka keseimbangan game ada di sini.
// Ubah angkanya di file ini saja, logika battle tidak perlu disentuh.
return [
    'deck_size' => 15,
    'hand_size' => 3,

    'hp' => 100,
    'shield_max' => 30,

    'ram' => [
        'start' => 1,      // RAM di giliran pertama
        'per_turn' => 1,   // tambahan tiap giliran
        'max' => 5,        // batas maksimal
    ],

    'cost_by_rarity' => [3 => 1, 4 => 2, 5 => 3],

    'trivia' => [
        'correct_multiplier' => 1.2, // bonus kalau jawaban benar
    ],

    'turn_seconds' => 60,       // batas waktu satu giliran
    'bot_correct_chance' => 50, // peluang bot menjawab benar (%)

    'reward' => [
        'win' => 150,
        'lose' => 30,
        'bot_win' => 50,   // menang melawan bot
        'bot_lose' => 10,  // kalah melawan bot
    ],

        'gacha' => [
        'cost' => [1 => 100, 10 => 900], // harga pull ×1 dan ×10 (dalam gold)
        'rates' => [5 => 2, 4 => 13],    // peluang dalam persen, sisanya dapat 3★
        'pity' => 50,                    // pull ke-50 dijamin 5★
    ],

        'upgrade' => [
        'max_level' => 5,
        'gold_per_level' => 200,  // biaya = 200 × level sekarang (Lv1→2 = 200, Lv2→3 = 400, ...)
        'duplicates_needed' => 1, // atau pakai 1 kartu duplikat
        'attack_per_level' => 2,  // tiap naik level, attack +2
    ],

    // Hadiah login harian. Siklus = minggu kalender Senin–Minggu (WIB).
    // Hari ke-N terbuka pada hari ke-N minggu itu; hari yang terlewat masih bisa diklaim
    // selama minggunya belum berganti. "card" = kartu acak dengan rarity minimal sekian
    // (peluang sama dengan gacha, tapi TIDAK mengubah pity).
    'daily' => [
        'timezone' => 'Asia/Jakarta',
        'rewards' => [
            1 => ['gold' => 50],
            2 => ['gold' => 70],
            3 => ['card' => 3],
            4 => ['gold' => 100],
            5 => ['gold' => 120],
            6 => ['card' => 3],
            7 => ['gold' => 200, 'card' => 4], // minimal 4★
        ],
    ],

    // Hak akses lebih untuk akun pemain ber-role "admin" (kolom users.role).
    // Akun ini login lewat halaman pemain biasa, bukan lewat dashboard admin.
    // Ubah ke false untuk mematikan salah satu hak akses.
    'admin_privileges' => [
        'free_gacha' => true,            // pull gacha tanpa memotong gold (pity tetap berjalan)
        'free_upgrade' => true,          // upgrade kartu tanpa gold dan tanpa duplikat
        'unlock_all_daily' => true,      // semua hari login harian minggu ini langsung bisa diklaim
        'answer_hint' => true,           // kunci jawaban trivia ditandai saat battle
        'hide_from_leaderboard' => true, // tidak ikut peringkat PvP supaya leaderboard tetap adil
    ],

    // Inbox pemain: pesan / hadiah dari admin.
    'inbox' => [
        'max_gold' => 10000, // maksimal koin dalam satu pesan
        'max_top' => 100,    // target "Top N leaderboard" paling banyak N = 100
        'list_limit' => 50,  // jumlah pesan terbaru yang ditampilkan di inbox pemain
    ],
];
