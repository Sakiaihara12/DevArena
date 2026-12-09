<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Inbox pemain.
 * - inbox_messages   : isi pesan dari admin, disimpan SEKALI walaupun dikirim ke banyak pemain.
 * - inbox_recipients : siapa saja penerimanya, satu baris per pemain (status baca & klaim masing-masing).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('inbox_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_id')->nullable()->constrained('admins')->nullOnDelete();
            $table->string('title', 100);
            $table->text('body')->nullable();
            $table->unsignedInteger('gold')->default(0); // 0 = pesan biasa tanpa hadiah
            $table->string('target', 20);                // players | top | all
            $table->unsignedSmallInteger('target_top')->nullable(); // N untuk target "top"
            $table->unsignedInteger('recipients_count')->default(0);
            $table->timestamp('expires_at')->nullable(); // batas klaim, null = tanpa batas
            $table->timestamps();
        });

        Schema::create('inbox_recipients', function (Blueprint $table) {
            $table->id();
            $table->foreignId('inbox_message_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('claimed_at')->nullable();
            $table->timestamps();

            // Satu pemain hanya menerima satu salinan per pesan
            $table->unique(['inbox_message_id', 'user_id']);
            $table->index(['user_id', 'inbox_message_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inbox_recipients');
        Schema::dropIfExists('inbox_messages');
    }
};
