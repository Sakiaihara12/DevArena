<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsPlayer
{
    /**
     * Hanya meloloskan request yang token Sanctum-nya milik pemain (tabel users),
     * supaya token admin tidak dipakai sebagai user_id di data pemain.
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user() instanceof User) {
            return response()->json([
                'message' => 'Fitur ini hanya untuk pemain.',
            ], 403);
        }

        return $next($request);
    }
}
