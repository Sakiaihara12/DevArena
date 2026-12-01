<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Dilewati kalau tabel sudah ada (DB lama hasil impor file SQL)
        if (Schema::hasTable('decks')) {
            return;
        }

        Schema::create('decks', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->string('name', 100);
            $table->boolean('is_active')->default(false);
            $table->timestamps();

            $table->foreign('user_id', 'fk_decks_user')->references('id')->on('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('decks');
    }
};
