Hello {{ $studentName }},

{{ $companyName }} has recently updated the vacancy: {{ $jobTitle }}.

@if(!empty($changes))
Specific Updates Made:
@foreach($changes as $change)
- {{ $change }}
@endforeach
@else
The employer may have refined the job description, employment duration, or required SkillCam practical assessment modules.
@endif

Please review the updated job page:
{{ $jobUrl }}

--
Talentry - TVET Practical Career & Skill Verification Platform
