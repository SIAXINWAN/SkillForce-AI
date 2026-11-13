<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $subject ?? 'Notification from Talentry' }}</title>
    <style>
        body, table, td, p, a, li, blockquote {
            -webkit-text-size-adjust: 100%;
            -ms-text-size-adjust: 100%;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            line-height: 1.6;
        }
        body {
            margin: 0;
            padding: 0;
            background-color: #f1f5f9;
            color: #334155;
        }
        .email-wrapper {
            width: 100%;
            background-color: #f1f5f9;
            padding: 30px 15px;
        }
        .email-container {
            max-width: 580px;
            margin: 0 auto;
            background: #ffffff;
            border-radius: 10px;
            overflow: hidden;
            border: 1px solid #e2e8f0;
            box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
        }
        .email-header {
            background-color: #1e3a8a;
            padding: 24px 30px;
            text-align: left;
        }
        .brand-title {
            color: #ffffff;
            font-size: 22px;
            font-weight: 700;
            letter-spacing: -0.5px;
            margin: 0;
        }
        .brand-subtitle {
            color: #93c5fd;
            font-size: 13px;
            margin: 4px 0 0;
        }
        .email-body {
            padding: 30px;
        }
        .greeting {
            font-size: 17px;
            font-weight: 600;
            color: #0f172a;
            margin: 0 0 16px;
        }
        .content-card {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 18px 20px;
            margin: 20px 0;
        }
        .badge {
            display: inline-block;
            padding: 4px 10px;
            border-radius: 9999px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
        }
        .badge-blue {
            background-color: #dbeafe;
            color: #1e40af;
        }
        .badge-green {
            background-color: #dcfce7;
            color: #15803d;
        }
        .badge-amber {
            background-color: #fef3c7;
            color: #92400e;
        }
        .btn-primary {
            display: inline-block;
            background-color: #2563eb;
            color: #ffffff !important;
            padding: 12px 26px;
            font-size: 14px;
            font-weight: 600;
            text-decoration: none;
            border-radius: 6px;
            margin-top: 10px;
        }
        .email-footer {
            padding: 20px 30px 25px;
            background-color: #f8fafc;
            border-top: 1px solid #e2e8f0;
            text-align: center;
            font-size: 12px;
            color: #64748b;
            line-height: 1.5;
        }
        .footer-note {
            margin: 6px 0 0;
            color: #94a3b8;
        }
    </style>
</head>
<body>
    <!-- Preheader (Hidden snippet for inbox list preview) -->
    <div style="display: none; max-height: 0px; overflow: hidden; mso-hide: all; font-size: 1px; line-height: 1px; color: #f1f5f9;">
        @yield('preheader', 'Official notification from Talentry TVET Platform.')
    </div>

    <div class="email-wrapper">
        <div class="email-container">
            <!-- Header -->
            <div class="email-header" style="background-color: #0f172a; padding: 22px 30px; text-align: left;">
                @if(isset($message) && file_exists(public_path('talentry-white-logo.png')))
                    <img src="{{ $message->embed(public_path('talentry-white-logo.png')) }}" alt="Talentry" style="height: 54px; width: auto; max-width: 260px; display: block; border: 0;" />
                @else
                    <div class="brand-title" style="color: #ffffff; font-size: 24px; font-weight: 800; letter-spacing: 0.5px; margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                        TAL<span style="color: #38bdf8;">E</span>NTRY
                    </div>
                    <div class="brand-subtitle" style="color: #93c5fd; font-size: 12px; margin-top: 5px; font-weight: 500;">
                        TVET Practical Career & Skill Verification Platform
                    </div>
                @endif
            </div>

            <!-- Body -->
            <div class="email-body">
                @yield('content')
            </div>

            <!-- Footer -->
            <div class="email-footer">
                <p style="margin: 0;">This is an automated notification from <strong>Talentry</strong>.</p>
                <p class="footer-note">You are receiving this message because you have an account or active application associated with this email address.</p>
                <p style="margin: 10px 0 0; color: #cbd5e1; font-size: 11px;">&copy; {{ date('Y') }} Talentry. All rights reserved.</p>
            </div>
        </div>
    </div>
</body>
</html>
