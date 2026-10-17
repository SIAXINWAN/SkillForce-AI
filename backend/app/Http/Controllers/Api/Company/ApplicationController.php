<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateApplicationStatusRequest;
use App\Http\Resources\ApplicationResource;
use App\Models\Application;
use App\Models\Worker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ApplicationController extends Controller
{
    // List candidates of one job (GET /company/jobs/{id}/applications)
    public function index(Request $request, string $jobId): JsonResponse
    {
        $job = $request->user()->jobVacancies()->findOrFail($jobId);

        $query = $job->applications()
            ->with(['student.studentProfile', 'assessmentResults.assessmentModule']);

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->whereHas('student', fn($q) => $q->where('name', 'like', "%{$search}%"));
        }

        // Highest Job Match % first, candidates without a score last
        $applications = $query
            ->orderByRaw('job_match_percent is null')
            ->orderByDesc('job_match_percent')
            ->orderByDesc('id')
            ->paginate(10);

        return $this->paginated($applications, ApplicationResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return $this->success($this->transform($this->findOwned($request, $id)));
    }

    public function updateStatus(UpdateApplicationStatusRequest $request, string $id): JsonResponse
    {
        $application = $this->findOwned($request, $id);

        if ($application->status === 'hired') {
            return $this->error('A hired application can no longer be changed.', 422);
        }

        $data = $request->validated();

        DB::transaction(function () use ($application, $data) {
            $application->update([
                'status' => $data['status'],
                // Keep the old notes when the field is not sent
                'company_notes' => array_key_exists('company_notes', $data)
                    ? $data['company_notes']
                    : $application->company_notes,
            ]);

            // Hired students automatically become workers of the company
            if ($data['status'] === 'hired') {
                $job = $application->jobVacancy;

                Worker::firstOrCreate(
                    ['company_id' => $job->company_id, 'student_id' => $application->student_id],
                    [
                        'application_id' => $application->id,
                        'employment_type' => $job->employment_type,
                        'availability' => 'available',
                        'status' => 'active',
                        'start_date' => today(),
                    ]
                );
            }
        });

        return $this->success($this->transform($application), 'Application status updated');
    }

    // Only applications that belong to jobs of the logged-in company
    private function findOwned(Request $request, string $id): Application
    {
        return Application::query()
            ->whereHas('jobVacancy', fn($q) => $q->where('company_id', $request->user()->id))
            ->findOrFail($id);
    }

    private function transform(Application $application): array
    {
        return (new ApplicationResource(
            $application->load([
                'jobVacancy.company.companyProfile',
                'student.studentProfile',
                'assessmentResults.assessmentModule',
            ])
        ))->resolve();
    }
}
