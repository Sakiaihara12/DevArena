<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Satu baris = satu room: waiting (lobby) -> ongoing (battle) -> finished (hasil).
 */
return new class extends Migration
{
    public function up(): void
    {
        // Dilewati kalau tabel sudah ada (DB lama hasil impor file SQL).
        // Kolom lobby untuk DB lama ditambahkan oleh migration 2026_12_01_000001.
        if (Schema::hasTable('matches')) {
            return;
        }

        Schema::create('matches', function (Blueprint $table) {
            $table->id();
            $table->string('room_code', 10)->unique('room_code');
            $table->enum('mode', ['pvp', 'bot']);
            $table->unsignedTinyInteger('max_players')->default(2);
            $table->boolean('is_team_match')->default(false);
            $table->enum('status', ['waiting', 'ongoing', 'finished'])->default('waiting');
            $table->unsignedBigInteger('current_turn_user_id')->nullable();
            $table->unsignedInteger('turn_number')->default(0);
            $table->json('battle_log')->nullable();
            $table->timestamps();

            $table->foreign('current_turn_user_id', 'fk_match_turn_user')->references('id')->on('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('matches');
    }
};
