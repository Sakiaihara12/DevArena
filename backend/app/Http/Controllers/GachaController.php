<?php

namespace App\Http\Controllers;

use App\Services\Gacha;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GachaController extends Controller
{
    /**
     * Info banner: harga, peluang, dan progres pity pemain.
     */
    public function info(Request $request): JsonResponse
    {
        $user = $request->user()->fresh();
        $pityLimit = config('game.gacha.pity');

        return response()->json([
            'data' => [
                'cost' => Gacha::costFor($user),
                'is_free' => $user->hasPrivilege('free_gacha'),
                'rates' => config('game.gacha.rates'),
                'pity_limit' => $pityLimit,
                'pity_counter' => $user->pity_counter,
                'pulls_until_pity' => $pityLimit - $user->pity_counter,
                'gold' => $user->gold,
            ],
        ]);
    }

    public function pull(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'count' => ['required', 'integer', 'in:1,10'],
        ]);

        $result = Gacha::pull($request->user(), (int) $validated['count']);

        return response()->json(['data' => $result]);
    }
}
