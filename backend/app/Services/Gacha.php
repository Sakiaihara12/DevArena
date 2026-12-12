<?php

namespace App\Services;

use App\Models\Cards;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class Gacha
{
    /**
     * Menarik kartu sebanyak $count (1 atau 10), memotong gold, dan memperbarui pity.
     */
    public static function pull(User $user, int $count): array
    {
        $cost = self::costFor($user)[$count];

        return DB::transaction(function () use ($user, $count, $cost) {
            // Baris user dikunci supaya dua request bersamaan tidak memotong gold dua kali
            $player = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($player->gold < $cost) {
                abort(422, "Gold tidak cukup. Butuh {$cost} gold.");
            }

            $pity = (int) $player->pity_counter;
            $pityLimit = config('game.gacha.pity');
            $results = [];

            for ($i = 0; $i < $count; $i++) {
                $pity++;

                // Pull ke-50 sejak 5★ terakhir dijamin 5★
                $rarity = $pity >= $pityLimit ? 5 : self::rollRarity();
                $card = self::randomCard($rarity);

                if ($card->rarity === 5) {
                    $pity = 0;
                }

                $results[] = [
                    'card_id' => $card->id,
                    'name' => $card->name,
                    'rarity' => $card->rarity,
                    'cost' => $card->cost,
                    'attack' => $card->attack,
                    'effect_type' => $card->effect_type,
                    'is_new' => self::addToInventory($player->id, $card->id),
                ];
            }

            $player->forceFill([
                'gold' => $player->gold - $cost,
                'pity_counter' => $pity,
            ])->save();

            return [
                'results' => $results,
                'gold' => $player->gold,
                'pity_counter' => $pity,
                'pulls_until_pity' => $pityLimit - $pity,
            ];
        });
    }

    /**
     * Harga pull ×1 dan ×10 untuk pemain ini. Akun admin dengan hak akses free_gacha = gratis.
     *
     * @return array<int, int>
     */
    public static function costFor(User $user): array
    {
        $costs = config('game.gacha.cost');

        return $user->hasPrivilege('free_gacha') ? array_map(fn () => 0, $costs) : $costs;
    }

    /**
     * Kartu acak hadiah (misalnya login harian). Peluang rarity sama dengan gacha,
     * minimal $minRarity, TANPA memotong gold dan TANPA mengubah pity.
     */
    public static function giftCard(int $userId, int $minRarity = 3): array
    {
        $card = self::randomCard(max(self::rollRarity(), $minRarity));

        return [
            'card_id' => $card->id,
            'name' => $card->name,
            'rarity' => $card->rarity,
            'cost' => $card->cost,
            'attack' => $card->attack,
            'effect_type' => $card->effect_type,
            'is_new' => self::addToInventory($userId, $card->id),
        ];
    }

    /**
     * Mengacak rarity berdasarkan peluang di config/game.php.
     */
    private static function rollRarity(): int
    {
        $roll = random_int(1, 10000);
        $threshold = 0;

        foreach (config('game.gacha.rates') as $rarity => $percent) {
            $threshold += $percent * 100;

            if ($roll <= $threshold) {
                return $rarity;
            }
        }

        return 3;
    }

    /**
     * Kartu acak dengan rarity tertentu. Kalau rarity itu belum punya kartu, turun ke rarity di bawahnya.
     */
    private static function randomCard(int $rarity): Cards
    {
        for ($r = $rarity; $r >= 3; $r--) {
            $card = Cards::query()->where('rarity', $r)->inRandomOrder()->first();

            if ($card) {
                return $card;
            }
        }

        abort(503, 'Belum ada kartu yang bisa didapat dari gacha.');
    }

    /**
     * Kartu baru masuk inventory; kartu yang sudah dimiliki menambah duplicates (bahan upgrade).
     * Mengembalikan true kalau kartunya baru.
     */
    private static function addToInventory(int $userId, int $cardId): bool
    {
        $existing = DB::table('user_inventories')
            ->where('user_id', $userId)
            ->where('card_id', $cardId)
            ->first();

        if ($existing) {
            DB::table('user_inventories')->where('id', $existing->id)->update([
                'duplicates' => $existing->duplicates + 1,
                'updated_at' => now(),
            ]);

            return false;
        }

        DB::table('user_inventories')->insert([
            'user_id' => $userId,
            'card_id' => $cardId,
            'level' => 1,
            'duplicates' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return true;
    }
}