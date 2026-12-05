<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * "Kursi" satu pemain di dalam satu match.
 * hand / draw_pile / discard_pile berisi daftar user_inventory_id.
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
        'is_eliminated',
        'placement',
        'hp',
        'shield',
        'ram',
        'turns_taken',
        'hand',
        'draw_pile',
        'discard_pile',
        'pending_question_id',
        'pending_inventory_id',
        'pending_target_user_id',
        'pending_option_order',
    ];

    protected function casts(): array
    {
        return [
            'match_id' => 'integer',
            'user_id' => 'integer',
            'deck_id' => 'integer',
            'is_winner' => 'boolean',
            'is_eliminated' => 'boolean',
            'placement' => 'integer',
            'hp' => 'integer',
            'shield' => 'integer',
            'ram' => 'integer',
            'turns_taken' => 'integer',
            'hand' => 'array',
            'draw_pile' => 'array',
            'discard_pile' => 'array',
            'pending_question_id' => 'integer',
            'pending_inventory_id' => 'integer',
            'pending_target_user_id' => 'integer',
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
