<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileUpdateTest extends TestCase
{
    use RefreshDatabase;

    // Gambar PNG asli berukuran 1×1 piksel (tidak butuh ekstensi GD)
    private const PNG_1PX = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    private function png(string $name = 'foto.png'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, base64_decode(self::PNG_1PX));
    }

    public function test_player_can_change_username(): void
    {
        $user = User::factory()->create(['name' => 'Player Lama']);
        Sanctum::actingAs($user);

        $this->patchJson('/api/profile', ['name' => 'NeoCoder'])
            ->assertOk()
            ->assertJsonPath('data.name', 'NeoCoder');

        $this->assertDatabaseHas('users', ['id' => $user->id, 'name' => 'NeoCoder']);
    }

    public function test_username_must_be_unique_and_valid(): void
    {
        User::factory()->create(['name' => 'ByteRunner']);
        Sanctum::actingAs(User::factory()->create(['name' => 'Saya']));

        $this->patchJson('/api/profile', ['name' => 'ByteRunner'])->assertStatus(422)->assertJsonValidationErrors('name');
        $this->patchJson('/api/profile', ['name' => 'ab'])->assertStatus(422)->assertJsonValidationErrors('name');
        $this->patchJson('/api/profile', ['name' => '<script>'])->assertStatus(422)->assertJsonValidationErrors('name');

        // Memakai nama sendiri lagi tetap boleh
        $this->patchJson('/api/profile', ['name' => 'Saya'])->assertOk();
    }

    public function test_player_can_upload_replace_and_delete_avatar(): void
    {
        Storage::fake('public');
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $first = $this->post('/api/profile/avatar', ['avatar' => $this->png()], ['Accept' => 'application/json'])
            ->assertOk()
            ->json('data');

        $firstPath = $user->fresh()->avatar_path;
        $this->assertNotNull($first['avatar_url']);
        $this->assertStringContainsString('/storage/avatars/', $first['avatar_url']);
        $this->assertArrayNotHasKey('avatar_path', $first);
        Storage::disk('public')->assertExists($firstPath);

        // Upload lagi: foto lama dihapus
        $this->post('/api/profile/avatar', ['avatar' => $this->png('baru.png')], ['Accept' => 'application/json'])->assertOk();
        Storage::disk('public')->assertMissing($firstPath);
        $secondPath = $user->fresh()->avatar_path;
        Storage::disk('public')->assertExists($secondPath);

        // /profile juga mengirim avatar_url
        $this->getJson('/api/profile')->assertJsonPath('data.user.avatar_url', url('storage/'.$secondPath));

        // Hapus foto
        $this->deleteJson('/api/profile/avatar')->assertOk()->assertJsonPath('data.avatar_url', null);
        Storage::disk('public')->assertMissing($secondPath);
        $this->assertNull($user->fresh()->avatar_path);
    }

    public function test_avatar_must_be_an_image(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create());

        $this->post('/api/profile/avatar', [
            'avatar' => UploadedFile::fake()->createWithContent('virus.php', '<?php echo 1;'),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('avatar');

        $this->assertEmpty(Storage::disk('public')->allFiles('avatars'));
    }
}