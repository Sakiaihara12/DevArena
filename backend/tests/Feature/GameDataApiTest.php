<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\GameMatch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MatchLobbyApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_player_can_create_room_and_becomes_host(): void
    {
        $host = $this->playerWithDeck();
        Sanctum::actingAs($host);

        $response = $this->postJson('/api/matches', ['max_players' => 2])
            ->assertCreated()
            ->assertJsonPath('data.status', 'waiting')
            ->assertJsonPath('data.mode', 'pvp')
            ->assertJsonPath('data.host_user_id', $host->id)
            ->assertJsonPath('data.players.0.hp', 100)
            ->assertJsonCount(1, 'data.players');

        $this->assertSame(6, strlen($response->json('data.room_code')));
    }

    public function test_one_vs_one_room_starts_when_second_player_joins(): void
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();

        Sanctum::actingAs($host);
        $roomCode = $this->postJson('/api/matches', ['max_players' => 2])->json('data.room_code');

        Sanctum::actingAs($guest);
        $this->postJson("/api/matches/{$roomCode}/join")
            ->assertOk()
            ->assertJsonPath('data.status', 'ongoing')
            ->assertJsonPath('data.current_turn_user_id', $host->id)
            ->assertJsonPath('data.turn_number', 1)
            ->assertJsonCount(2, 'data.players');

        Sanctum::actingAs($this->playerWithDeck());
        $this->postJson("/api/matches/{$roomCode}/join")->assertStatus(409);
    }

    public function test_player_without_active_deck_cannot_create_or_join(): void
    {
        $host = $this->playerWithDeck();
        Sanctum::actingAs($host);
        $roomCode = $this->postJson('/api/matches', ['max_players' => 3])->json('data.room_code');

        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/matches', ['max_players' => 2])->assertStatus(422);
        $this->postJson("/api/matches/{$roomCode}/join")->assertStatus(422);
    }

    public function test_player_cannot_be_in_two_rooms_at_once(): void
    {
        $host = $this->playerWithDeck();
        Sanctum::actingAs($host);
        $roomCode = $this->postJson('/api/matches', ['max_players' => 2])->json('data.room_code');

        $this->postJson('/api/matches', ['max_players' => 2])
            ->assertStatus(409)
            ->assertJsonPath('message', "Kamu masih berada di room {$roomCode}.");
        $this->postJson("/api/matches/{$roomCode}/join")->assertStatus(409);
    }

    public function test_team_match_splits_players_into_two_teams(): void
    {
        $players = collect(range(1, 4))->map(fn () => $this->playerWithDeck());

        Sanctum::actingAs($players[0]);
        $this->postJson('/api/matches', ['max_players' => 2, 'is_team_match' => true])->assertStatus(422);
        $roomCode = $this->postJson('/api/matches', ['max_players' => 4, 'is_team_match' => true])
            ->assertCreated()
            ->json('data.room_code');

        foreach ($players->slice(1) as $player) {
            Sanctum::actingAs($player);
            $response = $this->postJson("/api/matches/{$roomCode}/join")->assertOk();
        }

        $response->assertJsonPath('data.status', 'ongoing');
        $teams = collect($response->json('data.players'))->countBy('team_group')->all();
        $this->assertSame(['A' => 2, 'B' => 2], $teams);
    }

    public function test_leaving_lobby_moves_host_and_closes_empty_room(): void
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();

        Sanctum::actingAs($host);
        $roomCode = $this->postJson('/api/matches', ['max_players' => 3])->json('data.room_code');

        Sanctum::actingAs($guest);
        $this->postJson("/api/matches/{$roomCode}/join")->assertOk();

        Sanctum::actingAs($host);
        $this->postJson("/api/matches/{$roomCode}/leave")
            ->assertOk()
            ->assertJsonPath('data.host_user_id', $guest->id)
            ->assertJsonCount(1, 'data.players');

        Sanctum::actingAs($guest);
        $this->postJson("/api/matches/{$roomCode}/leave")->assertOk();
        $this->getJson("/api/matches/{$roomCode}")->assertNotFound();
    }

    public function test_cannot_leave_after_match_started(): void
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();

        Sanctum::actingAs($host);
        $roomCode = $this->postJson('/api/matches', ['max_players' => 2])->json('data.room_code');

        Sanctum::actingAs($guest);
        $this->postJson("/api/matches/{$roomCode}/join")->assertOk();
        $this->postJson("/api/matches/{$roomCode}/leave")->assertStatus(409);
    }

    public function test_lobby_lists_waiting_rooms_and_history_lists_finished_matches(): void
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();

        Sanctum::actingAs($host);
        $roomCode = $this->postJson('/api/matches', ['max_players' => 2])->json('data.room_code');

        $this->getJson('/api/matches')
            ->assertOk()
            ->assertJsonPath('data.0.room_code', $roomCode)
            ->assertJsonPath('data.0.players_count', 1);

        Sanctum::actingAs($guest);
        $this->postJson("/api/matches/{$roomCode}/join")->assertOk();
        $this->getJson('/api/matches')->assertOk()->assertJsonCount(0, 'data');

        // Simulasi akhir battle (logika battle dibuat di fitur berikutnya)
        $match = GameMatch::query()->where('room_code', $roomCode)->first();
        $match->update(['status' => GameMatch::STATUS_FINISHED]);
        $match->players()->where('user_id', $guest->id)->update(['is_winner' => true]);

        $this->getJson('/api/matches/history')
            ->assertOk()
            ->assertJsonPath('data.0.room_code', $roomCode)
            ->assertJsonPath('data.0.is_winner', true);
    }

    public function test_admin_token_cannot_use_match_endpoints(): void
    {
        Sanctum::actingAs(Admin::query()->create([
            'name' => 'Admin',
            'email' => 'admin@example.test',
            'password' => 'admin-pass-123',
        ]));

        $this->getJson('/api/matches')->assertForbidden();
    }

    private function playerWithDeck(): User
    {
        $user = User::factory()->create();

        $deckId = DB::table('decks')->insertGetId([
            'user_id' => $user->id,
            'name' => 'Deck Utama',
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Deck harus berisi tepat 15 kartu berbeda
        for ($slot = 1; $slot <= config('game.deck_size'); $slot++) {
            $cardId = DB::table('cards')->insertGetId([
                'name' => "Kartu Test {$user->id}-{$slot}",
                'rarity' => 3,
                'cost' => 1,
                'attack' => 10,
                'effect_type' => 'damage',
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
}
