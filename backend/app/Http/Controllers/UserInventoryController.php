<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\CardStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UserInventoryController extends Controller
{
    /**
     * Koleksi kartu pemain, lengkap dengan data kartu, attack setelah level, dan biaya upgrade berikutnya.
     */
    public function index(Request $request): JsonResponse
    {
        $inventories = $this->inventoryQuery()
            ->where('user_inventories.user_id', $request->user()->id)
            ->orderBy('user_inventories.id')
            ->paginate(50);

        $freeUpgrade = $request->user()->hasPrivilege('free_upgrade');
        $inventories->getCollection()->transform(fn ($row) => $this->present($row, $freeUpgrade));

        return response()->json($inventories);
    }

    /**
     * Admin memberi kartu ke pemain.
     */
    public function store(Request $request): JsonResponse
    {
        $userId = $request->input('user_id');
        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'card_id' => [
                'required',
                'integer',
                'exists:cards,id',
                Rule::unique('user_inventories', 'card_id')->where('user_id', $userId),
            ],
            'level' => ['sometimes', 'integer', 'between:1,2147483647'],
            'duplicates' => ['sometimes', 'integer', 'between:0,2147483647'],
        ]);

        $now = now();
        $id = DB::table('user_inventories')->insertGetId([
            'user_id' => $validated['user_id'],
            'card_id' => $validated['card_id'],
            'level' => $validated['level'] ?? 1,
            'duplicates' => $validated['duplicates'] ?? 0,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json([
            'data' => DB::table('user_inventories')->where('id', $id)->first(),
        ], 201);
    }

    /**
     * Menaikkan level kartu memakai gold atau kartu duplikat.
     */
    public function upgrade(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'method' => ['required', Rule::in(['gold', 'duplicate'])],
        ]);

        $userId = $request->user()->id;
        // Akun admin dengan hak akses free_upgrade: tanpa gold dan tanpa duplikat
        $freeUpgrade = $request->user()->hasPrivilege('free_upgrade');

        $gold = DB::transaction(function () use ($validated, $userId, $id, $freeUpgrade) {
            $inventory = DB::table('user_inventories')
                ->where('id', $id)
                ->where('user_id', $userId)
                ->lockForUpdate()
                ->first();

            if (! $inventory) {
                abort(404, 'Kartu tidak ditemukan di inventory kamu.');
            }

            if ($inventory->level >= config('game.upgrade.max_level')) {
                abort(422, 'Kartu ini sudah mencapai level maksimal.');
            }

            $player = User::query()->whereKey($userId)->lockForUpdate()->firstOrFail();
            $changes = ['level' => $inventory->level + 1, 'updated_at' => now()];

            if ($freeUpgrade) {
                // Level naik tanpa memotong gold atau duplikat
            } elseif ($validated['method'] === 'gold') {
                $cost = CardStats::upgradeGoldCost($inventory->level);

                if ($player->gold < $cost) {
                    abort(422, "Gold tidak cukup. Butuh {$cost} gold.");
                }

                $player->forceFill(['gold' => $player->gold - $cost])->save();
            } else {
                $needed = config('game.upgrade.duplicates_needed');

                if ($inventory->duplicates < $needed) {
                    abort(422, "Kartu duplikat tidak cukup. Butuh {$needed} duplikat.");
                }

                $changes['duplicates'] = $inventory->duplicates - $needed;
            }

            DB::table('user_inventories')->where('id', $id)->update($changes);

            return $player->gold;
        });

        $row = $this->inventoryQuery()->where('user_inventories.id', $id)->first();

        return response()->json([
            'data' => $this->present($row, $freeUpgrade),
            'gold' => $gold,
        ]);
    }

    private function inventoryQuery()
    {
        return DB::table('user_inventories')
            ->join('cards', 'cards.id', '=', 'user_inventories.card_id')
            ->select(
                'user_inventories.*',
                'cards.name',
                'cards.rarity',
                'cards.cost',
                'cards.attack as base_attack',
                'cards.effect_type',
                'cards.description'
            );
    }

    private function present(object $row, bool $freeUpgrade = false): array
    {
        $level = (int) $row->level;
        $baseAttack = (int) $row->base_attack;
        $isMax = $level >= config('game.upgrade.max_level');

        return [
            'id' => $row->id,
            'card_id' => $row->card_id,
            'name' => $row->name,
            'rarity' => (int) $row->rarity,
            'cost' => (int) $row->cost,
            'effect_type' => $row->effect_type,
            'description' => $row->description,
            'level' => $level,
            'duplicates' => (int) $row->duplicates,
            'base_attack' => $baseAttack,
            'attack' => CardStats::attack($baseAttack, $level),
            'next_upgrade' => $isMax ? null : [
                'level' => $level + 1,
                'attack' => CardStats::attack($baseAttack, $level + 1),
                'gold_cost' => $freeUpgrade ? 0 : CardStats::upgradeGoldCost($level),
                'duplicates_needed' => $freeUpgrade ? 0 : config('game.upgrade.duplicates_needed'),
                'is_free' => $freeUpgrade,
            ],
        ];
    }
}
