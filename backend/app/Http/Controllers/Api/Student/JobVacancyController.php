<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\JobVacancyResource;
use App\Models\JobVacancy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobVacancyController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $this->openJobs();

        if ($search = $request->query('search')) {
            $query->where(fn($q) => $q
                ->where('title', 'like', "%{$search}%")
                ->orWhere('location', 'like', "%{$search}%"));
        }
        if ($type = $request->query('employment_type')) {
            $query->where('employment_type', $type);
        }

        return $this->paginated($query->latest('id')->paginate(10), JobVacancyResource::class);
    }

    public function show(string $id): JsonResponse
    {
        $job = $this->openJobs()->findOrFail($id);

        return $this->success((new JobVacancyResource($job))->resolve());
    }

    // Only open jobs that have not passed the closing date
    private function openJobs()
    {
        return JobVacancy::query()
            ->where('status', 'open')
            ->where(fn($q) => $q->whereNull('closing_date')->orWhereDate('closing_date', '>=', today()))
            ->with(['company.companyProfile', 'assessmentModules']);
    }
}
