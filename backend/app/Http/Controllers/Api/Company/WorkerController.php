<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\WorkerUpdateRequest;
use App\Http\Resources\WorkerResource;
use App\Models\Worker;
use App\Services\AssignmentRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $this->ownWorkers($request);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($availability = $request->query('availability')) {
            $query->where('availability', $availability);
        }
        if ($search = $request->query('search')) {
            $query->whereHas('student', fn($q) => $q->where('name', 'like', "%{$search}%"));
        }

        return $this->paginated($query->latest('id')->paginate(15), WorkerResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $worker = $this->ownWorkers($request)->findOrFail($id);
        $worker->load(['assignments' => fn($q) => $q->latest('id'), 'assignments.clientOrder', 'assignments.reviews']);

        return $this->success((new WorkerResource($worker))->resolve());
    }

    // Availability and status are set manually by the company (never changed automatically)
    public function update(WorkerUpdateRequest $request, string $id): JsonResponse
    {
        $worker = $this->ownWorkers($request)->findOrFail($id);
        $worker->update($request->validated());

        return $this->success((new WorkerResource($worker))->resolve(), 'Worker updated');
    }

    private function ownWorkers(Request $request)
    {
        return Worker::query()
            ->where('company_id', $request->user()->id)
            ->with(['student.studentProfile', 'application.jobVacancy'])
            ->withCount([
                'assignments as active_assignments_count' => fn($q) => $q->whereIn('status', AssignmentRules::ACTIVE),
            ]);
    }
}
