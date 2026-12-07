<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\GameMatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class SummaryController extends Controller
{
    /**
     * Angka untuk halaman Ringkasan admin: jumlah kartu, soal, pemain, match,
     * dan 6 perubahan kartu/soal terbaru.
     */
    public function index(): JsonResponse
    {
        $byRarity = DB::table('cards')->select('rarity', DB::raw('COUNT(*) as total'))->groupBy('rarity')->pluck('total', 'rarity');
        $byCategory = DB::table('questions')->select('category', DB::raw('COUNT(*) as total'))->groupBy('category')->pluck('total', 'category');

        $finished = DB::table('matches')->where('status', GameMatch::STATUS_FINISHED);
        $matchTotal = (clone $finished)->count();
        $botMatches = (clone $finished)->where('mode', 'bot')->count();

        $cards = DB::table('cards')->latest('updated_at')->limit(6)->get(['name', 'rarity', 'created_at', 'updated_at'])
            ->map(fn ($c) => [
                'type' => 'card',
                'action' => $c->created_at === $c->updated_at ? 'tambah' : 'ubah',
                'label' => "Kartu \"{$c->name}\" ({$c->rarity}★)",
                'at' => $c->updated_at,
            ]);

        $questions = DB::table('questions')->latest('updated_at')->limit(6)->get(['id', 'category', 'question_text', 'created_at', 'updated_at'])
            ->map(fn ($q) => [
                'type' => 'question',
                'action' => $q->created_at === $q->updated_at ? 'tambah' : 'ubah',
                'label' => "Soal {$q->category} #{$q->id}: ".str($q->question_text)->limit(48),
                'at' => $q->updated_at,
            ]);

        return response()->json([
            'data' => [
                'cards' => [
                    'total' => (int) $byRarity->sum(),
                    'by_rarity' => [5 => (int) ($byRarity[5] ?? 0), 4 => (int) ($byRarity[4] ?? 0), 3 => (int) ($byRarity[3] ?? 0)],
                ],
                'questions' => [
                    'total' => (int) $byCategory->sum(),
                    'by_category' => collect(QuestionController::CATEGORIES)
                        ->mapWithKeys(fn ($cat) => [$cat => (int) ($byCategory[$cat] ?? 0)]),
                ],
                'players' => [
                    'total' => DB::table('users')->count(),
                    'new_this_week' => DB::table('users')->where('created_at', '>=', now()->subWeek())->count(),
                ],
                'matches' => [
                    'total' => $matchTotal,
                    'bot_percent' => $matchTotal ? (int) round($botMatches / $matchTotal * 100) : 0,
                    'pvp_percent' => $matchTotal ? 100 - (int) round($botMatches / $matchTotal * 100) : 0,
                ],
                'recent' => $cards->concat($questions)->sortByDesc('at')->take(6)->values(),
            ],
        ]);
    }
}
