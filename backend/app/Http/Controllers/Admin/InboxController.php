<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Bot;
use App\Services\Inbox;
use App\Services\Leaderboard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Admin mengirim pesan / hadiah koin ke inbox pemain.
 *
 * Target:
 * - players : pemain yang dipilih (satu atau beberapa), lewat user_ids
 * - top     : N pemain teratas di leaderboard PvP, lewat top
 * - all     : semua pemain yang sudah terdaftar SAAT pesan dikirim
 *
 * Akun AI Bot tidak pernah menerima pesan.
 */
class InboxController extends Controller
{
    /** Riwayat pesan yang sudah dikirim + berapa penerima yang sudah baca / klaim. */
    public function index(Request $request): JsonResponse
    {
        $messages = DB::table('inbox_messages')
            ->leftJoin('admins', 'admins.id', '=', 'inbox_messages.admin_id')
            ->select('inbox_messages.*', 'admins.name as sender')
            ->selectSub(fn ($q) => $q->from('inbox_recipients')
                ->whereColumn('inbox_recipients.inbox_message_id', 'inbox_messages.id')
                ->whereNotNull('read_at')->selectRaw('COUNT(*)'), 'read_count')
            ->selectSub(fn ($q) => $q->from('inbox_recipients')
                ->whereColumn('inbox_recipients.inbox_message_id', 'inbox_messages.id')
                ->whereNotNull('claimed_at')->selectRaw('COUNT(*)'), 'claimed_count')
            ->orderByDesc('inbox_messages.id')
            ->paginate(10);

        $messages->getCollection()->transform(fn ($m) => [
            'id' => (int) $m->id,
            'title' => $m->title,
            'body' => $m->body,
            'gold' => (int) $m->gold,
            'target' => $m->target,
            'target_top' => $m->target_top ? (int) $m->target_top : null,
            'recipients_count' => (int) $m->recipients_count,
            'read_count' => (int) $m->read_count,
            'claimed_count' => (int) $m->claimed_count,
            'sender' => $m->sender ?? 'Admin',
            'expires_at' => Inbox::iso($m->expires_at),
            'sent_at' => Inbox::iso($m->created_at),
        ]);

        return response()->json($messages);
    }

    /** Kirim pesan. Koin opsional (0 = pesan biasa / pengumuman). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:100'],
            'body' => ['nullable', 'string', 'max:1000'],
            'gold' => ['nullable', 'integer', 'min:0', 'max:'.config('game.inbox.max_gold')],
            'expires_at' => ['nullable', 'date', 'after:now'],
            'target' => ['required', 'in:players,top,all'],
            'user_ids' => ['required_if:target,players', 'array', 'min:1', 'max:500'],
            'user_ids.*' => ['integer', 'distinct', Rule::exists('users', 'id')->whereNot('email', Bot::EMAIL)],
            'top' => ['required_if:target,top', 'integer', 'between:1,'.config('game.inbox.max_top')],
        ]);

        $userIds = match ($data['target']) {
            'players' => $data['user_ids'],
            'top' => Leaderboard::ranking()->take((int) $data['top'])->pluck('user_id')->all(),
            'all' => User::query()->where('email', '!=', Bot::EMAIL)->pluck('id')->all(),
        };

        if (! $userIds) {
            abort(422, $data['target'] === 'top'
                ? 'Belum ada pemain di leaderboard.'
                : 'Belum ada pemain yang terdaftar.');
        }

        $message = Inbox::send($request->user(), $data, array_map('intval', $userIds));

        return response()->json([
            'message' => "Pesan terkirim ke {$message->recipients_count} pemain.",
            'data' => [
                'id' => (int) $message->id,
                'title' => $message->title,
                'gold' => (int) $message->gold,
                'target' => $message->target,
                'recipients_count' => (int) $message->recipients_count,
                'expires_at' => Inbox::iso($message->expires_at),
            ],
        ], 201);
    }
}
