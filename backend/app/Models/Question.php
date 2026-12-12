<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Question extends Model
{
    protected $fillable = [
        'category', 'question_text',
        'option_a', 'option_b', 'option_c', 'option_d',
        'correct_answer',
    ];

    /**
     * Soal yang aman dikirim ke frontend (tanpa kunci jawaban).
     *
     * $order menentukan urutan pilihan yang tampil, misalnya "CADB" berarti
     * pilihan A yang tampil = option_c asli, B = option_a asli, dan seterusnya.
     */
    public function toQuizArray(string $order = 'ABCD'): array
    {
        $options = [];

        foreach (str_split($order) as $index => $original) {
            $options[chr(65 + $index)] = $this->{'option_'.strtolower($original)};
        }

        return [
            'id' => $this->id,
            'category' => $this->category,
            'question' => $this->question_text,
            'options' => $options,
        ];
    }

    /**
     * Sama seperti toQuizArray, ditambah kunci jawaban kalau $withHint true
     * (hanya untuk akun admin pemain dengan hak akses answer_hint).
     */
    public function toQuizArrayFor(string $order, bool $withHint): array
    {
        $quiz = $this->toQuizArray($order);

        if ($withHint) {
            $quiz['answer_hint'] = $this->displayedCorrectAnswer($order);
        }

        return $quiz;
    }

    /**
     * Huruf yang tampil di layar untuk jawaban benar, sesuai urutan acak $order.
     */
    public function displayedCorrectAnswer(string $order = 'ABCD'): string
    {
        return chr(65 + strpos($order, $this->correct_answer));
    }

    /**
     * Mengubah huruf yang dipilih pemain di layar menjadi huruf aslinya di database.
     */
    public static function originalLetter(string $displayed, string $order = 'ABCD'): ?string
    {
        $index = ord(strtoupper($displayed)) - 65;

        return $order[$index] ?? null;
    }
}
