<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class JobVacancyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string'],
            'requirements' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:255'],
            'employment_type' => ['required', 'in:part_time,contract,full_time'],
            'contract_duration' => ['nullable', 'required_if:employment_type,contract', 'integer', 'min:1', 'max:120'],
            'status' => ['required', 'in:draft,open,closed'],
            'closing_date' => ['nullable', 'date'],

            'assessment_modules' => ['nullable', 'array'],
            'assessment_modules.*.assessment_module_id' => [
                'required',
                'distinct',
                Rule::exists('assessment_modules', 'id')->where('status', 'active'),
            ],
            'assessment_modules.*.weight' => ['nullable', 'integer', 'between:1,10'],
            'assessment_modules.*.is_required' => ['nullable', 'boolean'],
        ];
    }
}
