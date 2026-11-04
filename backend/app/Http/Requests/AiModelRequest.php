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
        $targetLabel = $isUpdate ? 'sometimes' : 'required';

        return [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'target_label' => [$targetLabel, 'string', 'max:255'],
            'status' => ['nullable', 'in:active,inactive'],
            'model_json' => [$file, 'file', 'extensions:json', 'max:2048'],
            'metadata_json' => [$file, 'file', 'extensions:json', 'max:512'],
            'weights_bin' => [$file, 'file', 'extensions:bin', 'max:20480'],
        ];
    }
}
