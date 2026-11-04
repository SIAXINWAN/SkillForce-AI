<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class TaskProgressLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'progress_percent' => ['nullable', 'integer', 'between:0,100'],
            'caption' => ['nullable', 'string', 'max:1000'],
            'private_note' => ['nullable', 'string', 'max:2000'],
            'files' => ['nullable', 'array', 'max:5'],
            'files.*' => ['file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ];
    }

    public function withValidator($validator)
    {
        $validator->after(function ($validator) {
            $data = $this->validated();
            $hasContent = !empty($data['progress_percent'])
                || !empty($data['caption'])
                || !empty($data['private_note'])
                || !empty($this->file('files'));

            if (!$hasContent) {
                $validator->errors()->add('__none', 'At least one of progress_percent, caption, private_note, or files is required.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'progress_percent.integer' => 'Progress percent must be an integer.',
            'progress_percent.between' => 'Progress percent must be between 0 and 100.',
            'caption.max' => 'Caption must not exceed 1000 characters.',
            'private_note.max' => 'Private note must not exceed 2000 characters.',
            'files.array' => 'Files must be an array.',
            'files.max' => 'Maximum 5 files per log.',
            'files.*.file' => 'Each item in files must be a file.',
            'files.*.mimes' => 'Only jpg, jpeg, png, webp, pdf files are allowed.',
            'files.*.max' => 'Each file must not exceed 5 MB.',
        ];
    }
}
