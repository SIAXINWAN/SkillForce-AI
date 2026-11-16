<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AssessmentResultRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'assessment_module_id' => ['required', 'integer'],
            // Target-label confidence of every analysed frame, 0-100
            'frame_confidences' => ['required', 'array', 'min:5', 'max:600'],
            'frame_confidences.*' => ['required', 'numeric', 'between:0,100'],
            // Base64 captured screenshot evidence
            'evidence_image' => ['nullable', 'string'],
            // Phase 1 SOP sequence timeline
            'timeline' => ['nullable', 'array'],
            // Phase 2 VLM keyframes (3-5 frames)
            'keyframes' => ['nullable', 'array', 'max:5'],
            'keyframes.*.stage' => ['nullable', 'string'],
            'keyframes.*.time' => ['nullable', 'numeric'],
            'keyframes.*.image' => ['nullable', 'string'],
        ];
    }
}
