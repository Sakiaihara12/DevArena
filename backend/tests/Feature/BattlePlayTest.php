<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class BattlePlayTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);
    }

    public function test_playing_a_card_returns_a_question_without_the_answer(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();

        $this->playFirstCard($host, $roomCode)
            ->assertOk()
            ->assertJsonPath('result.target_user_id', $guest->id)
            ->assertJsonCount(4, 'result.question.options')
            ->assertJsonMissingPath('result.question.correct_answer')
            ->assertJsonPath('data.me.pending.target_user_id', $guest->id);
    }

    public function test_cannot_play_when_it_is_not_your_turn(): void
    {
        [, $guest, $roomCode] = $this->oneVsOne();

        $this->playFirstCard($guest, $roomCode)->assertStatus(409);
    }

    public function test_cannot_play_a_card_that_is_not_in_hand(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();
        $guestCard = $this->handOf($guest, $roomCode)[0];

        Sanctum::actingAs($host);
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $guestCard])->assertStatus(422);
    }

    public function test_cannot_play_another_card_before_answering(): void
    {
        [$host, , $roomCode] = $this->oneVsOne();
        $this->playFirstCard($host, $roomCode)->assertOk();

        $secondCard = $this->handOf($host, $roomCode)[1];
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $secondCard])->assertStatus(409);
    }

    public function test_correct_answer_deals_bonus_damage_and_discards_the_card(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();
        $this->playFirstCard($host, $roomCode)->assertOk();

        $bonusDamage = (int) round(10 * config('game.trivia.correct_multiplier'));

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => $this->correctAnswerFor($host)])
            ->assertOk()
            ->assertJsonPath('result.correct', true)
            ->assertJsonPath('result.value', $bonusDamage)
            ->assertJsonPath('result.target_hp', config('game.hp') - $bonusDamage)
            ->assertJsonPath('data.me.ram', config('game.ram.start') - 1)
            ->assertJsonCount(2, 'data.me.hand')
            ->assertJsonPath('data.players.0.discard_count', 1)
            ->assertJsonPath('data.me.pending', null);
    }

    public function test_wrong_answer_deals_normal_damage(): void
    {
        [$host, , $roomCode] = $this->oneVsOne();
        $this->playFirstCard($host, $roomCode)->assertOk();

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => $this->wrongAnswerFor($host)])
            ->assertOk()
            ->assertJsonPath('result.correct', false)
            ->assertJsonPath('result.value', 10)
            ->assertJsonPath('result.target_hp', config('game.hp') - 10);
    }

    public function test_shield_absorbs_damage_before_hp(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();
        DB::table('match_players')->where('user_id', $guest->id)->update(['shield' => 4]);

        $this->playFirstCard($host, $roomCode)->assertOk();

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => $this->wrongAnswerFor($host)])
            ->assertJsonPath('result.target_shield', 0)
            ->assertJsonPath('result.target_hp', config('game.hp') - 6);
    }

    public function test_heal_does_not_go_above_max_hp(): void
    {
        $host = $this->playerWithDeck('heal', 10);
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);
        DB::table('match_players')->where('user_id', $host->id)->update(['hp' => config('game.hp') - 3]);

        $this->playFirstCard($host, $roomCode)->assertOk()->assertJsonPath('result.target_user_id', $host->id);

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => $this->wrongAnswerFor($host)])
            ->assertJsonPath('result.target_hp', config('game.hp'));
    }

    public function test_card_needs_enough_ram(): void
    {
        $host = $this->playerWithDeck('damage', 10, cost: 3);
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        $this->playFirstCard($host, $roomCode)->assertStatus(422);
    }

    public function test_free_for_all_damage_card_needs_a_target(): void
    {
        $players = [$this->playerWithDeck(), $this->playerWithDeck(), $this->playerWithDeck()];
        $roomCode = $this->startMatchWith($players);

        $this->playFirstCard($players[0], $roomCode)->assertStatus(422);

        $card = $this->handOf($players[0], $roomCode)[0];
        $this->postJson("/api/matches/{$roomCode}/play", [
            'inventory_id' => $card,
            'target_user_id' => $players[2]->id,
        ])->assertOk()->assertJsonPath('result.target_user_id', $players[2]->id);
    }

    public function test_team_match_cannot_attack_a_teammate(): void
    {
        $players = [$this->playerWithDeck(), $this->playerWithDeck(), $this->playerWithDeck(), $this->playerWithDeck()];
        $roomCode = $this->startMatchWith($players, isTeamMatch: true);

        $teams = DB::table('match_players')->pluck('team_group', 'user_id');
        $first = $players[0];
        $teammate = collect($players)->first(fn ($p) => $p->isNot($first) && $teams[$p->id] === $teams[$first->id]);

        $card = $this->handOf($first, $roomCode)[0];
        $this->postJson("/api/matches/{$roomCode}/play", [
            'inventory_id' => $card,
            'target_user_id' => $teammate->id,
        ])->assertStatus(422);
    }

    /** Match 1v1 yang sudah berjalan: [host, guest, roomCode]. Giliran pertama milik host. */
    private function oneVsOne(): array
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();

        return [$host, $guest, $this->startMatchWith([$host, $guest])];
    }

    /** Daftar inventory_id kartu di tangan pemain. */
    private function handOf(User $player, string $roomCode): array
    {
        Sanctum::actingAs($player);

        return collect($this->getJson("/api/matches/{$roomCode}")->json('data.me.hand'))
            ->pluck('inventory_id')
            ->all();
    }

    private function playFirstCard(User $player, string $roomCode)
    {
        $card = $this->handOf($player, $roomCode)[0];

        return $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card]);
    }

    /** Huruf jawaban benar sesuai urutan pilihan yang tampil di layar pemain. */
    private function correctAnswerFor(User $player): string
    {
        $pending = DB::table('match_players')->where('user_id', $player->id)->first();
        $original = DB::table('questions')->where('id', $pending->pending_question_id)->value('correct_answer');

        return chr(65 + strpos($pending->pending_option_order, $original));
    }

    private function wrongAnswerFor(User $player): string
    {
        $correct = $this->correctAnswerFor($player);

        return collect(['A', 'B', 'C', 'D'])->first(fn ($letter) => $letter !== $correct);
    }
}
