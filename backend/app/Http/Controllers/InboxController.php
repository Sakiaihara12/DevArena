<?php

namespace App\Http\Controllers;

use App\Services\Inbox;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Inbox pemain. Semua aksi hanya untuk pesan milik pemain yang sedang login.
 */
class InboxController extends Controller
{
    /** Daftar pesan + jumlah belum dibaca (untuk badge di navbar) + jumlah yang bisa diklaim. */
    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => Inbox::forUser($request->user())]);
    }

    /** Tandai satu pesan sudah dibaca. */
    public function read(Request $request, int $id): JsonResponse
    {
        return response()->json(['data' => Inbox::markRead($request->user(), $id)]);
    }

    /** Klaim koin dari satu pesan. */
    public function claim(Request $request, int $id): JsonResponse
    {
        return response()->json(['data' => Inbox::claim($request->user(), [$id])]);
    }

    /** Klaim semua hadiah yang masih bisa diklaim. */
    public function claimAll(Request $request): JsonResponse
    {
        $ids = Inbox::claimableIds($request->user());

        if (! $ids) {
            abort(409, 'Tidak ada hadiah yang bisa diklaim sekarang.');
        }

        return response()->json(['data' => Inbox::claim($request->user(), $ids)]);
    }
}
