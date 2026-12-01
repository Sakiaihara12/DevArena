<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class BattleTurnTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);
    }

    public function test_end_turn_passes_turn_and_refills_ram_and_hand(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();

        // Giliran 1 host: main satu kartu lalu akhiri giliran
        $this->playAndAnswer($host, $roomCode);
        $this->postJson("/api/matches/{$roomCode}/end-turn")
            ->assertOk()
            ->assertJsonPath('data.current_turn_user_id', $guest->id);

        // Giliran 1 guest
        Sanctum::actingAs($guest);
        $this->getJson("/api/matches/{$roomCode}")->assertJsonPath('data.me.ram', config('game.ram.start'));
        $this->postJson("/api/matches/{$roomCode}/end-turn")->assertOk();

        // Giliran 2 host: RAM bertambah, tangan diisi lagi sampai 3
        Sanctum::actingAs($host);
        $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonPath('data.current_turn_user_id', $host->id)
            ->assertJsonPath('data.me.ram', config('game.ram.start') + config('game.ram.per_turn'))
            ->assertJsonCount(config('game.hand_size'), 'data.me.hand');
    }

    public function test_cannot_end_turn_with_an_unanswered_question(): void
    {
        [$host, , $roomCode] = $this->oneVsOne();

        $card = $this->handOf($host, $roomCode)[0];
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card])->assertOk();

        $this->postJson("/api/matches/{$roomCode}/end-turn")->assertStatus(409);
    }

    public function test_knockout_finishes_one_vs_one_and_gives_rewards(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();
        DB::table('match_players')->where('user_id', $guest->id)->update(['hp' => 5]);
        $goldBefore = $this->goldOf($host);
        $guestGoldBefore = $this->goldOf($guest);

        $this->playAndAnswer($host, $roomCode)
            ->assertJsonPath('result.target_eliminated', true)
            ->assertJsonPath('result.match_finished', true)
            ->assertJsonPath('data.status', 'finished')
            ->assertJsonPath('data.players.0.is_winner', true)
            ->assertJsonPath('data.players.0.placement', 1)
            ->assertJsonPath('data.players.1.placement', 2);

        $this->assertSame($goldBefore + config('game.reward.win'), $this->goldOf($host));
        $this->assertSame($guestGoldBefore + config('game.reward.lose'), $this->goldOf($guest));

        $this->getJson('/api/matches/history')->assertJsonPath('data.0.is_winner', true);
    }

    public function test_free_for_all_skips_eliminated_players_and_ranks_them(): void
    {
        $players = [$this->playerWithDeck(), $this->playerWithDeck(), $this->playerWithDeck()];
        $roomCode = $this->startMatchWith($players);
        DB::table('match_players')->where('user_id', $players[1]->id)->update(['hp' => 5]);

        // Pemain 1 menyerang pemain 2 sampai kalah
        $card = $this->handOf($players[0], $roomCode)[0];
        $this->postJson("/api/matches/{$roomCode}/play", [
            'inventory_id' => $card,
            'target_user_id' => $players[1]->id,
        ])->assertOk();

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => null])
            ->assertJsonPath('result.target_eliminated', true)
            ->assertJsonPath('result.match_finished', false)
            ->assertJsonPath('data.players.1.placement', 3);

        // Giliran melompati pemain 2 yang sudah kalah
        $this->postJson("/api/matches/{$roomCode}/end-turn")
            ->assertJsonPath('data.current_turn_user_id', $players[2]->id);
    }

    public function test_team_match_ends_when_one_team_is_wiped_out(): void
    {
        $players = [$this->playerWithDeck(), $this->playerWithDeck(), $this->playerWithDeck(), $this->playerWithDeck()];
        $roomCode = $this->startMatchWith($players, isTeamMatch: true);

        $teams = DB::table('match_players')->pluck('team_group', 'user_id');
        $first = $players[0];
        $enemies = collect($players)->filter(fn ($p) => $teams[$p->id] !== $teams[$first->id])->values();
        $teammate = collect($players)->first(fn ($p) => $p->isNot($first) && $teams[$p->id] === $teams[$first->id]);

        // Satu musuh sudah kalah, musuh terakhir tinggal 5 HP
        DB::table('match_players')->where('user_id', $enemies[0]->id)->update(['hp' => 0, 'is_eliminated' => true]);
        DB::table('match_players')->where('user_id', $enemies[1]->id)->update(['hp' => 5]);

        $card = $this->handOf($first, $roomCode)[0];
        $this->postJson("/api/matches/{$roomCode}/play", [
            'inventory_id' => $card,
            'target_user_id' => $enemies[1]->id,
        ])->assertOk();

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => null])
            ->assertJsonPath('result.match_finished', true);

        $winners = DB::table('match_players')->where('is_winner', true)->pluck('user_id')->sort()->values()->all();
        $expected = collect([$first->id, $teammate->id])->sort()->values()->all();
        $this->assertSame($expected, $winners);
    }

    public function test_expired_turn_is_skipped_when_polling(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();
        DB::table('matches')->update(['turn_deadline' => now()->subMinute()]);

        Sanctum::actingAs($guest);
        $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonPath('data.current_turn_user_id', $guest->id)
            ->assertJsonPath('data.me.ram', config('game.ram.start'));
    }

    public function test_surrender_gives_the_win_to_the_opponent(): void
    {
        [$host, $guest, $roomCode] = $this->oneVsOne();

        Sanctum::actingAs($host);
        $this->postJson("/api/matches/{$roomCode}/surrender")
            ->assertOk()
            ->assertJsonPath('data.status', 'finished')
            ->assertJsonPath('data.players.1.is_winner', true);
    }

    /** Match 1v1 yang sudah berjalan: [host, guest, roomCode]. Giliran pertama milik host. */
    private function oneVsOne(): array
    {
        $host = $this->playerWithDeck();
        $guest = $this->playerWithDeck();

        return [$host, $guest, $this->startMatchWith([$host, $guest])];
    }

    private function handOf(User $player, string $roomCode): array
    {
        Sanctum::actingAs($player);

        return collect($this->getJson("/api/matches/{$roomCode}")->json('data.me.hand'))
            ->pluck('inventory_id')
            ->all();
    }

    /** Pemain memainkan kartu pertama di tangannya dan menjawab salah (damage normal 10). */
    private function playAndAnswer(User $player, string $roomCode)
    {
        $card = $this->handOf($player, $roomCode)[0];
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card])->assertOk();

        return $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => null])->assertOk();
    }

    private function goldOf(User $user): int
    {
        return (int) DB::table('users')->where('id', $user->id)->value('gold');
    }
}
