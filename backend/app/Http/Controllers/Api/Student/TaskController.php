<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\TaskProgressRequest;
use App\Http\Requests\TaskSubmitRequest;
use App\Http\Resources\TaskResource;
use App\Models\OrderAssignment;
use App\Models\Worker;
use App\Services\AssignmentRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    public function companies(Request $request): JsonResponse
    {
        $companies = Worker::query()
            ->where('student_id', $request->user()->id)
            ->where('status', 'active')
            ->with('company.companyProfile')
            ->select('company_id')
            ->get()
            ->unique('company_id')
            ->map(fn ($worker) => [
                'id' => $worker->company_id,
                'name' => $worker->company?->companyProfile?->company_name ?? $worker->company?->name ?? 'Company',
            ])
            ->values();

        return $this->success($companies);
    }

    public function index(Request $request): JsonResponse
    {
        $companyId = $request->query('company_id');
        $query = OrderAssignment::query()
            ->whereHas('worker', function ($q) use ($request, $companyId) {
                $q->where('student_id', $request->user()->id);
                if ($companyId) {
                    $q->where('company_id', $companyId);
                }
            })
            ->with(['clientOrder.company.companyProfile', 'worker.student', 'reviews']);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        } else {
            // Default: exclude cancelled tasks
            $query->where('status', '!=', 'cancelled');
        }

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhere('details', 'like', "%{$search}%")
                  ->orWhereHas('clientOrder', function ($q2) use ($search) {
                      $q2->where('client_name', 'like', "%{$search}%")
                         ->orWhere('title', 'like', "%{$search}%");
                  });
            });
        }

        return $this->paginated($query->latest('id')->paginate(15), TaskResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('worker', fn($q) => $q->where('student_id', $request->user()->id))
            ->with(['clientOrder.company.companyProfile', 'worker.student', 'reviews.reviewer'])
            ->findOrFail($id);

        return $this->success(new TaskResource($assignment), 'Task retrieved');
    }

    public function updateProgress(TaskProgressRequest $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('worker', fn($q) => $q->where('student_id', $request->user()->id))
            ->findOrFail($id);

        $editable = ['assigned', 'in_progress', 'needs_correction'];
        if (!in_array($assignment->status, $editable, true)) {
            return $this->error('This task cannot be updated.', 422);
        }

        $data = $request->validated();

        $assignment->update([
            'progress_percent' => $data['progress_percent'],
            'student_notes' => $data['student_notes'] ?? $assignment->student_notes,
        ]);

        return $this->success(
            new TaskResource($assignment->load(['clientOrder', 'worker.student'])),
            'Task progress updated'
        );
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('worker', fn($q) => $q->where('student_id', $request->user()->id))
            ->findOrFail($id);

        if ($assignment->status !== 'cancelled') {
            return $this->error('Only cancelled tasks can be removed.', 422);
        }

        $assignment->delete();

        return $this->success(null, 'Task removed');
    }

    public function submit(TaskSubmitRequest $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('worker', fn($q) => $q->where('student_id', $request->user()->id))
            ->findOrFail($id);

        $submittable = ['assigned', 'in_progress', 'needs_correction'];
        if (!in_array($assignment->status, $submittable, true)) {
            return $this->error('This task cannot be submitted.', 422);
        }

        $data = $request->validated();

        $assignment->update([
            'status' => 'submitted',
            'submitted_at' => now(),
            'progress_percent' => 100,
            'student_notes' => $data['student_notes'] ?? $assignment->student_notes,
        ]);

        \App\Services\NotificationService::notifyCompanyTaskSubmitted($assignment);

        return $this->success(
            new TaskResource($assignment->load(['clientOrder', 'worker.student'])),
            'Task submitted'
        );
    }
}
