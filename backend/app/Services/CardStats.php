<?php

namespace App\Services;

class CardStats
{
    /**
     * Attack kartu setelah upgrade: attack dasar + bonus per level di atas level 1.
     */
    public static function attack(int $baseAttack, int $level): int
    {
        return $baseAttack + ($level - 1) * config('game.upgrade.attack_per_level');
    }

    /**
     * Biaya gold untuk naik dari $level ke level berikutnya.
     */
    public static function upgradeGoldCost(int $level): int
    {
        return config('game.upgrade.gold_per_level') * $level;
    }
}
