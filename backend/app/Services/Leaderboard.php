<?php

namespace App\Services;

use App\Models\GameMatch;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Peringkat PvP. Dipakai halaman Leaderboard pemain dan panel admin (menu Pemain),
 * supaya angka rank di kedua tempat selalu sama.
 *
 * Hanya match PvP yang sudah selesai yang dihitung (match lawan bot tidak).
 * Akun pemain ber-role admin tidak ikut dihitung (config game.admin_privileges.hide_from_leaderboard).
 * Urutan: menang terbanyak → win rate tertinggi → match paling sedikit → nama.
 */
class Leaderboard
{
    /**
     * @return Collection<int, array{rank:int, user_id:int, name:string, avatar_url:?string, matches_played:int, wins:int, losses:int, win_rate:int}>
     */
    public static function ranking(): Collection
    {
        return DB::table('match_players')
            ->join('matches', 'matches.id', '=', 'match_players.match_id')
            ->join('users', 'users.id', '=', 'match_players.user_id')
            ->where('matches.status', GameMatch::STATUS_FINISHED)
            ->where('matches.mode', 'pvp')
            // Akun admin pemain tidak ikut peringkat (bisa dimatikan di config/game.php)
            ->when(config('game.admin_privileges.hide_from_leaderboard'),
                fn ($query) => $query->where('users.role', '!=', User::ROLE_ADMIN))
            ->groupBy('users.id', 'users.name', 'users.avatar_path')
            ->selectRaw('users.id as user_id, users.name, users.avatar_path, COUNT(*) as matches_played, SUM(CASE WHEN match_players.is_winner THEN 1 ELSE 0 END) as wins')
            ->get()
            ->map(function ($row) {
                $played = (int) $row->matches_played;
                $wins = (int) $row->wins;

                return [
                    'user_id' => (int) $row->user_id,
                    'name' => $row->name,
                    'avatar_url' => $row->avatar_path ? url('storage/'.$row->avatar_path) : null,
                    'matches_played' => $played,
                    'wins' => $wins,
                    'losses' => $played - $wins,
                    'win_rate' => $played > 0 ? (int) round($wins / $played * 100) : 0,
                ];
            })
            ->sort(fn (array $a, array $b) => [$b['wins'], $b['win_rate'], $a['matches_played'], $a['name']]
                <=> [$a['wins'], $a['win_rate'], $b['matches_played'], $b['name']])
            ->values()
            ->map(fn (array $row, int $index) => ['rank' => $index + 1] + $row);
    }
}
