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
    ],
];
