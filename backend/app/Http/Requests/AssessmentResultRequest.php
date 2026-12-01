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
            'video' => ['required', 'file', 'mimetypes:video/webm,video/mp4,video/x-matroska,video/quicktime', 'max:25600'],
            'frame_confidences' => ['prohibited'],
            'timeline' => ['prohibited'],
            'keyframes' => ['prohibited'],
            'evidence_image' => ['prohibited'],
            'video_snapshots' => ['prohibited'],
        ];
    }
}
