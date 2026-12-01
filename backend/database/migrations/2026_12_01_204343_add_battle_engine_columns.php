<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
    Schema::table('cards', function (Blueprint $table) {
        $table->unsignedTinyInteger('cost')->default(1)->after('rarity');
    });

    DB::table('cards')->where('rarity', 4)->update(['cost' => 2]);
    DB::table('cards')->where('rarity', 5)->update(['cost' => 3]);

    Schema::table('match_players', function (Blueprint $table) {
        $table->unsignedTinyInteger('ram')->default(0)->after('shield');
        $table->json('hand')->nullable()->after('ram');
        $table->json('draw_pile')->nullable()->after('hand');
        $table->json('discard_pile')->nullable()->after('draw_pile');
        $table->unsignedBigInteger('pending_target_user_id')->nullable()->after('pending_deck_card_id');
        $table->boolean('is_eliminated')->default(false)->after('is_winner');
        $table->unsignedTinyInteger('placement')->nullable()->after('is_eliminated');
    });

    Schema::table('matches', function (Blueprint $table) {
        $table->timestamp('turn_deadline')->nullable()->after('turn_number');
    });
    }

    public function down(): void
    {
    Schema::table('matches', function (Blueprint $table) {
        $table->dropColumn('turn_deadline');
    });

    Schema::table('match_players', function (Blueprint $table) {
        $table->dropColumn([
            'ram', 'hand', 'draw_pile', 'discard_pile',
            'pending_target_user_id', 'is_eliminated', 'placement',
        ]);
    });

    Schema::table('cards', function (Blueprint $table) {
        $table->dropColumn('cost');
    });
    }
};
