<?php

namespace App\Http\Controllers;

use App\Models\GameMatch;
use App\Models\MatchPlayer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MatchController extends Controller
{
    /**
     * Lobby: daftar room PvP yang masih menunggu pemain.
     */
    public function index(): JsonResponse
    {
        $matches = GameMatch::query()
            ->where('status', GameMatch::STATUS_WAITING)
            ->where('mode', 'pvp')
            ->withCount('players')
            ->orderByDesc('id')
            ->paginate(20);

        $matches->getCollection()->transform(fn (GameMatch $match) => [
            'room_code' => $match->room_code,
            'max_players' => $match->max_players,
            'is_team_match' => $match->is_team_match,
            'players_count' => $match->players_count,
            'created_at' => $match->created_at,
        ]);

        return response()->json($matches);
    }

    /**
     * Membuat room baru. Pembuat room otomatis masuk sebagai host.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'max_players' => ['required', 'integer', 'between:2,4'],
            'is_team_match' => ['sometimes', 'boolean'],
        ]);

        $maxPlayers = (int) $validated['max_players'];
        $isTeamMatch = (bool) ($validated['is_team_match'] ?? false);

        if ($isTeamMatch && $maxPlayers !== 4) {
            return $this->fail('Match tim (2v2) harus berisi 4 pemain.', 422);
        }

        $userId = $request->user()->id;

        if ($active = $this->activeMatchFor($userId)) {
            return $this->fail("Kamu masih berada di room {$active->room_code}.", 409);
        }

        $deckId = $this->activeDeckId($userId);

        if (! $deckId) {
            return $this->fail('Kamu belum punya deck aktif yang berisi kartu.', 422);
        }

        $match = DB::transaction(function () use ($maxPlayers, $isTeamMatch, $userId, $deckId) {
            $match = GameMatch::query()->create([
                'room_code' => $this->generateRoomCode(),
                'mode' => 'pvp',
                'max_players' => $maxPlayers,
                'is_team_match' => $isTeamMatch,
                'status' => GameMatch::STATUS_WAITING,
                'turn_number' => 0,
            ]);

            $match->players()->create([
                'user_id' => $userId,
                'deck_id' => $deckId,
                'team_group' => $isTeamMatch ? 'A' : null,
            ]);

            return $match;
        });

        return response()->json(['data' => $this->present($match)], 201);
    }

    /**
     * Detail room: status, giliran, dan daftar pemain (dipakai frontend untuk polling).
     */
    public function show(string $roomCode): JsonResponse
    {
        $match = GameMatch::query()->where('room_code', Str::upper($roomCode))->first();

        if (! $match) {
            return $this->fail('Room tidak ditemukan.', 404);
        }

        return response()->json(['data' => $this->present($match)]);
    }

    /**
     * Gabung ke room. Saat room penuh, match otomatis mulai.
     */
    public function join(Request $request, string $roomCode): JsonResponse
    {
        $userId = $request->user()->id;

        if ($active = $this->activeMatchFor($userId)) {
            return $this->fail("Kamu masih berada di room {$active->room_code}.", 409);
        }

        $deckId = $this->activeDeckId($userId);

        if (! $deckId) {
            return $this->fail('Kamu belum punya deck aktif yang berisi kartu.', 422);
        }

        return DB::transaction(function () use ($roomCode, $userId, $deckId) {
            // Dikunci supaya dua pemain tidak berebut kursi terakhir di saat yang sama
            $match = GameMatch::query()
                ->where('room_code', Str::upper($roomCode))
                ->lockForUpdate()
                ->first();

            if (! $match) {
                return $this->fail('Room tidak ditemukan.', 404);
            }

            if ($match->status !== GameMatch::STATUS_WAITING) {
                return $this->fail('Room ini sudah mulai atau sudah selesai.', 409);
            }

            $players = $match->players()->get();

            if ($players->count() >= $match->max_players) {
                return $this->fail('Room sudah penuh.', 409);
            }

            $match->players()->create([
                'user_id' => $userId,
                'deck_id' => $deckId,
                'team_group' => $this->pickTeam($match, $players),
            ]);

            if ($players->count() + 1 === $match->max_players) {
                $this->startMatch($match);
            }

            return response()->json(['data' => $this->present($match->fresh())]);
        });
    }

    /**
     * Keluar dari room selama masih di lobby. Room kosong otomatis dihapus.
     */
    public function leave(Request $request, string $roomCode): JsonResponse
    {
        $userId = $request->user()->id;

        return DB::transaction(function () use ($roomCode, $userId) {
            $match = GameMatch::query()
                ->where('room_code', Str::upper($roomCode))
                ->lockForUpdate()
                ->first();

            if (! $match) {
                return $this->fail('Room tidak ditemukan.', 404);
            }

            $player = $match->players()->where('user_id', $userId)->first();

            if (! $player) {
                return $this->fail('Kamu tidak berada di room ini.', 404);
            }

            if ($match->status !== GameMatch::STATUS_WAITING) {
                return $this->fail('Match sudah berjalan, tidak bisa keluar dari lobby.', 409);
            }

            $player->delete();

            if (! $match->players()->exists()) {
                $match->delete();

                return response()->json(['message' => 'Kamu keluar dan room ditutup karena kosong.']);
            }

            return response()->json([
                'message' => 'Kamu sudah keluar dari room.',
                'data' => $this->present($match),
            ]);
        });
    }

    /**
     * Riwayat match yang sudah selesai milik pemain yang login.
     */
    public function history(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        $matches = GameMatch::query()
            ->where('status', GameMatch::STATUS_FINISHED)
            ->whereHas('players', fn ($query) => $query->where('user_id', $userId))
            ->orderByDesc('updated_at')
            ->paginate(20);

        $matches->getCollection()->transform(function (GameMatch $match) use ($userId) {
            $data = $this->present($match);
            $me = collect($data['players'])->firstWhere('user_id', $userId);
            $data['is_winner'] = (bool) ($me['is_winner'] ?? false);

            return $data;
        });

        return response()->json($matches);
    }

    private function startMatch(GameMatch $match): void
    {
        $firstPlayer = $match->players()->first();

        $match->update([
            'status' => GameMatch::STATUS_ONGOING,
            'current_turn_user_id' => $firstPlayer->user_id,
            'turn_number' => 1,
            'battle_log' => [[
                'event' => 'match_started',
                'turn_user_id' => $firstPlayer->user_id,
                'at' => now()->toIso8601String(),
            ]],
        ]);
    }

    /**
     * Match tim: pemain baru masuk ke tim yang anggotanya lebih sedikit.
     */
    private function pickTeam(GameMatch $match, Collection $players): ?string
    {
        if (! $match->is_team_match) {
            return null;
        }

        $teamA = $players->where('team_group', 'A')->count();
        $teamB = $players->where('team_group', 'B')->count();

        return $teamA <= $teamB ? 'A' : 'B';
    }

    /**
     * Room yang masih waiting/ongoing tempat pemain ini berada (satu pemain hanya boleh di satu room).
     */
    private function activeMatchFor(int $userId): ?GameMatch
    {
        return GameMatch::query()
            ->whereIn('status', [GameMatch::STATUS_WAITING, GameMatch::STATUS_ONGOING])
            ->whereHas('players', fn ($query) => $query->where('user_id', $userId))
            ->first();
    }

    /**
     * Deck aktif milik pemain yang minimal berisi satu kartu.
     */
    private function activeDeckId(int $userId): ?int
    {
        $deckId = DB::table('decks')
            ->where('user_id', $userId)
            ->where('is_active', true)
            ->whereExists(fn ($query) => $query->select(DB::raw(1))
                ->from('deck_cards')
                ->whereColumn('deck_cards.deck_id', 'decks.id'))
            ->orderBy('id')
            ->value('id');

        return $deckId ? (int) $deckId : null;
    }

    private function generateRoomCode(): string
    {
        do {
            $code = Str::upper(Str::random(6));
        } while (GameMatch::query()->where('room_code', $code)->exists());

        return $code;
    }

    private function present(GameMatch $match): array
    {
        $players = $match->players()->with('user:id,name')->get();

        return [
            'room_code' => $match->room_code,
            'mode' => $match->mode,
            'status' => $match->status,
            'max_players' => $match->max_players,
            'is_team_match' => $match->is_team_match,
            'turn_number' => $match->turn_number,
            'current_turn_user_id' => $match->current_turn_user_id,
            'host_user_id' => $players->first()?->user_id,
            'players' => $players->map(fn (MatchPlayer $player) => [
                'user_id' => $player->user_id,
                'name' => $player->user?->name,
                'team_group' => $player->team_group,
                'hp' => $player->hp,
                'shield' => $player->shield,
                'is_winner' => $player->is_winner,
            ])->values()->all(),
            'created_at' => $match->created_at,
        ];
    }

    private function fail(string $message, int $status): JsonResponse
    {
        return response()->json(['message' => $message], $status);
    }
}
