<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class WorkerUpdateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'availability' => ['sometimes', 'in:available,busy,unavailable'],
            'status' => ['sometimes', 'in:active,inactive'],
        ];
    }
}
