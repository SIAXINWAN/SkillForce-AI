<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssessmentResultRequest;
use App\Jobs\ProcessGeminiVlmEvaluationJob;
use App\Models\Application;
use App\Models\ApplicationAssessmentResult;
use App\Services\JobMatchCalculator;
use App\Services\NotificationService;
use App\Services\SkillCamScorer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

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

            // Self-healing check: if result is pending VLM processing for > 10s, finalize it immediately
            if ($result && ($result->raw_result['vlm_status'] ?? null) === 'processing') {
                $completedAt = $result->completed_at ? \Carbon\Carbon::parse($result->completed_at) : null;
                if ($completedAt && $completedAt->diffInSeconds(now()) >= 10) {
                    $healed = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
                        $result->id,
                        $m->id,
                        $result->raw_result['keyframes_payload'] ?? [],
                        $result->raw_result['metrics'] ?? ['score' => $result->skillcam_score, 'passed' => $result->passed],
                        $result->raw_result['keyframe_urls'] ?? [],
                        $result->raw_result['video_path'] ?? null
                    );
                    if ($healed) {
                        $result = $healed;
                    }
                }
            }

            return [
                'id' => $m->id,
                'name' => $m->name,
                'instruction' => $m->instruction,
                'duration_seconds' => $m->duration_seconds,
                'pass_threshold' => (float) $m->pass_threshold,
                'assessment_type' => $m->assessment_type ?? (!empty($m->sop_sequence) ? 'sop_sequence' : 'single_action'),
                'target_label' => $m->target_label ?: $m->aiModel?->target_label,
                'scoring_rubrics' => $m->scoring_rubrics ?? [],
                'sop_sequence' => $m->sop_sequence,
                'weight' => (int) $m->pivot->weight,
                'is_required' => (bool) $m->pivot->is_required,
                'attempt_limit' => $m->pivot->attempt_limit ?? 'one',
                'result_policy' => $m->pivot->attempt_limit === 'many' ? ($m->pivot->result_policy ?? 'last') : null,
                'notify_student_before_retake' => (bool) ($m->pivot->notify_student_before_retake ?? false),
                'ai_model' => [
                    'id' => $m->aiModel?->id,
                    'name' => $m->aiModel?->name,
                    'target_label' => $m->aiModel?->target_label,
                    'model_url' => $m->aiModel ? url("/api/ai-models/{$m->aiModel->id}/files/model.json") : null,
                    'metadata_url' => $m->aiModel ? url("/api/ai-models/{$m->aiModel->id}/files/metadata.json") : null,
                ],
                'evaluation_engine' => $m->evaluation_engine ?? 'teachable_machine',
                'result' => $result ? $this->formatResult($result) : null,
            ];
        })->values();

        $hasRetakable = $application->jobVacancy->assessmentModules
            ->contains(fn($m) => ($m->pivot->attempt_limit ?? 'one') === 'many');

        return $this->success([
            'application_id' => $application->id,
            'application_status' => $application->status,
            'closing_date' => $application->jobVacancy?->closing_date?->format('Y-m-d'),
            'closing_date_passed' => $application->isClosingDatePassed(),
            'assessments_submitted_at' => $application->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $application->areAssessmentsLocked(),
            'has_retakable_modules' => $hasRetakable,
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

        if ($application->areAssessmentsLocked()) {
            return $this->error('Assessment has already been submitted or closed for this application.', 422);
        }

        $data = $request->validated();
        $module = $application->jobVacancy->assessmentModules->firstWhere('id', $data['assessment_module_id']);

        if (! $module) {
            return $this->error('This assessment module is not part of the job.', 422);
        }

        $isVideoVlm = $module->usesVideoVlm();

        // ===== VIDEO VLM ENGINE PATH =====
        if ($isVideoVlm) {
            return $this->storeVideoVlmResult($request, $application, $module, $data);
        }

        // ===== TEACHABLE MACHINE ENGINE PATH (original) =====

        // SOP sequence verification (Phase 1 Noise-Filtered Subsequence State Machine)
        $sopResult = null;
        if (!empty($module->sop_sequence) && is_array($module->sop_sequence) && count($module->sop_sequence) > 1 && !empty($data['timeline'])) {
            $expected = array_values($module->sop_sequence);
            $timeline = $data['timeline'];

            // 1. Group consecutive timeline entries into continuous segments
            $segments = [];
            foreach ($timeline as $entry) {
                $label = $entry['label'] ?? null;
                $t = isset($entry['t']) ? (float) $entry['t'] : 0.0;
                if (!$label) {
                    continue;
                }

                $lastIdx = count($segments) - 1;
                if ($lastIdx >= 0 && $segments[$lastIdx]['label'] === $label) {
                    $segments[$lastIdx]['end_t'] = $t;
                    $segments[$lastIdx]['frames']++;
                } else {
                    $segments[] = [
                        'label' => $label,
                        'start_t' => $t,
                        'end_t' => $t,
                        'frames' => 1,
                    ];
                }
            }

            // 2. Debounce & filter transient flickers / noise (duration < 0.25s and frames < 3)
            $validSegments = [];
            foreach ($segments as $seg) {
                $duration = $seg['end_t'] - $seg['start_t'];
                if ($seg['frames'] >= 3 || $duration >= 0.25) {
                    $validSegments[] = $seg;
                }
            }
            if (empty($validSegments)) {
                $validSegments = $segments;
            }

            // Clean observed sequence of sustained actions
            $observed = [];
            foreach ($validSegments as $seg) {
                if (empty($observed) || end($observed) !== $seg['label']) {
                    $observed[] = $seg['label'];
                }
            }

            // 3. Subsequence chronological verification
            // Candidate passes if there exists an ordered chain of sustained demonstrations
            // matching expected[0] -> expected[1] -> ... -> expected[n]
            $searchIndex = 0;
            $completedSteps = [];
            foreach ($expected as $expStep) {
                for ($i = $searchIndex; $i < count($validSegments); $i++) {
                    if ($validSegments[$i]['label'] === $expStep) {
                        $completedSteps[] = $expStep;
                        $searchIndex = $i + 1; // Subsequent steps must occur strictly after
                        break;
                    }
                }
            }

            $isCompliant = (count($completedSteps) === count($expected));
            $violations = [];
            if (!$isCompliant) {
                $missing = array_diff($expected, $completedSteps);
                if (!empty($missing)) {
                    $violations[] = 'Incomplete SOP: missing step(s) ' . implode(', ', $missing);
                } else {
                    $violations[] = 'SOP steps were performed out of required sequence';
                }
            }

            $sopResult = [
                'expected' => $expected,
                'observed' => $observed,
                'completed' => $completedSteps,
                'compliant' => $isCompliant,
                'violations' => $violations,
            ];
        }

        // The backend calculates all metrics, passing SOP result for fair holistic scoring
        $threshold = (float) config('skillforce.frame_pass_confidence');
        $scored = SkillCamScorer::score($data['frame_confidences'], $threshold, $sopResult);
        $passed = $scored['skillcam_score'] >= (float) $module->pass_threshold;

        // Process screenshot evidence if provided
        $evidencePath = null;
        if (!empty($data['evidence_image'])) {
            $imageData = $data['evidence_image'];
            if (preg_match('/^data:image\/(\w+);base64,/', $imageData, $type)) {
                $imageData = substr($imageData, strpos($imageData, ',') + 1);
                $ext = strtolower($type[1]) === 'png' ? 'png' : 'jpg';
                $binary = base64_decode($imageData);
                if ($binary !== false) {
                    $evidencePath = "evidence/app_{$application->id}_mod_{$module->id}_" . time() . ".{$ext}";
                    \Illuminate\Support\Facades\Storage::disk('public')->put($evidencePath, $binary);
                }
            }
        }

        // Phase 2 VLM Keyframes processing & Gemini Multimodal evaluation
        $keyframes = $data['keyframes'] ?? [];
        $keyframeUrls = [];
        $nowTime = time();
        foreach ($keyframes as $i => $kf) {
            $rawImg = $kf['image'] ?? null;
            if ($rawImg && preg_match('/^data:image\/(\w+);base64,/', $rawImg, $type)) {
                $rawImg = substr($rawImg, strpos($rawImg, ',') + 1);
                $ext = strtolower($type[1]) === 'png' ? 'png' : 'jpg';
                $binary = base64_decode($rawImg);
                if ($binary !== false) {
                    $kfPath = "evidence/app_{$application->id}_mod_{$module->id}_kf_{$i}_{$nowTime}.{$ext}";
                    \Illuminate\Support\Facades\Storage::disk('public')->put($kfPath, $binary);
                    $keyframeUrls[] = [
                        'stage' => $kf['stage'] ?? ('Frame ' . ($i + 1)),
                        'time' => $kf['time'] ?? null,
                        'url' => url("storage/{$kfPath}"),
                    ];
                }
            }
        }

        $machineScore = (float) $scored['skillcam_score'];
        $passed = $machineScore >= (float) $module->pass_threshold;
        $metrics = [
            'score' => $machineScore,
            'passed' => $passed,
            'sop' => $sopResult,
        ];

        // Initial instant evaluation payload for zero-wait response
        $initialAiEvaluation = [
            'overall_rating' => $passed ? 'Pass' : 'Needs Improvement',
            'summary' => $passed
                ? 'Candidate physical demonstration met required skill criteria. Detailed AI quality analysis is processing in the background.'
                : 'Candidate demonstration fell below the passing threshold.',
            'keyframe_urls' => $keyframeUrls,
        ];

        try {
            $result = DB::transaction(function () use ($application, $module, $data, $scored, $machineScore, $passed, $threshold, $evidencePath, $sopResult, $initialAiEvaluation, $keyframes, $keyframeUrls, $metrics) {
                $existingResult = ApplicationAssessmentResult::where('application_id', $application->id)
                    ->where('assessment_module_id', $module->id)
                    ->first();

                $attemptLimit = $module->pivot->attempt_limit ?? $module->attempt_limit ?? 'one';
                $resultPolicy = $module->pivot->result_policy ?? $module->result_policy ?? 'last';

                if ($attemptLimit === 'one' && $existingResult) {
                    throw new \RuntimeException('This assessment allows only one attempt.');
                }

                $updateData = [
                    'prediction_confidence' => $scored['prediction_confidence'],
                    'skillcam_score' => $machineScore,
                    'passed' => $passed,
                    'raw_result' => [
                        'frame_count' => $scored['frame_count'],
                        'frame_threshold' => $threshold,
                        'machine_score' => $machineScore,
                        'vlm_status' => 'processing',
                        'vlm_quality_score' => null,
                        'scoring_rubrics' => [],
                        'frame_confidences' => $data['frame_confidences'],
                        'timeline' => $data['timeline'] ?? [],
                        'sop' => $sopResult,
                        'ai_evaluation' => $initialAiEvaluation,
                        'keyframes_payload' => $keyframes,
                        'keyframe_urls' => $keyframeUrls,
                        'metrics' => $metrics,
                    ],
                    'completed_at' => now(),
                ];
                if ($evidencePath) {
                    $updateData['evidence_path'] = $evidencePath;
                }

                if (! $existingResult) {
                    $result = ApplicationAssessmentResult::create(array_merge([
                        'application_id' => $application->id,
                        'assessment_module_id' => $module->id,
                        'evidence_path' => $evidencePath,
                    ], $updateData));
                } elseif ($resultPolicy === 'last') {
                    $existingResult->update($updateData);
                    $result = $existingResult->fresh();
                } else {
                    $result = $existingResult;
                    if ((float) $scored['skillcam_score'] > (float) $existingResult->skillcam_score) {
                        $existingResult->update($updateData);
                        $result = $existingResult->fresh();
                    }
                }

                $match = JobMatchCalculator::calculate(
                    $this->moduleArrays($application),
                    $this->scoreMap($application)
                );
                $application->update(['job_match_percent' => $match]);

                return $result;
            });

            // Dispatch asynchronous VLM evaluation after HTTP response is sent
            ProcessGeminiVlmEvaluationJob::dispatchAfterResponse(
                $result->id,
                $module->id,
                $keyframes,
                $metrics,
                $keyframeUrls
            );
        } catch (\RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        $isComplete = JobMatchCalculator::isComplete(
            $this->moduleArrays($application),
            $this->scoreMap($application)
        );

        $hasRetakable = $application->jobVacancy->assessmentModules
            ->contains(fn($m) => ($m->pivot->attempt_limit ?? 'one') === 'many');

        // assessments_submitted_at is set only when the student explicitly clicks "Submit Final Assessment"
        // (via submitAll endpoint). Do NOT auto-set it here — let them retake if allowed.

        return $this->success([
            'result' => $this->formatResult($result),
            'job_match_percent' => $application->job_match_percent !== null
                ? (float) $application->job_match_percent
                : null,
            'assessment_complete' => $isComplete,
            'assessments_submitted_at' => $application->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $application->areAssessmentsLocked(),
        ], 'Assessment result saved', 201);
    }

    // POST /student/applications/{id}/assessments/submit
    public function submitAll(Request $request, string $id): JsonResponse
    {
        $application = $request->user()->applications()
            ->with(['jobVacancy.assessmentModules', 'assessmentResults'])
            ->findOrFail($id);

        if ($application->assessments_submitted_at !== null) {
            return $this->success([
                'assessments_submitted_at' => $application->assessments_submitted_at->toISOString(),
                'assessments_locked' => true,
            ], 'Assessment already submitted.');
        }

        if ($application->areAssessmentsLocked()) {
            return $this->error('Assessment is closed and can no longer be submitted.', 422);
        }

        $isComplete = JobMatchCalculator::isComplete(
            $this->moduleArrays($application),
            $this->scoreMap($application)
        );

        if (!$isComplete) {
            return $this->error('Please complete all required assessment modules before submitting.', 422);
        }

        $application->update(['assessments_submitted_at' => now()]);
        NotificationService::notifyCompanyAssessmentsCompleted($application);

        return $this->success([
            'assessments_submitted_at' => $application->assessments_submitted_at->toISOString(),
            'assessments_locked' => true,
        ], 'Assessment submitted to employer.');
    }

    /**
     * Handle Phase 3 Continuous Video VLM assessment submission.
     */
    private function storeVideoVlmResult(
        AssessmentResultRequest $request,
        Application $application,
        $module,
        array $data
    ): JsonResponse {
        if (!$request->hasFile('video')) {
            return $this->error('A recorded video demonstration is required for this assessment.', 422);
        }

        $videoFile = $request->file('video');
        $nowTime = time();
        $ext = strtolower($videoFile->getClientOriginalExtension() ?: 'webm');
        $videoFilename = "app_{$application->id}_mod_{$module->id}_" . Str::uuid() . ".{$ext}";
        $videoPath = $videoFile->storeAs('evidence/videos', $videoFilename, 'public');
        $videoUrl = url("storage/{$videoPath}");

        // Save timestamped snapshots captured during recording so Gemini VLM can select the exact proof frame
        $capturedFrames = [];
        if (!empty($data['video_snapshots'])) {
            $decodedSnapshots = json_decode($data['video_snapshots'], true);
            if (is_array($decodedSnapshots)) {
                foreach (array_slice($decodedSnapshots, 0, 12) as $idx => $snap) {
                    $imgStr = $snap['image'] ?? '';
                    $timeSec = isset($snap['time_sec']) ? (float) $snap['time_sec'] : (float) $idx;
                    if ($imgStr && preg_match('/^data:image\/(\w+);base64,/', $imgStr, $snapType)) {
                        $snapData = substr($imgStr, strpos($imgStr, ',') + 1);
                        $snapExt = strtolower($snapType[1]) === 'png' ? 'png' : 'jpg';
                        $snapBinary = base64_decode($snapData);
                        if ($snapBinary !== false) {
                            $snapPath = "evidence/frames/app_{$application->id}_mod_{$module->id}_{$nowTime}_{$idx}.{$snapExt}";
                            \Illuminate\Support\Facades\Storage::disk('public')->put($snapPath, $snapBinary);
                            $capturedFrames[] = [
                                'time_sec' => $timeSec,
                                'path' => $snapPath,
                                'url' => url("storage/{$snapPath}"),
                            ];
                        }
                    }
                }
            }
        }

        // Optional thumbnail screenshot evidence (fallback to middle captured frame if not sent)
        $evidencePath = null;
        if (!empty($data['evidence_image']) && preg_match('/^data:image\/(\w+);base64,/', $data['evidence_image'], $type)) {
            $imageData = substr($data['evidence_image'], strpos($data['evidence_image'], ',') + 1);
            $imgExt = strtolower($type[1]) === 'png' ? 'png' : 'jpg';
            $binary = base64_decode($imageData);
            if ($binary !== false) {
                $evidencePath = "evidence/app_{$application->id}_mod_{$module->id}_{$nowTime}.{$imgExt}";
                \Illuminate\Support\Facades\Storage::disk('public')->put($evidencePath, $binary);
            }
        } elseif (!empty($capturedFrames)) {
            $evidencePath = $capturedFrames[(int) floor(count($capturedFrames) / 2)]['path'];
        }

        $initialAiEvaluation = [
            'overall_rating' => 'Analyzing',
            'summary' => 'Video demonstration uploaded successfully. Gemini AI is analyzing your continuous actions and generating a timestamped report.',
            'engine' => 'video_vlm',
            'video_url' => $videoUrl,
        ];

        try {
            $result = DB::transaction(function () use ($application, $module, $evidencePath, $videoPath, $videoUrl, $capturedFrames, $initialAiEvaluation) {
                $existingResult = ApplicationAssessmentResult::where('application_id', $application->id)
                    ->where('assessment_module_id', $module->id)
                    ->first();

                $attemptLimit = $module->pivot->attempt_limit ?? $module->attempt_limit ?? 'one';
                $resultPolicy = $module->pivot->result_policy ?? $module->result_policy ?? 'last';

                if ($attemptLimit === 'one' && $existingResult) {
                    throw new \RuntimeException('This assessment allows only one attempt.');
                }

                $updateData = [
                    'prediction_confidence' => 0,
                    'skillcam_score' => null,
                    'passed' => null,
                    'raw_result' => [
                        'engine' => 'video_vlm',
                        'vlm_status' => 'processing',
                        'vlm_quality_score' => null,
                        'scoring_rubrics' => [],
                        'action_timeline' => [],
                        'video_path' => $videoPath,
                        'video_url' => $videoUrl,
                        'captured_frames' => $capturedFrames,
                        'ai_evaluation' => $initialAiEvaluation,
                    ],
                    'completed_at' => now(),
                ];
                if ($evidencePath) {
                    $updateData['evidence_path'] = $evidencePath;
                }

                if (!$existingResult) {
                    $result = ApplicationAssessmentResult::create(array_merge([
                        'application_id' => $application->id,
                        'assessment_module_id' => $module->id,
                        'evidence_path' => $evidencePath,
                    ], $updateData));
                } elseif ($resultPolicy === 'last') {
                    $existingResult->update($updateData);
                    $result = $existingResult->fresh();
                } else {
                    $existingResult->update($updateData);
                    $result = $existingResult->fresh();
                }

                return $result;
            });

            // Dispatch asynchronous Gemini Video VLM evaluation after HTTP response is sent
            ProcessGeminiVlmEvaluationJob::dispatchAfterResponse(
                $result->id,
                $module->id,
                [],
                ['score' => 0, 'passed' => false, 'sop' => null],
                [],
                $videoPath
            );
        } catch (\RuntimeException $e) {
            return $this->error($e->getMessage(), 422);
        }

        $application->update([
            'job_match_percent' => JobMatchCalculator::calculate(
                $this->moduleArrays($application),
                $this->scoreMap($application)
            ),
        ]);

        $isComplete = JobMatchCalculator::isComplete(
            $this->moduleArrays($application),
            $this->scoreMap($application)
        );

        $hasRetakable = $application->jobVacancy->assessmentModules
            ->contains(fn($m) => ($m->pivot->attempt_limit ?? 'one') === 'many');

        // assessments_submitted_at is set only when the student explicitly clicks "Submit Final Assessment"
        // Do NOT auto-set it here.

        return $this->success([
            'result' => $this->formatResult($result),
            'job_match_percent' => $application->job_match_percent !== null
                ? (float) $application->job_match_percent
                : null,
            'assessment_complete' => $isComplete,
            'assessments_submitted_at' => $application->assessments_submitted_at?->toISOString(),
            'assessments_locked' => $application->areAssessmentsLocked(),
        ], 'Video assessment uploaded and queued for AI evaluation', 201);
    }

    private function formatResult(ApplicationAssessmentResult $r): array
    {
        return [
            'assessment_module_id' => $r->assessment_module_id,
            'prediction_confidence' => (float) $r->prediction_confidence,
            'skillcam_score' => $r->skillcam_score !== null ? (float) $r->skillcam_score : null,
            'machine_score' => isset($r->raw_result['machine_score']) ? (float) $r->raw_result['machine_score'] : null,
            'vlm_status' => $r->raw_result['vlm_status'] ?? 'completed',
            'vlm_quality_score' => isset($r->raw_result['vlm_quality_score']) ? (float) $r->raw_result['vlm_quality_score'] : null,
            'passed' => $r->passed !== null ? (bool) $r->passed : null,
            'evidence_url' => $r->evidence_path ? url('storage/' . $r->evidence_path) : null,
            'completed_at' => $r->completed_at?->toISOString(),
            'raw_result' => $r->raw_result ?? null,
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
            ->map(fn($s) => $s !== null ? (float) $s : null)
            ->all();
    }
}
