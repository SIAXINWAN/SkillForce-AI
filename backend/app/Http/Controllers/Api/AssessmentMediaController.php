<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ApplicationAssessmentResult;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AssessmentMediaController extends Controller
{
    public function show(Request $request, int $result, string $asset, ?int $index = null): BinaryFileResponse
    {
        $assessmentResult = ApplicationAssessmentResult::findOrFail($result);
        $path = match ($asset) {
            'video' => $assessmentResult->raw_result['video_path'] ?? null,
            'evidence' => $assessmentResult->evidence_path,
            'frame' => $assessmentResult->raw_result['captured_frames'][$index]['path'] ?? null,
            default => null,
        };

        abort_unless(is_string($path) && $path !== '', 404);
        abort_unless(
            is_string($request->query('version'))
                && hash_equals($request->query('version'), hash('sha256', $path)),
            404
        );
        $disk = Storage::disk('private')->exists($path) ? Storage::disk('private') : Storage::disk('public');
        abort_unless($disk->exists($path), 404);

        $fullPath = $disk->path($path);
        $mimeType = mime_content_type($fullPath) ?: 'application/octet-stream';

        return response()->file($fullPath, [
            'Content-Type' => $mimeType,
            'Cache-Control' => 'private, max-age=60',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
