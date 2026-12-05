<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('match_players', function (Blueprint $table) {
            // Urutan pilihan soal yang sedang tampil, misalnya "CADB"
            $table->string('pending_option_order', 4)->nullable()->after('pending_target_user_id');
        });
    }

    public function down(): void
    {
        Schema::table('match_players', function (Blueprint $table) {
            $table->dropColumn('pending_option_order');
        });
    }
};
