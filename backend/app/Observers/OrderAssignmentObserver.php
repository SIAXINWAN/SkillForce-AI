<?php

namespace App\Observers;

use App\Models\ClientOrder;
use App\Models\OrderAssignment;
use App\Services\OrderStatusCalculator;

// Keeps client_orders.status in sync whenever an assignment is created, changed or deleted
class OrderAssignmentObserver
{
    public function saved(OrderAssignment $assignment): void
    {
        $this->syncOrder($assignment);
    }

    public function deleted(OrderAssignment $assignment): void
    {
        $this->syncOrder($assignment);
    }

    private function syncOrder(OrderAssignment $assignment): void
    {
        $order = ClientOrder::find($assignment->client_order_id);

        // A cancelled order stays cancelled
        if (! $order || $order->status === 'cancelled') {
            return;
        }

        $status = OrderStatusCalculator::calculate($order->assignments()->pluck('status')->all());

        if ($order->status !== $status) {
            $order->update(['status' => $status]);
        }
    }
}
