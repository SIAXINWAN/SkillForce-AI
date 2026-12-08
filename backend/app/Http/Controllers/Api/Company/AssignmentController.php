<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssignmentRequest;
use App\Http\Resources\AssignmentResource;
use App\Models\ClientOrder;
use App\Models\OrderAssignment;
use App\Models\Worker;
use App\Services\AssignmentRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AssignmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $this->ownAssignments($request);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($orderId = $request->query('order_id')) {
            $query->where('client_order_id', $orderId);
        }
        if ($workerId = $request->query('worker_id')) {
            $query->where('worker_id', $workerId);
        }
        if ($search = $request->query('search')) {
            $query->where('title', 'like', "%{$search}%");
        }

        return $this->paginated($query->latest('id')->paginate(15), AssignmentResource::class);
    }

    // POST /company/orders/{id}/assignments
    public function store(AssignmentRequest $request, string $orderId): JsonResponse
    {
        $order = ClientOrder::where('company_id', $request->user()->id)->findOrFail($orderId);

        if ($order->status === 'cancelled') {
            return $this->error("Assignments cannot be added to a cancelled order.", 422);
        }

        if ($order->status === 'completed') {
            $order->update(['status' => 'in_progress']);
        }

        // The request rule already guarantees that the worker belongs to this company
        $worker = Worker::where('company_id', $request->user()->id)->findOrFail($request->validated('worker_id'));

        if ($problem = $this->workerProblem($worker)) {
            return $this->error($problem, 422);
        }

        $data = $request->safe()->only(['title', 'details', 'dispatch_date', 'dispatch_notes']);
        $normalizedTitle = trim((string) ($data['title'] ?? ''));
        if ($order->assignments()->whereRaw('LOWER(title) = ?', [mb_strtolower($normalizedTitle)])->exists()) {
            return $this->error('An assignment with this title already exists in this order.', 422);
        }

        $assignment = $order->assignments()->create([
            ...$data,
            'worker_id' => $worker->id,
            'status' => 'assigned',
            'progress_percent' => 0,
        ]);

        \App\Services\NotificationService::notifyWorkerTaskAssigned($assignment);

        return $this->success($this->transform($assignment), 'Assignment created', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return $this->success($this->transform($this->findOwned($request, $id)));
    }

    public function update(AssignmentRequest $request, string $id): JsonResponse
    {
        $assignment = $this->findOwned($request, $id);

        if (! in_array($assignment->status, AssignmentRules::CANCELLABLE, true)) {
            return $this->error('This assignment can no longer be edited.', 422);
        }

        $data = $request->validated();

        if (isset($data['worker_id']) && (int) $data['worker_id'] !== $assignment->worker_id) {
            if ($assignment->status !== 'assigned') {
                return $this->error('The worker can only be changed before the student starts working.', 422);
            }

            $worker = Worker::where('company_id', $request->user()->id)->findOrFail($data['worker_id']);

            if ($problem = $this->workerProblem($worker)) {
                return $this->error($problem, 422);
            }
        }

        $assignment->update($data);

        return $this->success($this->transform($assignment), 'Assignment updated');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $assignment = $this->findOwned($request, $id);

        if (AssignmentRules::everSubmitted($assignment)) {
            return $this->error('This assignment has submitted work or reviews. Cancel it instead of deleting it.', 422);
        }

        $assignment->delete();

        return $this->success(null, 'Assignment deleted');
    }

    // POST /company/assignments/{id}/cancel
    public function cancel(Request $request, string $id): JsonResponse
    {
        $assignment = $this->findOwned($request, $id);

        if (! in_array($assignment->status, AssignmentRules::CANCELLABLE, true)) {
            return $this->error('Only assignments that are not submitted or approved can be cancelled.', 422);
        }

        // Always update through the model so the observer keeps the order status in sync
        $assignment->update(['status' => 'cancelled']);

        return $this->success($this->transform($assignment), 'Assignment cancelled');
    }

    // Ownership path: assignment -> client order -> company
    private function ownAssignments(Request $request)
    {
        return OrderAssignment::query()
            ->whereHas('clientOrder', fn($q) => $q->where('company_id', $request->user()->id))
            ->with(['clientOrder', 'worker.student', 'reviews']);
    }

    private function findOwned(Request $request, string $id): OrderAssignment
    {
        return $this->ownAssignments($request)->findOrFail($id);
    }

    private function workerProblem(Worker $worker): ?string
    {
        if ($worker->status !== 'active') {
            return 'This worker is inactive and cannot be assigned.';
        }
        if ($worker->availability === 'unavailable') {
            return 'This worker is unavailable and cannot be assigned.';
        }

        return null;
    }

    private function transform(OrderAssignment $assignment): array
    {
        return (new AssignmentResource($assignment->load(['clientOrder', 'worker.student'])))->resolve();
    }
}
