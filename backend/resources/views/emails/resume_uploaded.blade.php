@extends('emails.layout')

@section('preheader', "Candidate {$studentName} has attached or updated their resume for {$jobTitle}.")

@section('content')
    <div class="greeting">Hello {{ $companyName }},</div>
    
    <p>Candidate <strong>{{ $studentName }}</strong> has uploaded / updated their resume for <strong>{{ $jobTitle }}</strong>.</p>

    <div class="content-card">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 6px; text-transform: uppercase; font-weight: 600;">Updated Application Document</div>
        <div style="font-size: 16px; font-weight: 700; color: #0f172a;">{{ $studentName }}</div>
        
        <div style="margin-top: 12px; font-size: 13.5px; color: #334155; background: #ffffff; padding: 12px; border-radius: 6px; border: 1px solid #e2e8f0; display: flex; align-items: center; gap: 8px;">
            📄 <strong>Resume File:</strong> {{ $resumeFileName }}
        </div>
    </div>

    <p style="margin-top: 20px;">You can view and preview the updated PDF resume directly within the candidate's application details.</p>

    <div style="text-align: center; margin-top: 25px;">
        <a href="{{ $applicationUrl }}" class="btn-primary" target="_blank">View Candidate & Resume</a>
    </div>
@endsection
