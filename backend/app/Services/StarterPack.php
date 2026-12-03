<?php

namespace App\Services;

use App\Models\Cards;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class StarterPack
{
    /**
     * Memberi pemain baru 15 kartu 3★ berbeda + 1 deck aktif berisi kartu-kartu itu.
     */
    public static function grant(User $user): void
    {
        $deckSize = config('game.deck_size');

        $cards = Cards::query()
            ->where('rarity', 3)
            ->inRandomOrder()
            ->limit($deckSize)
            ->get();

        if ($cards->count() < $deckSize) {
            throw new RuntimeException("Kartu 3★ di database kurang dari {$deckSize}. Jalankan CardSeeder dulu.");
        }

        $now = now();

        $deckId = DB::table('decks')->insertGetId([
            'user_id' => $user->id,
            'name' => 'Starter Deck',
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach ($cards->values() as $index => $card) {
            $inventoryId = DB::table('user_inventories')->insertGetId([
                'user_id' => $user->id,
                'card_id' => $card->id,
                'level' => 1,
                'duplicates' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            DB::table('deck_cards')->insert([
                'deck_id' => $deckId,
                'user_inventory_id' => $inventoryId,
                'slot' => $index + 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }
}
