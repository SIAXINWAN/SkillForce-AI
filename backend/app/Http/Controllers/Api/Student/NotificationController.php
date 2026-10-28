<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Models\ApplicationEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $this->ownNotifications($request)
            ->with('application.jobVacancy.company.companyProfile');

        if ($request->boolean('unread')) {
            $query->whereNull('read_at');
        }

        return $this->paginated($query->latest('id')->paginate(10), NotificationResource::class);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return $this->success([
            'count' => $this->ownNotifications($request)->whereNull('read_at')->count(),
        ]);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $event = $this->ownNotifications($request)->findOrFail($id);

        if ($event->read_at === null) {
            $event->update(['read_at' => now()]);
        }

        return $this->success(null, 'Marked as read');
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $updated = $this->ownNotifications($request)->whereNull('read_at')->update(['read_at' => now()]);

        return $this->success(['updated' => $updated], 'All notifications marked as read');
    }

    // Only notifications of the logged-in student's own applications
    private function ownNotifications(Request $request)
    {
        return ApplicationEvent::query()
            ->where('notify_student', true)
            ->whereHas('application', fn($q) => $q->where('student_id', $request->user()->id));
    }
}
