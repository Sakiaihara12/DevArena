<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;

class UserController extends Controller
{
    public function index(): JsonResponse
    {
        $users = User::query()
            ->select(['id', 'name', 'gold', 'gems', 'pity_counter'])
            ->orderBy('id')
            ->paginate(50);

        return response()->json($users);
    }
}
