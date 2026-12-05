<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class LeaderboardApiTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);
    }

    public function test_leaderboard_ranks_players_by_pvp_wins(): void
    {
        $alpha = $this->playerWithDeck();
        $beta = $this->playerWithDeck();
        $gamma = $this->playerWithDeck();

        // alpha menang 2x, beta menang 1x kalah 1x, gamma kalah 2x
        $this->finishPvp($alpha, $beta);
        $this->finishPvp($alpha, $gamma);
        $this->finishPvp($beta, $gamma);

        Sanctum::actingAs($gamma);
        $this->getJson('/api/leaderboard')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.rank', 1)
            ->assertJsonPath('data.0.user_id', $alpha->id)
            ->assertJsonPath('data.0.wins', 2)
            ->assertJsonPath('data.0.win_rate', 100)
            ->assertJsonPath('data.1.user_id', $beta->id)
            ->assertJsonPath('data.1.wins', 1)
            ->assertJsonPath('data.1.losses', 1)
            ->assertJsonPath('data.1.win_rate', 50)
            ->assertJsonPath('data.2.user_id', $gamma->id)
            ->assertJsonPath('me.rank', 3)
            ->assertJsonPath('me.losses', 2)
            ->assertJsonMissingPath('data.0.email');
    }

    public function test_bot_matches_do_not_count_and_new_player_has_no_rank(): void
    {
        $player = $this->playerWithDeck();
        Sanctum::actingAs($player);

        $roomCode = $this->postJson('/api/matches/bot')->assertCreated()->json('data.room_code');
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();

        $this->getJson('/api/leaderboard')
            ->assertOk()
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('me', null);
    }

    /** Match 1v1 PvP selesai dengan $winner sebagai pemenang. */
    private function finishPvp(User $winner, User $loser): void
    {
        $roomCode = $this->startMatchWith([$winner, $loser]);

        // pihak yang kalah menyerah (boleh walaupun bukan gilirannya)
        Sanctum::actingAs($loser);
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();

        $this->assertTrue((bool) DB::table('match_players')
            ->join('matches', 'matches.id', '=', 'match_players.match_id')
            ->where('matches.room_code', $roomCode)
            ->where('match_players.user_id', $winner->id)
            ->value('match_players.is_winner'));
    }
}