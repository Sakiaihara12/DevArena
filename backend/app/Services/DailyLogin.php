<?php

namespace App\Services;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Hadiah login harian per minggu (Senin–Minggu, zona waktu WIB).
 * - Hari ke-N terbuka pada hari ke-N minggu itu (Senin = 1, Minggu = 7).
 * - Hari yang sudah terbuka boleh diklaim kapan saja selama minggunya belum berganti.
 * - Setiap Senin mulai lagi dari Hari 1; hadiah minggu lalu yang belum diklaim hangus.
 */
class DailyLogin
{
    public static function now(): CarbonImmutable
    {
        return CarbonImmutable::now(config('game.daily.timezone'));
    }

    /** Tanggal Senin minggu ini, contoh "2026-12-07". */
    public static function weekStart(): string
    {
        return self::now()->startOfWeek(CarbonImmutable::MONDAY)->toDateString();
    }

    /** Hari ke berapa sekarang: 1 (Senin) sampai 7 (Minggu). */
    public static function today(): int
    {
        return self::now()->dayOfWeekIso;
    }

    /**
     * Hari terakhir yang sudah terbuka untuk pemain ini. Akun admin dengan hak akses
     * unlock_all_daily langsung membuka ketujuh hari.
     */
    public static function unlockedUntil(User $user): int
    {
        return $user->hasPrivilege('unlock_all_daily') ? count(config('game.daily.rewards')) : self::today();
    }

    public static function status(User $user): array
    {
        $today = self::today();
        $unlockedUntil = self::unlockedUntil($user);
        $weekStart = self::weekStart();

        $claims = DB::table('daily_claims')
            ->where('user_id', $user->id)
            ->where('week_start', $weekStart)
            ->get()
            ->keyBy('day');

        $days = collect(config('game.daily.rewards'))->map(function (array $reward, int $day) use ($unlockedUntil, $claims) {
            $claim = $claims->get($day);

            return [
                'day' => $day,
                'reward' => [
                    'gold' => $reward['gold'] ?? 0,
                    'card' => isset($reward['card']),
                    'card_min_rarity' => $reward['card'] ?? null,
                ],
                'unlocked' => $day <= $unlockedUntil,
                'claimed' => (bool) $claim,
                'claimable' => $day <= $unlockedUntil && ! $claim,
                // Isi hadiah yang benar-benar didapat (kartu apa) kalau sudah diklaim
                'received' => $claim ? json_decode($claim->reward, true) : null,
            ];
        })->values();

        return [
            'week_start' => $weekStart,
            'today' => $today,
            'days' => $days,
            'claimable_count' => $days->where('claimable', true)->count(),
            'resets_at' => self::now()->startOfWeek(CarbonImmutable::MONDAY)->addWeek()->toIso8601String(),
        ];
    }

    /**
     * Klaim satu atau beberapa hari sekaligus. Mengembalikan hadiah yang didapat + status terbaru.
     *
     * @param  int[]  $days
     */
    public static function claim(User $user, array $days): array
    {
        $unlockedUntil = self::unlockedUntil($user);
        $weekStart = self::weekStart();
        $rewards = config('game.daily.rewards');

        return DB::transaction(function () use ($user, $days, $unlockedUntil, $weekStart, $rewards) {
            // Baris user dikunci supaya klik dobel tidak memberi hadiah dua kali
            $player = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            $alreadyClaimed = DB::table('daily_claims')
                ->where('user_id', $player->id)
                ->where('week_start', $weekStart)
                ->pluck('day')
                ->map(fn ($day) => (int) $day)
                ->all();

            $results = [];

            foreach (collect($days)->unique()->sort() as $day) {
                if (! isset($rewards[$day])) {
                    abort(422, "Hari ke-{$day} tidak ada.");
                }

                if ($day > $unlockedUntil) {
                    abort(422, "Hadiah hari ke-{$day} belum terbuka.");
                }

                if (in_array($day, $alreadyClaimed, true)) {
                    abort(409, "Hadiah hari ke-{$day} sudah diklaim.");
                }

                $reward = $rewards[$day];
                $received = ['gold' => $reward['gold'] ?? 0, 'card' => null];

                if (isset($reward['card'])) {
                    $received['card'] = Gacha::giftCard($player->id, $reward['card']);
                }

                $player->gold += $received['gold'];

                DB::table('daily_claims')->insert([
                    'user_id' => $player->id,
                    'week_start' => $weekStart,
                    'day' => $day,
                    'reward' => json_encode($received),
                    'claimed_at' => now(),
                ]);

                $results[] = ['day' => $day] + $received;
            }

            $player->save();

            return [
                'claimed' => $results,
                'gold' => $player->gold,
                'status' => self::status($player),
            ];
        });
    }
}