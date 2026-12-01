<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UpgradeApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_upgrade_with_gold_raises_level_and_attack(): void
    {
        $user = $this->playerWithGold(1000);
        $inventoryId = $this->giveCard($user, attack: 10);
        Sanctum::actingAs($user);

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'gold'])
            ->assertOk()
            ->assertJsonPath('data.level', 2)
            ->assertJsonPath('data.attack', 10 + config('game.upgrade.attack_per_level'))
            ->assertJsonPath('gold', 1000 - config('game.upgrade.gold_per_level'));
    }

    public function test_upgrade_with_duplicate_uses_duplicate_not_gold(): void
    {
        $user = $this->playerWithGold(1000);
        $inventoryId = $this->giveCard($user, duplicates: 1);
        Sanctum::actingAs($user);

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'duplicate'])
            ->assertOk()
            ->assertJsonPath('data.level', 2)
            ->assertJsonPath('data.duplicates', 0)
            ->assertJsonPath('gold', 1000);
    }

    public function test_upgrade_fails_without_enough_duplicates_or_gold(): void
    {
        $user = $this->playerWithGold(0);
        $inventoryId = $this->giveCard($user, duplicates: 0);
        Sanctum::actingAs($user);

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'duplicate'])->assertStatus(422);
        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'gold'])->assertStatus(422);

        $this->assertSame(1, (int) DB::table('user_inventories')->where('id', $inventoryId)->value('level'));
    }

    public function test_cannot_upgrade_past_max_level(): void
    {
        $user = $this->playerWithGold(100000);
        $inventoryId = $this->giveCard($user, level: config('game.upgrade.max_level'));
        Sanctum::actingAs($user);

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'gold'])->assertStatus(422);
    }

    public function test_cannot_upgrade_another_players_card(): void
    {
        $owner = $this->playerWithGold(1000);
        $inventoryId = $this->giveCard($owner);
        Sanctum::actingAs($this->playerWithGold(1000));

        $this->postJson("/api/user-inventories/{$inventoryId}/upgrade", ['method' => 'gold'])->assertNotFound();
    }

    private function playerWithGold(int $gold): User
    {
        $user = User::factory()->create();
        $user->forceFill(['gold' => $gold])->save();

        return $user;
    }

    private function giveCard(User $user, int $attack = 10, int $level = 1, int $duplicates = 0): int
    {
        $cardId = DB::table('cards')->insertGetId([
            'name' => "Kartu {$user->id}",
            'rarity' => 3,
            'cost' => 1,
            'attack' => $attack,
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
}
