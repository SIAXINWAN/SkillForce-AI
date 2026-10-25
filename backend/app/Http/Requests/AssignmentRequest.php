<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AssignmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // Create requires the fields, update accepts any subset
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'worker_id' => [
                $required,
                'integer',
                // Only workers of the logged-in company
                Rule::exists('workers', 'id')->where('company_id', $this->user()->id),
            ],
            'title' => [$required, 'string', 'max:255'],
            'details' => ['nullable', 'string'],
            'dispatch_date' => ['nullable', 'date'],
            'dispatch_notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
