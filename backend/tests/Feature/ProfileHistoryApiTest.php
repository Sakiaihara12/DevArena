<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class ProfileHistoryApiTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);
    }

    public function test_history_shows_reward_opponent_turns_and_placement(): void
    {
        [$host, $guest] = $this->finishedOneVsOne();

        Sanctum::actingAs($host);
        $this->getJson('/api/matches/history')
            ->assertOk()
            ->assertJsonPath('data.0.is_winner', true)
            ->assertJsonPath('data.0.placement', 1)
            ->assertJsonPath('data.0.reward', config('game.reward.win'))
            ->assertJsonPath('data.0.opponents', [$guest->name])
            ->assertJsonPath('data.0.turns', 1);

        Sanctum::actingAs($guest);
        $this->getJson('/api/matches/history')
            ->assertJsonPath('data.0.is_winner', false)
            ->assertJsonPath('data.0.placement', 2)
            ->assertJsonPath('data.0.reward', config('game.reward.lose'))
            ->assertJsonPath('data.0.opponents', [$host->name]);
    }

    public function test_profile_summarises_account_for_the_dashboard(): void
    {
        $player = $this->playerWithDeck();
        Sanctum::actingAs($player);

        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('data.user.id', $player->id)
            ->assertJsonPath('data.stats.matches_played', 0)
            ->assertJsonPath('data.stats.win_rate', 0)
            ->assertJsonPath('data.collection.cards_owned', config('game.deck_size'))
            ->assertJsonPath('data.active_deck.card_count', config('game.deck_size'))
            ->assertJsonPath('data.gacha.pity_limit', config('game.gacha.pity'))
            ->assertJsonPath('data.current_match', null)
            ->assertJsonMissingPath('data.user.password');
    }

    public function test_profile_counts_wins_and_shows_current_room(): void
    {
        [$host] = $this->finishedOneVsOne();

        Sanctum::actingAs($host);
        $this->getJson('/api/profile')
            ->assertJsonPath('data.stats.matches_played', 1)
            ->assertJsonPath('data.stats.wins', 1)
            ->assertJsonPath('data.stats.losses', 0)
            ->assertJsonPath('data.stats.win_rate', 100);

        // Setelah membuat room baru, profil menunjukkan room yang sedang diikuti
        $roomCode = $this->postJson('/api/matches', ['max_players' => 2])->json('data.room_code');

        $this->getJson('/api/profile')
            ->assertJsonPath('data.current_match.room_code', $roomCode)
            ->assertJsonPath('data.current_match.status', 'waiting');
    }

    /** Match 1v1 yang sudah selesai: host menang dengan satu serangan. Mengembalikan [host, guest]. */
    private function finishedOneVsOne(): array
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);
        DB::table('match_players')->where('user_id', $guest->id)->update(['hp' => 5]);

        Sanctum::actingAs($host);
        $card = $this->getJson("/api/matches/{$roomCode}")->json('data.me.hand.0.inventory_id');
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card])->assertOk();
        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => null])
            ->assertJsonPath('result.match_finished', true);

        return [$host, $guest];
    }
}
