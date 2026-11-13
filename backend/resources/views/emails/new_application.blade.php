@extends('emails.layout')

@section('preheader', "A new candidate has submitted an application for {$jobTitle}. Open to review details.")

@section('content')
    <div class="greeting">Hello {{ $companyName }},</div>
    
    <p>A new candidate has submitted an application for your position <strong>{{ $jobTitle }}</strong>.</p>

    <div class="content-card">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 6px; text-transform: uppercase; font-weight: 600;">Applicant Details</div>
        <div style="font-size: 16px; font-weight: 700; color: #0f172a;">{{ $studentName }}</div>
        <div style="font-size: 13.5px; color: #475569; margin-top: 2px;">Email: {{ $studentEmail }}</div>
        
        @if(!empty($coverNote))
            <div style="margin-top: 14px; padding-top: 12px; border-top: 1px dashed #cbd5e1;">
                <div style="font-size: 12.5px; font-weight: 600; color: #475569; margin-bottom: 4px;">Candidate Cover Note:</div>
                <div style="font-size: 13.5px; color: #334155; font-style: italic; background: #ffffff; padding: 10px; border-radius: 6px; border: 1px solid #e2e8f0;">
                    &ldquo;{{ $coverNote }}&rdquo;
                </div>
            </div>
        @endif

        <div style="margin-top: 12px; font-size: 13px; color: #475569;">
            <strong>Resume:</strong> {{ $hasResume ? 'Attached (PDF available for review)' : 'No resume uploaded' }}
        </div>
    </div>

    <p style="margin-top: 20px;">You can review this application, inspect their profile, and monitor their SkillCam practical assessment results directly on Talentry.</p>

    <div style="text-align: center; margin-top: 25px;">
        <a href="{{ $applicationUrl }}" class="btn-primary" target="_blank">Review Candidate Application</a>
    </div>
@endsection
