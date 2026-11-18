Hello {{ $companyName }},

A new candidate has submitted an application for your position: {{ $jobTitle }}.

Applicant Details:
- Name: {{ $studentName }}
- Email: {{ $studentEmail }}
- Resume: {{ $hasResume ? 'Attached (PDF available for review)' : 'No resume uploaded' }}
@if(!empty($coverNote))
- Cover Note: "{{ $coverNote }}"
@endif

Review the candidate's application on Talentry:
{{ $applicationUrl }}

--
Talentry - TVET Practical Career & Skill Verification Platform
