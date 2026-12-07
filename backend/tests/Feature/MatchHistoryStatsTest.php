<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class MatchHistoryStatsTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);
    }

    public function test_history_shows_trivia_damage_cards_and_hp_stats(): void
    {
        $host = $this->playerWithDeck('damage', 10);
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        // Host memainkan 1 kartu dan menjawab benar (10 × 1.2 = 12 damage)
        Sanctum::actingAs($host);
        $card = $this->getJson("/api/matches/{$roomCode}")->json('data.me.hand.0');
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card['inventory_id']])->assertOk();
        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => $this->correctAnswerFor($host)])->assertOk();

        // Lawan menyerah → host menang
        Sanctum::actingAs($guest);
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();

        Sanctum::actingAs($host);
        $this->getJson('/api/matches/history')
            ->assertOk()
            ->assertJsonPath('data.0.kind', 'pvp')
            ->assertJsonPath('data.0.is_winner', true)
            ->assertJsonPath('data.0.stats.trivia_correct', 1)
            ->assertJsonPath('data.0.stats.trivia_total', 1)
            ->assertJsonPath('data.0.stats.cards_played', 1)
            ->assertJsonPath('data.0.stats.damage', 12)
            ->assertJsonPath('data.0.stats.hp_left', 100)
            ->assertJsonMissingPath('data.0.log')
            ->assertJsonMissingPath('data.0.last_action');

        // Yang kalah: belum memainkan kartu, HP tinggal 88
        Sanctum::actingAs($guest);
        $this->getJson('/api/matches/history')
            ->assertJsonPath('data.0.is_winner', false)
            ->assertJsonPath('data.0.stats.trivia_total', 0)
            ->assertJsonPath('data.0.stats.damage', 0)
            ->assertJsonPath('data.0.stats.hp_left', 88);
    }

    public function test_history_can_be_filtered_by_kind(): void
    {
        $player = $this->playerWithDeck();
        $other = $this->playerWithDeck();

        // 1 match PvP
        $roomCode = $this->startMatchWith([$player, $other]);
        Sanctum::actingAs($other);
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();

        // 1 match lawan bot
        Sanctum::actingAs($player);
        $botRoom = $this->postJson('/api/matches/bot')->assertCreated()->json('data.room_code');
        $this->postJson("/api/matches/{$botRoom}/surrender")->assertOk();

        $this->getJson('/api/matches/history')->assertJsonCount(2, 'data');
        $this->getJson('/api/matches/history?kind=bot')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.kind', 'bot');
        $this->getJson('/api/matches/history?kind=pvp')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.room_code', $roomCode);
        $this->getJson('/api/matches/history?kind=ffa')->assertJsonCount(0, 'data');
    }

    private function correctAnswerFor(User $player): string
    {
        $pending = DB::table('match_players')->where('user_id', $player->id)->whereNotNull('pending_question_id')->first();
        $original = DB::table('questions')->where('id', $pending->pending_question_id)->value('correct_answer');

        return chr(65 + strpos($pending->pending_option_order, $original));
    }
}
