<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AiModelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // Files are required when creating, optional when updating
        $isUpdate = (bool) ($this->route('id') ?? $this->route('ai_model'));
        $file = $isUpdate ? 'nullable' : 'required';
        $modelType = $this->input('model_type', 'single_action');
        $targetLabelRule = ($modelType === 'sop_sequence')
            ? ['nullable', 'string', 'max:255']
            : ($isUpdate ? ['sometimes', 'string', 'max:255'] : ['required', 'string', 'max:255']);

        return [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'model_type' => ['nullable', 'string', 'in:single_action,sop_sequence'],
            'target_label' => $targetLabelRule,
            'status' => ['nullable', 'in:active,inactive'],
            'model_json' => [$file, 'file', 'extensions:json', 'max:2048'],
            'metadata_json' => [$file, 'file', 'extensions:json', 'max:512'],
            'weights_bin' => [$file, 'file', 'extensions:bin', 'max:20480'],
        ];
    }
}
