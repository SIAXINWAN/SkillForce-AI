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
        $query = $this->openJobs($request);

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

    public function show(Request $request, string $id): JsonResponse
    {
        $job = $this->openJobs($request)->findOrFail($id);

        return $this->success((new JobVacancyResource($job))->resolve());
    }

    private function openJobs(Request $request)
    {
        $studentId = $request->user()->id;

        return JobVacancy::open()
            ->with(['company.companyProfile', 'assessmentModules'])
            ->withExists(['applications as has_applied' => fn($q) => $q->where('student_id', $studentId)]);
    }
}
