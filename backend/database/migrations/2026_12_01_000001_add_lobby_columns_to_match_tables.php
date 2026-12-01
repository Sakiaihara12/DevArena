<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Kolom tambahan untuk fitur lobby match.
 *
 * Tabel matches & match_players berasal dari file SQL kelompok (belum punya migration create),
 * jadi setiap langkah dicek dulu: aman dijalankan di DB yang sudah atau belum punya perubahan ini,
 * dan dilewati di DB yang belum punya tabelnya (misalnya DB SQLite saat test).
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('matches')) {
            Schema::table('matches', function (Blueprint $table) {
                if (! Schema::hasColumn('matches', 'max_players')) {
                    // 2 = 1v1, 3-4 = saling berhadapan / 2v2
                    $table->unsignedTinyInteger('max_players')->default(2)->after('mode');
                }

                if (! Schema::hasColumn('matches', 'is_team_match')) {
                    $table->boolean('is_team_match')->default(false)->after('max_players');
                }
            });
        }

        if (! Schema::hasTable('match_players')) {
            return;
        }

        if (! Schema::hasColumn('match_players', 'deck_id')) {
            Schema::table('match_players', function (Blueprint $table) {
                // Deck yang dipakai pemain di match ini
                $table->unsignedBigInteger('deck_id')->nullable()->after('user_id');
            });
        }

        if (! Schema::hasIndex('match_players', 'uq_match_user')) {
            Schema::table('match_players', function (Blueprint $table) {
                // Satu pemain hanya boleh punya satu kursi di satu match
                $table->unique(['match_id', 'user_id'], 'uq_match_user');
            });
        }

        if (Schema::hasTable('decks') && ! $this->hasForeignKey('match_players', 'fk_mp_deck', 'deck_id')) {
            Schema::table('match_players', function (Blueprint $table) {
                $table->foreign('deck_id', 'fk_mp_deck')->references('id')->on('decks')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('match_players')) {
            if ($this->hasForeignKey('match_players', 'fk_mp_deck', 'deck_id')) {
                Schema::table('match_players', fn (Blueprint $table) => $table->dropForeign('fk_mp_deck'));
            }

            if (Schema::hasIndex('match_players', 'uq_match_user')) {
                Schema::table('match_players', fn (Blueprint $table) => $table->dropUnique('uq_match_user'));
            }

            if (Schema::hasColumn('match_players', 'deck_id')) {
                Schema::table('match_players', fn (Blueprint $table) => $table->dropColumn('deck_id'));
            }
        }

        if (Schema::hasTable('matches')) {
            $columns = array_values(array_filter(
                ['max_players', 'is_team_match'],
                fn (string $column) => Schema::hasColumn('matches', $column),
            ));

            if ($columns) {
                Schema::table('matches', fn (Blueprint $table) => $table->dropColumn($columns));
            }
        }
    }

    /**
     * Dicek lewat nama atau kolom, karena SQLite tidak menyimpan nama foreign key.
     */
    private function hasForeignKey(string $table, string $name, string $column): bool
    {
        return collect(Schema::getForeignKeys($table))
            ->contains(fn (array $foreignKey) => $foreignKey['name'] === $name
                || $foreignKey['columns'] === [$column]);
    }
};
