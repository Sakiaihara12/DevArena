<?php

namespace App\Http\Controllers;

use App\Models\GameMatch;
use App\Models\MatchPlayer;
use App\Models\Question;
use App\Services\BattleEngine;
use App\Services\Bot;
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
            return $this->fail('Kamu belum punya deck aktif berisi 15 kartu.', 422);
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
     * Mode latihan: match 1 lawan 1 melawan AI Bot. Langsung mulai, pemain jalan duluan.
     */
    public function storeBot(Request $request): JsonResponse
    {
        $userId = $request->user()->id;

        if ($active = $this->activeMatchFor($userId)) {
            return $this->fail("Kamu masih berada di room {$active->room_code}.", 409);
        }

        $deckId = $this->activeDeckId($userId);

        if (! $deckId) {
            return $this->fail('Kamu belum punya deck aktif berisi 15 kartu.', 422);
        }

        $match = DB::transaction(function () use ($userId, $deckId) {
            $bot = Bot::user();

            $match = GameMatch::query()->create([
                'room_code' => $this->generateRoomCode(),
                'mode' => 'bot',
                'max_players' => 2,
                'is_team_match' => false,
                'status' => GameMatch::STATUS_WAITING,
                'turn_number' => 0,
            ]);

            $match->players()->create(['user_id' => $userId, 'deck_id' => $deckId]);
            $match->players()->create(['user_id' => $bot->id, 'deck_id' => Bot::deckId($bot)]);

            BattleEngine::start($match);

            return $match;
        });

        return response()->json(['data' => $this->present($match->fresh(), $userId)], 201);
    }

    /**
     * Detail room: status, giliran, dan daftar pemain (dipakai frontend untuk polling).
     */
    public function show(Request $request, string $roomCode): JsonResponse
    {
        $match = GameMatch::query()->where('room_code', Str::upper($roomCode))->first();

        if (! $match) {
            return $this->fail('Room tidak ditemukan.', 404);
        }

        // Polling dari frontend sekaligus melewati giliran yang batas waktunya sudah habis
        if ($match->status === GameMatch::STATUS_ONGOING && $match->turn_deadline?->isPast()) {
            $this->resolveTimeout($roomCode);
            $match->refresh();
        }

        // Mode bot: tiap polling, bot jalan satu langkah (kalau sudah lewat jeda berpikirnya)
        if ($match->mode === 'bot' && $match->status === GameMatch::STATUS_ONGOING) {
            DB::transaction(fn () => Bot::step($this->lockedMatch($roomCode)));
            $match->refresh();
        }

        return response()->json(['data' => $this->present($match, $request->user()->id)]);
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
            return $this->fail('Kamu belum punya deck aktif berisi 15 kartu.', 422);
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
    /**
     * Riwayat match yang sudah selesai, terbaru dulu, 20 per halaman (?page=2 untuk berikutnya).
     * Filter opsional ?kind=bot|pvp|ffa|team. Setiap match berisi statistik pemain:
     * trivia benar/total, total damage, kartu dimainkan, dan HP tersisa.
     */
    public function history(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $kind = $request->query('kind');

        $matches = GameMatch::query()
            ->where('status', GameMatch::STATUS_FINISHED)
            ->whereHas('players', fn ($query) => $query->where('user_id', $userId))
            ->when($kind === 'bot', fn ($query) => $query->where('mode', 'bot'))
            ->when($kind === 'pvp', fn ($query) => $query->where('mode', 'pvp')->where('max_players', 2))
            ->when($kind === 'ffa', fn ($query) => $query->where('max_players', '>', 2)->where('is_team_match', false))
            ->when($kind === 'team', fn ($query) => $query->where('is_team_match', true))
            ->orderByDesc('updated_at')
            ->paginate(20);

        $matches->getCollection()->transform(function (GameMatch $match) use ($userId) {
            $data = $this->present($match);
            unset($data['log'], $data['last_action'], $data['turn_order']);

            $players = collect($data['players']);
            $me = $players->firstWhere('user_id', $userId);
            $log = collect($match->battle_log ?? []);

            // Hadiah diambil dari catatan "match_finished" di battle_log
            $finished = $log->firstWhere('event', 'match_finished');

            // Lawan: semua pemain lain (di match tim: hanya anggota tim lawan)
            $opponents = $players->filter(fn (array $player) => $player['user_id'] !== $userId
                && (! $match->is_team_match || $player['team_group'] !== ($me['team_group'] ?? null)));

            // Statistik dari kartu yang dimainkan pemain ini
            $myCards = $log->where('event', 'card_resolved')->where('user_id', $userId);

            $data['kind'] = $this->matchKind($match);
            $data['is_winner'] = (bool) ($me['is_winner'] ?? false);
            $data['placement'] = $me['placement'] ?? null;
            $data['reward'] = (int) ($finished['rewards'][$userId] ?? 0);
            $data['opponents'] = $opponents->pluck('name')->values()->all();
            $data['turns'] = $match->turn_number;
            $data['finished_at'] = $match->updated_at;
            $data['stats'] = [
                'trivia_correct' => $myCards->filter(fn (array $entry) => ! empty($entry['correct']))->count(),
                'trivia_total' => $myCards->count(),
                'cards_played' => $myCards->count(),
                'damage' => (int) $myCards->where('effect_type', 'damage')->sum('value'),
                'hp_left' => (int) ($me['hp'] ?? 0),
            ];

            return $data;
        });

        return response()->json($matches);
    }

    /** bot = lawan AI, pvp = 1v1, ffa = 3–4 pemain bebas, team = 2v2 */
    private function matchKind(GameMatch $match): string
    {
        if ($match->mode === 'bot') {
            return 'bot';
        }

        if ($match->is_team_match) {
            return 'team';
        }

        return $match->max_players > 2 ? 'ffa' : 'pvp';
    }

    public function play(Request $request, string $roomCode): JsonResponse
    {
        $validated = $request->validate([
            'inventory_id' => ['required', 'integer'],
            'target_user_id' => ['nullable', 'integer'],
        ]);

        $userId = $request->user()->id;
        $this->resolveTimeout($roomCode);

        return DB::transaction(function () use ($request, $roomCode, $userId, $validated) {
            $match = $this->lockedMatch($roomCode);

            $result = BattleEngine::playCard(
                $match,
                $userId,
                (int) $validated['inventory_id'],
                isset($validated['target_user_id']) ? (int) $validated['target_user_id'] : null,
                $request->user()->hasPrivilege('answer_hint')
            );

            return response()->json([
                'result' => $result,
                'data' => $this->present($match->fresh(), $userId),
            ]);
        });
    }

    /**
     * Battle: menjawab soal dari kartu yang sedang dimainkan. answer null = waktu habis (dianggap salah).
     */
    public function answer(Request $request, string $roomCode): JsonResponse
    {
        $validated = $request->validate([
            'answer' => ['nullable', 'in:A,B,C,D,a,b,c,d'],
        ]);

        $userId = $request->user()->id;
        $this->resolveTimeout($roomCode);

        return DB::transaction(function () use ($roomCode, $userId, $validated) {
            $match = $this->lockedMatch($roomCode);

            $result = BattleEngine::answer($match, $userId, $validated['answer'] ?? null);

            return response()->json([
                'result' => $result,
                'data' => $this->present($match->fresh(), $userId),
            ]);
        });
    }

    /**
     * Battle: mengakhiri giliran.
     */
    public function endTurn(Request $request, string $roomCode): JsonResponse
    {
        $userId = $request->user()->id;
        $this->resolveTimeout($roomCode);

        return DB::transaction(function () use ($roomCode, $userId) {
            $match = $this->lockedMatch($roomCode);
            BattleEngine::endTurn($match, $userId);

            return response()->json(['data' => $this->present($match->fresh(), $userId)]);
        });
    }

    /**
     * Battle: menyerah (langsung tereliminasi).
     */
    public function surrender(Request $request, string $roomCode): JsonResponse
    {
        $userId = $request->user()->id;

        return DB::transaction(function () use ($roomCode, $userId) {
            $match = $this->lockedMatch($roomCode);
            BattleEngine::surrender($match, $userId);

            return response()->json(['data' => $this->present($match->fresh(), $userId)]);
        });
    }

    /**
     * Melewati giliran yang batas waktunya sudah habis. Dijalankan di transaksi tersendiri,
     * supaya tetap tersimpan walaupun aksi berikutnya ditolak.
     */
    private function resolveTimeout(string $roomCode): void
    {
        DB::transaction(fn () => BattleEngine::checkTimeout($this->lockedMatch($roomCode)));
    }

    /**
     * Room dikunci selama satu aksi battle supaya dua request tidak saling menimpa.
     */
    private function lockedMatch(string $roomCode): GameMatch
    {
        $match = GameMatch::query()
            ->where('room_code', Str::upper($roomCode))
            ->lockForUpdate()
            ->first();

        if (! $match) {
            abort(404, 'Room tidak ditemukan.');
        }

        return $match;
    }

    private function startMatch(GameMatch $match): void
    {
        BattleEngine::start($match);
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
     * Deck aktif milik pemain yang berisi tepat 15 kartu.
     */
    private function activeDeckId(int $userId): ?int
    {
        $deckId = DB::table('decks')
            ->where('user_id', $userId)
            ->where('is_active', true)
            ->whereRaw(
                '(select count(*) from deck_cards where deck_cards.deck_id = decks.id) = ?',
                [config('game.deck_size')]
            )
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

    /**
     * Data room untuk frontend. Kalau $viewerId adalah pemain di room ini,
     * ditambah bagian "me" berisi kartu di tangannya (kartu pemain lain tidak pernah dikirim).
     */
    private function present(GameMatch $match, ?int $viewerId = null): array
    {
        $players = $match->players()->with('user:id,name,role,avatar_path')->get();

        $data = [
            'room_code' => $match->room_code,
            'mode' => $match->mode,
            'status' => $match->status,
            'max_players' => $match->max_players,
            'is_team_match' => $match->is_team_match,
            'turn_number' => $match->turn_number,
            'current_turn_user_id' => $match->current_turn_user_id,
            'turn_deadline' => $match->turn_deadline?->toIso8601String(),
            'host_user_id' => $players->first()?->user_id,
            'players' => $players->map(fn (MatchPlayer $player) => [
                'user_id' => $player->user_id,
                'name' => $player->user?->name,
                'avatar_url' => $player->user?->avatar_url,
                'team_group' => $player->team_group,
                'hp' => $player->hp,
                'shield' => $player->shield,
                'ram' => $player->ram,
                'hand_count' => count($player->hand ?? []),
                'draw_count' => count($player->draw_pile ?? []),
                'discard_count' => count($player->discard_pile ?? []),
                'is_eliminated' => $player->is_eliminated,
                'placement' => $player->placement,
                'is_winner' => $player->is_winner,
            ])->values()->all(),
            // Urutan giliran pemain yang masih hidup, dimulai dari pemain yang sedang jalan
            'turn_order' => $this->turnOrder($match, $players),
            // Aksi terakhir (untuk kartu di tengah arena) dan 10 aksi terbaru (untuk panel Log battle)
            'last_action' => $this->lastAction($match, $players),
            'log' => $this->recentLog($match, $players),
            'created_at' => $match->created_at,
        ];

        $me = $viewerId ? $players->firstWhere('user_id', $viewerId) : null;

        if ($me && $match->status !== GameMatch::STATUS_WAITING) {
            $data['me'] = [
                'user_id' => $me->user_id,
                'ram' => $me->ram,
                'hand' => BattleEngine::cardsInfo($me->hand ?? []),
                // Soal yang belum dijawab (supaya modal trivia muncul lagi kalau halaman di-refresh)
                'pending' => $me->pending_question_id ? [
                    'inventory_id' => $me->pending_inventory_id,
                    'target_user_id' => $me->pending_target_user_id,
                    'question' => Question::query()->find($me->pending_question_id)?->toQuizArrayFor(
                        $me->pending_option_order ?? 'ABCD',
                        (bool) $me->user?->hasPrivilege('answer_hint')
                    ),
                ] : null,
            ];
        }

        return $data;
    }

    /** Kejadian battle_log yang boleh ditampilkan ke pemain, beserta nama tipenya di respons. */
    private const VISIBLE_LOG_EVENTS = [
        'card_resolved' => 'card',
        'surrender' => 'surrender',
        'turn_timeout' => 'timeout',
        'player_eliminated' => 'eliminated',
    ];

    private function turnOrder(GameMatch $match, Collection $players): array
    {
        $alive = BattleEngine::seatOrder($match, $players)->where('is_eliminated', false)->pluck('user_id')->values();
        $start = $alive->search($match->current_turn_user_id);

        if ($start === false) {
            return $alive->all();
        }

        return $alive->slice($start)->merge($alive->take($start))->values()->all();
    }

    private function lastAction(GameMatch $match, Collection $players): ?array
    {
        $entry = collect($match->battle_log ?? [])->where('event', 'card_resolved')->last();

        if (! $entry) {
            return null;
        }

        $card = isset($entry['inventory_id'])
            ? (BattleEngine::cardsInfo([$entry['inventory_id']])[0] ?? null)
            : null;

        return $this->logEntry($entry, $this->playerNames($players)) + ['card_info' => $card];
    }

    /** Aksi terbaru lebih dulu. Tidak pernah berisi soal atau kunci jawaban. */
    private function recentLog(GameMatch $match, Collection $players, int $limit = 10): array
    {
        $names = $this->playerNames($players);

        return collect($match->battle_log ?? [])
            ->filter(fn (array $entry) => isset(self::VISIBLE_LOG_EVENTS[$entry['event'] ?? '']))
            ->reverse()
            ->take($limit)
            ->map(fn (array $entry) => $this->logEntry($entry, $names))
            ->values()
            ->all();
    }

    private function logEntry(array $entry, Collection $names): array
    {
        $userId = $entry['user_id'] ?? null;

        $data = [
            'type' => self::VISIBLE_LOG_EVENTS[$entry['event']],
            'turn' => $entry['turn'] ?? null,
            'user_id' => $userId,
            'name' => $names->get($userId),
        ];

        if ($entry['event'] === 'card_resolved') {
            $targetId = $entry['target_user_id'] ?? null;

            $data += [
                'card' => $entry['card'] ?? null,
                'effect_type' => $entry['effect_type'] ?? null,
                'value' => $entry['value'] ?? null,
                'correct' => (bool) ($entry['correct'] ?? false),
                'target_user_id' => $targetId,
                'target_name' => $names->get($targetId),
            ];
        }

        return $data;
    }

    private function playerNames(Collection $players): Collection
    {
        return $players->mapWithKeys(fn (MatchPlayer $player) => [$player->user_id => $player->user?->name]);
    }

    private function fail(string $message, int $status): JsonResponse
    {
        return response()->json(['message' => $message], $status);
    }
}
