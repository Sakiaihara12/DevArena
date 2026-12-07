<?php

namespace App\Http\Controllers;

use App\Models\GameMatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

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
                'user' => $user->only(['id', 'name', 'email', 'gold', 'gems', 'avatar_url']),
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

    /**
     * Ganti username (nama pemain). Nama harus unik supaya tidak membingungkan di leaderboard.
     */
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => [
                'required', 'string', 'min:3', 'max:30',
                'regex:/^[A-Za-z0-9 _.-]+$/',
                Rule::unique('users', 'name')->ignore($user->id),
            ],
        ], [
            'name.regex' => 'Username hanya boleh huruf, angka, spasi, titik, garis bawah, dan strip.',
            'name.unique' => 'Username sudah dipakai pemain lain.',
        ]);

        $user->update(['name' => trim($data['name'])]);

        return response()->json(['data' => $user->fresh()]);
    }

    /**
     * Upload foto profil (jpg/png/webp, maks 2 MB). Foto lama otomatis dihapus.
     * Kirim sebagai multipart/form-data dengan field "avatar".
     */
    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ], [
            'avatar.image' => 'File harus berupa gambar.',
            'avatar.mimes' => 'Format foto harus jpg, png, atau webp.',
            'avatar.max' => 'Ukuran foto maksimal 2 MB.',
        ]);

        $user = $request->user();
        $old = $user->avatar_path;

        $user->forceFill(['avatar_path' => $request->file('avatar')->store('avatars', 'public')])->save();

        if ($old) {
            Storage::disk('public')->delete($old);
        }

        return response()->json(['data' => $user->fresh()]);
    }

    /**
     * Hapus foto profil, kembali ke avatar inisial.
     */
    public function deleteAvatar(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->forceFill(['avatar_path' => null])->save();
        }

        return response()->json(['data' => $user->fresh()]);
    }
}