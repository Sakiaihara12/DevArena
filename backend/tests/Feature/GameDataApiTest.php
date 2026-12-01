<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\User;
use Database\Seeders\CardSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GameDataApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_postman_can_register_login_and_get_a_sanitized_user_list(): void
    {
        // Register memberi starter pack, jadi database test perlu berisi kartu dulu
        $this->seed(CardSeeder::class);

        $this->postJson('/api/register', [
            'name' => 'Postman Tester',
            'email' => 'postman@example.test',
            'password' => 'secure-pass-123',
        ])->assertCreated()
            ->assertJsonMissingPath('data.password');

        $user = User::query()->where('email', 'postman@example.test')->firstOrFail();
        $this->assertTrue(Hash::check('secure-pass-123', $user->password));

        $login = $this->postJson('/api/login', [
            'email' => 'postman@example.test',
            'password' => 'secure-pass-123',
            'device_name' => 'Postman',
        ])->assertOk();

        $this->withToken($login->json('data.token'))
            ->getJson('/api/users')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Postman Tester')
            ->assertJsonMissingPath('data.0.email')
            ->assertJsonMissingPath('data.0.password');
    }

    public function test_authenticated_user_can_post_and_get_owned_game_data(): void
    {
        $user = User::factory()->create();

        // Admin membuat kartu dan memberikannya ke pemain
        Sanctum::actingAs($this->makeAdmin());

        $card = $this->postJson('/api/admin/cards', [
            'name' => 'Postman Card',
            'rarity' => 3,
            'attack' => 10,
            'effect_type' => 'damage',
        ])->assertCreated()->json('data');

        $inventory = $this->postJson('/api/admin/user-inventories', [
            'user_id' => $user->id,
            'card_id' => $card['id'],
        ])->assertCreated()
            ->assertJsonPath('data.user_id', $user->id)
            ->json('data');

        // Pemain menyusun deck dari kartu miliknya
        Sanctum::actingAs($user);

        $deck = $this->postJson('/api/decks', [
            'name' => 'Postman Deck',
            'user_id' => 99999,
        ])->assertCreated()
            ->assertJsonPath('data.user_id', $user->id)
            ->json('data');

        $this->postJson('/api/deck-cards', [
            'deck_id' => $deck['id'],
            'user_inventory_id' => $inventory['id'],
            'slot' => 1,
        ])->assertCreated();

        $this->getJson('/api/cards')->assertOk();
        $this->getJson('/api/decks')->assertOk()->assertJsonPath('data.0.id', $deck['id']);
        $this->getJson('/api/user-inventories')->assertOk()->assertJsonPath('data.0.id', $inventory['id']);
        $this->getJson('/api/deck-cards')->assertOk()->assertJsonPath('data.0.slot', 1);
    }

    public function test_game_data_endpoints_require_a_sanctum_token(): void
    {
        $this->getJson('/api/cards')->assertUnauthorized();
        $this->postJson('/api/decks', ['name' => 'No token'])->assertUnauthorized();
    }

    public function test_login_is_rate_limited_after_five_attempts_per_minute(): void
    {
        $credentials = [
            'email' => 'unknown@example.test',
            'password' => 'incorrect-password',
        ];

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/login', $credentials)->assertUnauthorized();
        }

        $this->postJson('/api/login', $credentials)->assertTooManyRequests();
    }

    public function test_admin_can_login_with_admins_table_account(): void
    {
        $this->makeAdmin('admin@example.test', 'admin-pass-123');

        $this->postJson('/api/admin/login', [
            'email' => 'admin@example.test',
            'password' => 'admin-pass-123',
        ])->assertOk()
            ->assertJsonPath('data.admin.email', 'admin@example.test')
            ->assertJsonMissingPath('data.admin.password');

        $this->postJson('/api/admin/login', [
            'email' => 'admin@example.test',
            'password' => 'wrong-password',
        ])->assertUnauthorized();
    }

    public function test_player_cannot_use_admin_endpoints(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/admin/cards', [
            'name' => 'Cheat Card',
            'rarity' => 5,
            'attack' => 999,
            'effect_type' => 'damage',
        ])->assertForbidden();

        $this->postJson('/api/admin/user-inventories', ['user_id' => 1, 'card_id' => 1])
            ->assertForbidden();
    }

    public function test_admin_token_cannot_use_player_endpoints(): void
    {
        Sanctum::actingAs($this->makeAdmin());

        $this->getJson('/api/decks')->assertForbidden();
        $this->postJson('/api/decks', ['name' => 'Admin Deck'])->assertForbidden();
    }

    private function makeAdmin(string $email = 'admin@example.test', string $password = 'admin-pass-123'): Admin
    {
        return Admin::query()->create([
            'name' => 'Admin',
            'email' => $email,
            'password' => $password,
        ]);
    }
}
