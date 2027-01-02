<?php

namespace App\Services;

use App\Models\ApplicationAssessmentResult;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

final class AssessmentMediaUrl
{
    public static function for(
        ApplicationAssessmentResult $result,
        string $asset,
        ?int $index = null
    ): ?string {
        $path = match ($asset) {
            'video' => $result->raw_result['video_path'] ?? null,
            'evidence' => $result->evidence_path,
            'frame' => $result->raw_result['captured_frames'][$index]['path'] ?? null,
            default => null,
        };

        if (! is_string($path) || $path === '') {
            return null;
        }

        if (! Storage::disk('private')->exists($path) && ! Storage::disk('public')->exists($path)) {
            return null;
        }

        return URL::temporarySignedRoute(
            'assessment-media.show',
            now()->addMinutes(30),
            [
                'result' => $result->id,
                'asset' => $asset,
                'index' => $index,
                'version' => hash('sha256', $path),
            ]
        );
    }
}
