<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateReceiptStatusRequest;
use App\Http\Resources\ExpenseReceiptResource;
use App\Models\ExpenseReceipt;
use App\Models\OrderAssignment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ReceiptController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $companyId = $request->user()->id;

        $query = ExpenseReceipt::query()
            ->select('expense_receipts.*')
            ->join('order_assignments', 'expense_receipts.assignment_id', '=', 'order_assignments.id')
            ->join('client_orders', 'order_assignments.client_order_id', '=', 'client_orders.id')
            ->where('client_orders.company_id', $companyId)
            ->with(['student', 'assignment', 'payment']);

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('order_assignments.title', 'like', "%{$search}%")
                  ->orWhere('expense_receipts.description', 'like', "%{$search}%");
            });
        }

        if ($startDate = $request->query('start_date')) {
            $query->where('expense_receipts.expense_date', '>=', $startDate);
        }

        if ($endDate = $request->query('end_date')) {
            $query->where('expense_receipts.expense_date', '<=', $endDate);
        }

        if ($status = $request->query('status')) {
            $query->where('expense_receipts.status', $status);
        }

        return $this->paginated($query->latest('expense_receipts.created_at')->paginate(15), ExpenseReceiptResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $receipt = ExpenseReceipt::query()
            ->where('expense_receipts.id', $id)
            ->whereHas('assignment', function ($q) use ($request) {
                $q->whereHas('clientOrder', function ($q2) use ($request) {
                    $q2->where('company_id', $request->user()->id);
                });
            })
            ->firstOrFail();

        return $this->success(new ExpenseReceiptResource($receipt), 'Receipt retrieved successfully.');
    }

    public function download(Request $request, string $id)
    {
        $receipt = ExpenseReceipt::query()
            ->where('expense_receipts.id', $id)
            ->whereHas('assignment', function ($q) use ($request) {
                $q->whereHas('clientOrder', function ($q2) use ($request) {
                    $q2->where('company_id', $request->user()->id);
                });
            })
            ->firstOrFail();

        if (!$receipt->receipt_file) {
            return $this->error('No receipt file found.', 404);
        }

        $disk = Storage::disk(Storage::disk('private')->exists($receipt->receipt_file) ? 'private' : 'public');
        if (!$disk->exists($receipt->receipt_file)) {
            return $this->error('Receipt file not found on disk.', 404);
        }

        $ext = pathinfo($receipt->receipt_file, PATHINFO_EXTENSION);
        $filename = "task_{$receipt->assignment_id}_receipt_{$receipt->id}." . $ext;

        return $disk->download($receipt->receipt_file, $filename, [
            'Access-Control-Expose-Headers' => 'Content-Disposition',
        ]);
    }

    public function approve(Request $request, string $id): JsonResponse
    {
        $receipt = ExpenseReceipt::query()
            ->where('expense_receipts.id', $id)
            ->whereHas('assignment', function ($q) use ($request) {
                $q->whereHas('clientOrder', function ($q2) use ($request) {
                    $q2->where('company_id', $request->user()->id);
                });
            })
            ->firstOrFail();

        if ($receipt->status !== 'pending') {
            return $this->error('Only pending receipts can be approved.', 422);
        }

        $receipt->update([
            'status' => 'approved',
        ]);

        \App\Services\NotificationService::notifyWorkerReceiptUpdated($receipt, 'approved');

        return $this->success(new ExpenseReceiptResource($receipt), 'Receipt approved successfully.');
    }

    public function reject(Request $request, string $id): JsonResponse
    {
        $receipt = ExpenseReceipt::query()
            ->where('expense_receipts.id', $id)
            ->whereHas('assignment', function ($q) use ($request) {
                $q->whereHas('clientOrder', function ($q2) use ($request) {
                    $q2->where('company_id', $request->user()->id);
                });
            })
            ->firstOrFail();

        if ($receipt->status !== 'pending') {
            return $this->error('Only pending receipts can be rejected.', 422);
        }

        $data = $request->validate([
            'company_notes' => 'required|string|max:1000',
        ]);

        $receipt->update([
            'status' => 'rejected',
            'company_notes' => $data['company_notes'],
        ]);

        \App\Services\NotificationService::notifyWorkerReceiptUpdated($receipt, 'rejected');

        return $this->success(new ExpenseReceiptResource($receipt), 'Receipt rejected.');
    }
}
