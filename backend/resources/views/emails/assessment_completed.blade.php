@extends('emails.layout')

@section('preheader', "Candidate {$studentName} has completed all practical SkillCam assessments for {$jobTitle}.")

@section('content')
    <div class="greeting">Hello {{ $companyName }},</div>
    
    <p>Good news! Candidate <strong>{{ $studentName }}</strong> has completed all required SkillCam visual skill assessments for <strong>{{ $jobTitle }}</strong>.</p>

    <div class="content-card">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 6px; text-transform: uppercase; font-weight: 600;">Assessment Summary</div>
        <div style="font-size: 16px; font-weight: 700; color: #0f172a; margin-bottom: 8px;">{{ $studentName }}</div>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
            <tr>
                <td style="padding: 6px 0; font-size: 13.5px; color: #64748b; width: 140px;">Position:</td>
                <td style="padding: 6px 0; font-size: 13.5px; font-weight: 600; color: #0f172a;">{{ $jobTitle }}</td>
            </tr>
            <tr>
                <td style="padding: 6px 0; font-size: 13.5px; color: #64748b;">Completed Modules:</td>
                <td style="padding: 6px 0; font-size: 13.5px; font-weight: 600; color: #0f172a;">{{ $modulesCount }} module(s)</td>
            </tr>
            <tr>
                <td style="padding: 6px 0; font-size: 13.5px; color: #64748b;">Overall Job Match:</td>
                <td style="padding: 6px 0;">
                    <span class="badge {{ $matchScore >= 70 ? 'badge-green' : 'badge-amber' }}">
                        {{ $matchScore }}% Match Score
                    </span>
                </td>
            </tr>
        </table>
    </div>

    <p style="margin-top: 20px;">The AI Vision verification model and Gemini multimodal synthesis have processed the candidate's performance, physical posture keyframes, and scoring rubrics. You can now inspect their full visual proof of work.</p>

    <div style="text-align: center; margin-top: 25px;">
        <a href="{{ $applicationUrl }}" class="btn-primary" target="_blank">View Candidate SkillCam Proof</a>
    </div>
@endsection
