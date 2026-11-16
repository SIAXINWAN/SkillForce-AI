<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Http\Resources\BadgeResource;
use App\Models\Achievement;
use App\Models\Worker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PortfolioController extends Controller
{
    public function index(string $studentId, Request $request): JsonResponse
    {
        $worker = Worker::where('student_id', $studentId)->first();

        if (!$worker) {
            return $this->paginated(collect([])->paginate(15), BadgeResource::class);
        }

        $query = Achievement::query()
            ->where('worker_id', $worker->id)
            ->with(['worker.company', 'worker.student', 'assignment'])
            ->latest('issued_at');

        if ($type = $request->query('type')) {
            $query->where('type', $type);
        }

        return $this->paginated($query->paginate(15), BadgeResource::class);
    }

    public function show(string $studentId, string $badgeId): JsonResponse
    {
        $worker = Worker::where('student_id', $studentId)->first();

        if (!$worker) {
            return $this->error('Student not found.', 404);
        }

        $badge = Achievement::query()
            ->where('worker_id', $worker->id)
            ->where('id', $badgeId)
            ->with(['worker.company', 'worker.student', 'assignment'])
            ->firstOrFail();

        return $this->success(new BadgeResource($badge), 'Badge retrieved successfully.');
    }
}
