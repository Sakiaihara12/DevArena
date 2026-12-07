<?php

namespace App\Http\Controllers;

use App\Services\DailyLogin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DailyLoginController extends Controller
{
    /** Status 7 hari minggu ini: mana yang terbuka, sudah diklaim, atau bisa diklaim. */
    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => DailyLogin::status($request->user())]);
    }

    /** Klaim satu hari (boleh hari yang terlewat, selama masih minggu ini). */
    public function claim(Request $request, int $day): JsonResponse
    {
        return response()->json(['data' => DailyLogin::claim($request->user(), [$day])]);
    }

    /** Klaim semua hari yang sudah terbuka dan belum diklaim. */
    public function claimAll(Request $request): JsonResponse
    {
        $days = collect(DailyLogin::status($request->user())['days'])
            ->where('claimable', true)
            ->pluck('day')
            ->all();

        if (! $days) {
            abort(409, 'Tidak ada hadiah yang bisa diklaim sekarang.');
        }

        return response()->json(['data' => DailyLogin::claim($request->user(), $days)]);
    }
}