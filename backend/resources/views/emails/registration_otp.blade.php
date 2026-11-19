@extends('emails.layout', ['subject' => "Your Talentry Verification Code: {$otp}"])

@section('content')
    <h2 class="greeting">Hello {{ $name }},</h2>
    <p>Thank you for choosing Talentry! To verify your email address and activate your account, please enter the following 6-digit verification code:</p>

    <div style="text-align: center; margin: 28px 0;">
        <div style="display: inline-block; background: #f0f7ff; border: 2px dashed #2563eb; border-radius: 8px; padding: 16px 36px;">
            <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #1e3a8a; font-family: 'Courier New', monospace;">
                {{ $otp }}
            </span>
        </div>
        <p style="margin-top: 10px; font-size: 13px; color: #64748b;">
            This code expires in <strong>10 minutes</strong>.
        </p>
    </div>

    <div class="content-card">
        <strong style="color: #0f172a;">Security Notice:</strong>
        <p style="margin: 4px 0 0; font-size: 13px; color: #475569;">
            Never share this verification code with anyone. Talentry staff will never ask for your code or password.
            If you did not attempt to register on Talentry, you can safely ignore this email.
        </p>
    </div>
@endsection
