<?php

namespace Database\Seeders;

use App\Models\User;
use App\Services\StarterPack;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        // CardSeeder lebih dulu: AdminSeeder memberi starter pack ke akun admin pemain
        $this->call(CardSeeder::class);
        $this->call(QuestionSeeder::class);
        $this->call(AdminSeeder::class);

        $user = User::query()->firstOrCreate(
            ['email' => 'test@example.com'],
            ['name' => 'Test User', 'password' => 'password']
        );

        if (! DB::table('decks')->where('user_id', $user->id)->exists()) {
            StarterPack::grant($user);
        }
    }
}
