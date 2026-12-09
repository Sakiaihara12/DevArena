<?php

namespace App\Services;

use App\Models\Admin;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Inbox pemain: admin mengirim pesan (boleh berisi koin), pemain membaca & mengklaim.
 *
 * Isi pesan disimpan sekali di inbox_messages. Penerimanya dicatat di inbox_recipients,
 * satu baris per pemain. Semua query sisi pemain SELALU difilter user_id pemain yang login,
 * jadi pemain tidak bisa melihat atau mengklaim pesan milik pemain lain.
 */
class Inbox
{
    /**
     * Kirim pesan ke daftar pemain. Mengembalikan baris pesan yang baru dibuat.
     *
     * @param  int[]  $userIds
     */
    public static function send(Admin $admin, array $data, array $userIds): object
    {
        $userIds = array_values(array_unique($userIds));

        if (! $userIds) {
            abort(422, 'Tidak ada pemain yang menerima pesan ini.');
        }

        return DB::transaction(function () use ($admin, $data, $userIds) {
            $now = now();

            $messageId = DB::table('inbox_messages')->insertGetId([
                'admin_id' => $admin->id,
                'title' => $data['title'],
                'body' => $data['body'] ?? null,
                'gold' => (int) ($data['gold'] ?? 0),
                'target' => $data['target'],
                'target_top' => $data['target'] === 'top' ? (int) $data['top'] : null,
                'recipients_count' => count($userIds),
                // Disimpan dalam zona waktu aplikasi supaya perbandingan dengan now() konsisten
                'expires_at' => isset($data['expires_at'])
                    ? Carbon::parse($data['expires_at'])->setTimezone(config('app.timezone'))
                    : null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            // Dimasukkan per 500 baris supaya kirim ke "semua pemain" tetap ringan
            foreach (array_chunk($userIds, 500) as $chunk) {
                DB::table('inbox_recipients')->insert(array_map(fn (int $userId) => [
                    'inbox_message_id' => $messageId,
                    'user_id' => $userId,
                    'created_at' => $now,
                    'updated_at' => $now,
                ], $chunk));
            }

            return DB::table('inbox_messages')->find($messageId);
        });
    }

    /** Daftar pesan milik satu pemain (terbaru dulu) + jumlah belum dibaca / bisa diklaim. */
    public static function forUser(User $user): array
    {
        $messages = self::query($user)
            ->orderByDesc('inbox_messages.id')
            ->limit(config('game.inbox.list_limit'))
            ->get()
            ->map(fn ($row) => self::format($row));

        $counts = self::base($user)
            ->selectRaw('SUM(CASE WHEN inbox_recipients.read_at IS NULL THEN 1 ELSE 0 END) as unread')
            ->selectRaw('SUM(CASE WHEN inbox_messages.gold > 0 AND inbox_recipients.claimed_at IS NULL
                AND (inbox_messages.expires_at IS NULL OR inbox_messages.expires_at > ?) THEN 1 ELSE 0 END) as claimable', [now()])
            ->first();

        return [
            'messages' => $messages,
            'unread_count' => (int) ($counts->unread ?? 0),
            'claimable_count' => (int) ($counts->claimable ?? 0),
        ];
    }

    /** Tandai satu pesan sudah dibaca. 404 kalau pesan itu bukan milik pemain ini. */
    public static function markRead(User $user, int $messageId): array
    {
        $row = self::findOrFail($user, $messageId);

        if (! $row->read_at) {
            DB::table('inbox_recipients')->where('id', $row->recipient_id)
                ->update(['read_at' => now(), 'updated_at' => now()]);
        }

        return self::format(self::findOrFail($user, $messageId));
    }

    /**
     * Klaim koin dari beberapa pesan sekaligus. Mengembalikan koin yang didapat + gold terbaru.
     *
     * @param  int[]  $messageIds
     */
    public static function claim(User $user, array $messageIds): array
    {
        return DB::transaction(function () use ($user, $messageIds) {
            // Baris pemain dikunci supaya klik dobel tidak memberi koin dua kali
            $player = User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();
            $total = 0;
            $claimed = [];

            foreach (array_unique($messageIds) as $messageId) {
                $row = self::query($player)
                    ->where('inbox_messages.id', $messageId)
                    ->lockForUpdate()
                    ->first();

                if (! $row) {
                    abort(404, 'Pesan tidak ditemukan.');
                }

                if ($row->claimed_at) {
                    abort(409, 'Hadiah dari pesan ini sudah diklaim.');
                }

                if ((int) $row->gold <= 0) {
                    abort(422, 'Pesan ini tidak berisi hadiah.');
                }

                if ($row->expires_at && now()->gte($row->expires_at)) {
                    abort(422, 'Hadiah dari pesan ini sudah kedaluwarsa.');
                }

                DB::table('inbox_recipients')->where('id', $row->recipient_id)->update([
                    'claimed_at' => now(),
                    'read_at' => $row->read_at ?? now(),
                    'updated_at' => now(),
                ]);

                $total += (int) $row->gold;
                $claimed[] = ['id' => (int) $row->id, 'gold' => (int) $row->gold];
            }

            $player->gold += $total;
            $player->save();

            return ['claimed' => $claimed, 'gold_received' => $total, 'gold' => (int) $player->gold];
        });
    }

    /** ID pesan yang masih bisa diklaim pemain ini (ada koin, belum diklaim, belum kedaluwarsa). */
    public static function claimableIds(User $user): array
    {
        return self::base($user)
            ->where('inbox_messages.gold', '>', 0)
            ->whereNull('inbox_recipients.claimed_at')
            ->where(fn ($q) => $q->whereNull('inbox_messages.expires_at')->orWhere('inbox_messages.expires_at', '>', now()))
            ->pluck('inbox_messages.id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    /** Gabungan penerima + pesan, HANYA baris milik pemain ini. */
    private static function base(User $user)
    {
        return DB::table('inbox_recipients')
            ->join('inbox_messages', 'inbox_messages.id', '=', 'inbox_recipients.inbox_message_id')
            ->where('inbox_recipients.user_id', $user->id);
    }

    /** Pesan + status penerima + nama admin pengirim, HANYA milik pemain ini. */
    private static function query(User $user)
    {
        return self::base($user)
            ->leftJoin('admins', 'admins.id', '=', 'inbox_messages.admin_id')
            ->select([
                'inbox_messages.id', 'inbox_messages.title', 'inbox_messages.body', 'inbox_messages.gold',
                'inbox_messages.expires_at', 'inbox_messages.created_at',
                'inbox_recipients.id as recipient_id', 'inbox_recipients.read_at', 'inbox_recipients.claimed_at',
                'admins.name as sender',
            ]);
    }

    private static function findOrFail(User $user, int $messageId): object
    {
        return self::query($user)->where('inbox_messages.id', $messageId)->first()
            ?? abort(404, 'Pesan tidak ditemukan.');
    }

    /** Waktu dari database (zona waktu aplikasi) → ISO 8601, biar frontend tidak salah zona. */
    public static function iso(?string $value): ?string
    {
        return $value ? Carbon::parse($value, config('app.timezone'))->toIso8601String() : null;
    }

    private static function format(object $row): array
    {
        $gold = (int) $row->gold;
        $expired = $row->expires_at && now()->gte($row->expires_at);

        return [
            'id' => (int) $row->id,
            'title' => $row->title,
            'body' => $row->body,
            'gold' => $gold,
            'sender' => $row->sender ?? 'Admin',
            'sent_at' => self::iso($row->created_at),
            'expires_at' => self::iso($row->expires_at),
            'is_read' => (bool) $row->read_at,
            'is_claimed' => (bool) $row->claimed_at,
            'is_expired' => (bool) $expired,
            'claimable' => $gold > 0 && ! $row->claimed_at && ! $expired,
        ];
    }
}
