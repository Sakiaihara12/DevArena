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

        self::beginTurn($match, $players->first());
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
     * Kunci jawaban tidak ikut dikirim.
     */
    public static function playCard(GameMatch $match, int $userId, int $inventoryId, ?int $targetUserId): array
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

        $question = Question::query()->inRandomOrder()->first();

        if (! $question) {
            abort(503, 'Bank soal masih kosong.');
        }

        $actor->update([
            'pending_question_id' => $question->id,
            'pending_inventory_id' => $inventoryId,
            'pending_target_user_id' => $target->user_id,
        ]);

        self::log($match, [
            'event' => 'card_played',
            'user_id' => $userId,
            'card' => $card['name'],
            'target_user_id' => $target->user_id,
        ]);

        return [
            'card' => $card,
            'target_user_id' => $target->user_id,
            'question' => $question->toQuizArray(),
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

        $correctAnswer = $question?->correct_answer;
        $isCorrect = $answer !== null && $correctAnswer !== null && strtoupper($answer) === $correctAnswer;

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

        self::log($match, ['event' => 'card_resolved', 'user_id' => $userId] + $result);

        return $result;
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
        $log[] = $entry + ['turn' => $match->turn_number, 'at' => now()->toIso8601String()];

        $match->battle_log = $log;
        $match->save();
    }
}
