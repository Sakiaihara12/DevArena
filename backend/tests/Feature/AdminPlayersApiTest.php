<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\User;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class AdminPlayersApiTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);

        $admin = Admin::query()->create(['name' => 'Admin', 'email' => 'admin@example.test', 'password' => 'admin-pass-123']);
        $this->token = $admin->createToken('test')->plainTextToken;
    }

    /** Match PvP 1v1 selesai: $loser menyerah, $winner menang. */
    private function pvp(User $winner, User $loser): void
    {
        $roomCode = $this->startMatchWith([$winner, $loser]);
        Sanctum::actingAs($loser);
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();
    }

    public function test_admin_sees_players_with_pvp_rank(): void
    {
        $alpha = $this->playerWithDeck();
        $beta = $this->playerWithDeck();
        $newbie = User::factory()->create(['name' => 'Pemain Baru']);

        $this->pvp($alpha, $beta);
        $this->pvp($alpha, $beta);

        $rows = collect($this->withToken($this->token)->getJson('/api/admin/players?per_page=50')
            ->assertOk()
            ->assertJsonPath('total', 3)
            ->json('data'))->keyBy('id');

        $this->assertSame(1, $rows[$alpha->id]['pvp_rank']);
        $this->assertSame(2, $rows[$alpha->id]['wins']);
        $this->assertSame(100, $rows[$alpha->id]['win_rate']);
        $this->assertSame(2, $rows[$beta->id]['pvp_rank']);
        $this->assertSame(2, $rows[$beta->id]['losses']);
        $this->assertNull($rows[$newbie->id]['pvp_rank']);
        $this->assertSame(15, $rows[$alpha->id]['cards_owned']);
        $this->assertArrayNotHasKey('password', $rows[$alpha->id]);

        // Rank di admin sama dengan halaman Leaderboard
        Sanctum::actingAs($beta);
        $this->getJson('/api/leaderboard')->assertJsonPath('me.rank', 2);
    }

    public function test_players_can_be_searched_and_paginated(): void
    {
        User::factory()->create(['name' => 'ByteRunner', 'email' => 'byte@example.test']);
        User::factory()->create(['name' => 'Glitch', 'email' => 'glitch@example.test']);
        User::factory()->create(['name' => 'Kai', 'email' => 'kai@runner.test']);

        $this->withToken($this->token)->getJson('/api/admin/players?search=runner')
            ->assertOk()->assertJsonCount(2, 'data'); // nama ByteRunner + email kai@runner

        $this->withToken($this->token)->getJson('/api/admin/players?per_page=2')
            ->assertJsonCount(2, 'data')->assertJsonPath('last_page', 2);
    }

    public function test_player_detail_has_deck_and_recent_matches(): void
    {
        $alpha = $this->playerWithDeck();
        $beta = $this->playerWithDeck();
        $this->pvp($alpha, $beta);

        $this->withToken($this->token)->getJson("/api/admin/players/{$alpha->id}")
            ->assertOk()
            ->assertJsonPath('data.name', $alpha->name)
            ->assertJsonPath('data.pvp_rank', 1)
            ->assertJsonPath('data.active_deck.card_count', 15)
            ->assertJsonPath('data.recent_matches.0.kind', 'pvp')
            ->assertJsonPath('data.recent_matches.0.is_winner', true);

        $this->withToken($this->token)->getJson('/api/admin/players/99999')->assertNotFound();
    }

    public function test_player_cannot_open_admin_players(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/admin/players')->assertForbidden();
    }
}
