<?php

namespace Database\Seeders;

use App\Models\Admin;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        Admin::updateOrCreate(
            ['email' => env('ADMIN_EMAIL', 'admin@devarena.test')],
            [
                'name' => 'Admin DevArena',
                'password' => env('ADMIN_PASSWORD', 'admin12345'),
            ]
        );
    }
}