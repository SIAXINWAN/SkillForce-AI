@extends('emails.layout')

@section('preheader', "Interview details for {$jobTitle} at {$companyName} scheduled for {$interviewAt}.")

@section('content')
    <div class="greeting">Hello {{ $studentName }},</div>
    
    <p>
        @if($isReschedule)
            <strong>{{ $companyName }}</strong> has updated the interview schedule for your application for <strong>{{ $jobTitle }}</strong>.
        @else
            Great news! <strong>{{ $companyName }}</strong> would like to invite you for an interview for the role of <strong>{{ $jobTitle }}</strong>.
        @endif
    </p>

    <div class="content-card">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 8px; text-transform: uppercase; font-weight: 600;">Interview Details</div>
        
        <table style="width: 100%; border-collapse: collapse;">
            <tr>
                <td style="padding: 7px 0; font-size: 13.5px; color: #64748b; width: 130px;">Company:</td>
                <td style="padding: 7px 0; font-size: 14px; font-weight: 600; color: #0f172a;">{{ $companyName }}</td>
            </tr>
            <tr>
                <td style="padding: 7px 0; font-size: 13.5px; color: #64748b;">Position:</td>
                <td style="padding: 7px 0; font-size: 14px; font-weight: 600; color: #0f172a;">{{ $jobTitle }}</td>
            </tr>
            <tr>
                <td style="padding: 7px 0; font-size: 13.5px; color: #64748b;">Date & Time:</td>
                <td style="padding: 7px 0; font-size: 14px; font-weight: 700; color: #2563eb;">{{ $interviewAt }}</td>
            </tr>
            @if(!empty($interviewDetails))
            <tr>
                <td style="padding: 7px 0; font-size: 13.5px; color: #64748b; vertical-align: top;">Instructions / Location:</td>
                <td style="padding: 7px 0; font-size: 13.5px; color: #1e293b; background: #ffffff; padding: 10px; border-radius: 6px; border: 1px solid #e2e8f0;">
                    {!! nl2br(e($interviewDetails)) !!}
                </td>
            </tr>
            @endif
        </table>
    </div>

    <p style="margin-top: 18px; color: #475569; font-size: 14px;">
        Please make sure to review the location or video link provided above and be ready 5-10 minutes prior to the scheduled time.
    </p>

    <div style="text-align: center; margin-top: 25px;">
        <a href="{{ $applicationUrl }}" class="btn-primary" target="_blank">View Interview & Application Details</a>
    </div>
@endsection
