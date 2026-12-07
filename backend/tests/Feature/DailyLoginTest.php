<?php

namespace Tests\Feature;

use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\CardSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DailyLoginTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CardSeeder::class); // hadiah kartu butuh kartu di database

        $this->user = User::factory()->create();
        DB::table('users')->where('id', $this->user->id)->update(['gold' => 1000, 'pity_counter' => 37]);
        Sanctum::actingAs($this->user);
    }

    /** Pindah ke waktu tertentu dalam WIB. 7 Desember 2026 = Senin. */
    private function at(string $wib): void
    {
        $this->travelTo(CarbonImmutable::parse($wib, 'Asia/Jakarta'));
    }

    private function gold(): int
    {
        return (int) DB::table('users')->where('id', $this->user->id)->value('gold');
    }

    public function test_status_unlocks_days_up_to_today(): void
    {
        $this->at('2026-12-09 10:00'); // Rabu

        $this->getJson('/api/daily')
            ->assertOk()
            ->assertJsonPath('data.week_start', '2026-12-07')
            ->assertJsonPath('data.today', 3)
            ->assertJsonPath('data.claimable_count', 3)
            ->assertJsonPath('data.days.0.reward.gold', 50)
            ->assertJsonPath('data.days.1.reward.gold', 70)
            ->assertJsonPath('data.days.2.reward.card', true)
            ->assertJsonPath('data.days.2.claimable', true)
            ->assertJsonPath('data.days.3.unlocked', false)
            ->assertJsonPath('data.days.6.reward.gold', 200)
            ->assertJsonPath('data.days.6.reward.card_min_rarity', 4);
    }

    public function test_claim_one_day_only_once_and_not_future_days(): void
    {
        $this->at('2026-12-09 10:00'); // Rabu

        $this->postJson('/api/daily/1/claim')
            ->assertOk()
            ->assertJsonPath('data.claimed.0.day', 1)
            ->assertJsonPath('data.claimed.0.gold', 50)
            ->assertJsonPath('data.gold', 1050)
            ->assertJsonPath('data.status.days.0.claimed', true);

        $this->assertSame(1050, $this->gold());

        $this->postJson('/api/daily/1/claim')->assertStatus(409);
        $this->postJson('/api/daily/4/claim')->assertStatus(422); // Kamis belum tiba
        $this->postJson('/api/daily/9/claim')->assertStatus(422);
        $this->assertSame(1050, $this->gold());
    }

    public function test_missed_days_can_be_claimed_later_with_claim_all(): void
    {
        $this->at('2026-12-09 21:00'); // baru login hari Rabu

        $response = $this->postJson('/api/daily/claim-all')
            ->assertOk()
            ->assertJsonCount(3, 'data.claimed')
            ->assertJsonPath('data.status.claimable_count', 0);

        // Hari 1 + 2 = 50 + 70 gold, hari 3 = kartu acak
        $this->assertSame(1120, $this->gold());
        $card = $response->json('data.claimed.2.card');
        $this->assertNotNull($card);
        $this->assertTrue(DB::table('user_inventories')->where('user_id', $this->user->id)->where('card_id', $card['card_id'])->exists());

        // Pity gacha tidak berubah
        $this->assertSame(37, (int) DB::table('users')->where('id', $this->user->id)->value('pity_counter'));

        $this->postJson('/api/daily/claim-all')->assertStatus(409);
    }

    public function test_day_seven_gives_gold_and_card_of_at_least_four_stars(): void
    {
        $this->at('2026-12-13 08:00'); // Minggu

        $this->postJson('/api/daily/7/claim')
            ->assertOk()
            ->assertJsonPath('data.claimed.0.gold', 200);

        $this->assertSame(1200, $this->gold());

        $received = $this->getJson('/api/daily')->json('data.days.6.received');
        $this->assertGreaterThanOrEqual(4, $received['card']['rarity']);
        $this->assertSame(37, (int) DB::table('users')->where('id', $this->user->id)->value('pity_counter'));
    }

    public function test_week_resets_on_monday_midnight_wib(): void
    {
        $this->at('2026-12-13 23:30'); // Minggu malam WIB (masih minggu yang sama)
        $this->postJson('/api/daily/claim-all')->assertOk()->assertJsonCount(7, 'data.claimed');

        $this->at('2026-12-14 00:30'); // Senin dini hari WIB = minggu baru
        $this->getJson('/api/daily')
            ->assertJsonPath('data.week_start', '2026-12-14')
            ->assertJsonPath('data.today', 1)
            ->assertJsonPath('data.days.0.claimed', false)
            ->assertJsonPath('data.claimable_count', 1);

        $this->postJson('/api/daily/1/claim')->assertOk();
    }

    public function test_gems_are_removed(): void
    {
        $this->getJson('/api/user')->assertOk()->assertJsonMissingPath('gems');
        $this->getJson('/api/profile')->assertOk()->assertJsonMissingPath('data.user.gems');
    }
}