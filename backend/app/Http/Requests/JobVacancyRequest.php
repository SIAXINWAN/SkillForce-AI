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
            'salary_min' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'salary_max' => [
                'nullable',
                'numeric',
                'min:0',
                'max:9999999',
                Rule::when(filled($this->input('salary_min')), ['gte:salary_min']),
            ],
            'status' => ['required', 'in:draft,open,closed'],
            'closing_date' => ['required', 'date', 'after:today'],

            'assessment_modules' => ['nullable', 'array'],
            'assessment_modules.*.assessment_module_id' => [
                'required',
                'distinct',
                Rule::exists('assessment_modules', 'id')
                    ->where('status', 'active')
                    ->where(function ($query) {
                        $query->whereNull('owner_company_id')
                            ->orWhere('owner_company_id', $this->user()?->id);
                    }),
            ],
            'assessment_modules.*.weight' => ['nullable', 'integer', 'between:1,10'],
            'assessment_modules.*.is_required' => ['nullable', 'boolean'],
            'assessment_modules.*.attempt_limit' => ['required', 'in:one,many'],
            'assessment_modules.*.result_policy' => ['nullable', 'in:last,best', 'required_if:assessment_modules.*.attempt_limit,many'],
            'assessment_modules.*.notify_student_before_retake' => ['nullable', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'closing_date.after' => 'The closing date must be a date after today (earliest allowed date is tomorrow).',
        ];
    }
}
