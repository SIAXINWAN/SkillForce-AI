<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AssessmentModuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'instruction' => ['required', 'string'],
            'ai_model_id' => ['required', 'integer', 'exists:ai_models,id'],
            'duration_seconds' => ['required', 'integer', 'between:5,60'],
            'pass_threshold' => ['required', 'numeric', 'between:0,100'],
            'status' => ['required', 'in:active,inactive'],
        ];
    }
}
