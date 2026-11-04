<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'decision' => ['required', 'in:approved,correction_requested'],
            'feedback' => ['required', 'string'],
            'rating' => ['required_if:decision,approved', 'integer', 'between:1,5'],
        ];
    }
}
