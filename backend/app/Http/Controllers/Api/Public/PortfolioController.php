<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\PublicBadgeResource;
use App\Models\Achievement;
use App\Models\Worker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PortfolioController extends Controller
{
    public function index(string $studentId, Request $request): JsonResponse
    {
        $worker = Worker::where('student_id', $studentId)->first();

        if (! $worker) {
            return $this->paginated(Achievement::whereNull('id')->paginate(15), PublicBadgeResource::class);
        }

        $query = Achievement::query()
            ->where('worker_id', $worker->id)
            ->with(['worker.company', 'worker.student', 'assignment'])
            ->latest('issued_at');

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }

        return $this->paginated($query->paginate(15), PublicBadgeResource::class);
    }

    public function show(string $studentId, string $badgeId): JsonResponse
    {
        $worker = Worker::where('student_id', $studentId)->first();

        if (! $worker) {
            return $this->error('Student not found.', 404);
        }

        $badge = Achievement::query()
            ->where('worker_id', $worker->id)
            ->where('id', $badgeId)
            ->with(['worker.company', 'worker.student', 'assignment'])
            ->firstOrFail();

        return $this->success(new PublicBadgeResource($badge), 'Badge retrieved successfully.');
    }

    public function download(string $studentId, string $badgeId)
    {
        $worker = Worker::where('student_id', $studentId)->first();

        if (! $worker) {
            return $this->error('Student not found.', 404);
        }

        $badge = Achievement::query()
            ->where('worker_id', $worker->id)
            ->where('id', $badgeId)
            ->firstOrFail();

        if (! $badge->file_path) {
            return $this->error('No badge file found.', 404);
        }

        $path = Storage::disk('public')->path($badge->file_path);

        if (! file_exists($path)) {
            return $this->error('Badge file not found on disk.', 404);
        }

        $ext = pathinfo($badge->file_path, PATHINFO_EXTENSION);
        $filename = "badge_{$badge->id}.{$ext}";

        return response()->download($path, $filename, [
            'Access-Control-Expose-Headers' => 'Content-Disposition',
        ]);
    }
}
