<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Satu baris tabel matches = satu room dari lobby sampai selesai.
 * status: waiting (lobby) -> ongoing (battle) -> finished (hasil).
 * Nama class bukan "Match" karena "match" adalah kata kunci di PHP 8.
 */
class GameMatch extends Model
{
    public const STATUS_WAITING = 'waiting';
    public const STATUS_ONGOING = 'ongoing';
    public const STATUS_FINISHED = 'finished';

    protected $table = 'matches';

    protected $fillable = [
        'room_code',
        'mode',
        'max_players',
        'is_team_match',
        'status',
        'current_turn_user_id',
        'turn_number',
        'turn_deadline',
        'battle_log',
    ];

    protected function casts(): array
    {
        return [
            'max_players' => 'integer',
            'is_team_match' => 'boolean',
            'current_turn_user_id' => 'integer',
            'turn_number' => 'integer',
            'turn_deadline' => 'datetime',
            'battle_log' => 'array',
        ];
    }

    /** Pemain di room ini, urut sesuai waktu masuk (pemain pertama = host). */
    public function players(): HasMany
    {
        return $this->hasMany(MatchPlayer::class, 'match_id')->orderBy('id');
    }
}
