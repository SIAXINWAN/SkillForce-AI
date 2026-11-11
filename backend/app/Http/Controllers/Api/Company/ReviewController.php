<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\ReviewRequest;
use App\Http\Resources\AssignmentResource;
use App\Models\OrderAssignment;
use App\Models\PortfolioEntry;
use App\Models\TaskReview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = OrderAssignment::query()
            ->whereHas('clientOrder', fn($q) => $q->where('company_id', $request->user()->id))
            ->with(['clientOrder', 'worker.student'])
            ->latest('id');

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($search = $request->query('search')) {
            $query->where('title', 'like', "%{$search}%");
        }

        return $this->paginated($query->paginate(15), AssignmentResource::class);
    }

    public function storeReview(ReviewRequest $request, string $id): JsonResponse
    {
        $assignment = OrderAssignment::query()
            ->whereHas('clientOrder', fn($q) => $q->where('company_id', $request->user()->id))
            ->findOrFail($id);

        if ($assignment->status !== 'submitted') {
            return $this->error('Only submitted tasks can be reviewed.', 422);
        }

        $data = $request->validated();

        $assignment->update([
            'status' => $data['decision'] === 'approved' ? 'approved' : 'needs_correction',
            'progress_percent' => $data['decision'] === 'correction_requested' ? 0 : $assignment->progress_percent,
        ]);

        $review = TaskReview::create([
            'order_assignment_id' => $assignment->id,
            'reviewer_id' => $request->user()->id,
            'decision' => $data['decision'],
            'feedback' => $data['feedback'],
            'rating' => $data['decision'] === 'approved' ? $data['rating'] : null,
            'reviewed_at' => now(),
        ]);

        if ($data['decision'] === 'approved') {
            PortfolioEntry::create([
                'student_id' => $assignment->worker->student_id,
                'company_id' => $request->user()->id,
                'order_assignment_id' => $assignment->id,
                'title' => $assignment->title,
                'description' => $assignment->details,
                'rating' => $data['rating'],
                'feedback' => $data['feedback'],
                'completed_at' => now(),
            ]);
        }

        // Auto-complete order when all assignments are approved
        $order = $assignment->clientOrder;
        if ($order && $order->assignments->every(fn($a) => $a->status === 'approved')) {
            $order->update(['status' => 'completed']);
        }

        return $this->success([
            'assignment' => new AssignmentResource($assignment->load(['clientOrder', 'worker.student'])),
            'review' => $review,
        ], 'Task reviewed');
    }
}
