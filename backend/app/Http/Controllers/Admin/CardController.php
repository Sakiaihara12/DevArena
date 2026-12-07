<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Cards;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CardController extends Controller
{
    /**
     * Daftar kartu. Filter opsional: ?search=nama&rarity=5&effect_type=damage&per_page=10
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'rarity' => ['nullable', Rule::in([3, 4, 5])],
            'effect_type' => ['nullable', Rule::in(Cards::EFFECT_TYPES)],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        return response()->json(
            Cards::query()
                ->when($request->search, fn ($q, $search) => $q->where('name', 'like', "%{$search}%"))
                ->when($request->rarity, fn ($q, $rarity) => $q->where('rarity', $rarity))
                ->when($request->effect_type, fn ($q, $type) => $q->where('effect_type', $type))
                ->orderByDesc('rarity')
                ->orderBy('name')
                ->paginate((int) ($request->per_page ?? 50))
        );
    }

    public function store(Request $request): JsonResponse
    {
    $data = $this->validated($request);
    // Kalau biaya RAM tidak diisi, ikuti aturan rarity di config/game.php
    $data['cost'] ??= config('game.cost_by_rarity')[$data['rarity']];

    $card = Cards::query()->create($data);

    return response()->json(['data' => $card], 201);
    }

    public function show(Cards $card): JsonResponse
    {
        return response()->json(['data' => $card]);
    }

    public function update(Request $request, Cards $card): JsonResponse
    {
        $card->update($this->validated($request, partial: true));

        return response()->json(['data' => $card->fresh()]);
    }

    public function destroy(Cards $card): JsonResponse
    {
        // Kartu yang sudah dimiliki pemain tidak boleh dihapus
        // (kalau dihapus, kartu itu ikut hilang dari inventory semua pemain).
        if (DB::table('user_inventories')->where('card_id', $card->id)->exists()) {
            return response()->json([
                'message' => 'Kartu sudah dimiliki pemain dan tidak bisa dihapus.',
            ], 409);
        }

        $card->delete();

        return response()->json(null, 204);
    }

    private function validated(Request $request, bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'required';

        return $request->validate([
            'name' => [$required, 'string', 'max:100'],
            'rarity' => [$required, 'integer', Rule::in([3, 4, 5])],
            'cost' => ['sometimes', 'integer', 'between:0,10'],
            'attack' => [$required, 'integer', 'min:0', 'max:100000'],
            'effect_type' => [$required, Rule::in(Cards::EFFECT_TYPES)],
            'description' => ['nullable', 'string'],
        ]);
    }
}
