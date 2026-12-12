<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\User;
use App\Services\StarterPack;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        // Akun dashboard admin (tabel admins), login lewat /admin/login
        Admin::updateOrCreate(
            ['email' => env('ADMIN_EMAIL', 'admin@devarena.test')],
            [
                'name' => 'Admin DevArena',
                'password' => env('ADMIN_PASSWORD', 'admin12345'),
            ]
        );

        $player = User::query()->firstOrNew(['email' => env('PLAYER_ADMIN_EMAIL', 'playeradmin@devarena.test')]);
        $player->forceFill([
            'name' => $player->name ?? 'Admin Arena',
            'password' => env('PLAYER_ADMIN_PASSWORD', 'playeradmin123'),
            'role' => User::ROLE_ADMIN,
        ])->save();

        // Starter pack butuh kartu 3★, jadi hanya diberikan kalau CardSeeder sudah jalan
        if (! DB::table('decks')->where('user_id', $player->id)->exists()
            && DB::table('cards')->where('rarity', 3)->count() >= config('game.deck_size')) {
            StarterPack::grant($player);
        }
    }
}
