<?php

namespace App\Services;

use App\Models\GameMatch;
use App\Models\MatchPlayer;
use App\Models\Question;
use Illuminate\Support\Facades\DB;

class BattleEngine
{
    /**
     * Dipanggil saat room penuh: kocok deck tiap pemain, bagikan 3 kartu, lalu mulai giliran pertama.
     */
    public static function start(GameMatch $match): void
    {
        $players = $match->players()->get();

        foreach ($players as $player) {
            $deck = DB::table('deck_cards')
                ->where('deck_id', $player->deck_id)
                ->pluck('user_inventory_id')
                ->map(fn ($id) => (int) $id)
                ->shuffle()
                ->values()
                ->all();

            $player->fill([
                'hp' => config('game.hp'),
                'shield' => 0,
                'ram' => 0,
                'turns_taken' => 0,
                'hand' => [],
                'draw_pile' => $deck,
                'discard_pile' => [],
                'is_eliminated' => false,
                'is_winner' => false,
                'placement' => null,
                'pending_question_id' => null,
                'pending_inventory_id' => null,
                'pending_target_user_id' => null,
            ]);

            self::drawUpToHandSize($player);
            $player->save();
        }

        $match->update([
            'status' => GameMatch::STATUS_ONGOING,
            'turn_number' => 0,
            'battle_log' => [],
        ]);

        self::log($match, ['event' => 'match_started']);

        self::beginTurn($match, self::seatOrder($match, $players)->first());
    }

    /**
     * Awal giliran: RAM diisi ulang, tangan diisi sampai 3, batas waktu giliran dipasang.
     */
    public static function beginTurn(GameMatch $match, MatchPlayer $player): void
    {
        $player->turns_taken++;

        $ram = config('game.ram.start') + ($player->turns_taken - 1) * config('game.ram.per_turn');
        $player->ram = min($ram, config('game.ram.max'));

        self::drawUpToHandSize($player);
        $player->save();

        $match->update([
            'current_turn_user_id' => $player->user_id,
            'turn_number' => $match->turn_number + 1,
            'turn_deadline' => now()->addSeconds(config('game.turn_seconds')),
        ]);

        self::log($match, [
            'event' => 'turn_started',
            'user_id' => $player->user_id,
            'ram' => $player->ram,
        ]);
    }

    /**
     * Ambil kartu dari draw pile sampai tangan berisi 3.
     * Kalau draw pile habis, discard pile dikocok menjadi draw pile baru.
     */
    public static function drawUpToHandSize(MatchPlayer $player): void
    {
        $hand = $player->hand ?? [];
        $draw = $player->draw_pile ?? [];
        $discard = $player->discard_pile ?? [];

        while (count($hand) < config('game.hand_size')) {
            if (empty($draw)) {
                if (empty($discard)) {
                    break;
                }

                $draw = collect($discard)->shuffle()->values()->all();
                $discard = [];
            }

            $hand[] = array_shift($draw);
        }

        $player->hand = $hand;
        $player->draw_pile = $draw;
        $player->discard_pile = $discard;
    }

    /**
     * Pemain memilih kartu (dan target). Server memilih soal trivia acak dan menyimpannya sebagai soal aktif.
     * Kunci jawaban tidak ikut dikirim, kecuali $withHint (akun admin pemain dengan hak akses answer_hint).
     */
    public static function playCard(GameMatch $match, int $userId, int $inventoryId, ?int $targetUserId, bool $withHint = false): array
    {
        $players = $match->players()->get();
        $actor = self::actorForTurn($match, $players, $userId);

        if ($actor->pending_question_id) {
            abort(409, 'Jawab dulu soal dari kartu yang sedang dimainkan.');
        }

        if (! in_array($inventoryId, $actor->hand ?? [], true)) {
            abort(422, 'Kartu itu tidak ada di tanganmu.');
        }

        $card = self::cardsInfo([$inventoryId])[0];

        if ($actor->ram < $card['cost']) {
            abort(422, "RAM tidak cukup. Kartu ini butuh {$card['cost']} RAM.");
        }

        $target = self::resolveTarget($match, $players, $actor, $card['effect_type'], $targetUserId);

        $question = self::pickQuestion($match);

        if (! $question) {
            abort(503, 'Bank soal masih kosong.');
        }

        // Urutan pilihan diacak setiap kali soal keluar, jadi posisi jawaban benar selalu berpindah
        $order = collect(['A', 'B', 'C', 'D'])->shuffle()->implode('');

        $actor->update([
            'pending_question_id' => $question->id,
            'pending_inventory_id' => $inventoryId,
            'pending_target_user_id' => $target->user_id,
            'pending_option_order' => $order,
        ]);

        self::log($match, [
            'event' => 'card_played',
            'user_id' => $userId,
            'card' => $card['name'],
            'target_user_id' => $target->user_id,
            'question_id' => $question->id,
        ]);

        return [
            'card' => $card,
            'target_user_id' => $target->user_id,
            'question' => $question->toQuizArrayFor($order, $withHint),
        ];
    }

    /**
     * Pemain menjawab soal. Server mengecek jawaban, menghitung nilai efek, lalu menerapkannya.
     * Jawaban null (waktu habis) dianggap salah.
     */
    public static function answer(GameMatch $match, int $userId, ?string $answer): array
    {
        $players = $match->players()->get();
        $actor = self::actorForTurn($match, $players, $userId);

        if (! $actor->pending_question_id) {
            abort(409, 'Belum ada kartu yang dimainkan.');
        }

        $question = Question::query()->find($actor->pending_question_id);
        $card = self::cardsInfo([$actor->pending_inventory_id])[0];
        $target = $players->firstWhere('user_id', $actor->pending_target_user_id);

        // Jawaban pemain memakai huruf yang tampil di layar; diubah dulu ke huruf aslinya
        $order = $actor->pending_option_order ?? 'ABCD';
        $correctAnswer = $question?->displayedCorrectAnswer($order);
        $isCorrect = $answer !== null
            && $question !== null
            && Question::originalLetter($answer, $order) === $question->correct_answer;

        $value = $isCorrect
            ? (int) round($card['attack'] * config('game.trivia.correct_multiplier'))
            : $card['attack'];

        self::applyEffect($card['effect_type'], $value, $target);

        // Kartu pindah dari tangan ke discard pile, RAM terpakai
        $hand = $actor->hand ?? [];
        $index = array_search($card['inventory_id'], $hand, true);

        if ($index !== false) {
            array_splice($hand, $index, 1);
        }

        $discard = $actor->discard_pile ?? [];
        $discard[] = $card['inventory_id'];

        $actor->hand = $hand;
        $actor->discard_pile = $discard;
        $actor->ram = max(0, $actor->ram - $card['cost']);
        $actor->pending_question_id = null;
        $actor->pending_inventory_id = null;
        $actor->pending_target_user_id = null;
        $actor->pending_option_order = null;
        $actor->save();

        if ($target->isNot($actor)) {
            $target->save();
        }

        $result = [
            'correct' => $isCorrect,
            'correct_answer' => $correctAnswer,
            'card' => $card['name'],
            'effect_type' => $card['effect_type'],
            'value' => $value,
            'target_user_id' => $target->user_id,
            'target_hp' => $target->hp,
            'target_shield' => $target->shield,
        ];

        self::log($match, ['event' => 'card_resolved', 'user_id' => $userId, 'inventory_id' => $card['inventory_id']] + $result);

        $result['target_eliminated'] = false;

        if ($target->hp === 0 && ! $target->is_eliminated) {
            self::eliminate($match, $players, $target);
            $result['target_eliminated'] = true;
        }

        $result['match_finished'] = $match->status === GameMatch::STATUS_FINISHED;

        return $result;
    }

    /**
     * Pemain mengakhiri gilirannya. Sisa RAM hangus, giliran pindah ke pemain berikutnya yang masih hidup.
     */
    public static function endTurn(GameMatch $match, int $userId): void
    {
        $players = $match->players()->get();
        $actor = self::actorForTurn($match, $players, $userId);

        if ($actor->pending_question_id) {
            abort(409, 'Jawab dulu soal dari kartu yang sedang dimainkan.');
        }

        self::log($match, ['event' => 'turn_ended', 'user_id' => $userId]);

        self::advanceTurn($match, $players);
    }

    /**
     * Pemain menyerah: langsung tereliminasi. Kalau sedang gilirannya, giliran pindah.
     */
    public static function surrender(GameMatch $match, int $userId): void
    {
        if ($match->status !== GameMatch::STATUS_ONGOING) {
            abort(409, 'Match sedang tidak berlangsung.');
        }

        $players = $match->players()->get();
        $player = $players->firstWhere('user_id', $userId);

        if (! $player || $player->is_eliminated) {
            abort(409, 'Kamu sudah tidak bermain di match ini.');
        }

        $wasTheirTurn = $match->current_turn_user_id === $userId;

        self::log($match, ['event' => 'surrender', 'user_id' => $userId]);
        self::eliminate($match, $players, $player);

        if ($wasTheirTurn && $match->status === GameMatch::STATUS_ONGOING) {
            self::advanceTurn($match, $players);
        }
    }

    /**
     * Kalau batas waktu giliran sudah lewat: soal yang belum dijawab dibatalkan (kartu tetap di tangan)
     * dan giliran dilewati. Mengembalikan true kalau ada giliran yang dilewati.
     */
    public static function checkTimeout(GameMatch $match): bool
    {
        if ($match->status !== GameMatch::STATUS_ONGOING
            || ! $match->turn_deadline
            || $match->turn_deadline->isFuture()) {
            return false;
        }

        $players = $match->players()->get();
        $current = $players->firstWhere('user_id', $match->current_turn_user_id);

        if ($current) {
            $current->pending_question_id = null;
            $current->pending_inventory_id = null;
            $current->pending_target_user_id = null;
            $current->save();
        }

        self::log($match, ['event' => 'turn_timeout', 'user_id' => $match->current_turn_user_id]);
        self::advanceTurn($match, $players);

        return true;
    }

    /**
     * Giliran pindah ke pemain berikutnya (urut kursi) yang belum tereliminasi.
     */
    private static function advanceTurn(GameMatch $match, $players): void
    {
        $ordered = self::seatOrder($match, $players);
        $count = $ordered->count();
        $currentIndex = $ordered->search(fn (MatchPlayer $p) => $p->user_id === $match->current_turn_user_id);
        $currentIndex = $currentIndex === false ? -1 : $currentIndex;

        for ($step = 1; $step <= $count; $step++) {
            $next = $ordered[($currentIndex + $step) % $count];

            if (! $next->is_eliminated) {
                self::beginTurn($match, $next);

                return;
            }
        }
    }

    /**
     * Urutan giliran pemain. Match tim: anggota tim A dan B diselang-seling (A1, B1, A2, B2),
     * supaya giliran selalu bergantian antar tim walaupun urutan masuk room acak.
     */
    public static function seatOrder(GameMatch $match, $players)
    {
        $players = $players->sortBy('id')->values();

        if (! $match->is_team_match) {
            return $players;
        }

        $teamA = $players->where('team_group', 'A')->values();
        $teamB = $players->where('team_group', 'B')->values();
        $order = collect();

        for ($i = 0; $i < max($teamA->count(), $teamB->count()); $i++) {
            if (isset($teamA[$i])) {
                $order->push($teamA[$i]);
            }

            if (isset($teamB[$i])) {
                $order->push($teamB[$i]);
            }
        }

        return $order;
    }

    /**
     * Pemain tereliminasi. Di FFA, peringkatnya = jumlah pemain yang masih hidup saat ia kalah
     * (yang kalah pertama dari 4 pemain = peringkat 4). Lalu cek apakah match sudah selesai.
     */
    private static function eliminate(GameMatch $match, $players, MatchPlayer $player): void
    {
        $aliveBefore = $players->where('is_eliminated', false)->count();

        $player->is_eliminated = true;
        $player->placement = $match->is_team_match ? null : $aliveBefore;
        $player->pending_question_id = null;
        $player->pending_inventory_id = null;
        $player->pending_target_user_id = null;
        $player->save();

        self::log($match, ['event' => 'player_eliminated', 'user_id' => $player->user_id]);

        self::checkWinner($match, $players);
    }

    /**
     * FFA/1v1: selesai kalau tinggal satu pemain hidup.
     * Tim: selesai kalau tinggal satu tim yang masih punya anggota hidup (seluruh anggota tim itu menang).
     */
    private static function checkWinner(GameMatch $match, $players): void
    {
        $alive = $players->where('is_eliminated', false);

        if ($match->is_team_match) {
            $teamsAlive = $alive->pluck('team_group')->unique();

            if ($teamsAlive->count() <= 1) {
                $winningTeam = $teamsAlive->first();
                self::finish($match, $players, $players->where('team_group', $winningTeam));
            }

            return;
        }

        if ($alive->count() <= 1) {
            self::finish($match, $players, $alive);
        }
    }

    /**
     * Mengakhiri match: menandai pemenang, mengisi peringkat, dan membagikan hadiah gold.
     */
    private static function finish(GameMatch $match, $players, $winners): void
    {
        $winnerIds = $winners->pluck('user_id')->all();
        $rewards = [];

        // Mode latihan vs bot memberi hadiah lebih kecil supaya tidak dipakai untuk farming gold
        $isBotMatch = $match->mode === 'bot';
        $winReward = config($isBotMatch ? 'game.reward.bot_win' : 'game.reward.win');
        $loseReward = config($isBotMatch ? 'game.reward.bot_lose' : 'game.reward.lose');

        foreach ($players as $player) {
            $isWinner = in_array($player->user_id, $winnerIds, true);

            $player->is_winner = $isWinner;

            if ($isWinner) {
                $player->placement = 1;
            } elseif ($match->is_team_match) {
                $player->placement = 2;
            } elseif ($player->placement === null) {
                $player->placement = $players->count();
            }

            $player->save();

            // Bot tidak menerima gold
            if (Bot::isBot($player->user_id)) {
                continue;
            }

            $reward = $isWinner ? $winReward : $loseReward;
            DB::table('users')->where('id', $player->user_id)->increment('gold', $reward);
            $rewards[$player->user_id] = $reward;
        }

        $match->update([
            'status' => GameMatch::STATUS_FINISHED,
            'current_turn_user_id' => null,
            'turn_deadline' => null,
        ]);

        self::log($match, [
            'event' => 'match_finished',
            'winner_user_ids' => $winnerIds,
            'rewards' => $rewards,
        ]);
    }

    /**
     * Soal acak yang belum pernah keluar di match ini.
     * Kalau semua soal sudah keluar, baru boleh mengulang.
     */
    private static function pickQuestion(GameMatch $match): ?Question
    {
        $usedIds = collect($match->battle_log ?? [])
            ->where('event', 'card_played')
            ->pluck('question_id')
            ->filter()
            ->all();

        return Question::query()->whereNotIn('id', $usedIds)->inRandomOrder()->first()
            ?? Question::query()->inRandomOrder()->first();
    }

    /**
     * Memastikan match sedang berjalan dan sekarang giliran pemain ini.
     */
    private static function actorForTurn(GameMatch $match, $players, int $userId): MatchPlayer
    {
        if ($match->status !== GameMatch::STATUS_ONGOING) {
            abort(409, 'Match sedang tidak berlangsung.');
        }

        $actor = $players->firstWhere('user_id', $userId);

        if (! $actor) {
            abort(403, 'Kamu tidak berada di match ini.');
        }

        if ($match->current_turn_user_id !== $userId) {
            abort(409, 'Bukan giliranmu.');
        }

        return $actor;
    }

    /**
     * Menentukan target kartu.
     * - damage: lawan yang masih hidup (di match tim: anggota tim lawan). Wajib dipilih kalau lawan lebih dari satu.
     * - heal/shield: diri sendiri, atau teman satu tim di match tim.
     */
    private static function resolveTarget(GameMatch $match, $players, MatchPlayer $actor, string $effect, ?int $targetUserId): MatchPlayer
    {
        $alive = $players->where('is_eliminated', false);

        if ($effect === 'damage') {
            $candidates = $alive->filter(fn (MatchPlayer $p) => $p->user_id !== $actor->user_id
                && (! $match->is_team_match || $p->team_group !== $actor->team_group));

            if ($targetUserId === null) {
                if ($candidates->count() === 1) {
                    return $candidates->first();
                }

                abort(422, 'Pilih lawan yang mau diserang.');
            }
        } else {
            if ($targetUserId === null) {
                return $actor;
            }

            $candidates = $alive->filter(fn (MatchPlayer $p) => $p->user_id === $actor->user_id
                || ($match->is_team_match && $p->team_group === $actor->team_group));
        }

        $target = $candidates->firstWhere('user_id', $targetUserId);

        if (! $target) {
            abort(422, 'Target tidak valid untuk kartu ini.');
        }

        return $target;
    }

    /**
     * damage: dikurangi shield dulu, sisanya ke HP.
     * heal: menambah HP, tidak melebihi HP maksimal.
     * shield: menambah shield, tidak melebihi batas shield.
     */
    private static function applyEffect(string $effect, int $value, MatchPlayer $target): void
    {
        switch ($effect) {
            case 'damage':
                $absorbed = min($target->shield, $value);
                $target->shield -= $absorbed;
                $target->hp = max(0, $target->hp - ($value - $absorbed));
                break;

            case 'heal':
                $target->hp = min(config('game.hp'), $target->hp + $value);
                break;

            case 'shield':
                $target->shield = min(config('game.shield_max'), $target->shield + $value);
                break;
        }
    }

    /**
     * Data kartu (nama, biaya, efek, attack setelah level) untuk daftar user_inventory_id, urutan tetap.
     */
    public static function cardsInfo(array $inventoryIds): array
    {
        if (empty($inventoryIds)) {
            return [];
        }

        $rows = DB::table('user_inventories')
            ->join('cards', 'cards.id', '=', 'user_inventories.card_id')
            ->whereIn('user_inventories.id', $inventoryIds)
            ->select(
                'user_inventories.id',
                'user_inventories.level',
                'cards.name',
                'cards.rarity',
                'cards.cost',
                'cards.attack',
                'cards.effect_type',
                'cards.description'
            )
            ->get()
            ->keyBy('id');

        return collect($inventoryIds)
            ->filter(fn ($id) => $rows->has($id))
            ->map(function ($id) use ($rows) {
                $row = $rows[$id];

                return [
                    'inventory_id' => (int) $id,
                    'name' => $row->name,
                    'rarity' => (int) $row->rarity,
                    'cost' => (int) $row->cost,
                    'effect_type' => $row->effect_type,
                    'level' => (int) $row->level,
                    'attack' => CardStats::attack((int) $row->attack, (int) $row->level),
                    'description' => $row->description,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Menambah satu catatan ke battle_log match.
     */
    public static function log(GameMatch $match, array $entry): void
    {
        $log = $match->battle_log ?? [];
        $log[] = $entry + ['turn' => $match->turn_number, 'at' => now()->format('Y-m-d\TH:i:s.vP')];

        $match->battle_log = $log;
        $match->save();
    }
}
