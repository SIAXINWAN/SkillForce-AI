<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBadgeRequest;
use App\Http\Resources\BadgeResource;
use App\Models\Achievement;
use App\Models\Worker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class BadgeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Achievement::query()
            ->whereHas('worker', function ($q) use ($request) {
                $q->where('company_id', $request->user()->id);
            })
            ->with(['worker.student', 'assignment'])
            ->latest('achievements.issued_at');

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('achievements.title', 'like', "%{$search}%")
                    ->orWhere('achievements.description', 'like', "%{$search}%")
                    ->orWhereHas('worker.student', function ($q2) use ($search) {
                        $q2->where('name', 'like', "%{$search}%");
                    });
            });
        }

        if ($type = $request->query('type')) {
            $query->where('achievements.type', $type);
        }

        return $this->paginated($query->paginate(15), BadgeResource::class);
    }

    public function store(StoreBadgeRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $worker = Worker::where('id', $validated['worker_id'])
            ->where('company_id', $request->user()->id)
            ->with('student')
            ->firstOrFail();

        $filePath = $request->file('file')->store('badges', 'public');

        $achievement = Achievement::create([
            'worker_id' => $worker->id,
            'assignment_id' => $validated['assignment_id'] ?? null,
            'title' => $validated['title'],
            'description' => $validated['description'],
            'feedback' => $validated['feedback'] ?? null,
            'type' => $validated['type'],
            'file_type' => $validated['file_type'],
            'file_path' => $filePath,
            'verification_hash' => Str::random(32),
            'issued_at' => now(),
        ]);

        \App\Services\NotificationService::notifyWorkerBadgeIssued($achievement);

        return $this->success(new BadgeResource($achievement), 'Badge issued successfully.', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $badge = Achievement::query()
            ->whereHas('worker', function ($q) use ($request) {
                $q->where('company_id', $request->user()->id);
            })
            ->with(['worker.student', 'worker.company', 'assignment'])
            ->findOrFail($id);

        return $this->success(new BadgeResource($badge), 'Badge retrieved successfully.');
    }

    public function revoke(Request $request, string $id): JsonResponse
    {
        $badge = Achievement::query()
            ->whereHas('worker', function ($q) use ($request) {
                $q->where('company_id', $request->user()->id);
            })
            ->with(['worker.student', 'worker.company', 'assignment'])
            ->findOrFail($id);

        $wasAlreadyRevoked = $badge->status === 'revoked';

        if (! $wasAlreadyRevoked) {
            $badge->update([
                'status' => 'revoked',
                'revoked_at' => now(),
            ]);
        }

        return $this->success(
            new BadgeResource($badge->refresh()->load(['worker.student', 'worker.company', 'assignment'])),
            $wasAlreadyRevoked ? 'Credential is already revoked.' : 'Credential revoked successfully.'
        );
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $badge = Achievement::query()
            ->whereHas('worker', function ($q) use ($request) {
                $q->where('company_id', $request->user()->id);
            })
            ->findOrFail($id);

        if ($badge->file_path) {
            Storage::disk('public')->delete($badge->file_path);
        }

        $badge->delete();

        return $this->success(null, 'Credential deleted successfully.');
    }

    public function download(Request $request, string $id)
    {
        $badge = Achievement::query()
            ->whereHas('worker', function ($q) use ($request) {
                $q->where('company_id', $request->user()->id);
            })
            ->findOrFail($id);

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
