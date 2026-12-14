<?php

namespace Tests\Feature;

use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

/** Foto profil ikut tampil di battle, ruang tunggu, dan leaderboard. */
class AvatarDisplayTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    public function test_avatar_shows_in_match_state_and_leaderboard(): void
    {
        $this->seed(QuestionSeeder::class);
        $alpha = $this->playerWithDeck();
        $beta = $this->playerWithDeck();
        $alpha->forceFill(['avatar_path' => 'avatars/alpha.png'])->save();

        $roomCode = $this->startMatchWith([$alpha, $beta]);

        // Lawan bisa melihat foto profil alpha di battle
        Sanctum::actingAs($beta);
        $players = collect($this->getJson("/api/matches/{$roomCode}")->assertOk()->json('data.players'))->keyBy('user_id');
        $this->assertStringEndsWith('/storage/avatars/alpha.png', $players[$alpha->id]['avatar_url']);
        $this->assertNull($players[$beta->id]['avatar_url']);

        // Beta menyerah → alpha juara 1 di leaderboard, lengkap dengan fotonya
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();

        $board = $this->getJson('/api/leaderboard')->assertOk();
        $this->assertSame($alpha->id, $board->json('data.0.user_id'));
        $this->assertStringEndsWith('/storage/avatars/alpha.png', $board->json('data.0.avatar_url'));
        $this->assertNull($board->json('me.avatar_url'));
        $board->assertJsonMissingPath('data.0.avatar_path');
    }
}
