Hello {{ $greetingName }},

{{ $headline }}

{{ $bodyMessage }}

@if(!empty($metaRows))
@foreach($metaRows as $label => $value)
- {{ $label }}: {{ $value }}
@endforeach
@endif

@if(!empty($actionUrl) && !empty($actionLabel))
{{ $actionLabel }}: {{ $actionUrl }}
@endif

-- Talentry Platform
