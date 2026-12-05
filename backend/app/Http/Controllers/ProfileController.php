<?php

namespace App\Http\Controllers;

use App\Models\GameMatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProfileController extends Controller
{
    /**
     * Ringkasan untuk Dashboard: data akun, statistik match, koleksi, deck aktif, gacha,
     * dan room yang sedang diikuti (kalau ada).
     */
    public function show(Request $request): JsonResponse
    {
        $user = $request->user()->fresh();

        $finishedMatches = DB::table('match_players')
            ->join('matches', 'matches.id', '=', 'match_players.match_id')
            ->where('match_players.user_id', $user->id)
            ->where('matches.status', GameMatch::STATUS_FINISHED);

        $played = (clone $finishedMatches)->count();
        $wins = (clone $finishedMatches)->where('match_players.is_winner', true)->count();

        $activeDeck = DB::table('decks')
            ->where('user_id', $user->id)
            ->where('is_active', true)
            ->first();

        // Room yang masih menunggu atau sedang berjalan, supaya frontend bisa menawarkan "kembali ke match"
        $currentMatch = GameMatch::query()
            ->whereIn('status', [GameMatch::STATUS_WAITING, GameMatch::STATUS_ONGOING])
            ->whereHas('players', fn ($query) => $query->where('user_id', $user->id))
            ->latest('id')
            ->first();

        $pityLimit = config('game.gacha.pity');

        return response()->json([
            'data' => [
                'user' => $user->only(['id', 'name', 'email', 'gold', 'gems']),
                'stats' => [
                    'matches_played' => $played,
                    'wins' => $wins,
                    'losses' => $played - $wins,
                    'win_rate' => $played > 0 ? (int) round($wins / $played * 100) : 0,
                ],
                'collection' => [
                    'cards_owned' => DB::table('user_inventories')->where('user_id', $user->id)->count(),
                    'total_cards' => DB::table('cards')->count(),
                ],
                'active_deck' => $activeDeck ? [
                    'id' => $activeDeck->id,
                    'name' => $activeDeck->name,
                    'card_count' => DB::table('deck_cards')->where('deck_id', $activeDeck->id)->count(),
                ] : null,
                'gacha' => [
                    'pity_counter' => $user->pity_counter,
                    'pity_limit' => $pityLimit,
                    'pulls_until_pity' => $pityLimit - $user->pity_counter,
                ],
                'current_match' => $currentMatch ? [
                    'room_code' => $currentMatch->room_code,
                    'mode' => $currentMatch->mode,
                    'status' => $currentMatch->status,
                ] : null,
            ],
        ]);
    }
}
