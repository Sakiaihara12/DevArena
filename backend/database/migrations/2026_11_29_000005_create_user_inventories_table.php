<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Dilewati kalau tabel sudah ada (DB lama hasil impor file SQL)
        if (Schema::hasTable('user_inventories')) {
            return;
        }

        Schema::create('user_inventories', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('card_id');
            $table->integer('level')->default(1);
            $table->integer('duplicates')->default(0);
            $table->timestamps();

            // Satu jenis kartu hanya sekali per pemain (tidak ada kartu kembar)
            $table->unique(['user_id', 'card_id'], 'uq_user_card');
            $table->foreign('user_id', 'fk_inv_user')->references('id')->on('users')->cascadeOnDelete();
            $table->foreign('card_id', 'fk_inv_card')->references('id')->on('cards')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_inventories');
    }
};
