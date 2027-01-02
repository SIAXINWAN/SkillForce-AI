<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\ClientOrderRequest;
use App\Http\Resources\ClientOrderResource;
use App\Models\ClientOrder;
use App\Services\AssignmentRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ClientOrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = ClientOrder::query()
            ->where('company_id', $request->user()->id)
            ->withCount('assignments');

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->where(fn($q) => $q
                ->where('title', 'like', "%{$search}%")
                ->orWhere('client_name', 'like', "%{$search}%"));
        }

        return $this->paginated($query->latest('id')->paginate(15), ClientOrderResource::class);
    }

    public function store(ClientOrderRequest $request): JsonResponse
    {
        // The status is never sent by the client: a new order always starts as "new"
        $order = ClientOrder::create([
            ...$request->validated(),
            'company_id' => $request->user()->id,
            'status' => 'new',
        ]);

        return $this->success($this->transform($order), 'Client order created', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return $this->success($this->transform($this->findOwned($request, $id)));
    }

    public function edit(Request $request, string $id): JsonResponse
    {
        $order = ClientOrder::query()
            ->where('company_id', $request->user()->id)
            ->withCount('assignments')
            ->findOrFail($id);

        return $this->success((new ClientOrderResource($order))->resolve());
    }

    public function update(ClientOrderRequest $request, string $id): JsonResponse
    {
        $order = $this->findOwned($request, $id);

        if ($order->status === 'cancelled') {
            return $this->error('Cancelled orders cannot be edited.', 422);
        }

        $order->update($request->validated());

        return $this->success($this->transform($order), 'Client order updated');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $order = $this->findOwned($request, $id);

        if ($order->status !== 'cancelled') {
            return $this->error('Only cancelled orders can be deleted.', 422);
        }

        $order->delete();

        return $this->success(null, 'Client order deleted');
    }

    // POST /company/orders/{id}/cancel
    public function cancel(Request $request, string $id): JsonResponse
    {
        $order = $this->findOwned($request, $id);

        if ($order->status === 'cancelled') {
            return $this->error('This order is already cancelled.', 422);
        }
        if ($order->status === 'completed') {
            return $this->error('Completed orders cannot be cancelled.', 422);
        }
        if ($order->assignments->contains(fn($a) => in_array($a->status, ['submitted', 'approved', 'needs_correction'], true))) {
            return $this->error('Review or approve submitted work before cancelling this order.', 422);
        }

        DB::transaction(function () use ($order) {
            // Cancel the order first, so the observer leaves its status alone afterwards
            $order->update(['status' => 'cancelled']);
            $order->assignments()
                ->whereIn('status', AssignmentRules::CANCELLABLE)
                ->update(['status' => 'cancelled']);
        });

        return $this->success($this->transform($order), 'Client order cancelled');
    }

    private function findOwned(Request $request, string $id): ClientOrder
    {
        return ClientOrder::query()
            ->where('company_id', $request->user()->id)
            ->with(['assignments' => fn($q) => $q->latest('id'), 'assignments.worker.student'])
            ->withCount('assignments')
            ->findOrFail($id);
    }

    private function transform(ClientOrder $order): array
    {
        $order->load(['assignments' => fn($q) => $q->latest('id'), 'assignments.worker.student'])
            ->loadCount('assignments');

        return (new ClientOrderResource($order))->resolve();
    }
}
