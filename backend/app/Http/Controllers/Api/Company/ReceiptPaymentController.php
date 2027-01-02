<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\PayExpenseReceiptsRequest;
use App\Http\Resources\ExpenseReceiptResource;
use App\Models\ExpenseReceipt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ReceiptPaymentController extends Controller
{
    public function pay(PayExpenseReceiptsRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $receiptIds = $validated['receipts_id'];
        $proofFile = $request->file('payment_proof_file');

        $receipts = ExpenseReceipt::whereIn('id', $receiptIds)
            ->where('status', 'approved')
            ->get();

        if ($receipts->count() !== count($receiptIds)) {
            return $this->error('Some receipts not found or not approved.', 422);
        }

        // Ensure all receipts belong to same assignment (company-owned)
        $assignmentIds = $receipts->pluck('assignment_id')->unique();
        if ($assignmentIds->count() !== 1) {
            return $this->error('All receipts must belong to the same assignment.', 422);
        }

        $assignmentId = $assignmentIds->first();

        // Verify company ownership
        $assignment = \App\Models\OrderAssignment::query()
            ->where('id', $assignmentId)
            ->whereHas('clientOrder', function ($q) use ($request) {
                $q->where('company_id', $request->user()->id);
            })
            ->firstOrFail();

        // Store payment proof file
        $filePath = $request->file('payment_proof_file')->store('proof_files', 'private');

        // Create payment record
        $payment = \App\Models\ExpensePayment::create([
            'company_id' => $request->user()->id,
            'amount' => $receipts->sum('amount'),
            'payment_proof_file' => $filePath,
            'paid_at' => now(),
        ]);

        // Update all receipts to paid
        $receipts->each(function ($receipt) use ($payment) {
            $receipt->update([
                'status' => 'paid',
                'payment_id' => $payment->id,
            ]);
            \App\Services\NotificationService::notifyWorkerReceiptUpdated($receipt, 'paid');
        });

        return $this->success([
            'payment_id' => $payment->id,
            'amount' => $payment->amount,
            'receipts_count' => $receipts->count(),
        ], 'Payment submitted successfully.');
    }

    public function downloadProof(Request $request, string $id)
    {
        $payment = \App\Models\ExpensePayment::query()
            ->where('id', $id)
            ->where('company_id', $request->user()->id)
            ->firstOrFail();

        if (!$payment->payment_proof_file) {
            return $this->error('No proof file found.', 404);
        }

        $disk = Storage::disk(Storage::disk('private')->exists($payment->payment_proof_file) ? 'private' : 'public');
        if (!$disk->exists($payment->payment_proof_file)) {
            return $this->error('Proof file not found on disk.', 404);
        }

        $ext = pathinfo($payment->payment_proof_file, PATHINFO_EXTENSION);
        $filename = "payment_{$payment->id}_proof." . $ext;

        return $disk->download($payment->payment_proof_file, $filename, [
            'Access-Control-Expose-Headers' => 'Content-Disposition',
        ]);
    }

    public function history(Request $request): JsonResponse
    {
        $query = \App\Models\ExpensePayment::query()
            ->where('company_id', $request->user()->id)
            ->with(['receipts' => fn($q) => $q->with('assignment.clientOrder')])
            ->latest('paid_at');

        $payments = $query->paginate(15);

        $data = $payments->getCollection()->map(function ($payment) {
            return [
                'id' => $payment->id,
                'amount' => (float) $payment->amount,
                'payment_proof_file' => $payment->payment_proof_file,
                'paid_at' => $payment->paid_at?->toISOString(),
                'created_at' => $payment->created_at?->toISOString(),
                'receipts' => $payment->receipts->map(function ($receipt) {
                    return [
                        'id' => $receipt->id,
                        'title' => $receipt->assignment?->title ?? null,
                        'student_name' => $receipt->student?->name ?? null,
                        'amount' => (float) $receipt->amount,
                        'expense_date' => $receipt->expense_date?->format('Y-m-d'),
                        'description' => $receipt->description,
                        'status' => $receipt->status,
                        'receipt_file' => $receipt->receipt_file,
                    ];
                }),
            ];
        });

        return $this->success([
            'items' => $data,
            'pagination' => [
                'current_page' => $payments->currentPage(),
                'last_page' => $payments->lastPage(),
                'per_page' => $payments->perPage(),
                'total' => $payments->total(),
            ],
        ], 'Payment history retrieved successfully.');
    }
}
