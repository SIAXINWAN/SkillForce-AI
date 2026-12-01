@extends('emails.layout')

@section('content')
    <p class="greeting">Hello {{ $greetingName }},</p>

    <p style="margin: 0 0 16px; color: #334155; font-size: 15px;">
        <strong>{{ $headline }}</strong>
    </p>

    <div class="content-card">
        <p style="margin: 0; color: #1e293b; font-size: 14px; line-height: 1.6;">
            {{ $bodyMessage }}
        </p>

        @if(!empty($metaRows))
            <table style="width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 13px;">
                @foreach($metaRows as $label => $value)
                    <tr>
                        <td style="padding: 6px 0; color: #64748b; width: 140px; vertical-align: top;">{{ $label }}</td>
                        <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">{{ $value }}</td>
                    </tr>
                @endforeach
            </table>
        @endif
    </div>

    @if(!empty($actionUrl) && !empty($actionLabel))
        <div style="text-align: center; margin: 24px 0 8px;">
            <a href="{{ $actionUrl }}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 26px; border-radius: 8px;">
                {{ $actionLabel }}
            </a>
        </div>
    @endif
@endsection
