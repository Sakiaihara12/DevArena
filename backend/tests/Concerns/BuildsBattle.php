<?php

namespace Tests\Concerns;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

/**
 * Bantuan untuk test battle: membuat pemain dengan deck 15 kartu dan memulai match.
 */
trait BuildsBattle
{
    /**
     * Pemain dengan deck aktif 15 kartu. Semua kartu memakai efek, attack, dan biaya yang sama.
     */
    protected function playerWithDeck(string $effect = 'damage', int $attack = 10, int $cost = 1): User
    {
        $user = User::factory()->create();

        $deckId = DB::table('decks')->insertGetId([
            'user_id' => $user->id,
            'name' => 'Deck Battle',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        for ($slot = 1; $slot <= config('game.deck_size'); $slot++) {
            $cardId = DB::table('cards')->insertGetId([
                'name' => "Kartu {$user->id}-{$slot}",
                'rarity' => 3,
                'cost' => $cost,
                'attack' => $attack,
                'effect_type' => $effect,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $inventoryId = DB::table('user_inventories')->insertGetId([
                'user_id' => $user->id,
                'card_id' => $cardId,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            DB::table('deck_cards')->insert([
                'deck_id' => $deckId,
                'user_inventory_id' => $inventoryId,
                'slot' => $slot,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return $user;
    }

    /**
     * Membuat room berisi pemain-pemain ini. Room otomatis mulai saat pemain terakhir masuk.
     */
    protected function startMatchWith(array $players, bool $isTeamMatch = false): string
    {
        Sanctum::actingAs($players[0]);
        $roomCode = $this->postJson('/api/matches', [
            'max_players' => count($players),
            'is_team_match' => $isTeamMatch,
        ])->assertCreated()->json('data.room_code');

        foreach (array_slice($players, 1) as $player) {
            Sanctum::actingAs($player);
            $this->postJson("/api/matches/{$roomCode}/join")->assertOk();
        }

        return $roomCode;
    }
}
