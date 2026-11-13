@extends('emails.layout')

@section('content')
    <div class="greeting">Hello {{ $studentName }},</div>
    
    <p>Please be advised that <strong>{{ $companyName }}</strong> has recently updated the details or assessment requirements for the vacancy: <strong>{{ $jobTitle }}</strong>.</p>

    <div class="content-card">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 6px; text-transform: uppercase; font-weight: 600;">Position Notice</div>
        <div style="font-size: 16px; font-weight: 700; color: #0f172a;">{{ $jobTitle }}</div>
        <div style="font-size: 13.5px; color: #475569; margin-top: 3px;">Employer: {{ $companyName }}</div>
        
        <p style="margin: 12px 0 0; font-size: 13.5px; color: #334155;">
            The employer may have refined the job description, employment duration, or required SkillCam practical assessment modules. Please review the updated job page to ensure your profile and assessments remain aligned.
        </p>
    </div>

    <div style="text-align: center; margin-top: 25px;">
        <a href="{{ $jobUrl }}" class="btn-primary" target="_blank">Review Updated Job Vacancy</a>
    </div>
@endsection
