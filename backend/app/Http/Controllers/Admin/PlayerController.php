<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\GameMatch;
use App\Models\User;
use App\Services\Leaderboard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Menu "Pemain" di panel admin: daftar pemain + rank PvP, dan detail satu pemain.
 */
class PlayerController extends Controller
{
    /**
     * Daftar pemain. Filter opsional: ?search=nama-atau-email&sort=newest|gold|rank&per_page=10
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'in:newest,gold,name'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $sort = $request->query('sort', 'newest');

        $players = User::query()
            ->when($request->search, fn ($q, $search) => $q->where(fn ($q) => $q
                ->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")))
            ->when($sort === 'newest', fn ($q) => $q->latest('id'))
            ->when($sort === 'gold', fn ($q) => $q->orderByDesc('gold')->orderBy('id'))
            ->when($sort === 'name', fn ($q) => $q->orderBy('name'))
            ->paginate((int) ($request->per_page ?? 10));

        $ids = $players->getCollection()->pluck('id');
        $stats = $this->matchStats($ids->all());
        $cards = DB::table('user_inventories')->whereIn('user_id', $ids)
            ->select('user_id', DB::raw('COUNT(*) as total'))->groupBy('user_id')->pluck('total', 'user_id');
        $ranks = Leaderboard::ranking()->keyBy('user_id');

        $players->getCollection()->transform(fn (User $user) => $this->row($user, $stats, $cards, $ranks));

        return response()->json($players);
    }

    /**
     * Detail satu pemain: statistik, rank PvP, koleksi, deck aktif, dan 5 match terakhir.
     */
    public function show(User $player): JsonResponse
    {
        $stats = $this->matchStats([$player->id]);
        $cards = DB::table('user_inventories')->where('user_id', $player->id)
            ->select('user_id', DB::raw('COUNT(*) as total'))->groupBy('user_id')->pluck('total', 'user_id');
        $ranks = Leaderboard::ranking()->keyBy('user_id');

        $activeDeck = DB::table('decks')->where('user_id', $player->id)->where('is_active', true)->first();

        $recent = DB::table('match_players')
            ->join('matches', 'matches.id', '=', 'match_players.match_id')
            ->where('match_players.user_id', $player->id)
            ->where('matches.status', GameMatch::STATUS_FINISHED)
            ->orderByDesc('matches.updated_at')
            ->limit(5)
            ->get(['matches.room_code', 'matches.mode', 'matches.max_players', 'matches.is_team_match', 'match_players.is_winner', 'matches.updated_at'])
            ->map(fn ($m) => [
                'room_code' => $m->room_code,
                'kind' => $m->mode === 'bot' ? 'bot' : ($m->is_team_match ? 'team' : ($m->max_players > 2 ? 'ffa' : 'pvp')),
                'is_winner' => (bool) $m->is_winner,
                'finished_at' => $m->updated_at,
            ]);

        return response()->json([
            'data' => $this->row($player, $stats, $cards, $ranks) + [
                'pity_counter' => (int) $player->pity_counter,
                'total_cards' => DB::table('cards')->count(),
                'active_deck' => $activeDeck ? [
                    'name' => $activeDeck->name,
                    'card_count' => DB::table('deck_cards')->where('deck_id', $activeDeck->id)->count(),
                ] : null,
                'recent_matches' => $recent,
            ],
        ]);
    }

    /** Jumlah match selesai dan kemenangan (semua mode) per pemain. */
    private function matchStats(array $userIds): array
    {
        return DB::table('match_players')
            ->join('matches', 'matches.id', '=', 'match_players.match_id')
            ->whereIn('match_players.user_id', $userIds)
            ->where('matches.status', GameMatch::STATUS_FINISHED)
            ->groupBy('match_players.user_id')
            ->selectRaw('match_players.user_id, COUNT(*) as played, SUM(CASE WHEN match_players.is_winner THEN 1 ELSE 0 END) as wins')
            ->get()
            ->keyBy('user_id')
            ->all();
    }

    private function row(User $user, array $stats, $cards, $ranks): array
    {
        $played = (int) ($stats[$user->id]->played ?? 0);
        $wins = (int) ($stats[$user->id]->wins ?? 0);
        $rank = $ranks->get($user->id);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'avatar_url' => $user->avatar_url,
            'gold' => (int) $user->gold,
            'created_at' => $user->created_at,
            'matches_played' => $played,
            'wins' => $wins,
            'losses' => $played - $wins,
            'win_rate' => $played > 0 ? (int) round($wins / $played * 100) : 0,
            'cards_owned' => (int) ($cards[$user->id] ?? 0),
            // Rank PvP sama persis dengan halaman Leaderboard (null = belum pernah PvP)
            'pvp_rank' => $rank['rank'] ?? null,
            'pvp_wins' => $rank['wins'] ?? 0,
            'pvp_matches' => $rank['matches_played'] ?? 0,
        ];
    }
}
