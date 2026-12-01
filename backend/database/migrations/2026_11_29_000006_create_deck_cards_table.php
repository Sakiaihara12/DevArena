<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Dilewati kalau tabel sudah ada (DB lama hasil impor file SQL)
        if (Schema::hasTable('deck_cards')) {
            return;
        }

        Schema::create('deck_cards', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('deck_id');
            $table->unsignedBigInteger('user_inventory_id');
            $table->tinyInteger('slot');
            $table->timestamps();

            $table->unique(['deck_id', 'slot'], 'uq_deck_slot');
            $table->foreign('deck_id', 'fk_dc_deck')->references('id')->on('decks')->cascadeOnDelete();
            $table->foreign('user_inventory_id', 'fk_dc_inv')->references('id')->on('user_inventories')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('deck_cards');
    }
};
