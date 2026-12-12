<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\AdminSeeder;
use Database\Seeders\CardSeeder;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

/**
 * Akun pemain ber-role admin: login lewat halaman pemain, tapi mendapat hak akses lebih
 * (config/game.php → admin_privileges). Pemain biasa tidak mendapatkannya.
 */
class AdminPlayerPrivilegeTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    private function adminPlayer(int $gold = 0): User
    {
        $user = User::factory()->admin()->create();
        $user->forceFill(['gold' => $gold])->save();

        return $user;
    }

    private function normalPlayer(int $gold = 0): User
    {
        $user = User::factory()->create();
        $user->forceFill(['gold' => $gold])->save();

        return $user;
    }

    private function giveCard(User $user, int $level = 1, int $duplicates = 0): int
    {
        $cardId = DB::table('cards')->insertGetId([
            'name' => 'Kartu Uji '.$user->id,
            'rarity' => 3,
            'cost' => 1,
            'attack' => 10,
            'effect_type' => 'damage',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return DB::table('user_inventories')->insertGetId([
            'user_id' => $user->id,
            'card_id' => $cardId,
            'level' => $level,
            'duplicates' => $duplicates,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_new_players_get_player_role_and_cannot_set_their_own_role(): void
    {
        $this->seed(CardSeeder::class); // starter pack butuh kartu
        $this->postJson('/api/register', [
            'name' => 'Pemain Baru',
            'email' => 'baru@devarena.test',
            'password' => 'rahasia123',
            'role' => 'admin',
        ])->assertCreated();

        $this->assertSame(User::ROLE_PLAYER, User::query()->where('email', 'baru@devarena.test')->value('role'));
    }

    public function test_seeder_creates_player_admin_separate_from_dashboard_admin(): void
    {
        $this->seed(CardSeeder::class);
        $this->seed(AdminSeeder::class);

        $player = User::query()->where('email', 'playeradmin@devarena.test')->firstOrFail();
        $this->assertTrue($player->isAdmin());
        $this->assertTrue(DB::table('decks')->where('user_id', $player->id)->where('is_active', true)->exists());

        // Akun pemain-admin login di halaman pemain dan role-nya ikut terkirim
        $token = $this->postJson('/api/login', ['email' => 'playeradmin@devarena.test', 'password' => 'playeradmin123'])
            ->assertOk()
            ->assertJsonPath('data.user.role', 'admin')
            ->json('data.token');

        // ...tapi tidak bisa membuka dashboard admin
        $this->withToken($token)->getJson('/api/admin/me')->assertForbidden();

        // Akun dashboard admin tetap terpisah dan tidak bisa membuka halaman pemain
        $this->assertTrue(Admin::query()->where('email', 'admin@devarena.test')->exists());
        $adminToken = $this->postJson('/api/admin/login', ['email' => 'admin@devarena.test', 'password' => 'admin12345'])
            ->json('data.token');
        $this->app['auth']->forgetGuards(); // buang user yang tersimpan dari request sebelumnya di test ini
        $this->withToken($adminToken)->getJson('/api/profile')->assertUnauthorized();
    }

    public function test_admin_player_pulls_gacha_for_free_while_pity_still_counts(): void
    {
        $this->seed(CardSeeder::class);
        $admin = $this->adminPlayer(gold: 0);
        Sanctum::actingAs($admin);

        $this->getJson('/api/gacha')
            ->assertOk()
            ->assertJsonPath('data.cost.1', 0)
            ->assertJsonPath('data.cost.10', 0)
            ->assertJsonPath('data.is_free', true);

        $this->postJson('/api/gacha/pull', ['count' => 10])
            ->assertOk()
            ->assertJsonCount(10, 'data.results')
            ->assertJsonPath('data.gold', 0);

        $this->assertGreaterThan(0, DB::table('user_inventories')->where('user_id', $admin->id)->count());
    }

    public function test_normal_player_still_pays_for_gacha(): void
    {
        $this->seed(CardSeeder::class);
        Sanctum::actingAs($this->normalPlayer(gold: 0));

        $this->getJson('/api/gacha')->assertJsonPath('data.cost.1', 100)->assertJsonPath('data.is_free', false);
        $this->postJson('/api/gacha/pull', ['count' => 1])->assertStatus(422);
    }

    public function test_admin_player_upgrades_without_gold_or_duplicates(): void
    {
        $admin = $this->adminPlayer(gold: 0);
        $inventoryId = $this->giveCard($admin);
        Sanctum::actingAs($admin);

        $this->getJson('/api/user-inventories')
            ->assertJsonPath('data.0.next_upgrade.gold_cost', 0)
            ->assertJsonPath('data.0.next_upgrade.is_free', true);

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'duplicate'])
            ->assertOk()
            ->assertJsonPath('data.level', 2)
            ->assertJsonPath('gold', 0);

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'gold'])
            ->assertOk()
            ->assertJsonPath('data.level', 3);
    }

    public function test_normal_player_cannot_upgrade_for_free(): void
    {
        $player = $this->normalPlayer(gold: 0);
        $inventoryId = $this->giveCard($player);
        Sanctum::actingAs($player);

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'gold'])->assertStatus(422);
        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'duplicate'])->assertStatus(422);
    }

    public function test_admin_player_can_claim_every_daily_reward_early(): void
    {
        $this->seed(CardSeeder::class);
        $this->travelTo(CarbonImmutable::parse('2026-12-07 10:00', 'Asia/Jakarta')); // Senin
        $admin = $this->adminPlayer();
        Sanctum::actingAs($admin);

        $this->getJson('/api/daily')->assertJsonPath('data.claimable_count', 7);
        $this->postJson('/api/daily/7/claim')->assertOk();
        $this->postJson('/api/daily/claim-all')->assertOk()->assertJsonCount(6, 'data.claimed');
    }

    public function test_normal_player_cannot_claim_future_daily_reward(): void
    {
        $this->seed(CardSeeder::class);
        $this->travelTo(CarbonImmutable::parse('2026-12-07 10:00', 'Asia/Jakarta')); // Senin
        Sanctum::actingAs($this->normalPlayer());

        $this->getJson('/api/daily')->assertJsonPath('data.claimable_count', 1);
        $this->postJson('/api/daily/7/claim')->assertStatus(422);
    }

    public function test_only_admin_player_sees_the_answer_hint_in_battle(): void
    {
        $this->seed(QuestionSeeder::class);
        $host = $this->playerWithDeck();
        $host->forceFill(['role' => User::ROLE_ADMIN])->save();
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        Sanctum::actingAs($host);
        $card = $this->getJson("/api/matches/{$roomCode}")->json('data.me.hand.0.inventory_id');
        $hint = $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card])
            ->assertOk()
            ->json('result.question.answer_hint');

        $pending = DB::table('match_players')->where('user_id', $host->id)->first();
        $original = DB::table('questions')->where('id', $pending->pending_question_id)->value('correct_answer');
        $this->assertSame(chr(65 + strpos($pending->pending_option_order, $original)), $hint);

        // Hint tetap ada setelah halaman di-refresh
        $this->getJson("/api/matches/{$roomCode}")->assertJsonPath('data.me.pending.question.answer_hint', $hint);

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => $hint])->assertOk()->assertJsonPath('result.correct', true);
        $this->postJson("/api/matches/{$roomCode}/end-turn")->assertOk();

        // Pemain biasa tidak pernah menerima kunci jawaban
        Sanctum::actingAs($guest);
        $card = $this->getJson("/api/matches/{$roomCode}")->json('data.me.hand.0.inventory_id');
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card])
            ->assertOk()
            ->assertJsonMissingPath('result.question.answer_hint');
        $this->getJson("/api/matches/{$roomCode}")->assertJsonMissingPath('data.me.pending.question.answer_hint');
    }

    public function test_admin_player_is_hidden_from_leaderboard(): void
    {
        $this->seed(QuestionSeeder::class);
        $admin = $this->playerWithDeck();
        $admin->forceFill(['role' => User::ROLE_ADMIN])->save();
        $player = $this->playerWithDeck();

        $roomCode = $this->startMatchWith([$admin, $player]);
        Sanctum::actingAs($player);
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();

        Sanctum::actingAs($admin);
        $this->getJson('/api/leaderboard')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.user_id', $player->id)
            ->assertJsonPath('me', null);
    }

    public function test_privileges_can_be_switched_off_in_config(): void
    {
        config(['game.admin_privileges.free_gacha' => false]);
        $this->seed(CardSeeder::class);
        Sanctum::actingAs($this->adminPlayer(gold: 0));

        $this->getJson('/api/gacha')->assertJsonPath('data.cost.1', 100)->assertJsonPath('data.is_free', false);
        $this->postJson('/api/gacha/pull', ['count' => 1])->assertStatus(422);
    }
}
