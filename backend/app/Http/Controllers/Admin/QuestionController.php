<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Question;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class QuestionController extends Controller
{
    public const CATEGORIES = ['HTML', 'CSS', 'JavaScript', 'React', 'Laravel', 'SQL'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'category' => ['nullable', Rule::in(self::CATEGORIES)],
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        return response()->json(
            Question::query()
                ->when($request->category, fn ($q, $cat) => $q->where('category', $cat))
                ->when($request->search, fn ($q, $search) => $q->where('question_text', 'like', "%{$search}%"))
                ->orderBy('id')
                ->paginate((int) ($request->per_page ?? 50))
        );
    }

    public function store(Request $request): JsonResponse
    {
        $question = Question::query()->create($this->validated($request));

        return response()->json(['data' => $question], 201);
    }

    public function show(Question $question): JsonResponse
    {
        return response()->json(['data' => $question]);
    }

    public function update(Request $request, Question $question): JsonResponse
    {
        $question->update($this->validated($request, partial: true));

        return response()->json(['data' => $question->fresh()]);
    }

    public function destroy(Question $question): JsonResponse
    {
        $question->delete();

        return response()->json(null, 204);
    }

    private function validated(Request $request, bool $partial = false): array
    {
        $required = $partial ? 'sometimes' : 'required';

        return $request->validate([
            'category' => [$required, Rule::in(self::CATEGORIES)],
            'question_text' => [$required, 'string'],
            'option_a' => [$required, 'string', 'max:255'],
            'option_b' => [$required, 'string', 'max:255'],
            'option_c' => [$required, 'string', 'max:255'],
            'option_d' => [$required, 'string', 'max:255'],
            'correct_answer' => [$required, Rule::in(['A', 'B', 'C', 'D'])],
        ]);
    }
}
