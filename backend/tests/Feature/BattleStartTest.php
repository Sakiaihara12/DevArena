<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class BattleStartTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    public function test_match_start_deals_three_cards_to_every_player(): void
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        Sanctum::actingAs($host);
        $this->getJson("/api/matches/{$roomCode}")
            ->assertOk()
            ->assertJsonPath('data.status', 'ongoing')
            ->assertJsonPath('data.current_turn_user_id', $host->id)
            ->assertJsonCount(3, 'data.me.hand')
            ->assertJsonPath('data.players.0.hand_count', 3)
            ->assertJsonPath('data.players.0.draw_count', config('game.deck_size') - 3)
            ->assertJsonPath('data.players.1.hand_count', 3);
    }

    public function test_first_player_gets_starting_ram_and_turn_deadline(): void
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        Sanctum::actingAs($host);
        $response = $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonPath('data.me.ram', config('game.ram.start'))
            ->assertJsonPath('data.turn_number', 1);

        $this->assertNotNull($response->json('data.turn_deadline'));

        // Pemain kedua belum mendapat RAM karena belum gilirannya
        Sanctum::actingAs($guest);
        $this->getJson("/api/matches/{$roomCode}")->assertJsonPath('data.me.ram', 0);
    }

    public function test_hand_of_other_players_stays_hidden(): void
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        Sanctum::actingAs($guest);
        $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonMissingPath('data.players.0.hand')
            ->assertJsonPath('data.me.user_id', $guest->id);

        // Orang di luar room tidak mendapat bagian "me"
        Sanctum::actingAs($this->playerWithDeck());
        $this->getJson("/api/matches/{$roomCode}")->assertJsonMissingPath('data.me');
    }
}
