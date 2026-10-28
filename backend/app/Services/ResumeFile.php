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

        $stream = fopen(Storage::disk('local')->path($application->resume_path), 'rb');

        abort_unless($stream !== false, 404);

        return response()->streamDownload(
            static function () use ($stream): void {
                fpassthru($stream);
                fclose($stream);
            },
            $application->resume_original_name ?: 'resume',
            ['X-Content-Type-Options' => 'nosniff']
        );
    }
}
