<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\CardSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GachaApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_single_pull_costs_gold_and_adds_card_to_inventory(): void
    {
        $this->seed(CardSeeder::class);
        $user = $this->playerWithGold(1000);
        Sanctum::actingAs($user);

        $this->postJson('/api/gacha/pull', ['count' => 1])
            ->assertOk()
            ->assertJsonCount(1, 'data.results')
            ->assertJsonPath('data.gold', 900);

        $this->assertSame(1, DB::table('user_inventories')->where('user_id', $user->id)->count());
    }

    public function test_ten_pull_returns_ten_cards(): void
    {
        $this->seed(CardSeeder::class);
        Sanctum::actingAs($this->playerWithGold(1000));

        $this->postJson('/api/gacha/pull', ['count' => 10])
            ->assertOk()
            ->assertJsonCount(10, 'data.results')
            ->assertJsonPath('data.gold', 100);
    }

    public function test_pull_fails_without_enough_gold(): void
    {
        $this->seed(CardSeeder::class);
        $user = $this->playerWithGold(50);
        Sanctum::actingAs($user);

        $this->postJson('/api/gacha/pull', ['count' => 1])->assertStatus(422);

        $this->assertSame(50, $user->fresh()->gold);
        $this->assertSame(0, DB::table('user_inventories')->where('user_id', $user->id)->count());
    }

    public function test_pity_guarantees_five_star_and_resets(): void
    {
        $this->seed(CardSeeder::class);
        $user = $this->playerWithGold(1000);
        $user->forceFill(['pity_counter' => config('game.gacha.pity') - 1])->save();
        Sanctum::actingAs($user);

        $this->postJson('/api/gacha/pull', ['count' => 1])
            ->assertOk()
            ->assertJsonPath('data.results.0.rarity', 5)
            ->assertJsonPath('data.pity_counter', 0);
    }

    public function test_owned_card_becomes_duplicate(): void
    {
        // Hanya ada satu kartu, jadi pull kedua pasti kartu yang sama
        DB::table('cards')->insert([
            'name' => 'Satu-satunya',
            'rarity' => 3,
            'cost' => 1,
            'attack' => 10,
            'effect_type' => 'damage',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $user = $this->playerWithGold(1000);
        Sanctum::actingAs($user);

        $this->postJson('/api/gacha/pull', ['count' => 1])->assertJsonPath('data.results.0.is_new', true);
        $this->postJson('/api/gacha/pull', ['count' => 1])->assertJsonPath('data.results.0.is_new', false);

        $this->assertSame(1, (int) DB::table('user_inventories')->where('user_id', $user->id)->value('duplicates'));
    }

    private function playerWithGold(int $gold): User
    {
        $user = User::factory()->create();
        $user->forceFill(['gold' => $gold, 'pity_counter' => 0])->save();

        return $user;
    }
}
