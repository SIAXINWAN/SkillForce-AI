@extends('emails.layout')

@section('preheader', "Your application status for {$jobTitle} at {$companyName} has been updated.")

@section('content')
    <div class="greeting">Hello {{ $studentName }},</div>
    
    <p>We are writing to update you on your application for <strong>{{ $jobTitle }}</strong> at <strong>{{ $companyName }}</strong>.</p>

    <div class="content-card">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 6px; text-transform: uppercase; font-weight: 600;">Application Status Update</div>
        
        <div style="margin-bottom: 12px;">
            @if($status === 'shortlisted')
                <span class="badge badge-blue">Shortlisted</span>
            @elseif($status === 'hired')
                <span class="badge badge-green">Hired / Offer Accepted</span>
            @elseif($status === 'rejected')
                <span class="badge" style="background-color: #fee2e2; color: #991b1b;">Not Selected</span>
            @else
                <span class="badge badge-blue">{{ ucfirst($status) }}</span>
            @endif
        </div>

        <div style="font-size: 14.5px; color: #1e293b; line-height: 1.6;">
            {{ $statusMessage }}
        </div>
    </div>

    @if($status === 'shortlisted')
        <p style="margin-top: 18px; color: #475569; font-size: 14px;">
            The employer is reviewing your application and skill profile. Stay tuned for further communications or potential interview scheduling.
        </p>
    @elseif($status === 'hired')
        <p style="margin-top: 18px; color: #15803d; font-size: 14px; font-weight: 500;">
            Congratulations on your new role! You can now check your work assignments and progress directly inside Talentry under &ldquo;My Tasks&rdquo;.
        </p>
    @elseif($status === 'rejected')
        <p style="margin-top: 18px; color: #64748b; font-size: 13.5px;">
            Although you were not selected for this specific opening, we encourage you to continue applying for other exciting opportunities on the Talentry Job Board.
        </p>
    @endif

    <div style="text-align: center; margin-top: 25px;">
        <a href="{{ $applicationUrl }}" class="btn-primary" target="_blank">View Application Details</a>
    </div>
@endsection
