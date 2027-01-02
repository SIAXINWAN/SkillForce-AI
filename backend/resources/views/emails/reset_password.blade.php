@extends('emails.layout')

@section('preheader', 'Reset your Talentry account password securely.')

@section('content')
    <div class="greeting">Hello {{ $recipientName }},</div>

    <p>You are receiving this email because we received a password reset request for your Talentry account.</p>

    <div class="content-card" style="text-align: center; padding: 24px;">
        <p style="margin: 0 0 18px; font-size: 14.5px; color: #334155;">
            Click the button below to choose a new password. This reset link will expire in <strong>{{ $expiresInMinutes }} minutes</strong>.
        </p>

        <a href="{{ $resetUrl }}" class="btn-primary" target="_blank" style="display: inline-block; padding: 12px 28px; font-weight: 700; font-size: 14px; text-decoration: none; border-radius: 6px;">
            Reset Password &rarr;
        </a>
    </div>

    <p style="margin-top: 20px; font-size: 13px; color: #64748b; line-height: 1.5;">
        If you did not request a password reset, no further action is required. Your password will remain unchanged and your account is completely safe.
    </p>

    <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; word-break: break-all;">
        If you're having trouble clicking the "Reset Password" button, copy and paste the URL below into your web browser:
        <br>
        <a href="{{ $resetUrl }}" style="color: #2563eb;">{{ $resetUrl }}</a>
    </div>
@endsection
