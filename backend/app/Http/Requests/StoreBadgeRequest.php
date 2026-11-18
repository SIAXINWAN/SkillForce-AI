<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBadgeRequest extends FormRequest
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
            'feedback' => ['nullable', 'string'],
            'type' => ['required', 'string', 'in:badge,certificate'],
            'file_type' => ['required', 'string', 'in:image,pdf'],
            'file' => ['required', 'file', 'max:5120', function ($attribute, $value, $fail) {
                $type = request()->input('type');
                $fileType = request()->input('file_type');

                if ($type === 'badge' && $fileType !== 'image') {
                    $fail('Badge must have an image file type.');
                }
                if ($type === 'certificate' && !in_array($fileType, ['image', 'pdf'])) {
                    $fail('Certificate must have an image or PDF file type.');
                }
            }],
            'worker_id' => ['required', 'integer', 'exists:workers,id'],
            'assignment_id' => ['nullable', 'integer', 'exists:order_assignments,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Badge title is required.',
            'description.required' => 'Description is required.',
            'type.required' => 'Badge type is required.',
            'file_type.required' => 'File type is required.',
            'file.required' => 'Badge file is required.',
            'worker_id.required' => 'Worker is required.',
        ];
    }
}
