<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\ApplicationApplyRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\JobVacancy;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ApplicationController extends Controller
{
    // Apply for a job (POST /student/jobs/{id}/apply)
    public function store(ApplicationApplyRequest $request, string $id): JsonResponse
    {
        $job = JobVacancy::open()->findOrFail($id);

        try {
            $application = Application::create([
                'job_vacancy_id' => $job->id,
                'student_id' => $request->user()->id,
                'status' => 'pending',
                'cover_note' => $request->validated('cover_note'),
            ]);
        } catch (UniqueConstraintViolationException) {
            // unique(job_vacancy_id, student_id) in the database also protects against double clicks
            return $this->error('You have already applied for this job.', 422);
        }

        return $this->success($this->transform($application), 'Application submitted', 201);
    }

    public function index(Request $request): JsonResponse
    {
        $query = $request->user()->applications()->with(['jobVacancy.company.companyProfile']);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return $this->paginated($query->latest('id')->paginate(10), ApplicationResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        // Query through the logged-in student so other students' applications return 404
        $application = $request->user()->applications()->findOrFail($id);

        return $this->success($this->transform($application));
    }

    private function transform(Application $application): array
    {
        return (new ApplicationResource(
            $application->load(['jobVacancy.company.companyProfile', 'assessmentResults.assessmentModule'])
        ))->resolve();
    }
}
