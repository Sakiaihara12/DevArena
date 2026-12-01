<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsAdmin
{
    /**
     * Hanya meloloskan request yang token Sanctum-nya milik akun di tabel admins.
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user() instanceof Admin) {
            return response()->json([
                'message' => 'Hanya admin yang boleh mengakses fitur ini.',
            ], 403);
        }

        return $next($request);
    }
}
