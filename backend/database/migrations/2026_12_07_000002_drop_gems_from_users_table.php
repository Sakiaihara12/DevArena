<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Gems tidak dipakai di game (semua transaksi memakai gold), jadi kolomnya dihapus.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('users', 'gems')) {
            Schema::table('users', fn (Blueprint $table) => $table->dropColumn('gems'));
        }
    }

    public function down(): void
    {
        if (! Schema::hasColumn('users', 'gems')) {
            Schema::table('users', fn (Blueprint $table) => $table->integer('gems')->default(0));
        }
    }
};