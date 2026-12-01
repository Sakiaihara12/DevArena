<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Mata uang game di tabel users.
 * Dicek per kolom supaya aman di DB yang sudah diimpor dari file SQL kelompok.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'gold')) {
                $table->integer('gold')->default(1000);
            }

            if (! Schema::hasColumn('users', 'gems')) {
                $table->integer('gems')->default(0);
            }

            if (! Schema::hasColumn('users', 'pity_counter')) {
                $table->integer('pity_counter')->default(0);
            }
        });
    }

    public function down(): void
    {
        $columns = array_values(array_filter(
            ['gold', 'gems', 'pity_counter'],
            fn (string $column) => Schema::hasColumn('users', $column),
        ));

        if ($columns) {
            Schema::table('users', fn (Blueprint $table) => $table->dropColumn($columns));
        }
    }
};
