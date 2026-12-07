<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DeckCardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $userDeckIds = DB::table('decks')
            ->select('id')
            ->where('user_id', $request->user()->id);

        // Semua kartu di semua deck pemain (tanpa batas halaman), dibungkus "data"
        return response()->json([
            'data' => DB::table('deck_cards')
                ->whereIn('deck_id', $userDeckIds)
                ->orderBy('id')
                ->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $userId = $request->user()->id;
        $deckId = $request->input('deck_id');

        $validated = $request->validate([
            'deck_id' => [
                'required',
                'integer',
                Rule::exists('decks', 'id')->where('user_id', $userId),
            ],
            'user_inventory_id' => [
                'required',
                'integer',
                Rule::exists('user_inventories', 'id')->where('user_id', $userId),
                // Kartu yang sama tidak boleh dua kali dalam satu deck
                Rule::unique('deck_cards', 'user_inventory_id')->where('deck_id', $deckId),
            ],
            'slot' => [
                'required',
                'integer',
                'between:1,'.config('game.deck_size'),
                Rule::unique('deck_cards', 'slot')->where('deck_id', $deckId),
            ],
        ]);

        $now = now();
        $id = DB::table('deck_cards')->insertGetId([
            ...$validated,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json([
            'data' => DB::table('deck_cards')->where('id', $id)->first(),
        ], 201);
    }

    /**
     * Melepas kartu dari slot deck.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $deckCard = DB::table('deck_cards')
            ->join('decks', 'decks.id', '=', 'deck_cards.deck_id')
            ->where('deck_cards.id', $id)
            ->where('decks.user_id', $request->user()->id)
            ->select('deck_cards.id', 'decks.is_active')
            ->first();

        if (! $deckCard) {
            return response()->json(['message' => 'Kartu di deck tidak ditemukan.'], 404);
        }

        if ($deckCard->is_active) {
            return response()->json([
                'message' => 'Deck aktif harus tetap berisi 15 kartu. Aktifkan deck lain dulu sebelum mengubahnya.',
            ], 422);
        }

        DB::table('deck_cards')->where('id', $id)->delete();

        return response()->json(['message' => 'Kartu dilepas dari deck.']);
    }
}
