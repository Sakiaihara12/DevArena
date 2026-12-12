<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Role akun pemain: "player" (biasa) atau "admin" (akun admin yang bermain di halaman player
 * dengan hak akses lebih, lihat config/game.php → admin_privileges).
 * Berbeda dengan tabel admins, yang khusus untuk login ke dashboard admin.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('player')->after('email')->index();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role']);
            $table->dropColumn('role');
        });
    }
};
