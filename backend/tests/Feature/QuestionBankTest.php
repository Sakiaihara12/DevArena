<?php

namespace Tests\Feature;

use Database\Seeders\QuestionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\BuildsBattle;
use Tests\TestCase;

class QuestionBankTest extends TestCase
{
    use BuildsBattle;
    use RefreshDatabase;

    public function test_question_bank_has_fifteen_questions_per_category(): void
    {
        $this->seed(QuestionSeeder::class);

        $this->assertSame(90, DB::table('questions')->count());

        foreach (['HTML', 'CSS', 'JavaScript', 'React', 'Laravel', 'SQL'] as $category) {
            $this->assertSame(15, DB::table('questions')->where('category', $category)->count(), $category);
        }
    }

    public function test_seeder_can_run_twice_without_duplicates(): void
    {
        $this->seed(QuestionSeeder::class);
        $this->seed(QuestionSeeder::class);

        $this->assertSame(90, DB::table('questions')->count());
    }

    public function test_questions_do_not_repeat_within_a_match(): void
    {
        $this->makeQuestions(3);
        $roomCode = $this->freeCardMatch($host);

        // Host memainkan ketiga kartu di tangannya; setiap kartu harus mendapat soal berbeda
        $questionIds = [];

        foreach ($this->getJson("/api/matches/{$roomCode}")->json('data.me.hand') as $card) {
            $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card['inventory_id']])->assertOk();
            $questionIds[] = DB::table('match_players')->where('user_id', $host->id)->value('pending_question_id');
            $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => null])->assertOk();
        }

        $this->assertCount(3, array_unique($questionIds));
    }

    public function test_questions_repeat_only_after_the_bank_runs_out(): void
    {
        $this->makeQuestions(1);
        $roomCode = $this->freeCardMatch($host);

        $hand = $this->getJson("/api/matches/{$roomCode}")->json('data.me.hand');

        // Bank hanya punya 1 soal: kartu kedua tetap bisa dimainkan memakai soal yang sama
        foreach (array_slice($hand, 0, 2) as $card) {
            $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card['inventory_id']])->assertOk();
            $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => null])->assertOk();
        }
    }

    public function test_options_are_shuffled_and_answer_follows_the_shown_letter(): void
    {
        DB::table('questions')->insert([
            'category' => 'HTML',
            'question_text' => 'Soal acak?',
            'option_a' => 'benar',
            'option_b' => 'salah-1',
            'option_c' => 'salah-2',
            'option_d' => 'salah-3',
            'correct_answer' => 'A',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $roomCode = $this->freeCardMatch($host);
        $card = $this->getJson("/api/matches/{$roomCode}")->json('data.me.hand.0.inventory_id');

        $options = $this->postJson("/api/matches/{$roomCode}/play", ['inventory_id' => $card])
            ->assertOk()
            ->json('result.question.options');

        // Semua pilihan tetap ada, hanya posisinya yang bisa berpindah
        $this->assertEqualsCanonicalizing(['benar', 'salah-1', 'salah-2', 'salah-3'], array_values($options));

        // Menjawab dengan huruf tempat "benar" tampil dihitung benar
        $shownLetter = array_search('benar', $options, true);

        $this->postJson("/api/matches/{$roomCode}/answer", ['answer' => $shownLetter])
            ->assertJsonPath('result.correct', true)
            ->assertJsonPath('result.correct_answer', $shownLetter);
    }

    /**
     * Match 1v1 yang sudah berjalan dengan kartu berbiaya 0 RAM,
     * supaya host bisa memainkan semua kartunya di giliran pertama.
     */
    private function freeCardMatch(&$host): string
    {
        $host = $this->playerWithDeck('damage', 10, cost: 0);
        $guest = $this->playerWithDeck();
        $roomCode = $this->startMatchWith([$host, $guest]);

        Sanctum::actingAs($host);

        return $roomCode;
    }

    private function makeQuestions(int $count): void
    {
        for ($i = 1; $i <= $count; $i++) {
            DB::table('questions')->insert([
                'category' => 'HTML',
                'question_text' => "Soal test {$i}?",
                'option_a' => 'A',
                'option_b' => 'B',
                'option_c' => 'C',
                'option_d' => 'D',
                'correct_answer' => 'A',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
