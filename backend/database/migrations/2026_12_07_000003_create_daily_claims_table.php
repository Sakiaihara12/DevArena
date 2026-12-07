<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Catatan klaim hadiah login harian. Satu baris = satu hari yang sudah diklaim.
 * week_start = tanggal Senin minggu itu (WIB), day = 1 (Senin) sampai 7 (Minggu).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('daily_claims', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('week_start');
            $table->unsignedTinyInteger('day');
            $table->json('reward');
            $table->timestamp('claimed_at');

            // Satu hari hanya bisa diklaim sekali per minggu
            $table->unique(['user_id', 'week_start', 'day']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_claims');
    }
};