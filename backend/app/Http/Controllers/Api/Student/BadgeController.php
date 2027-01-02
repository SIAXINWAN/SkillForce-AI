<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\BadgeResource;
use App\Http\Resources\PublicBadgeResource;
use App\Models\Achievement;
use App\Models\Worker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class BadgeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $worker = Worker::where('student_id', $request->user()->id)->first();

        if (! $worker) {
            return $this->paginated(Achievement::whereNull('id')->paginate(15), BadgeResource::class);
        }

        $query = Achievement::query()
            ->where('worker_id', $worker->id)
            ->with(['worker.company', 'assignment'])
            ->latest('issued_at');

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }

        return $this->paginated($query->paginate(15), BadgeResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $worker = Worker::where('student_id', $request->user()->id)->first();

        if (! $worker) {
            return $this->error('Worker not found.', 404);
        }

        $badge = Achievement::query()
            ->where('worker_id', $worker->id)
            ->where('id', $id)
            ->with(['worker.company', 'assignment'])
            ->firstOrFail();

        return $this->success(new BadgeResource($badge), 'Badge retrieved successfully.');
    }

    public function download(Request $request, string $id)
    {
        $worker = Worker::where('student_id', $request->user()->id)->first();

        if (! $worker) {
            return $this->error('Worker not found.', 404);
        }

        $badge = Achievement::query()
            ->where('worker_id', $worker->id)
            ->where('id', $id)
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

    public function verify(string $hash): JsonResponse
    {
        $badge = Achievement::query()
            ->where('verification_hash', $hash)
            ->with(['worker.student', 'worker.company', 'assignment'])
            ->firstOrFail();

        return $this->success(new PublicBadgeResource($badge), 'Credential record retrieved successfully.');
    }
}
