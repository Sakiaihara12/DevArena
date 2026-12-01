<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * "Kursi" satu pemain di dalam satu match.
 */
class MatchPlayer extends Model
{
    protected $table = 'match_players';

    protected $fillable = [
        'match_id',
        'user_id',
        'deck_id',
        'team_group',
        'is_winner',
        'hp',
        'shield',
        'pending_question_id',
        'pending_deck_card_id',
    ];

    protected function casts(): array
    {
        return [
            'match_id' => 'integer',
            'user_id' => 'integer',
            'deck_id' => 'integer',
            'is_winner' => 'boolean',
            'hp' => 'integer',
            'shield' => 'integer',
        ];
    }

    public function gameMatch(): BelongsTo
    {
        return $this->belongsTo(GameMatch::class, 'match_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
