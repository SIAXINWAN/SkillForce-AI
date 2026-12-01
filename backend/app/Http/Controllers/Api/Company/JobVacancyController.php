<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\JobVacancyRequest;
use App\Http\Resources\JobVacancyResource;
use App\Models\JobVacancy;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class JobVacancyController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // Always query through the logged-in company so it can only see its own jobs
        $query = $request->user()->jobVacancies()
            ->with(['company.companyProfile', 'assessmentModules'])
            ->withCount('applications');

        if ($search = $request->query('search')) {
            $query->where('title', 'like', "%{$search}%");
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return $this->paginated($query->latest('id')->paginate(15), JobVacancyResource::class);
    }

    public function store(JobVacancyRequest $request): JsonResponse
    {
        $data = $request->validated();
        if (($data['employment_type'] ?? null) !== 'contract') {
            $data['contract_duration'] = null;
        }
        $modules = $data['assessment_modules'] ?? [];
        unset($data['assessment_modules']);

        $job = DB::transaction(function () use ($request, $data, $modules) {
            $job = $request->user()->jobVacancies()->create($data);
            $job->assessmentModules()->sync($this->syncPayload($modules));

            return $job;
        });

        return $this->success($this->transform($job), 'Job vacancy created', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return $this->success($this->transform($this->findOwned($request, $id), true));
    }

    public function update(JobVacancyRequest $request, string $id): JsonResponse
    {
        $job = $this->findOwned($request, $id)->loadMissing('assessmentModules');
        $data = $request->validated();
        if (($data['employment_type'] ?? null) !== 'contract') {
            $data['contract_duration'] = null;
        }
        $modules = $data['assessment_modules'] ?? null;
        unset($data['assessment_modules']);

        // Detect specific changes to provide transparent audit for applied candidates
        $changes = [];
        if (isset($data['title']) && $data['title'] !== $job->title) {
            $changes[] = "Job title changed from '{$job->title}' to '{$data['title']}'";
        }
        if (isset($data['employment_type']) && $data['employment_type'] !== $job->employment_type) {
            $changes[] = 'Employment type changed to ' . ucfirst(str_replace('_', ' ', $data['employment_type']));
        }
        if (array_key_exists('contract_duration', $data) && (int) ($data['contract_duration'] ?? 0) !== (int) ($job->contract_duration ?? 0)) {
            $changes[] = !empty($data['contract_duration'])
                ? "Contract duration updated to {$data['contract_duration']} months"
                : 'Contract duration requirement removed';
        }
        if (isset($data['closing_date']) && $data['closing_date'] !== substr($job->closing_date ?? '', 0, 10)) {
            $changes[] = "Application closing date updated to {$data['closing_date']}";
        }
        if (isset($data['location']) && $data['location'] !== $job->location) {
            $changes[] = "Work location updated to '{$data['location']}'";
        }
        if (isset($data['description']) && $data['description'] !== $job->description) {
            $changes[] = 'Job description and responsibilities revised';
        }
        if (isset($data['requirements']) && $data['requirements'] !== $job->requirements) {
            $changes[] = 'Candidate skill requirements revised';
        }
        if ($modules !== null) {
            $oldModuleIds = $job->assessmentModules->pluck('id')->map(fn($v) => (int) $v)->sort()->values()->all();
            $newModuleIds = collect($modules)->pluck('assessment_module_id')->map(fn($v) => (int) $v)->sort()->values()->all();
            if ($oldModuleIds !== $newModuleIds) {
                $changes[] = 'SkillCam practical assessment requirements updated (' . count($newModuleIds) . ' required module(s))';
            }
        }

        DB::transaction(function () use ($job, $data, $modules) {
            $job->update($data);

            // null = field not sent, keep existing modules; [] = clear all modules
            if ($modules !== null) {
                $job->assessmentModules()->sync($this->syncPayload($modules));
            }
        });

        if ($job->applications()->exists()) {
            NotificationService::notifyStudentsJobUpdated($job, $changes);
        }

        return $this->success($this->transform($job), 'Job vacancy updated');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $job = $this->findOwned($request, $id);

        if ($job->applications()->exists()) {
            return $this->error('Cannot delete a job that already has applications. Close it instead.', 422);
        }

        $job->delete();

        return $this->success(null, 'Job vacancy deleted');
    }

    private function findOwned(Request $request, string $id): JobVacancy
    {
        return $request->user()->jobVacancies()->withCount('applications')->findOrFail($id);
    }

    private function transform(JobVacancy $job, bool $includeAssessmentDetails = false): array
    {
        $job = $job->load(['company.companyProfile', 'assessmentModules']);
        $data = (new JobVacancyResource($job))->resolve();

        if ($includeAssessmentDetails) {
            $moduleData = collect($data['assessment_modules'] ?? [])->keyBy('id');
            $data['assessment_modules'] = $job->assessmentModules
                ->map(function ($module) use ($moduleData) {
                    return array_merge($moduleData->get($module->id, []), [
                        'assessment_type' => ($module->sop_sequence ?? []) !== []
                            ? 'sop_sequence'
                            : ($module->assessment_type ?? 'single_action'),
                        'pass_threshold' => $module->pass_threshold !== null
                            ? (float) $module->pass_threshold
                            : null,
                        'duration_seconds' => $module->duration_seconds !== null
                            ? (int) $module->duration_seconds
                            : null,
                        'sop_sequence' => $module->sop_sequence ?? [],
                        'scoring_rubrics' => $module->scoring_rubrics ?? [],
                    ]);
                })
                ->values()
                ->all();
        }

        return $data;
    }

    // Convert the request modules into the format expected by sync()
    private function syncPayload(array $modules): array
    {
        return collect($modules)->mapWithKeys(fn($m) => [
            $m['assessment_module_id'] => [
                'weight' => $m['weight'] ?? 1,
                'is_required' => $m['is_required'] ?? true,
                'attempt_limit' => $m['attempt_limit'] ?? 'one',
                'result_policy' => $m['attempt_limit'] === 'many' ? ($m['result_policy'] ?? 'last') : null,
                'notify_student_before_retake' => (bool) ($m['notify_student_before_retake'] ?? false),
            ],
        ])->all();
    }
}
