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
];
