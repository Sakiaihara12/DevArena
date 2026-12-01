<?php

namespace Tests\Feature;

use App\Services\Bot;
use Database\Seeders\CardSeeder;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class BattleBotTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Bot memakai deck starter, jadi butuh kartu dari CardSeeder
        $this->seed(CardSeeder::class);
        $this->seed(QuestionSeeder::class);
    }

    public function test_player_can_start_a_match_against_the_bot(): void
    {
        $player = $this->playerWithDeck();
        Sanctum::actingAs($player);

        $this->postJson('/api/matches/bot')
            ->assertCreated()
            ->assertJsonPath('data.mode', 'bot')
            ->assertJsonPath('data.status', 'ongoing')
            ->assertJsonPath('data.current_turn_user_id', $player->id)
            ->assertJsonPath('data.players.1.name', 'AI Bot')
            ->assertJsonCount(3, 'data.me.hand');
    }

    public function test_bot_plays_its_turn_automatically(): void
    {
        $player = $this->playerWithDeck();
        Sanctum::actingAs($player);
        $roomCode = $this->postJson('/api/matches/bot')->json('data.room_code');

        // Setelah pemain mengakhiri giliran, bot langsung jalan dan giliran kembali ke pemain
        $this->postJson("/api/matches/{$roomCode}/end-turn")
            ->assertOk()
            ->assertJsonPath('data.current_turn_user_id', $player->id)
            ->assertJsonPath('data.turn_number', 3)
            ->assertJsonPath('data.me.ram', config('game.ram.start') + config('game.ram.per_turn'));

        $botId = Bot::user()->id;
        $log = collect(json_decode(DB::table('matches')->value('battle_log'), true));

        $this->assertTrue($log->contains(fn ($e) => $e['event'] === 'turn_ended' && ($e['user_id'] ?? null) === $botId));
    }

    public function test_bot_can_win_and_only_the_player_gets_gold(): void
    {
        $player = $this->playerWithDeck();
        Sanctum::actingAs($player);
        $roomCode = $this->postJson('/api/matches/bot')->json('data.room_code');

        $bot = Bot::user();
        $botGoldBefore = (int) DB::table('users')->where('id', $bot->id)->value('gold');
        $playerGoldBefore = (int) DB::table('users')->where('id', $player->id)->value('gold');

        // Tangan bot diisi kartu damage saja, dan HP pemain tinggal 1
        $damageCards = DB::table('user_inventories')
            ->join('cards', 'cards.id', '=', 'user_inventories.card_id')
            ->where('user_inventories.user_id', $bot->id)
            ->where('cards.effect_type', 'damage')
            ->limit(3)
            ->pluck('user_inventories.id')
            ->map(fn ($id) => (int) $id)
            ->all();

        DB::table('match_players')->where('user_id', $bot->id)->update(['hand' => json_encode($damageCards)]);
        DB::table('match_players')->where('user_id', $player->id)->update(['hp' => 1]);

        $this->postJson("/api/matches/{$roomCode}/end-turn")
            ->assertOk()
            ->assertJsonPath('data.status', 'finished')
            ->assertJsonPath('data.players.1.is_winner', true);

        $this->assertSame($playerGoldBefore + config('game.reward.bot_lose'), (int) DB::table('users')->where('id', $player->id)->value('gold'));
        $this->assertSame($botGoldBefore, (int) DB::table('users')->where('id', $bot->id)->value('gold'));
    }

    public function test_player_needs_a_full_deck_to_play_the_bot(): void
    {
        Sanctum::actingAs(\App\Models\User::factory()->create());

        $this->postJson('/api/matches/bot')->assertStatus(422);
    }
}
