<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Cards;
use App\Models\User;
use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminPanelApiTest extends TestCase
{
    use RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);

        $admin = Admin::query()->create([
            'name' => 'Admin',
            'email' => 'admin@example.test',
            'password' => 'admin-pass-123',
        ]);
        $this->token = $admin->createToken('test')->plainTextToken;
    }

    public function test_summary_counts_cards_questions_and_players(): void
    {
        Cards::query()->create(['name' => 'Zero Day', 'rarity' => 5, 'cost' => 3, 'attack' => 45, 'effect_type' => 'damage']);
        Cards::query()->create(['name' => 'Phishing', 'rarity' => 3, 'cost' => 1, 'attack' => 15, 'effect_type' => 'damage']);
        User::factory()->count(2)->create();

        $this->withToken($this->token)->getJson('/api/admin/summary')
            ->assertOk()
            ->assertJsonPath('data.cards.total', 2)
            ->assertJsonPath('data.cards.by_rarity.5', 1)
            ->assertJsonPath('data.cards.by_rarity.3', 1)
            ->assertJsonPath('data.questions.total', 90)
            ->assertJsonPath('data.questions.by_category.SQL', 15)
            ->assertJsonPath('data.players.total', 2)
            ->assertJsonPath('data.matches.total', 0)
            ->assertJsonCount(6, 'data.recent');
    }

    public function test_card_and_question_lists_can_be_searched_and_filtered(): void
    {
        Cards::query()->create(['name' => 'Zero Day', 'rarity' => 5, 'cost' => 3, 'attack' => 45, 'effect_type' => 'damage']);
        Cards::query()->create(['name' => 'Null Pointer', 'rarity' => 4, 'cost' => 2, 'attack' => 25, 'effect_type' => 'shield']);
        Cards::query()->create(['name' => 'Hotfix Patch', 'rarity' => 3, 'cost' => 1, 'attack' => 15, 'effect_type' => 'heal']);

        $this->withToken($this->token)->getJson('/api/admin/cards?search=zero')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Zero Day');
        $this->withToken($this->token)->getJson('/api/admin/cards?effect_type=heal')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Hotfix Patch');
        $this->withToken($this->token)->getJson('/api/admin/cards?per_page=2')
            ->assertJsonCount(2, 'data')->assertJsonPath('total', 3)->assertJsonPath('last_page', 2);

        $this->withToken($this->token)->getJson('/api/admin/questions?category=SQL&per_page=10')
            ->assertOk()->assertJsonCount(10, 'data')->assertJsonPath('total', 15);
    }

    public function test_player_cannot_open_summary(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/admin/summary')->assertForbidden();
    }
}
