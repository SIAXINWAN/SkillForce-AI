<?php

namespace App\Services;

use App\Models\Application;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class ResumeFile
{
    // Resumes live on the private disk and are only served through authenticated routes
    public static function download(Application $application): StreamedResponse
    {
        abort_unless(
            $application->resume_path && Storage::disk('local')->exists($application->resume_path),
            404
        );

        $path = Storage::disk('local')->path($application->resume_path);
        $stream = fopen($path, 'rb');

        abort_unless($stream !== false, 404);

        $ext = strtolower(pathinfo($application->resume_original_name ?: $application->resume_path, PATHINFO_EXTENSION));
        $contentType = match ($ext) {
            'pdf' => 'application/pdf',
            'doc' => 'application/msword',
            'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            default => mime_content_type($path) ?: 'application/octet-stream',
        };

        return response()->streamDownload(
            static function () use ($stream): void {
                fpassthru($stream);
                fclose($stream);
            },
            $application->resume_original_name ?: 'resume',
            [
                'Content-Type' => $contentType,
                'X-Content-Type-Options' => 'nosniff',
            ]
        );
    }
}
