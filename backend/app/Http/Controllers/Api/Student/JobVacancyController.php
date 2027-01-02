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
                ->orWhere('location', 'like', "%{$search}%")
                ->orWhereHas('company', fn($company) => $company
                    ->where('name', 'like', "%{$search}%")
                    ->orWhereHas('companyProfile', fn($profile) => $profile
                        ->where('company_name', 'like', "%{$search}%"))));
        }
        if ($type = $request->query('employment_type')) {
            $query->where('employment_type', $type);
        }
        if ($location = $request->query('location')) {
            $query->where('location', 'like', "%{$location}%");
        }
        if ($request->boolean('hide_applied')) {
            $studentId = $request->user()->id;
            $query->whereDoesntHave('applications', fn ($q) => $q
                ->where('student_id', $studentId)
                ->where('status', '!=', 'withdrawn'));
        }
        $minSalary = $request->query('min_salary');
        if ($minSalary !== null && $minSalary !== '' && is_numeric($minSalary)) {
            $threshold = (float) $minSalary;
            $query->where(function ($q) use ($threshold) {
                $q->where('salary_max', '>=', $threshold)
                  ->orWhere(function ($sub) use ($threshold) {
                      $sub->whereNull('salary_max')->where('salary_min', '>=', $threshold);
                  });
            });
        }
        $maxSalary = $request->query('max_salary');
        if ($maxSalary !== null && $maxSalary !== '' && is_numeric($maxSalary)) {
            $ceiling = (float) $maxSalary;
            $query->where(function ($q) use ($ceiling) {
                $q->where('salary_min', '<=', $ceiling)
                  ->orWhere(function ($sub) use ($ceiling) {
                      $sub->whereNull('salary_min')->where('salary_max', '<=', $ceiling);
                  });
            });
        }

        return $this->paginated($query->latest('id')->paginate(12), JobVacancyResource::class);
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
            ->with([
                'company.companyProfile',
                'assessmentModules',
                'applications' => fn($q) => $q->where('student_id', $studentId)
                    ->select(['id', 'job_vacancy_id', 'student_id', 'status']),
            ])
            ->withExists(['applications as has_applied' => fn($q) => $q
                ->where('student_id', $studentId)
                ->where('status', '!=', 'withdrawn')]);
    }
}
