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
        $filePath = $request->file('payment_proof_file')->store('proof_files', 'public');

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

        $path = Storage::disk('public')->path($payment->payment_proof_file);

        if (!file_exists($path)) {
            return $this->error('Proof file not found on disk.', 404);
        }

        $ext = pathinfo($payment->payment_proof_file, PATHINFO_EXTENSION);
        $filename = "payment_{$payment->id}_proof." . $ext;

        return response()->download($path, $filename, [
            'Access-Control-Expose-Headers' => 'Content-Disposition',
        ]);
    }
}
