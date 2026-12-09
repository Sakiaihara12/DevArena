<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\StarterPack;
use Database\Seeders\CardSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DeckApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(CardSeeder::class); // StarterPack butuh 15 kartu 3★

        $this->user = User::factory()->create();
        StarterPack::grant($this->user); // deck aktif "Starter Deck" berisi 15 kartu
        Sanctum::actingAs($this->user);
    }

    private function activeDeckId(?User $user = null): int
    {
        return DB::table('decks')
            ->where('user_id', ($user ?? $this->user)->id)
            ->where('is_active', true)
            ->value('id');
    }

    private function cardCount(int $deckId): int
    {
        return DB::table('deck_cards')->where('deck_id', $deckId)->count();
    }

    public function test_duplicate_copies_active_deck_into_a_draft(): void
    {
        $activeId = $this->activeDeckId();

        $response = $this->postJson("/api/decks/{$activeId}/duplicate")
            ->assertCreated()
            ->assertJsonPath('data.name', 'Starter Deck (Draft)')
            ->assertJsonCount(15, 'cards');

        $draftId = $response->json('data.id');

        $this->assertFalse((bool) $response->json('data.is_active'));
        $this->assertSame(15, $this->cardCount($draftId));
        $this->assertSame(15, $this->cardCount($activeId)); // deck asli tidak berubah

        // Slot dan kartu tersalin persis sama
        $slots = fn ($id) => DB::table('deck_cards')->where('deck_id', $id)
            ->orderBy('slot')->pluck('user_inventory_id', 'slot')->all();
        $this->assertSame($slots($activeId), $slots($draftId));
    }

    public function test_clear_removes_all_cards_from_a_draft(): void
    {
        $activeId = $this->activeDeckId();
        $draftId = $this->postJson("/api/decks/{$activeId}/duplicate")->json('data.id');

        $this->deleteJson("/api/decks/{$draftId}/cards")->assertOk();

        $this->assertSame(0, $this->cardCount($draftId));
        $this->assertSame(15, $this->cardCount($activeId)); // deck aktif aman
    }

    public function test_clear_rejects_the_active_deck(): void
    {
        $activeId = $this->activeDeckId();

        $this->deleteJson("/api/decks/{$activeId}/cards")->assertStatus(422);

        $this->assertSame(15, $this->cardCount($activeId));
    }

    public function test_cannot_duplicate_or_clear_another_players_deck(): void
    {
        $other = User::factory()->create();
        StarterPack::grant($other);
        $otherDeckId = $this->activeDeckId($other);

        $this->postJson("/api/decks/{$otherDeckId}/duplicate")->assertNotFound();
        $this->deleteJson("/api/decks/{$otherDeckId}/cards")->assertNotFound();

        $this->assertSame(15, $this->cardCount($otherDeckId));
    }
}