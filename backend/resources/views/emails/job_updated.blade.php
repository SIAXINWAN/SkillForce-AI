@extends('emails.layout')

@section('preheader', "{$companyName} has updated details or assessment requirements for {$jobTitle}.")

@section('content')
    <div class="greeting">Hello {{ $studentName }},</div>
    
    <p>Please be advised that <strong>{{ $companyName }}</strong> has recently updated the details or assessment requirements for the vacancy: <strong>{{ $jobTitle }}</strong>.</p>

    <div class="content-card">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 6px; text-transform: uppercase; font-weight: 600;">Position Notice</div>
        <div style="font-size: 16px; font-weight: 700; color: #0f172a;">{{ $jobTitle }}</div>
        <div style="font-size: 13.5px; color: #475569; margin-top: 3px;">Employer: {{ $companyName }}</div>
        
        @if(!empty($changes))
            <div style="margin-top: 14px; padding-top: 12px; border-top: 1px dashed #cbd5e1;">
                <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 8px;">Specific Changes Made by Employer:</div>
                <ul style="margin: 0; padding-left: 20px; color: #1e293b; font-size: 13.5px; line-height: 1.6;">
                    @foreach($changes as $change)
                        <li style="margin-bottom: 4px;"><strong>{{ $change }}</strong></li>
                    @endforeach
                </ul>
            </div>
        @else
            <p style="margin: 12px 0 0; font-size: 13.5px; color: #334155;">
                The employer may have refined the job description, employment duration, or required SkillCam practical assessment modules. Please review the updated job page to ensure your profile and assessments remain aligned.
            </p>
        @endif
    </div>

    <div style="text-align: center; margin-top: 25px;">
        <a href="{{ $jobUrl }}" class="btn-primary" target="_blank">Review Updated Job Vacancy</a>
    </div>
@endsection
