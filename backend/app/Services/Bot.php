<?php

namespace App\Services;

use App\Models\GameMatch;
use App\Models\MatchPlayer;
use App\Models\User;
use Illuminate\Support\Carbon;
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

    /** Jeda minimal antar aksi bot (ms), supaya pemain sempat melihat tiap kartu. */
    public const THINK_MS = 1200;

    /**
     * Satu langkah bot: mainkan SATU kartu (sekalian jawab soalnya) atau akhiri giliran.
     * Dipanggil dari polling (MatchController@show), jadi aksi bot tampil satu per satu.
     */
    public static function step(GameMatch $match): void
    {
        if ($match->mode !== 'bot' || $match->status !== GameMatch::STATUS_ONGOING) {
            return;
        }

        $bot = $match->players()->where('user_id', $match->current_turn_user_id)->first();

        if (! $bot || ! self::isBot($bot->user_id)) {
            return; // bukan giliran bot
        }

        // Aksi terakhir (atau awal giliran) baru saja terjadi: tunggu dulu
        $lastAt = collect($match->battle_log ?? [])->last()['at'] ?? null;

        if ($lastAt && Carbon::parse($lastAt)->addMilliseconds(self::THINK_MS)->isFuture()) {
            return;
        }

        // Jaga-jaga kalau masih ada soal yang belum dijawab
        if ($bot->pending_question_id) {
            BattleEngine::answer($match, $bot->user_id, self::pickAnswer($bot));

            return;
        }

        $card = self::pickCard($bot);

        if (! $card) {
            BattleEngine::endTurn($match, $bot->user_id);

            return;
        }

        BattleEngine::playCard($match, $bot->user_id, $card['inventory_id'], null);
        $bot->refresh();
        BattleEngine::answer($match, $bot->user_id, self::pickAnswer($bot));
    }

    /** Kartu acak yang terjangkau RAM. Heal/shield hanya dipakai kalau memang ada gunanya. */
    private static function pickCard(MatchPlayer $bot): ?array
    {
        return collect(BattleEngine::cardsInfo($bot->hand ?? []))
            ->filter(fn (array $card) => $card['cost'] <= $bot->ram)
            ->filter(fn (array $card) => match ($card['effect_type']) {
                'heal' => $bot->hp < config('game.hp'),
                'shield' => $bot->shield < config('game.shield_max'),
                default => true,
            })
            ->shuffle()
            ->first();
    }

    /** Huruf jawaban (sesuai urutan yang tampil), benar dengan peluang bot_correct_chance. */
    private static function pickAnswer(MatchPlayer $bot): string
    {
        $original = DB::table('questions')->where('id', $bot->pending_question_id)->value('correct_answer');
        $correct = chr(65 + strpos($bot->pending_option_order ?? 'ABCD', $original));

        return random_int(1, 100) <= config('game.bot_correct_chance')
            ? $correct
            : collect(['A', 'B', 'C', 'D'])->reject(fn ($letter) => $letter === $correct)->random();
    }
}
