<?php

namespace App\Http\Controllers;

use App\Models\GameMatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LeaderboardController extends Controller
{
    /** Jumlah pemain teratas yang ditampilkan. */
    private const LIMIT = 50;

    /**
     * Peringkat pemain dari match PvP yang sudah selesai (match lawan bot tidak dihitung).
     * Urutan: menang terbanyak → win rate tertinggi → match paling sedikit → nama.
     * `me` = posisi pemain yang sedang login, walaupun di luar 50 besar (null kalau belum pernah PvP).
     */
    public function index(Request $request): JsonResponse
    {
        $ranking = DB::table('match_players')
            ->join('matches', 'matches.id', '=', 'match_players.match_id')
            ->join('users', 'users.id', '=', 'match_players.user_id')
            ->where('matches.status', GameMatch::STATUS_FINISHED)
            ->where('matches.mode', 'pvp')
            ->groupBy('users.id', 'users.name')
            ->selectRaw('users.id as user_id, users.name, COUNT(*) as matches_played, SUM(CASE WHEN match_players.is_winner THEN 1 ELSE 0 END) as wins')
            ->get()
            ->map(function ($row) {
                $played = (int) $row->matches_played;
                $wins = (int) $row->wins;

                return [
                    'user_id' => (int) $row->user_id,
                    'name' => $row->name,
                    'matches_played' => $played,
                    'wins' => $wins,
                    'losses' => $played - $wins,
                    'win_rate' => $played > 0 ? (int) round($wins / $played * 100) : 0,
                ];
            })
            ->sort(function (array $a, array $b) {
                return [$b['wins'], $b['win_rate'], $a['matches_played'], $a['name']]
                    <=> [$a['wins'], $a['win_rate'], $b['matches_played'], $b['name']];
            })
            ->values()
            ->map(fn (array $row, int $index) => ['rank' => $index + 1] + $row);

        $userId = $request->user()->id;

        return response()->json([
            'data' => $ranking->take(self::LIMIT)->values(),
            'me' => $ranking->firstWhere('user_id', $userId),
        ]);
    }
}