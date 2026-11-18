Hello {{ $studentName }},

{{ $isReschedule ? 'Your interview schedule has been updated.' : 'You have been invited for an interview!' }}

Position: {{ $jobTitle }}
Company: {{ $companyName }}
Date & Time: {{ $interviewAt }}
@if(!empty($interviewDetails))
Instructions:
{{ $interviewDetails }}
@endif

Check your interview details on Talentry:
{{ $applicationUrl }}

--
Talentry - TVET Practical Career & Skill Verification Platform
