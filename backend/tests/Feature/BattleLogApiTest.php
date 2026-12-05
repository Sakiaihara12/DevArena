<?php

namespace Tests\Feature;

use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class BattleLogApiTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(QuestionSeeder::class);
    }

    public function test_state_shows_last_action_and_log_without_answers(): void
    {
        $host = $this->playerWithDeck('damage', 10);
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        Sanctum::actingAs($host);
        $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonPath('data.last_action', null)
            ->assertJsonPath('data.log', []);

        $card = $this->getJson("/api/matches/{$roomCode}")->json('data.me.hand.0');
        $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card['inventory_id']])->assertOk();
        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => null])->assertOk();

        // Lawan juga melihat aksi host
        Sanctum::actingAs($guest);
        $response = $this->getJson("/api/matches/{$roomCode}")
            ->assertOk()
            ->assertJsonPath('data.last_action.type', 'card')
            ->assertJsonPath('data.last_action.user_id', $host->id)
            ->assertJsonPath('data.last_action.name', $host->name)
            ->assertJsonPath('data.last_action.card', $card['name'])
            ->assertJsonPath('data.last_action.value', 10)
            ->assertJsonPath('data.last_action.correct', false)
            ->assertJsonPath('data.last_action.target_user_id', $guest->id)
            ->assertJsonPath('data.last_action.target_name', $guest->name)
            ->assertJsonPath('data.last_action.card_info.rarity', $card['rarity'])
            ->assertJsonPath('data.log.0.type', 'card')
            ->assertJsonPath('data.log.0.turn', 1)
            ->assertJsonMissingPath('data.log.0.correct_answer')
            ->assertJsonMissingPath('data.log.0.question_id');

        $this->assertCount(1, $response->json('data.log'));
    }

    public function test_turn_order_starts_from_current_player_and_skips_eliminated(): void
    {
        $a = $this->playerWithDeck();
        $b = $this->playerWithDeck();
        $c = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$a, $b, $c]);

        Sanctum::actingAs($a);
        $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonPath('data.turn_order', [$a->id, $b->id, $c->id]);

        // a mengakhiri giliran: urutan sekarang mulai dari b
        $this->postJson("/api/matches/{$roomCode}/end-turn")->assertOk();
        $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonPath('data.turn_order', [$b->id, $c->id, $a->id]);

        // c menyerah: hilang dari urutan dan tercatat di log
        Sanctum::actingAs($c);
        $this->postJson("/api/matches/{$roomCode}/surrender")->assertOk();

        $this->getJson("/api/matches/{$roomCode}")
            ->assertJsonPath('data.turn_order', [$b->id, $a->id])
            ->assertJsonPath('data.log.0.type', 'eliminated')
            ->assertJsonPath('data.log.0.user_id', $c->id)
            ->assertJsonPath('data.log.1.type', 'surrender')
            ->assertJsonPath('data.log.1.name', $c->name);
    }
}
