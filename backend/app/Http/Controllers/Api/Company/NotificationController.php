<?php

namespace App\Http\Controllers\Api\Company;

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
            ->with(['application.student', 'application.jobVacancy.company.companyProfile']);

        if ($request->boolean('unread')) {
            $query->whereNull('company_read_at');
        }

        return $this->paginated($query->latest('id')->paginate(15), NotificationResource::class);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return $this->success([
            'count' => $this->ownNotifications($request)->whereNull('company_read_at')->count(),
        ]);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $event = $this->ownNotifications($request)->findOrFail($id);

        if ($event->company_read_at === null) {
            $event->update(['company_read_at' => now()]);
        }

        return $this->success(null, 'Marked as read');
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $updated = $this->ownNotifications($request)->whereNull('company_read_at')->update(['company_read_at' => now()]);

        return $this->success(['updated' => $updated], 'All notifications marked as read');
    }

    // Only notifications of applications belonging to jobs of the logged-in company
    private function ownNotifications(Request $request)
    {
        return ApplicationEvent::query()
            ->where('notify_company', true)
            ->whereHas('application.jobVacancy', fn($q) => $q->where('company_id', $request->user()->id));
    }
}
