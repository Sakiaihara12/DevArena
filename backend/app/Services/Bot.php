<?php

namespace App\Services;

use App\Models\GameMatch;
use App\Models\MatchPlayer;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * AI Bot untuk mode latihan. Bot adalah akun biasa di tabel users (tidak bisa login)
 * dengan deck starter 15 kartu.
 */
class Bot
{
    public const EMAIL = 'bot@devarena.local';

    /**
     * Akun bot. Dibuat otomatis (beserta deck starter) saat pertama kali dibutuhkan.
     */
    public static function user(): User
    {
        $bot = User::query()->firstOrCreate(
            ['email' => self::EMAIL],
            ['name' => 'AI Bot', 'password' => Str::random(40)]
        );

        if (! DB::table('decks')->where('user_id', $bot->id)->exists()) {
            StarterPack::grant($bot);
        }

        return $bot;
    }

    public static function deckId(User $bot): int
    {
        return (int) DB::table('decks')
            ->where('user_id', $bot->id)
            ->where('is_active', true)
            ->value('id');
    }

    public static function isBot(int $userId): bool
    {
        return User::query()->whereKey($userId)->where('email', self::EMAIL)->exists();
    }

    /**
     * Giliran bot: mainkan kartu acak yang terjangkau RAM selama masih ada yang berguna,
     * jawab soal dengan peluang benar sesuai config, lalu akhiri giliran.
     */
    public static function playTurn(GameMatch $match, MatchPlayer $bot): void
    {
        // Batas pengaman supaya tidak pernah berputar tanpa henti
        for ($i = 0; $i < 10; $i++) {
            $match->refresh();
            $bot->refresh();

            if ($match->status !== GameMatch::STATUS_ONGOING || $match->current_turn_user_id !== $bot->user_id) {
                return;
            }

            $playable = collect(BattleEngine::cardsInfo($bot->hand ?? []))
                ->filter(fn (array $card) => $card['cost'] <= $bot->ram)
                ->filter(fn (array $card) => match ($card['effect_type']) {
                    // Heal/shield hanya dipakai kalau memang ada gunanya
                    'heal' => $bot->hp < config('game.hp'),
                    'shield' => $bot->shield < config('game.shield_max'),
                    default => true,
                });

            if ($playable->isEmpty()) {
                break;
            }

            $card = $playable->random();
            BattleEngine::playCard($match, $bot->user_id, $card['inventory_id'], null);

            $bot->refresh();
            // Huruf jawaban benar yang tampil (urutan pilihan sudah diacak)
            $original = DB::table('questions')->where('id', $bot->pending_question_id)->value('correct_answer');
            $correct = chr(65 + strpos($bot->pending_option_order ?? 'ABCD', $original));
            $answersCorrectly = random_int(1, 100) <= config('game.bot_correct_chance');

            $answer = $answersCorrectly
                ? $correct
                : collect(['A', 'B', 'C', 'D'])->reject(fn ($letter) => $letter === $correct)->random();

            BattleEngine::answer($match, $bot->user_id, $answer);
        }

        $match->refresh();

        if ($match->status === GameMatch::STATUS_ONGOING && $match->current_turn_user_id === $bot->user_id) {
            BattleEngine::endTurn($match, $bot->user_id);
        }
    }
}
