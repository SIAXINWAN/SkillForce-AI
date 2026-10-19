<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssessmentResultRequest;
use App\Models\Application;
use App\Models\ApplicationAssessmentResult;
use App\Services\JobMatchCalculator;
use App\Services\SkillCamScorer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AssessmentController extends Controller
{
    // GET /student/applications/{id}/assessment
    public function show(Request $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()
            ->with(['jobVacancy.assessmentModules.aiModel', 'assessmentResults'])
            ->findOrFail($id);

        $results = $application->assessmentResults->keyBy('assessment_module_id');

        $modules = $application->jobVacancy->assessmentModules->map(function ($m) use ($results) {
            $result = $results->get($m->id);

            return [
                'id' => $m->id,
                'name' => $m->name,
                'instruction' => $m->instruction,
                'duration_seconds' => $m->duration_seconds,
                'pass_threshold' => (float) $m->pass_threshold,
                'weight' => (int) $m->pivot->weight,
                'is_required' => (bool) $m->pivot->is_required,
                'ai_model' => [
                    'id' => $m->aiModel->id,
                    'name' => $m->aiModel->name,
                    'target_label' => $m->aiModel->target_label,
                    'model_url' => url("/api/ai-models/{$m->aiModel->id}/files/model.json"),
                    'metadata_url' => url("/api/ai-models/{$m->aiModel->id}/files/metadata.json"),
                ],
                'result' => $result ? $this->formatResult($result) : null,
            ];
        })->values();

        return $this->success([
            'application_id' => $application->id,
            'application_status' => $application->status,
            'frame_pass_confidence' => (float) config('skillforce.frame_pass_confidence'),
            'job_match_percent' => $application->job_match_percent !== null
                ? (float) $application->job_match_percent
                : null,
            'assessment_complete' => JobMatchCalculator::isComplete(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            ),
            'modules' => $modules,
        ]);
    }

    // POST /student/applications/{id}/assessment-results
    public function storeResult(AssessmentResultRequest $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()
            ->with('jobVacancy.assessmentModules')
            ->findOrFail($id);

        if (in_array($application->status, ['hired', 'rejected'], true)) {
            return $this->error('Assessment is closed for this application.', 422);
        }

        $data = $request->validated();
        $module = $application->jobVacancy->assessmentModules->firstWhere('id', $data['assessment_module_id']);

        if (! $module) {
            return $this->error('This assessment module is not part of the job.', 422);
        }

        // The backend calculates all metrics, the browser only sends the raw frame confidences
        $threshold = (float) config('skillforce.frame_pass_confidence');
        $scored = SkillCamScorer::score($data['frame_confidences'], $threshold);
        $passed = $scored['skillcam_score'] >= (float) $module->pass_threshold;

        $result = DB::transaction(function () use ($application, $module, $data, $scored, $passed, $threshold) {
            // A retake overwrites the previous result
            $result = ApplicationAssessmentResult::updateOrCreate(
                [
                    'application_id' => $application->id,
                    'assessment_module_id' => $module->id,
                ],
                [
                    'prediction_confidence' => $scored['prediction_confidence'],
                    'skillcam_score' => $scored['skillcam_score'],
                    'passed' => $passed,
                    'raw_result' => [
                        'frame_count' => $scored['frame_count'],
                        'frame_threshold' => $threshold,
                        'frame_confidences' => $data['frame_confidences'],
                    ],
                    'completed_at' => now(),
                ]
            );

            $match = JobMatchCalculator::calculate(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            );
            $application->update(['job_match_percent' => $match]);

            return $result;
        });

        return $this->success([
            'result' => $this->formatResult($result),
            'job_match_percent' => $application->job_match_percent !== null
                ? (float) $application->job_match_percent
                : null,
            'assessment_complete' => JobMatchCalculator::isComplete(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            ),
        ], 'Assessment result saved', 201);
    }

    private function formatResult(ApplicationAssessmentResult $r): array
    {
        return [
            'assessment_module_id' => $r->assessment_module_id,
            'prediction_confidence' => (float) $r->prediction_confidence,
            'skillcam_score' => (float) $r->skillcam_score,
            'passed' => (bool) $r->passed,
            'completed_at' => $r->completed_at?->toISOString(),
        ];
    }

    private function moduleArrays(Application $application): array
    {
        return $application->jobVacancy->assessmentModules->map(fn($m) => [
            'assessment_module_id' => $m->id,
            'weight' => (int) $m->pivot->weight,
            'is_required' => (bool) $m->pivot->is_required,
        ])->all();
    }

    // moduleId => skillcam_score (fresh from the database)
    private function scoreMap(Application $application): array
    {
        return $application->assessmentResults()
            ->pluck('skillcam_score', 'assessment_module_id')
            ->map(fn($s) => (float) $s)
            ->all();
    }
}
