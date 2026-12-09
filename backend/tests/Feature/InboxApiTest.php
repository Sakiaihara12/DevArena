<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\User;
use App\Services\Bot;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class InboxApiTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();

        $admin = Admin::query()->create(['name' => 'Admin', 'email' => 'admin@example.test', 'password' => 'admin-pass-123']);
        $this->token = $admin->createToken('test')->plainTextToken;
    }

    /** Admin mengirim pesan. */
    private function send(array $payload): TestResponse
    {
        return $this->withToken($this->token)->postJson('/api/admin/inbox', $payload + ['title' => 'Hadiah']);
    }

    /** Isi inbox milik pemain ini. */
    private function inboxOf(User $player): TestResponse
    {
        Sanctum::actingAs($player);

        return $this->getJson('/api/inbox')->assertOk();
    }

    /** Match PvP 1v1 selesai: $loser menyerah, $winner menang. */
    private function pvp(User $winner, User $loser): void
    {
        $roomCode = $this->startMatchWith([$winner, $loser]);
        Sanctum::actingAs($loser);
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();
    }

    public function test_message_to_one_player_only_shows_in_that_players_inbox(): void
    {
        $alpha = User::factory()->create();
        $beta = User::factory()->create();

        $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => 500, 'body' => 'Selamat!'])
            ->assertCreated()
            ->assertJsonPath('data.recipients_count', 1);

        $this->inboxOf($alpha)
            ->assertJsonCount(1, 'data.messages')
            ->assertJsonPath('data.messages.0.title', 'Hadiah')
            ->assertJsonPath('data.messages.0.body', 'Selamat!')
            ->assertJsonPath('data.messages.0.gold', 500)
            ->assertJsonPath('data.messages.0.sender', 'Admin')
            ->assertJsonPath('data.messages.0.claimable', true)
            ->assertJsonPath('data.unread_count', 1)
            ->assertJsonPath('data.claimable_count', 1);

        $this->inboxOf($beta)
            ->assertJsonCount(0, 'data.messages')
            ->assertJsonPath('data.unread_count', 0);
    }

    public function test_player_cannot_read_or_claim_another_players_message(): void
    {
        $alpha = User::factory()->create();
        $beta = User::factory()->create();

        $id = $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => 500])->json('data.id');

        Sanctum::actingAs($beta);
        $this->postJson("/api/inbox/{$id}/read")->assertNotFound();
        $this->postJson("/api/inbox/{$id}/claim")->assertNotFound();

        $this->assertSame(1000, $beta->fresh()->gold);
        $this->inboxOf($alpha)->assertJsonPath('data.messages.0.is_read', false);
    }

    public function test_gold_can_only_be_claimed_once(): void
    {
        $alpha = User::factory()->create();
        $id = $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => 300])->json('data.id');

        Sanctum::actingAs($alpha);
        $this->postJson("/api/inbox/{$id}/claim")
            ->assertOk()
            ->assertJsonPath('data.gold_received', 300)
            ->assertJsonPath('data.gold', 1300);

        $this->postJson("/api/inbox/{$id}/claim")->assertStatus(409);

        $this->assertSame(1300, $alpha->fresh()->gold);
        $this->inboxOf($alpha)
            ->assertJsonPath('data.messages.0.is_claimed', true)
            ->assertJsonPath('data.messages.0.is_read', true)
            ->assertJsonPath('data.messages.0.claimable', false)
            ->assertJsonPath('data.claimable_count', 0);
    }

    public function test_claim_all_and_announcement_without_gold(): void
    {
        $alpha = User::factory()->create();
        $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => 100]);
        $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => 200]);
        $announcement = $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'title' => 'Pengumuman'])
            ->assertCreated()
            ->assertJsonPath('data.gold', 0)
            ->json('data.id');

        $this->inboxOf($alpha)
            ->assertJsonPath('data.unread_count', 3)
            ->assertJsonPath('data.claimable_count', 2);

        // Pengumuman bisa dibaca, tapi tidak ada yang bisa diklaim
        $this->postJson("/api/inbox/{$announcement}/claim")->assertStatus(422);
        $this->postJson("/api/inbox/{$announcement}/read")
            ->assertOk()
            ->assertJsonPath('data.is_read', true)
            ->assertJsonPath('data.claimable', false);

        $this->postJson('/api/inbox/claim-all')
            ->assertOk()
            ->assertJsonCount(2, 'data.claimed')
            ->assertJsonPath('data.gold_received', 300)
            ->assertJsonPath('data.gold', 1300);

        $this->postJson('/api/inbox/claim-all')->assertStatus(409);
        $this->inboxOf($alpha)->assertJsonPath('data.unread_count', 0);
    }

    public function test_top_leaderboard_target_only_reaches_top_players(): void
    {
        $this->seed(QuestionSeeder::class);
        $alpha = $this->playerWithDeck();
        $beta = $this->playerWithDeck();
        $gamma = $this->playerWithDeck();
        $newbie = User::factory()->create();

        // Rank: alpha (2 menang) → gamma (1 menang) → beta (0 menang). Newbie belum main.
        $this->pvp($alpha, $beta);
        $this->pvp($alpha, $beta);
        $this->pvp($gamma, $beta);

        $this->send(['target' => 'top', 'top' => 2, 'gold' => 1000, 'title' => 'Hadiah Top 2'])
            ->assertCreated()
            ->assertJsonPath('data.recipients_count', 2);

        $this->inboxOf($alpha)->assertJsonCount(1, 'data.messages')->assertJsonPath('data.messages.0.title', 'Hadiah Top 2');
        $this->inboxOf($gamma)->assertJsonCount(1, 'data.messages');
        $this->inboxOf($beta)->assertJsonCount(0, 'data.messages');
        $this->inboxOf($newbie)->assertJsonCount(0, 'data.messages');
    }

    public function test_all_target_only_reaches_players_registered_before_sending(): void
    {
        $alpha = User::factory()->create();
        $beta = User::factory()->create();
        $bot = User::factory()->create(['name' => 'AI Bot', 'email' => Bot::EMAIL]); // tidak ikut menerima

        $this->send(['target' => 'all', 'gold' => 250, 'title' => 'Event Ulang Tahun'])
            ->assertCreated()
            ->assertJsonPath('data.recipients_count', 2);

        $late = User::factory()->create();

        $this->inboxOf($alpha)->assertJsonCount(1, 'data.messages');
        $this->inboxOf($beta)->assertJsonCount(1, 'data.messages');
        $this->inboxOf($late)->assertJsonCount(0, 'data.messages');
        $this->assertDatabaseMissing('inbox_recipients', ['user_id' => $bot->id]);
    }

    public function test_expired_reward_cannot_be_claimed(): void
    {
        $alpha = User::factory()->create();
        $id = $this->send([
            'target' => 'players',
            'user_ids' => [$alpha->id],
            'gold' => 100,
            'expires_at' => now()->addDay()->toIso8601String(),
        ])->assertCreated()->json('data.id');

        $this->travel(2)->days();

        $this->inboxOf($alpha)
            ->assertJsonPath('data.messages.0.is_expired', true)
            ->assertJsonPath('data.messages.0.claimable', false)
            ->assertJsonPath('data.claimable_count', 0);

        $this->postJson("/api/inbox/{$id}/claim")->assertStatus(422);
        $this->postJson('/api/inbox/claim-all')->assertStatus(409);
        $this->assertSame(1000, $alpha->fresh()->gold);
    }

    public function test_only_admin_can_send_and_input_is_validated(): void
    {
        $alpha = User::factory()->create();
        $bot = User::factory()->create(['name' => 'AI Bot', 'email' => Bot::EMAIL]);

        // Token pemain ditolak (dicek dulu sebelum token admin dipakai di test ini)
        Sanctum::actingAs($alpha);
        $this->postJson('/api/admin/inbox', ['title' => 'x', 'target' => 'all'])->assertForbidden();
        $this->getJson('/api/admin/inbox')->assertForbidden();

        $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => 10001])
            ->assertUnprocessable()->assertJsonValidationErrors('gold');
        $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => -5])
            ->assertUnprocessable()->assertJsonValidationErrors('gold');
        $this->send(['target' => 'players'])
            ->assertUnprocessable()->assertJsonValidationErrors('user_ids');
        $this->send(['target' => 'players', 'user_ids' => [99999]])
            ->assertUnprocessable()->assertJsonValidationErrors('user_ids.0');
        $this->send(['target' => 'players', 'user_ids' => [$bot->id]])
            ->assertUnprocessable()->assertJsonValidationErrors('user_ids.0');
        $this->send(['target' => 'top'])
            ->assertUnprocessable()->assertJsonValidationErrors('top');
        $this->send(['target' => 'all', 'expires_at' => now()->subDay()->toIso8601String()])
            ->assertUnprocessable()->assertJsonValidationErrors('expires_at');

        // Leaderboard masih kosong → tidak ada penerima
        $this->send(['target' => 'top', 'top' => 5])->assertStatus(422);

        $this->send(['target' => 'players', 'user_ids' => [$alpha->id], 'gold' => 10000])->assertCreated();
    }

    public function test_admin_sees_sent_history_with_read_and_claim_counts(): void
    {
        $alpha = User::factory()->create();
        $beta = User::factory()->create();
        $id = $this->send(['target' => 'players', 'user_ids' => [$alpha->id, $beta->id], 'gold' => 50])->json('data.id');

        Sanctum::actingAs($alpha);
        $this->postJson("/api/inbox/{$id}/claim")->assertOk();

        $this->withToken($this->token)->getJson('/api/admin/inbox')
            ->assertOk()
            ->assertJsonPath('data.0.id', $id)
            ->assertJsonPath('data.0.target', 'players')
            ->assertJsonPath('data.0.recipients_count', 2)
            ->assertJsonPath('data.0.read_count', 1)
            ->assertJsonPath('data.0.claimed_count', 1);
    }
}
