<?php

use App\Http\Controllers\Admin\AuthController as AdminAuthController;
use App\Http\Controllers\Admin\CardController as AdminCardController;
use App\Http\Controllers\Admin\InboxController as AdminInboxController;
use App\Http\Controllers\Admin\PlayerController as AdminPlayerController;
use App\Http\Controllers\Admin\SummaryController as AdminSummaryController;
use App\Http\Controllers\Admin\QuestionController as AdminQuestionController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CardController;
use App\Http\Controllers\DeckCardController;
use App\Http\Controllers\DailyLoginController;
use App\Http\Controllers\DeckController;
use App\Http\Controllers\GachaController;
use App\Http\Controllers\InboxController;
use App\Http\Controllers\MatchController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\QuestionController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\UserInventoryController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\LeaderboardController;

// Auth: dibatasi 5 percobaan per menit per IP, hitungan login & register terpisah
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1,register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1,login');
Route::post('/admin/login', [AdminAuthController::class, 'login'])->middleware('throttle:5,1,admin-login');

// Pemain: hanya token dari tabel users
Route::middleware(['auth:sanctum', 'player'])->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::patch('/profile', [ProfileController::class, 'update']);
    Route::post('/profile/avatar', [ProfileController::class, 'uploadAvatar']);
    Route::delete('/profile/avatar', [ProfileController::class, 'deleteAvatar']);

    Route::get('/daily', [DailyLoginController::class, 'index']);
    Route::post('/daily/claim-all', [DailyLoginController::class, 'claimAll']);
    Route::post('/daily/{day}/claim', [DailyLoginController::class, 'claim'])->whereNumber('day');
    Route::get('/leaderboard', [LeaderboardController::class, 'index']);

    // Inbox: pesan / hadiah dari admin, hanya milik pemain yang login
    Route::get('/inbox', [InboxController::class, 'index']);
    Route::post('/inbox/claim-all', [InboxController::class, 'claimAll']);
    Route::post('/inbox/{id}/read', [InboxController::class, 'read'])->whereNumber('id');
    Route::post('/inbox/{id}/claim', [InboxController::class, 'claim'])->whereNumber('id');

    Route::get('/users', [UserController::class, 'index']);

    // Bank soal (tanpa kunci jawaban)
    Route::get('/questions/random', [QuestionController::class, 'random']);
    Route::get('/questions', [QuestionController::class, 'getallquestions']);

    // Kartu hanya dibaca pemain. Membuat/mengubah kartu lewat /api/admin/cards.
    Route::get('/cards', [CardController::class, 'index']);

    Route::get('/decks', [DeckController::class, 'index']);
    Route::post('/decks', [DeckController::class, 'store']);
    Route::post('/decks/{id}/activate', [DeckController::class, 'activate']);
    Route::post('/decks/{id}/duplicate', [DeckController::class, 'duplicate']);
    Route::delete('/decks/{id}', [DeckController::class, 'destroy']);
    Route::delete('/decks/{id}/cards', [DeckController::class, 'clear']);

    Route::get('/deck-cards', [DeckCardController::class, 'index']);
    Route::post('/deck-cards', [DeckCardController::class, 'store']);
    Route::delete('/deck-cards/{id}', [DeckCardController::class, 'destroy']);

    Route::get('/user-inventories', [UserInventoryController::class, 'index']);
    Route::post('/user-inventories/{id}/upgrade', [UserInventoryController::class, 'upgrade']);

    Route::get('/gacha', [GachaController::class, 'info']);
    Route::post('/gacha/pull', [GachaController::class, 'pull']);

    // Match: lobby (waiting) -> battle (ongoing) -> hasil (finished)
    Route::get('/matches', [MatchController::class, 'index']);
    Route::post('/matches', [MatchController::class, 'store']);
    Route::post('/matches/bot', [MatchController::class, 'storeBot']);
    Route::get('/matches/history', [MatchController::class, 'history']);
    Route::get('/matches/{roomCode}', [MatchController::class, 'show']);
    Route::post('/matches/{roomCode}/join', [MatchController::class, 'join']);
    Route::post('/matches/{roomCode}/leave', [MatchController::class, 'leave']);

    // Battle
    Route::post('/matches/{roomCode}/play', [MatchController::class, 'play']);
    Route::post('/matches/{roomCode}/answer', [MatchController::class, 'answer']);
    Route::post('/matches/{roomCode}/end-turn', [MatchController::class, 'endTurn']);
    Route::post('/matches/{roomCode}/surrender', [MatchController::class, 'surrender']);
});

// Admin: token dari tabel admins (guard admin).
// Guard sanctum ikut dicek supaya token pemain mendapat 403 (bukan admin), bukan 401.
Route::middleware(['auth:admin,sanctum', 'admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/me', [AdminAuthController::class, 'me']);
    Route::post('/logout', [AdminAuthController::class, 'logout']);

    Route::get('/summary', [AdminSummaryController::class, 'index']);
    Route::get('/players', [AdminPlayerController::class, 'index']);
    Route::get('/players/{player}', [AdminPlayerController::class, 'show'])->whereNumber('player');
    Route::get('/inbox', [AdminInboxController::class, 'index']);
    Route::post('/inbox', [AdminInboxController::class, 'store']);
    Route::apiResource('cards', AdminCardController::class);
    Route::apiResource('questions', AdminQuestionController::class);

    Route::post('/user-inventories', [UserInventoryController::class, 'store']);
});