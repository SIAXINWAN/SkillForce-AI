<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreExpenseReceiptRequest;
use App\Http\Resources\ExpenseReceiptResource;
use App\Models\OrderAssignment;
use App\Models\ExpenseReceipt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ReceiptController extends Controller
{
    public function index(Request $request, string $id = null): JsonResponse
    {
        $query = ExpenseReceipt::query()
            ->where('student_id', $request->user()->id)
            ->with(['assignment.clientOrder', 'assignment.worker.company.companyProfile', 'payment'])
            ->latest('created_at');

        if ($id) {
            $assignment = OrderAssignment::query()
                ->whereHas('worker', fn ($q) => $q->where('student_id', $request->user()->id))
                ->findOrFail($id);
            $query->where('assignment_id', $id);
        }

        if (! $id && ($companyId = $request->query('company_id'))) {
            $query->whereHas('assignment.worker', fn ($q) => $q
                ->where('student_id', $request->user()->id)
                ->where('company_id', $companyId));
        }

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('expense_receipts.description', 'like', "%{$search}%")
                  ->orWhereHas('assignment', function ($q2) use ($search) {
                      $q2->where('title', 'like', "%{$search}%");
                  });
            });
        }

        if ($startDate = $request->query('start_date')) {
            $query->where('expense_receipts.expense_date', '>=', $startDate);
        }

        if ($endDate = $request->query('end_date')) {
            $query->where('expense_receipts.expense_date', '<=', $endDate);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return $this->paginated($query->paginate(15), ExpenseReceiptResource::class);
    }

    public function store(StoreExpenseReceiptRequest $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('worker', fn ($q) => $q->where('student_id', $request->user()->id))
            ->findOrFail($id);

        if (!in_array($assignment->status, ['assigned', 'in_progress', 'needs_correction'], true)) {
            return $this->error('Receipts can only be submitted for assigned, in-progress, or needs-correction assignments.', 422);
        }

        $validated = $request->validated();

        $filePath = $request->file('receipt_file')->store('receipts', 'private');

        $receipt = ExpenseReceipt::create([
            'assignment_id' => $assignment->id,
            'student_id' => $request->user()->id,
            'amount' => $validated['amount'],
            'expense_date' => $validated['expense_date'],
            'description' => $validated['description'],
            'receipt_file' => $filePath,
            'status' => 'pending',
        ]);

        \App\Services\NotificationService::notifyCompanyReceiptSubmitted($receipt);

        return $this->success(new ExpenseReceiptResource($receipt), 'Receipt submitted successfully.', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $receipt = ExpenseReceipt::query()
            ->where('student_id', $request->user()->id)
            ->where('id', $id)
            ->with('assignment.clientOrder')
            ->firstOrFail();

        return $this->success(new ExpenseReceiptResource($receipt), 'Receipt retrieved successfully.');
    }

    public function download(Request $request, string $id)
    {
        $receipt = ExpenseReceipt::query()
            ->where('student_id', $request->user()->id)
            ->where('id', $id)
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

    public function downloadStudentProof(Request $request, string $id)
    {
        $receipt = ExpenseReceipt::query()
            ->where('student_id', $request->user()->id)
            ->where('id', $id)
            ->with('payment')
            ->firstOrFail();

        if (!$receipt->payment?->payment_proof_file) {
            return $this->error('No payment proof file found.', 404);
        }

        $disk = Storage::disk(Storage::disk('private')->exists($receipt->payment->payment_proof_file) ? 'private' : 'public');
        if (!$disk->exists($receipt->payment->payment_proof_file)) {
            return $this->error('Proof file not found on disk.', 404);
        }

        $ext = pathinfo($receipt->payment->payment_proof_file, PATHINFO_EXTENSION);
        $filename = "payment_{$receipt->payment_id}_proof." . $ext;

        return $disk->download($receipt->payment->payment_proof_file, $filename, [
            'Access-Control-Expose-Headers' => 'Content-Disposition',
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $receipt = ExpenseReceipt::query()
            ->where('student_id', $request->user()->id)
            ->where('id', $id)
            ->where('status', 'pending')
            ->firstOrFail();

        if ($receipt->receipt_file) {
            Storage::disk('private')->delete($receipt->receipt_file);
            Storage::disk('public')->delete($receipt->receipt_file);
        }

        $receipt->delete();

        return $this->success(null, 'Receipt deleted successfully.');
    }

    public function confirm(Request $request, string $id): JsonResponse
    {
        $receipt = ExpenseReceipt::query()
            ->where('student_id', $request->user()->id)
            ->where('id', $id)
            ->where('status', 'paid')
            ->firstOrFail();

        $receipt->update([
            'student_confirmed_at' => now(),
        ]);

        return $this->success(new ExpenseReceiptResource($receipt), 'Receipt confirmed successfully.');
    }
}
