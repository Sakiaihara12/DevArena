<?php

use App\Http\Controllers\Admin\AuthController as AdminAuthController;
use App\Http\Controllers\Admin\CardController as AdminCardController;
use App\Http\Controllers\Admin\QuestionController as AdminQuestionController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CardController;
use App\Http\Controllers\DeckCardController;
use App\Http\Controllers\DeckController;
use App\Http\Controllers\MatchController;
use App\Http\Controllers\QuestionController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\UserInventoryController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Auth: dibatasi 5 percobaan per menit per IP, hitungan login & register terpisah
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:5,1,register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1,login');
Route::post('/admin/login', [AdminAuthController::class, 'login'])->middleware('throttle:5,1,admin-login');

Route::get('/questions/random', [QuestionController::class, 'random']);
Route::get('/questions', [QuestionController::class, 'getallquestions']);

// Pemain: hanya token dari tabel users
Route::middleware(['auth:sanctum', 'player'])->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::get('/users', [UserController::class, 'index']);

    // Kartu hanya dibaca pemain. Membuat/mengubah kartu lewat /api/admin/cards.
    Route::get('/cards', [CardController::class, 'index']);

    Route::get('/decks', [DeckController::class, 'index']);
    Route::post('/decks', [DeckController::class, 'store']);

    Route::get('/deck-cards', [DeckCardController::class, 'index']);
    Route::post('/deck-cards', [DeckCardController::class, 'store']);

    Route::post('/decks/{id}/activate', [DeckController::class, 'activate']);
    Route::delete('/deck-cards/{id}', [DeckCardController::class, 'destroy']);

    Route::get('/user-inventories', [UserInventoryController::class, 'index']);

    // Match: lobby (waiting) -> battle (ongoing) -> hasil (finished)
    Route::get('/matches', [MatchController::class, 'index']);
    Route::post('/matches', [MatchController::class, 'store']);
    Route::get('/matches/history', [MatchController::class, 'history']);
    Route::get('/matches/{roomCode}', [MatchController::class, 'show']);
    Route::post('/matches/{roomCode}/join', [MatchController::class, 'join']);
    Route::post('/matches/{roomCode}/leave', [MatchController::class, 'leave']);
});

// Admin: hanya token dari tabel admins
Route::middleware(['auth:sanctum', 'admin'])->prefix('admin')->group(function () {
    Route::get('/cards', [CardController::class, 'index']);
    Route::post('/cards', [CardController::class, 'store']);

    Route::post('/user-inventories', [UserInventoryController::class, 'store']);
});

// Admin (tabel `admins`, guard `admin`)
Route::prefix('admin')->name('admin.')->group(function () {
    Route::post('/login', [AdminAuthController::class, 'login']);

    Route::middleware('auth:admin')->group(function () {
        Route::get('/me', [AdminAuthController::class, 'me']);
        Route::post('/logout', [AdminAuthController::class, 'logout']);

        Route::apiResource('cards', AdminCardController::class);
        Route::apiResource('questions', AdminQuestionController::class);
    });
});
