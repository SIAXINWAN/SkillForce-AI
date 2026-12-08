<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class VerifyRegistrationOtpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'otp' => ['required', 'string', 'digits:6'],
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => [
                'required',
                'string',
                Password::min(8)
                    ->letters()
                    ->mixedCase()
                    ->numbers()
                    ->symbols(),
                'confirmed',
            ],
            'role' => ['required', 'in:student,company'],
            'company_name' => ['required_if:role,company', 'nullable', 'string', 'min:2', 'max:150'],
            'terms_accepted' => ['required', 'accepted'],
            'terms_version' => ['required', 'in:talentry-terms-v1.0-2026-12-08'],
        ];
    }

    public function messages(): array
    {
        return [
            'otp.required' => 'Please enter the 6-digit verification code.',
            'otp.digits' => 'The verification code must be exactly 6 digits.',
            'company_name.required_if' => 'Company name is required when registering as a company.',
        ];
    }
}
