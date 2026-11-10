<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\TaskProgressLogRequest;
use App\Http\Resources\TaskProgressLogResource;
use App\Models\OrderAssignment;
use App\Models\TaskProgressLog;
use App\Models\TaskProofFile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class TaskProgressLogController extends Controller
{
    public function store(TaskProgressLogRequest $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('worker', fn($q) => $q->where('student_id', $request->user()->id))
            ->findOrFail($id);

        if (!in_array($assignment->status, ['assigned', 'in_progress', 'needs_correction'], true)) {
            return $this->error('This task can no longer be updated.', 422);
        }

        $data = $request->validated();
        $uploadedFiles = $request->file('files');

        $log = TaskProgressLog::create([
            'order_assignment_id' => $assignment->id,
            'progress_percent' => $data['progress_percent'] ?? null,
            'caption' => $data['caption'] ?? null,
            'private_note' => $data['private_note'] ?? null,
        ]);

        $hasCompanyVisible = !empty($data['progress_percent'])
            || !empty($data['caption'])
            || !empty($uploadedFiles);

        if ($hasCompanyVisible) {
            $update = [];
            if (!empty($data['progress_percent'])) {
                $update['progress_percent'] = $data['progress_percent'];
                if ($assignment->status === 'assigned') {
                    $update['status'] = 'in_progress';
                }
            }
            if (!empty($update)) {
                $assignment->update($update);
            }
        }

        if (!empty($uploadedFiles)) {
            foreach ($uploadedFiles as $file) {
                $path = $file->store('task-proofs/' . $assignment->id, 'private');
                TaskProofFile::create([
                    'task_progress_log_id' => $log->id,
                    'path' => $path,
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType(),
                    'size_bytes' => $file->getSize(),
                ]);
            }
        }

        $log->load('proofFiles');

        return $this->success([
            'log' => new TaskProgressLogResource($log),
            'task' => $assignment->load(['progressLogs.proofFiles']),
        ], 'Progress log created', 201);
    }

    public function index(Request $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('worker', fn($q) => $q->where('student_id', $request->user()->id))
            ->findOrFail($id);

        $logs = TaskProgressLog::query()
            ->where('order_assignment_id', $assignment->id)
            ->with('proofFiles')
            ->latest('created_at')
            ->paginate(15);

        return $this->paginated($logs, TaskProgressLogResource::class);
    }

    public function downloadStudent(Request $request, string $id): JsonResponse|Response
    {
        $file = TaskProofFile::query()
            ->where('id', $id)
            ->whereHas('taskProgressLog.orderAssignment.worker', fn($q) => $q->where('student_id', $request->user()->id))
            ->firstOrFail();

        return Storage::disk('private')->download($file->path, $file->original_name, [
            'Content-Disposition' => 'attachment; filename="' . $file->original_name . '"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function companyIndex(Request $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('clientOrder', fn($q) => $q->where('company_id', $request->user()->id))
            ->findOrFail($id);

        $logs = TaskProgressLog::query()
            ->where('order_assignment_id', $assignment->id)
            ->with('proofFiles')
            ->latest('created_at')
            ->paginate(15);

        $items = $logs->getCollection()->map(function ($log) {
            $log->makeHidden(['private_note']);
            return $log;
        });

        return $this->paginated($logs, TaskProgressLogResource::class);
    }

    public function downloadCompany(Request $request, string $id): JsonResponse|Response
    {
        $file = TaskProofFile::query()
            ->where('id', $id)
            ->whereHas('taskProgressLog.orderAssignment.clientOrder', fn($q) => $q->where('company_id', $request->user()->id))
            ->firstOrFail();

        return Storage::disk('private')->download($file->path, $file->original_name, [
            'Content-Disposition' => 'attachment; filename="' . $file->original_name . '"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
