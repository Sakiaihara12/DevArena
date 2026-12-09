<?php

namespace App\Http\Controllers;

use App\Services\Leaderboard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LeaderboardController extends Controller
{
    /** Jumlah pemain teratas yang ditampilkan. */
    private const LIMIT = 50;

    /**
     * Peringkat PvP (lihat App\Services\Leaderboard untuk aturan urutannya).
     * `me` = posisi pemain yang sedang login, walaupun di luar 50 besar (null kalau belum pernah PvP).
     */
    public function index(Request $request): JsonResponse
    {
        $ranking = Leaderboard::ranking();

        return response()->json([
            'data' => $ranking->take(self::LIMIT)->values(),
            'me' => $ranking->firstWhere('user_id', $request->user()->id),
        ]);
    }
}
