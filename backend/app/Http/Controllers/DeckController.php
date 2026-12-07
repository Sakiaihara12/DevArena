<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DeckController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json(
            DB::table('decks')
                ->where('user_id', $request->user()->id)
                ->orderBy('id')
                ->paginate(50)
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
        ]);

        // Deck baru selalu tidak aktif; aktifkan lewat /decks/{id}/activate setelah berisi 15 kartu
        $now = now();
        $id = DB::table('decks')->insertGetId([
            'user_id' => $request->user()->id,
            'name' => $validated['name'],
            'is_active' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json([
            'data' => DB::table('decks')->where('id', $id)->first(),
        ], 201);
    }

    /**
     * Menjadikan deck ini satu-satunya deck aktif. Deck harus berisi tepat 15 kartu.
     * replace=true (dipakai saat menyimpan draft dari Deck Builder): deck ini mengambil nama deck aktif lama,
     * lalu deck aktif lama dan sisa draft lain dihapus supaya deck tidak menumpuk.
     */
    public function activate(Request $request, int $id): JsonResponse
    {
        $request->validate(['replace' => ['sometimes', 'boolean']]);

        $userId = $request->user()->id;
        $replace = $request->boolean('replace');
        $deckSize = config('game.deck_size');

        $deck = DB::table('decks')->where('id', $id)->where('user_id', $userId)->first();

        if (! $deck) {
            return response()->json(['message' => 'Deck tidak ditemukan.'], 404);
        }

        $cardCount = DB::table('deck_cards')->where('deck_id', $id)->count();

        if ($cardCount !== $deckSize) {
            return response()->json([
                'message' => "Deck harus berisi {$deckSize} kartu (sekarang {$cardCount}).",
            ], 422);
        }

        DB::transaction(function () use ($userId, $id, $deck, $replace) {
            $previous = DB::table('decks')
                ->where('user_id', $userId)
                ->where('is_active', true)
                ->where('id', '!=', $id)
                ->first();

            DB::table('decks')->where('user_id', $userId)->update(['is_active' => false]);
            DB::table('decks')->where('id', $id)->update(['is_active' => true, 'updated_at' => now()]);

            if ($replace) {
                DB::table('decks')->where('id', $id)->update([
                    'name' => self::cleanName($previous->name ?? $deck->name),
                ]);

                // Isi deck (deck_cards) ikut terhapus lewat cascade; kartu di inventory tetap aman
                DB::table('decks')->where('user_id', $userId)->where('id', '!=', $id)->delete();
            }
        });

        return response()->json([
            'data' => DB::table('decks')->where('id', $id)->first(),
        ]);
    }

    /**
     * Menghapus deck yang tidak aktif (misalnya membatalkan draft). Deck aktif tidak bisa dihapus.
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $deck = DB::table('decks')->where('id', $id)->where('user_id', $request->user()->id)->first();

        if (! $deck) {
            return response()->json(['message' => 'Deck tidak ditemukan.'], 404);
        }

        if ($deck->is_active) {
            return response()->json(['message' => 'Deck aktif tidak bisa dihapus.'], 422);
        }

        DB::table('decks')->where('id', $id)->delete();

        return response()->json(['message' => 'Deck dihapus.']);
    }

    /** "Main Deck (Draft)" → "Main Deck" */
    private static function cleanName(string $name): string
    {
        return trim(str_replace('(Draft)', '', $name)) ?: 'Main Deck';
    }
}
