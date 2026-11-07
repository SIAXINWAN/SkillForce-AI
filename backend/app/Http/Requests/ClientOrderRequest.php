<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ClientOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'client_name' => ['required', 'string', 'max:255'],
            'client_contact' => ['nullable', 'string', 'max:255'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:255'],
            'scheduled_date' => ['nullable', 'date'],
            // Only compare with the scheduled date when it was sent
            'deadline' => [
                'nullable',
                'date',
                Rule::when($this->filled('scheduled_date'), ['after_or_equal:scheduled_date']),
            ],
        ];
    }
}
