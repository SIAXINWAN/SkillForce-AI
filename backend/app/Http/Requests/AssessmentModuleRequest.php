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
            'evaluation_scope' => ['nullable', 'string'],
            'ai_model_id' => ['required_unless:evaluation_engine,video_vlm', 'nullable', 'integer', 'exists:ai_models,id'],
            'assessment_type' => ['nullable', 'string', 'in:single_action,sop_sequence'],
            'evaluation_engine' => ['nullable', 'string', 'in:teachable_machine,video_vlm'],
            'target_label' => ['nullable', 'string', 'max:100'],
            'scoring_rubrics' => ['nullable', 'array'],
            'scoring_rubrics.*.title' => ['required_with:scoring_rubrics', 'string', 'max:100'],
            'scoring_rubrics.*.weight' => ['required_with:scoring_rubrics', 'numeric', 'min:0.01', 'max:100'],
            'scoring_rubrics.*.criteria' => ['nullable', 'string', 'max:500'],
            'duration_seconds' => ['required', 'integer', 'between:5,300'],
            'pass_threshold' => ['required', 'numeric', 'between:0,100'],
            'status' => ['required', 'in:active,inactive'],
            'sop_sequence' => ['nullable', 'array'],
            'sop_sequence.*' => ['string', 'max:1000'],
            'attempt_limit' => ['nullable', 'string', 'in:one,many,two,three'],
            'result_policy' => ['nullable', 'string', 'in:highest,last,latest'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $rubrics = $this->input('scoring_rubrics');
            if (is_array($rubrics) && count($rubrics) > 0) {
                $totalWeight = array_reduce($rubrics, fn ($sum, $r) => $sum + (float) ($r['weight'] ?? 0), 0);
                if (abs($totalWeight - 100.0) > 0.01) {
                    $validator->errors()->add(
                        'scoring_rubrics',
                        "The total weight of all rubric items must equal exactly 100% (currently {$totalWeight}%)."
                    );
                }
            }
        });
    }
}
