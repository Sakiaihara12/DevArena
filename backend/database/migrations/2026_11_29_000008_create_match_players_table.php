<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * "Kursi" tiap pemain di dalam satu match.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Dilewati kalau tabel sudah ada (DB lama hasil impor file SQL).
        // Kolom lobby untuk DB lama ditambahkan oleh migration 2026_12_01_000001.
        if (Schema::hasTable('match_players')) {
            return;
        }

        Schema::create('match_players', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('match_id');
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('deck_id')->nullable();
            $table->string('team_group', 20)->nullable();
            $table->boolean('is_winner')->default(false);
            $table->unsignedSmallInteger('hp')->default(100);
            $table->unsignedSmallInteger('shield')->default(0);
            $table->unsignedBigInteger('pending_question_id')->nullable();
            $table->unsignedBigInteger('pending_deck_card_id')->nullable();
            $table->timestamps();

            $table->unique(['match_id', 'user_id'], 'uq_match_user');
            $table->foreign('match_id', 'fk_mp_match')->references('id')->on('matches')->cascadeOnDelete();
            $table->foreign('user_id', 'fk_mp_user')->references('id')->on('users')->cascadeOnDelete();
            $table->foreign('deck_id', 'fk_mp_deck')->references('id')->on('decks')->nullOnDelete();
            $table->foreign('pending_question_id', 'fk_mp_pending_q')->references('id')->on('questions')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('match_players');
    }
};
