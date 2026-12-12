<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token', 'avatar_path'])]
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_PLAYER = 'player';

    /** Akun admin yang bermain di halaman player, dengan hak akses lebih (bukan akun dashboard admin). */
    public const ROLE_ADMIN = 'admin';

    /** Nilai bawaan untuk model baru yang belum disimpan (kolom di database juga default "player"). */
    protected $attributes = ['role' => self::ROLE_PLAYER];

    /** avatar_url ikut terkirim setiap kali data user dikirim ke frontend */
    protected $appends = ['avatar_url'];

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    /**
     * Apakah akun ini mendapat hak akses lebih tertentu, misalnya "free_gacha".
     * Hanya role admin, dan hanya kalau hak akses itu menyala di config/game.php → admin_privileges.
     */
    public function hasPrivilege(string $privilege): bool
    {
        return $this->isAdmin() && (bool) config("game.admin_privileges.{$privilege}", false);
    }

    /**
     * Alamat lengkap foto profil, atau null kalau belum upload.
     * Memakai alamat server yang sedang diakses, jadi tetap benar walau APP_URL belum diatur.
     */
    protected function avatarUrl(): Attribute
    {
        return Attribute::get(fn () => $this->avatar_path ? url('storage/'.$this->avatar_path) : null);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}