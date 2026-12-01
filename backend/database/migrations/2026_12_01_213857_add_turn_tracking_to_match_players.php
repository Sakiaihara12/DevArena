<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('match_players', function (Blueprint $table) {
            // Jumlah giliran yang sudah dijalani pemain ini, untuk menghitung RAM
            $table->unsignedInteger('turns_taken')->default(0)->after('ram');

            // Kartu yang sedang dimainkan disimpan sebagai user_inventory_id (kartu + level-nya)
            $table->unsignedBigInteger('pending_inventory_id')->nullable()->after('pending_question_id');
        });

        // Kolom lama diganti pending_inventory_id
        Schema::table('match_players', function (Blueprint $table) {
            $table->dropColumn('pending_deck_card_id');
        });
    }

    public function down(): void
    {
        Schema::table('match_players', function (Blueprint $table) {
            $table->unsignedBigInteger('pending_deck_card_id')->nullable();
        });

        Schema::table('match_players', function (Blueprint $table) {
            $table->dropColumn(['turns_taken', 'pending_inventory_id']);
        });
    }
};
