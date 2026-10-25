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
            'availability' => ['required_without:status', 'in:available,busy,unavailable'],
            'status' => ['required_without:availability', 'in:active,inactive'],
        ];
    }
}
