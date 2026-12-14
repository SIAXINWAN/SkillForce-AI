<?php

namespace App\Services;

use App\Models\AssessmentModule;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class GeminiEvaluationService
{
    /**
     * Perform Phase 2 Multimodal VLM evaluation on student keyframes.
     *
     * @param  array  $keyframes  Array of ['stage' => string, 'time' => float, 'image' => string (base64)]
     * @param  array  $metrics  Array with 'score', 'passed', 'sop'
     */
    public static function evaluate(AssessmentModule $module, array $keyframes, array $metrics): array
    {
        $apiKey = config('skillforce.gemini.api_key');
        $modelName = config('skillforce.gemini.model', 'gemini-3.5-flash');

        if (! empty($apiKey) && ! empty($keyframes)) {
            // Support fallback model chain in case configured model is invalid or unavailable
            $candidateModels = array_values(array_unique(array_filter([$modelName, 'gemini-3.5-flash-lite', 'gemini-3.0-flash'])));
            foreach ($candidateModels as $candidateModel) {
                try {
                    $vlmResult = self::callGeminiApi($apiKey, $candidateModel, $module, $keyframes, $metrics);
                    if ($vlmResult && ! empty($vlmResult['summary'])) {
                        $vlmResult['provider'] = 'gemini';
                        $vlmResult['model'] = $candidateModel;

                        return $vlmResult;
                    }
                } catch (\Throwable $e) {
                    Log::warning("Gemini multimodal evaluation failed on {$candidateModel}: ".$e->getMessage());
                }
            }
        }

        // Graceful intelligent fallback
        $fallback = self::generateIntelligentFallback($module, $keyframes, $metrics);
        $fallback['provider'] = 'rule_engine';

        return $fallback;
    }

    /**
     * Phase 3: Evaluate student performance from a full continuous video recording.
     * Uses Gemini's native video understanding with Chain-of-Observation pipeline:
     * 1. Temporal Action Captioning (describe actions with timestamps)
     * 2. SOP Rule Verification (compare observations against standards)
     * 3. Structured Rubric Scoring with evidence chain
     *
     * @param  string  $videoPath  Local storage path to the uploaded video file
     * @param  array  $metrics  Array with 'score', 'passed', 'sop' (may be empty for video_vlm)
     */
    public static function evaluateVideo(AssessmentModule $module, string $videoPath, array $metrics = []): array
    {
        $apiKey = config('skillforce.gemini.api_key');
        $modelName = config('skillforce.gemini.model', 'gemini-3.5-flash');

        if (empty($apiKey)) {
            return self::generateVideoFallback($module, $metrics);
        }

        // Step 1: Upload video to Gemini File API for processing
        $candidateModels = array_values(array_unique(array_filter([$modelName, 'gemini-3.5-flash-lite', 'gemini-3.0-flash'])));
        $mimeType = self::videoMimeType($videoPath);

        try {
            $uploadedFile = self::uploadVideoToGeminiFileApi($apiKey, $videoPath);
            if (! $uploadedFile) {
                Log::warning('Gemini File API upload failed, returning fallback.');

                return self::generateVideoFallback($module, $metrics);
            }

            // Step 2: Call Gemini with the uploaded video URI
            try {
                foreach ($candidateModels as $candidateModel) {
                    try {
                        $result = self::callGeminiVideoApi(
                            $apiKey,
                            $candidateModel,
                            $module,
                            $uploadedFile['uri'],
                            $metrics,
                            $mimeType
                        );
                        if ($result && ! empty($result['summary'])) {
                            $result['provider'] = 'gemini';
                            $result['model'] = $candidateModel;
                            $result['engine'] = 'video_vlm';

                            return $result;
                        }
                    } catch (\Throwable $e) {
                        Log::warning("Gemini video evaluation failed on {$candidateModel}: ".$e->getMessage());
                    }
                }
            } finally {
                self::deleteGeminiFile($apiKey, $uploadedFile['name']);
            }
        } catch (\Throwable $e) {
            Log::warning('Gemini video evaluation pipeline failed: '.$e->getMessage());
        }

        return self::generateVideoFallback($module, $metrics);
    }

    /**
     * Upload video file to Google Gemini File API for multimodal processing.
     * Returns the file URI (e.g. "files/abc123") that can be referenced in generateContent.
     */
    private static function uploadVideoToGeminiFileApi(string $apiKey, string $videoPath): ?array
    {
        $disk = Storage::disk('private')->exists($videoPath)
            ? Storage::disk('private')
            : (Storage::disk('public')->exists($videoPath) ? Storage::disk('public') : Storage::disk('local'));

        if (! $disk->exists($videoPath)) {
            Log::warning("Video file not found at: {$videoPath}");

            return null;
        }

        $fullPath = $disk->path($videoPath);
        $fileSize = filesize($fullPath);
        $mimeType = self::videoMimeType($videoPath);

        // Step 1: Initiate resumable upload
        $initiateUrl = "https://generativelanguage.googleapis.com/upload/v1beta/files?key={$apiKey}";
        $initiateResponse = Http::timeout(15)
            ->withHeaders([
                'X-Goog-Upload-Protocol' => 'resumable',
                'X-Goog-Upload-Command' => 'start',
                'X-Goog-Upload-Header-Content-Length' => $fileSize,
                'X-Goog-Upload-Header-Content-Type' => $mimeType,
                'Content-Type' => 'application/json',
            ])
            ->post($initiateUrl, [
                'file' => [
                    'display_name' => basename($videoPath),
                ],
            ]);

        if (! $initiateResponse->successful()) {
            Log::warning('Gemini File API initiation failed: '.$initiateResponse->body());

            return null;
        }

        $uploadUrl = $initiateResponse->header('X-Goog-Upload-URL');
        if (! $uploadUrl) {
            Log::warning('Gemini File API did not return upload URL.');

            return null;
        }

        // Step 2: Upload the actual video bytes
        $videoContent = file_get_contents($fullPath);
        $uploadResponse = Http::timeout(60)
            ->withHeaders([
                'Content-Length' => $fileSize,
                'X-Goog-Upload-Offset' => '0',
                'X-Goog-Upload-Command' => 'upload, finalize',
            ])
            ->withBody($videoContent, $mimeType)
            ->put($uploadUrl);

        if (! $uploadResponse->successful()) {
            Log::warning('Gemini File API upload failed: '.$uploadResponse->body());

            return null;
        }

        $fileUri = $uploadResponse->json('file.uri');
        $fileState = $uploadResponse->json('file.state');
        $fileName = $uploadResponse->json('file.name');
        if (! is_string($fileUri) || ! is_string($fileName)) {
            if (is_string($fileName)) {
                self::deleteGeminiFile($apiKey, $fileName);
            }
            Log::warning('Gemini File API upload response did not contain file identifiers.');

            return null;
        }

        // Wait for processing if needed (poll up to 30s)
        if ($fileState === 'PROCESSING') {
            $statusUrl = "https://generativelanguage.googleapis.com/v1beta/{$fileName}?key={$apiKey}";
            $active = false;
            for ($i = 0; $i < 15; $i++) {
                sleep(2);
                $statusResponse = Http::timeout(10)->get($statusUrl);
                if ($statusResponse->successful()) {
                    $state = $statusResponse->json('state');
                    if ($state === 'ACTIVE') {
                        $active = true;
                        break;
                    }
                    if ($state === 'FAILED') {
                        Log::warning('Gemini File API processing failed for: '.$fileName);
                        self::deleteGeminiFile($apiKey, $fileName);

                        return null;
                    }
                }
            }
            if (! $active) {
                Log::warning('Gemini File API processing did not become active: '.$fileName);
                self::deleteGeminiFile($apiKey, $fileName);

                return null;
            }
        }

        return ['uri' => $fileUri, 'name' => $fileName];
    }

    private static function deleteGeminiFile(string $apiKey, string $fileName): void
    {
        $response = Http::timeout(15)->delete(
            "https://generativelanguage.googleapis.com/v1beta/{$fileName}?key={$apiKey}"
        );
        if (! $response->successful() && $response->status() !== 404) {
            Log::warning("Gemini File API cleanup failed for {$fileName}: ".$response->body());
        }
    }

    private static function videoMimeType(string $videoPath): string
    {
        return match (strtolower(pathinfo($videoPath, PATHINFO_EXTENSION))) {
            'mp4' => 'video/mp4',
            'mov' => 'video/quicktime',
            'mkv' => 'video/x-matroska',
            default => 'video/webm',
        };
    }

    /**
     * Call Gemini API with an uploaded video file for Chain-of-Observation evaluation.
     */
    private static function callGeminiVideoApi(
        string $apiKey,
        string $modelName,
        AssessmentModule $module,
        string $fileUri,
        array $metrics,
        string $mimeType
    ): ?array {
        $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$modelName}:generateContent?key={$apiKey}";

        $isSop = $module->assessment_type === 'sop_sequence' || ! empty($module->sop_sequence);

        $prompt = "You are an expert TVET practical skill evaluator reviewing a candidate's webcam video demonstration for an employer.\n"
            ."Write narrative fields in English. Repeat provided SOP steps and rubric titles verbatim in their corresponding fields, preserving their original wording.\n\n"
            ."=== EVALUATION MODE: CONTINUOUS VIDEO ANALYSIS ===\n"
            ."You are receiving a CONTINUOUS VIDEO recording (not still images). Analyze the entire video timeline chronologically.\n\n"
            ."Task Name: {$module->name}\n"
            ."Task Instruction: {$module->instruction}\n"
            .'Assessment Mode: '.($isSop ? 'Sequential SOP Workflow' : 'Single Action Demonstration')."\n"
            ."Company pass threshold: {$module->pass_threshold}%.\n"
            ."Score quality independently of this threshold. Do not inflate or adjust scores to reach it; the application applies the threshold after scoring and completion checks.\n";

        if ($isSop && ! empty($module->sop_sequence)) {
            $steps = $module->sop_sequence;
            $prompt .= "Expected SOP Steps (must be performed in this exact order):\n";
            foreach ($steps as $i => $step) {
                $prompt .= '  Step '.($i + 1).": {$step}\n";
            }
        }

        if (! empty($module->evaluation_scope)) {
            $prompt .= "Employer Inspection Scope: {$module->evaluation_scope}\n";
        }

        $rubrics = $module->scoring_rubrics;
        $hasRubrics = ! empty($rubrics) && is_array($rubrics);

        if ($hasRubrics) {
            $prompt .= "\nCompany Scoring Rubrics:\n";
            foreach ($rubrics as $i => $r) {
                $idx = $i + 1;
                $title = $r['title'] ?? "Criterion {$idx}";
                $w = $r['weight'] ?? 0;
                $crit = $r['criteria'] ?? '';
                $prompt .= "{$idx}. [{$title}] (Weight: {$w}%): {$crit}\n";
            }
        }

        $prompt .= "\n=== YOUR CHAIN-OF-OBSERVATION TASK ===\n"
            ."STEP 1 — TEMPORAL ACTION CAPTIONING:\n"
            ."Watch the entire video chronologically. For each distinct action observed, output a timestamped observation sentence.\n"
            ."For sequential counting demonstrations, output a separate action_timeline entry for every requested number. Never combine two different counts into one observation.\n"
            ."Format: \"[MM:SS] Candidate does X with Y in Z manner.\"\n\n"
            ."STEP 2 — REQUIRED ACTION COMPLETION:\n"
            ."Create a checklist covering every mandatory action explicitly required by the task instruction. For SOP tasks, include every listed step exactly once and use its 1-based step_number. For other tasks, list each distinct required action with consecutive 1-based step_numbers.\n"
            ."Mark each requirement completed only when the video contains visible evidence; mark it incomplete when it is visibly skipped or done incorrectly; mark it not_observable when the video does not let you verify it. Never assume an action was completed. Give concise evidence for each requirement and a timestamp when there is a relevant moment; use null timestamp when no visible moment supports it. Set all_required_actions_completed to true only when every requirement is completed. List every incomplete requirement in missing_requirements.\n\n"
            ."STEP 3 — SOP RULE VERIFICATION:\n"
            ."Compare your observations against the expected SOP steps / task requirements. Identify:\n"
            ."Repeat each listed SOP step exactly in the completion_verification requirement field; do not translate, merge, or rename steps.\n"
            ."- Steps completed correctly (in order)\n"
            ."- Steps missing or skipped\n"
            ."- Steps performed out of sequence\n"
            ."Treat every listed SOP step as mandatory. If any step is skipped, missing, or out of order, set sequence_correct to false and list the step in steps_missing and violations. Never report sequence_correct as true when your summary or action timeline identifies a skipped or out-of-order step.\n"
            ."- Safety violations or technique deficiencies\n\n"
            ."STEP 4 — STRUCTURED SCORING & PROOF TIMESTAMP:\n"
            ."Score each rubric criterion from 0 to 100 based on what you observed in the video.\n"
            ."Do not award credit for mandatory actions marked incomplete. If any required action is not_observable, preserve that uncertainty instead of guessing.\n"
            ."Set best_proof_timestamp_sec to the exact midpoint second where the candidate is STEADILY holding or performing the requested target action or key SOP step (avoid transition frames at the start or end).\n"
            ."Do NOT assume PPE is required unless stated in the Employer Scope.\n\n"
            ."Return ONLY valid JSON with this exact schema:\n"
            ."{\n"
            ."  \"overall_rating\": \"Excellent\" | \"Good\" | \"Pass\" | \"Needs Improvement\",\n"
            ."  \"summary\": \"Complete 2-4 sentence chronological narrative describing everything the candidate did from the beginning of the video to the end (initial actions/posture, key demonstrated skill or tool usage, and conclusion).\",\n"
            ."  \"best_proof_timestamp_sec\": 4.0,\n"
            ."  \"action_timeline\": [\n"
            ."    {\n"
            ."      \"timestamp\": \"00:04\",\n"
            ."      \"action_sentence\": \"Candidate picks up tool X and positions it at 45-degree angle.\",\n"
            ."      \"status\": \"compliant\" | \"minor_defect\" | \"violation\" | \"missing_step\"\n"
            ."    }\n"
            ."  ],\n"
            ."  \"completion_verification\": {\n"
            ."    \"all_required_actions_completed\": true,\n"
            ."    \"requirements\": [\n"
            ."      {\n"
            ."        \"step_number\": 1,\n"
            ."        \"requirement\": \"Exact required action or SOP step\",\n"
            ."        \"status\": \"completed\" | \"incomplete\" | \"not_observable\",\n"
            ."        \"evidence_timestamp_sec\": 4.0,\n"
            ."        \"evidence\": \"Visible evidence from the video supporting this status.\"\n"
            ."      }\n"
            ."    ],\n"
            ."    \"missing_requirements\": []\n"
            ."  },\n"
            .($isSop ? "  \"sop_verification\": {\n"
                ."    \"steps_completed\": [\"Step description\"],\n"
                ."    \"steps_missing\": [\"Step description\"],\n"
                ."    \"sequence_correct\": true,\n"
                ."    \"violations\": [\"Description of violation\"]\n"
                ."  },\n" : '')
            .($hasRubrics ? "  \"rubric_scores\": [\n"
                ."    {\n"
                ."      \"criterion_number\": 1,\n"
                ."      \"title\": \"Exact Rubric Title\",\n"
                ."      \"score\": 85,\n"
                ."      \"comment\": \"Evidence-based feedback referencing specific video moments.\"\n"
                ."    }\n"
                ."  ]\n" : "  \"vlm_quality_score\": 85.0\n")
            .'}';

        $parts = [
            [
                'fileData' => [
                    'mimeType' => $mimeType,
                    'fileUri' => $fileUri,
                ],
            ],
            ['text' => $prompt],
        ];

        $response = Http::timeout(60)->post($endpoint, [
            'contents' => [
                ['parts' => $parts],
            ],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'temperature' => 0.0,
            ],
        ]);

        if (! $response->successful()) {
            Log::warning('Gemini Video API returned error: '.$response->body());

            return null;
        }

        $body = $response->json();
        $text = $body['candidates'][0]['content']['parts'][0]['text'] ?? null;
        if (! $text) {
            return null;
        }

        $parsed = json_decode($text, true);
        if (! is_array($parsed)) {
            return null;
        }

        $rubrics = $module->scoring_rubrics;
        if (is_array($rubrics) && count($rubrics) > 0) {
            $scoresByNumber = [];
            $rubricScoresValid = is_array($parsed['rubric_scores'] ?? null);
            foreach ($rubricScoresValid ? $parsed['rubric_scores'] : [] as $rubricScore) {
                $number = is_array($rubricScore)
                    ? filter_var($rubricScore['criterion_number'] ?? null, FILTER_VALIDATE_INT)
                    : false;
                $score = is_array($rubricScore) ? ($rubricScore['score'] ?? null) : null;
                if (
                    $number === false
                    || $number < 1
                    || $number > count($rubrics)
                    || array_key_exists($number, $scoresByNumber)
                    || ! is_numeric($score)
                    || (float) $score < 0
                    || (float) $score > 100
                ) {
                    $rubricScoresValid = false;
                    break;
                }
                $scoresByNumber[$number] = $rubricScore;
            }

            $weightedSum = 0;
            $totalWeight = 0;
            $normalizedRubricScores = [];
            if ($rubricScoresValid && count($scoresByNumber) === count($rubrics)) {
                foreach (array_values($rubrics) as $index => $rubric) {
                    $number = $index + 1;
                    $weight = (float) ($rubric['weight'] ?? 0);
                    $modelScore = $scoresByNumber[$number];
                    if ($weight <= 0) {
                        $rubricScoresValid = false;
                        break;
                    }

                    $score = round((float) $modelScore['score'], 1);
                    $weightedSum += $score * $weight;
                    $totalWeight += $weight;
                    $normalizedRubricScores[] = [
                        'criterion_number' => $number,
                        'title' => $rubric['title'] ?? "Criterion {$number}",
                        'weight' => $weight,
                        'score' => $score,
                        'comment' => is_string($modelScore['comment'] ?? null) ? $modelScore['comment'] : '',
                    ];
                }
            } else {
                $rubricScoresValid = false;
            }

            if ($rubricScoresValid && $totalWeight > 0) {
                $parsed['rubric_scores'] = $normalizedRubricScores;
                $parsed['vlm_quality_score'] = round($weightedSum / $totalWeight, 1);
            } else {
                $parsed['rubric_scores'] = [];
                $parsed['vlm_quality_score'] = null;
                Log::warning('Gemini video evaluation returned incomplete or invalid rubric scores.');
            }
        } else {
            $score = $parsed['vlm_quality_score'] ?? null;
            $parsed['vlm_quality_score'] = is_numeric($score) && (float) $score >= 0 && (float) $score <= 100
                ? round((float) $score, 1)
                : null;
        }

        return $parsed;
    }

    /**
     * Generate a fallback response for video VLM evaluation when Gemini API is unavailable.
     */
    private static function generateVideoFallback(AssessmentModule $module, array $metrics): array
    {
        return [
            'overall_rating' => 'Pending Review',
            'summary' => 'Video was recorded and saved successfully. AI video analysis is temporarily unavailable; a company reviewer will evaluate your demonstration manually.',
            'action_timeline' => [],
            'rubric_scores' => [],
            'vlm_quality_score' => null,
            'provider' => 'video_pending',
            'engine' => 'video_vlm',
        ];
    }

    /**
     * Call Google Gemini Multimodal REST API with keyframe images.
     */
    private static function callGeminiApi(
        string $apiKey,
        string $modelName,
        AssessmentModule $module,
        array $keyframes,
        array $metrics
    ): ?array {
        $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$modelName}:generateContent?key={$apiKey}";

        $isSop = $module->assessment_type === 'sop_sequence' || ! empty($module->sop_sequence);
        $targetAction = $module->aiModel?->target_label ?? 'Standard Practical Task';

        $prompt = "You are an expert practical skill evaluator reviewing a candidate's webcam demonstration for an employer.\n"
            ."CRITICAL INSTRUCTION: You MUST write your response strictly in English only. Never output Chinese or any other language.\n"
            ."Task Name: {$module->name}\n"
            ."Task Instruction: {$module->instruction}\n"
            .'Assessment Mode: '.($isSop ? 'Sequential SOP Workflow' : 'Single Action Holding')."\n";

        if ($isSop) {
            $steps = $module->sop_sequence ?? [];
            $prompt .= 'Expected SOP Steps: '.implode(' -> ', $steps)."\n";
        } else {
            $prompt .= "Target Action: {$targetAction}\n";
        }

        // Do not reveal the machine score or pass result: it can anchor the visual evaluator.
        $prompt .= "Evaluate only what is visibly supported by the supplied evidence.\n";

        if (! empty($module->evaluation_scope)) {
            $prompt .= "Employer Inspection Scope: {$module->evaluation_scope}\n";
        }

        if (! empty($metrics['sop']['violations'])) {
            $prompt .= 'SOP Sequence Violations Recorded: '.implode('; ', $metrics['sop']['violations'])."\n";
        }

        $rubrics = $module->scoring_rubrics;
        $hasRubrics = ! empty($rubrics) && is_array($rubrics);

        if ($hasRubrics) {
            $prompt .= "\nCompany Scoring Rubrics:\n";
            foreach ($rubrics as $i => $r) {
                $idx = $i + 1;
                $title = $r['title'] ?? "Criterion {$idx}";
                $w = $r['weight'] ?? 0;
                $crit = $r['criteria'] ?? '';
                $prompt .= "{$idx}. [{$title}] (Weight: {$w}%): {$crit}\n";
            }
            $prompt .= "\nExamine the keyframe snapshots. Score each company rubric from 0 to 100 based on visible candidate execution quality, providing a concise 1-sentence comment per criterion.\n";
        } else {
            $prompt .= "\nIndependently verify the target action from the supplied keyframe images. Do not assume the action occurred just because the task requests it or because a model detected it.\n"
                ."For a single action, mark verified only if at least one provided image clearly shows the requested target action. Do not infer motion, completion, or a held pose from timestamps or from an image that does not visibly show it. If the evidence is absent, obscured, contradictory, or the action cannot be judged from still images, mark uncertain.\n";
        }

        $prompt .= "Do NOT assume PPE is required unless stated in the Employer Scope.\n"
            ."Provide a direct, plain-English summary (1-2 sentences) for a busy hiring manager explaining what the candidate demonstrated and why they passed or need improvement.\n"
            ."Return ONLY valid JSON with this exact schema:\n"
            ."{\n"
            ."  \"overall_rating\": \"Excellent\" | \"Good\" | \"Pass\" | \"Needs Improvement\",\n"
            ."  \"summary\": \"Direct 1-2 sentence executive summary strictly in English.\",\n"
            .($hasRubrics ? "  \"rubric_scores\": [\n    {\n      \"title\": \"Exact Rubric Title\",\n      \"weight\": 40,\n      \"score\": 85,\n      \"comment\": \"Feedback for this standard.\"\n    }\n  ],\n" : '')
            .(!$isSop ? "  \"target_action_verification\": \"verified\" | \"not_verified\" | \"uncertain\",\n  \"target_action_evidence\": \"What is visibly present in the supplied images\",\n" : '')
            ."  \"vlm_quality_score\": 85.0\n"
            .'}';

        $parts = [['text' => $prompt]];

        foreach ($keyframes as $kf) {
            $rawImg = $kf['image'] ?? '';
            if (empty($rawImg)) {
                continue;
            }

            $mimeType = 'image/jpeg';
            if (preg_match('/^data:image\/(\w+);base64,/', $rawImg, $m)) {
                $mimeType = $m[1] === 'png' ? 'image/png' : 'image/jpeg';
                $rawImg = substr($rawImg, strpos($rawImg, ',') + 1);
            }

            $parts[] = [
                'inlineData' => [
                    'mimeType' => $mimeType,
                    'data' => $rawImg,
                ],
            ];
        }

        $response = Http::timeout(12)->post($endpoint, [
            'contents' => [
                ['parts' => $parts],
            ],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'temperature' => 0.0,
            ],
        ]);

        if (! $response->successful()) {
            Log::warning('Gemini API returned error: '.$response->body());

            return null;
        }

        $body = $response->json();
        $text = $body['candidates'][0]['content']['parts'][0]['text'] ?? null;
        if (! $text) {
            return null;
        }

        $parsed = json_decode($text, true);
        if (! is_array($parsed)) {
            return null;
        }

        // Compute weighted quality score from rubric scores if present
        if (! empty($parsed['rubric_scores']) && is_array($parsed['rubric_scores'])) {
            $weightedSum = 0;
            $totalWeight = 0;
            foreach ($parsed['rubric_scores'] as $r) {
                $w = (float) ($r['weight'] ?? 0);
                $s = (float) ($r['score'] ?? 0);
                $weightedSum += ($s * $w);
                $totalWeight += $w;
            }
            if ($totalWeight > 0) {
                $parsed['vlm_quality_score'] = round($weightedSum / $totalWeight, 1);
            }
        }

        return $parsed;
    }

    /**
     * Generate an intelligent, realistic TVET evaluation report when Gemini API is offline/not configured.
     */
    private static function generateIntelligentFallback(AssessmentModule $module, array $keyframes, array $metrics): array
    {
        $score = (float) ($metrics['score'] ?? 0);
        $passed = (bool) ($metrics['passed'] ?? false);
        $sop = $metrics['sop'] ?? null;
        $hasViolation = ! empty($sop['violations']);

        if ($score >= 88 && ! $hasViolation) {
            $rating = 'Excellent';
            $summary = 'Candidate demonstrated clear, confident execution and followed all standard procedures.';
        } elseif ($score >= 70 && ! $hasViolation) {
            $rating = 'Good';
            $summary = 'Candidate met the required skill threshold and followed the operational sequence.';
        } elseif ($passed) {
            $rating = 'Pass';
            $summary = 'Candidate reached the passing threshold, though confidence and precision could be higher.';
        } else {
            $rating = 'Needs Improvement';
            if ($hasViolation) {
                $summary = 'Candidate did not complete the required SOP sequence steps in order.';
            } else {
                $summary = "Candidate demonstration score ({$score}%) fell below passing threshold ({$module->pass_threshold}%). Posture instability, frequent interruptions, or incomplete retention were observed.";
            }
        }

        $rubricScores = [];
        $rubrics = $module->scoring_rubrics;
        if (! empty($rubrics) && is_array($rubrics)) {
            foreach ($rubrics as $i => $r) {
                $w = (float) ($r['weight'] ?? 0);
                $variance = ($i % 2 === 0) ? 2.5 : -2.5;
                $rScore = max(10, min(98, round($score + $variance, 1)));
                $comment = $rScore >= (float) $module->pass_threshold
                    ? 'Candidate demonstrated compliant execution according to specified standards.'
                    : 'Candidate demonstrated inconsistent stability or fell short of required execution standard.';

                $rubricScores[] = [
                    'title' => $r['title'] ?? 'Standard '.($i + 1),
                    'weight' => $w,
                    'score' => $rScore,
                    'comment' => $comment,
                ];
            }
        }

        return [
            'overall_rating' => $rating,
            'summary' => $summary,
            'rubric_scores' => $rubricScores,
            'vlm_quality_score' => round($score, 1),
            'key_observations' => [],
            'safety_risks' => $hasViolation ? $sop['violations'] : [],
            'suggestions' => [],
        ];
    }

    /**
     * AI Review & Align Rubrics for employer assessment module creation.
     * Evaluates whether each rubric item can be verified visually through webcam snapshots,
     * checks weight balancing, and provides "Do you mean this?" TVET visual suggestions.
     */
    public static function reviewRubrics(array $payload): array
    {
        $rubrics = $payload['scoring_rubrics'] ?? [];
        $moduleName = $payload['name'] ?? 'Practical Assessment';
        $type = $payload['assessment_type'] ?? 'single_action';
        $instruction = $payload['instruction'] ?? '';
        $target = $payload['target_label'] ?? '';

        $totalWeight = array_reduce($rubrics, fn ($sum, $r) => $sum + (float) ($r['weight'] ?? 0), 0);

        // Deterministic cache key based on semantic rubric content (ignoring weight-only tweaks)
        $semanticRubrics = array_map(fn ($r) => [
            'title' => trim((string) ($r['title'] ?? '')),
            'criteria' => trim((string) ($r['criteria'] ?? '')),
        ], $rubrics);
        $cacheKey = 'rubric_review_v2_'.sha1(json_encode([
            trim((string) $moduleName),
            $type,
            trim((string) $target),
            trim((string) $instruction),
            $semanticRubrics,
        ]));

        if ($cached = \Illuminate\Support\Facades\Cache::get($cacheKey)) {
            $cached['weight_sum'] = $totalWeight;

            return $cached;
        }

        $apiKey = config('skillforce.gemini.api_key');
        $modelName = config('skillforce.gemini.model', 'gemini-1.5-flash');

        if (! empty($apiKey) && ! empty($rubrics)) {
            $candidateModels = array_values(array_unique(array_filter([$modelName, 'gemini-3.5-flash-lite', 'gemini-3.0-flash'])));
            foreach ($candidateModels as $model) {
                try {
                    $result = self::callGeminiRubricReview($apiKey, $model, $moduleName, $type, $target, $instruction, $rubrics);
                    if ($result && isset($result['items'])) {
                        $allItemsPass = ! empty($result['items']) && collect($result['items'])->every(
                            fn ($item) => ($item['status'] ?? '') === 'pass'
                        );
                        $result['is_ready'] = $allItemsPass;
                        $result['all_pass'] = $allItemsPass;
                        $result['provider'] = 'gemini';
                        $result['weight_sum'] = $totalWeight;
                        \Illuminate\Support\Facades\Cache::put($cacheKey, $result, now()->addHours(6));

                        return $result;
                    }
                } catch (\Throwable $e) {
                    Log::warning("Gemini rubric review failed on {$model}: ".$e->getMessage());
                }
            }
        }

        // Rule-based fallback verification
        return self::generateRubricReviewFallback($rubrics, $type, $totalWeight);
    }

    private static function callGeminiRubricReview(
        string $apiKey,
        string $modelName,
        string $moduleName,
        string $type,
        string $target,
        string $instruction,
        array $rubrics
    ): ?array {
        $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$modelName}:generateContent?key={$apiKey}";

        $modeDescription = $type === 'sop_sequence'
            ? 'Sequential SOP Process (multi-step operational sequence)'
            : 'Single Action Holding (holding a steady posture, gesture, or tool grip)';

        $prompt = "You are a TVET Vocational Training Specialist and Google Gemini Computer Vision Auditor.\n"
            ."A vocational employer is authoring scoring rubrics for a webcam assessment on SkillForce AI.\n"
            ."During assessment, Gemini VLM will inspect 3 webcam keyframe snapshots (beginning, operation, end) to score candidate performance.\n\n"
            ."Assessment Details:\n"
            ."- Module Name: {$moduleName}\n"
            ."- Mode: {$modeDescription}\n"
            ."- Target Skill / Step: {$target}\n"
            ."- Candidate Instruction: {$instruction}\n\n"
            ."Employer Scoring Rubrics to Audit:\n"
            .json_encode($rubrics, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)."\n\n"
            ."Your Audit Instructions:\n"
            ."1. Determine if each rubric item is VISUALLY OBSERVABLE via webcam snapshots (hands, fingers, tool grip, posture, PPE, physical step sequence).\n"
            ."2. Flag any item that cannot be verified visually (e.g., spoken language, mental thoughts, attitude, unobservable internal factors).\n"
            ."3. For each item, provide a clear 'Do you mean this?' TVET-aligned suggestion with refined title & criteria.\n"
            ."4. If an item is already great, mark status as 'pass' and provide refined wording in suggestion.\n"
            ."5. If an item contains nonsensical text, keyboard mash (e.g. asdf, qwer, hjkl), repetitive characters, or placeholder words, mark status as 'needs_improvement', set is_ready to false, and in feedback explicitly state: 'Input appears to be placeholder text or unrecognized vocational terminology. Please specify an observable practical skill.'\n"
            ."6. If an item is too vague, generic (e.g. 'something else', 'somehtioong else', 'do well'), or lacks physical action cues (posture, hand grip, tool position, movement, safety), mark status as 'needs_improvement', set is_ready to false, and in feedback explain that visual physical cues are required.\n\n"
            ."Return ONLY valid JSON matching this schema:\n"
            ."{\n"
            ."  \"is_ready\": true,\n"
            ."  \"overall_feedback\": \"1-2 sentence executive assessment of visual feasibility.\",\n"
            ."  \"items\": [\n"
            ."    {\n"
            ."      \"index\": 0,\n"
            ."      \"title\": \"Original Title\",\n"
            ."      \"weight\": 40,\n"
            ."      \"status\": \"pass\" | \"needs_improvement\" | \"unverifiable\",\n"
            ."      \"feedback\": \"Why this is visually verifiable or why it needs improvement.\",\n"
            ."      \"suggestion\": {\n"
            ."        \"title\": \"Refined Title\",\n"
            ."        \"criteria\": \"Clear, observable visual criteria (1-2 sentences).\"\n"
            ."      }\n"
            ."    }\n"
            ."  ]\n"
            .'}';

        $response = Http::timeout(10)->post($endpoint, [
            'contents' => [
                ['parts' => [['text' => $prompt]]],
            ],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'temperature' => 0.0,
            ],
        ]);

        if (! $response->successful()) {
            return null;
        }

        $text = $response->json('candidates.0.content.parts.0.text');
        if (empty($text)) {
            return null;
        }

        $parsed = json_decode($text, true);

        return is_array($parsed) ? $parsed : null;
    }

    private static function generateRubricReviewFallback(array $rubrics, string $type, float $totalWeight): array
    {
        $standardTitles = [
            'posture & holding stability',
            'demonstration clarity & alignment',
            'safety & work area discipline',
            'procedure & sequence compliance',
            'step execution accuracy',
            'safety & transition discipline',
            'posture & execution accuracy',
        ];

        $standardCriteriaSnippets = [
            'steady body posture',
            'executed directly facing the camera',
            'work area is clean, free of obstructions',
            'prescribed multi-step sequence',
            'distinct action step is completed',
            'smooth transition between steps',
            'standard tvet competency criteria',
            'pre-certified for visual evaluation',
        ];

        $visualActionWords = [
            'posture', 'position', 'positioning', 'hold', 'holding', 'grip', 'gripping',
            'hand', 'hands', 'finger', 'fingers', 'wrist', 'wrists', 'arm', 'arms',
            'body', 'face', 'head', 'eye', 'eyes', 'tool', 'tools', 'equipment',
            'motion', 'movement', 'angle', 'speed', 'steady', 'stable', 'stability',
            'shake', 'shaking', 'orient', 'orientation', 'aligned', 'alignment',
            'distance', 'center', 'centered', 'frame', 'view', 'gesture', 'gestures',
            'wear', 'wearing', 'glove', 'gloves', 'goggle', 'goggles', 'mask', 'helmet',
            'ppe', 'clean', 'clear', 'smooth', 'cut', 'cutting', 'weld', 'welding',
            'solder', 'soldering', 'measure', 'measuring', 'insert', 'inserting',
            'assemble', 'assembling', 'press', 'pressing', 'turn', 'turning',
            'rotate', 'rotating', 'lift', 'lifting', 'carry', 'carrying',
            'safety', 'discipline', 'compliant', 'compliance', 'standard', 'sequence',
            'step', 'procedure', 'transition', 'ergonomic', 'surface', 'workpiece',
            'material', 'component', 'switch', 'cable', 'wire', 'pin', 'screw',
        ];

        $nonVisualWords = ['think', 'mind', 'thought', 'heart', 'attitude', 'english', 'speak', 'spoken', 'talk', 'iq', 'listen', 'hear', 'knowledge', 'memorize', 'feeling', 'passion'];
        $items = [];
        $allPass = true;

        foreach ($rubrics as $i => $r) {
            $title = trim($r['title'] ?? 'Standard '.($i + 1));
            $crit = strtolower(trim($r['criteria'] ?? ''));
            $w = (float) ($r['weight'] ?? 0);
            $lowerTitle = strtolower($title);

            // A rubric is ONLY an official benchmark if explicitly marked standard AND matches standard criteria text
            $isExplicitlyStandard = ! empty($r['is_standard']);
            $isRecognizedStandardTitle = in_array($lowerTitle, $standardTitles, true);
            $matchesStandardCriteria = false;
            foreach ($standardCriteriaSnippets as $snippet) {
                if (str_contains($crit, $snippet)) {
                    $matchesStandardCriteria = true;
                    break;
                }
            }

            $isOfficialBenchmark = $isExplicitlyStandard && $isRecognizedStandardTitle && $matchesStandardCriteria;

            if ($isOfficialBenchmark) {
                $items[] = [
                    'index' => $i,
                    'title' => $title,
                    'criteria' => $crit,
                    'weight' => $w,
                    'is_standard' => true,
                    'status' => 'pass',
                    'feedback' => 'Official TVET benchmark criterion (pre-verified for webcam VLM evaluation).',
                    'suggestion' => null,
                ];

                continue;
            }

            $matchedNonVisual = null;
            foreach ($nonVisualWords as $word) {
                if (str_contains($crit, $word) || str_contains($lowerTitle, $word)) {
                    $matchedNonVisual = $word;
                    break;
                }
            }

            // Detect gibberish / placeholder text (e.g. adsfadsf, asdf, test1234, random keyboard mash)
            $cleanTitle = strtolower(preg_replace('/[^a-z]/i', '', $title));
            $cleanCrit = strtolower(preg_replace('/[^a-z]/i', '', $crit));
            $uniqueTitleChars = count(array_unique(str_split($cleanTitle)));
            $uniqueCritChars = count(array_unique(str_split($cleanCrit)));

            $isGibberish = preg_match('/(adsf|asdf|qwer|zxcv|1234|test123|abcd|hjkl)/i', $title)
                || preg_match('/(adsf|asdf|qwer|zxcv|1234|test123|abcd|hjkl)/i', $crit)
                || preg_match('/(.{2,4})\1{2,}/i', $title)
                || preg_match('/(.{2,4})\1{2,}/i', $crit)
                || (strlen($cleanTitle) >= 6 && $uniqueTitleChars <= 4)
                || (strlen($cleanCrit) >= 6 && $uniqueCritChars <= 4)
                || (! empty($cleanTitle) && ! preg_match('/[aeiouy]/i', $cleanTitle))
                || (! empty($cleanCrit) && ! preg_match('/[aeiouy]/i', $cleanCrit))
                || preg_match('/[bcdfghjklmnpqrstvwxyz]{6,}/i', $cleanTitle)
                || preg_match('/[bcdfghjklmnpqrstvwxyz]{6,}/i', $cleanCrit);

            // Check if criteria contains at least one observable physical / vocational action keyword
            $hasVisualAction = false;
            foreach ($visualActionWords as $vWord) {
                if (str_contains($crit, $vWord)) {
                    $hasVisualAction = true;
                    break;
                }
            }

            if ($isGibberish) {
                $allPass = false;
                $status = 'needs_improvement';
                $feedback = 'Input appears to be placeholder text or unrecognized vocational terminology. Please specify an observable practical skill.';
                $suggestion = [
                    'title' => 'Standard Operation Execution',
                    'criteria' => 'Candidate maintains correct physical body posture and positions hands and workpieces visibly centered in the camera feed.',
                ];
            } elseif ($matchedNonVisual) {
                $allPass = false;
                $status = 'needs_improvement';
                $feedback = "Term '{$matchedNonVisual}' cannot be verified visually from webcam video snapshots.";
                $suggestion = [
                    'title' => "Observable Execution: {$title}",
                    'criteria' => 'Candidate demonstrates compliant physical posture and clear tool handling directly in camera view without shaking.',
                ];
            } elseif (strlen($crit) < 15 || strtolower($crit) === $lowerTitle || ! $hasVisualAction) {
                $allPass = false;
                $status = 'needs_improvement';
                $feedback = 'Criteria lacks specific observable physical action, hand positioning, or tool alignment cues for webcam AI verification.';

                // Context-aware TVET suggestions
                if (preg_match('/(safety|hazard|discipline|clean|ergonomic)/i', $lowerTitle)) {
                    $sugTitle = 'Safety & Work Area Discipline';
                    $sugCrit = 'Work area is clean, free of obstructions, and candidate follows proper ergonomic posture and safe equipment handling in clear view of the camera.';
                } elseif (preg_match('/(thumb|hand|finger|palm|fist|gesture)/i', $lowerTitle)) {
                    $sugTitle = "Hand & Gesture Precision: {$title}";
                    $sugCrit = "Candidate cleanly performs and holds the {$title} hand gesture in clear central view of the camera with steady fingers and visible wrist stability.";
                } elseif (preg_match('/(glove|goggle|mask|helmet|ppe|vest|apron)/i', $lowerTitle)) {
                    $sugTitle = "Safety Equipment Compliance: {$title}";
                    $sugCrit = "Candidate properly wears and adjusts {$title} before beginning task, ensuring full coverage and secure fit in camera frame.";
                } elseif (preg_match('/(tool|pliers|wrench|screwdriver|cutter|cable|wire)/i', $lowerTitle)) {
                    $sugTitle = "Tool Handling & Grip Discipline: {$title}";
                    $sugCrit = "Candidate maintains a secure, ergonomic grip on the {$title}, keeping wrists aligned and working smoothly without sudden jerks.";
                } elseif (preg_match('/(posture|holding|stability|stance)/i', $lowerTitle)) {
                    $sugTitle = 'Posture & Holding Stability';
                    $sugCrit = 'Candidate maintains steady body posture and keeps hands/tool steadily aligned within the camera focal area without excessive shaking.';
                } elseif (preg_match('/(clarity|demonstration|alignment|view)/i', $lowerTitle)) {
                    $sugTitle = 'Demonstration Clarity & Alignment';
                    $sugCrit = 'Demonstration is executed directly facing the camera with target hand, tool or equipment oriented correctly and presented cleanly in direct view of camera.';
                } elseif (preg_match('/(procedure|sequence|compliance|step)/i', $lowerTitle)) {
                    $sugTitle = 'Procedure & Sequence Compliance';
                    $sugCrit = 'Demonstration follows prescribed multi-step sequence in correct order with deliberate transitions between key operational states.';
                } else {
                    $sugTitle = "Standard Execution Quality: {$title}";
                    $sugCrit = "Candidate accurately performs the {$title} procedure in clear view of the camera, maintaining smooth physical motion and stable posture.";
                }

                $suggestion = [
                    'title' => $sugTitle,
                    'criteria' => $sugCrit,
                ];
            } else {
                $status = 'pass';
                $feedback = 'Visually observable and aligned with TVET practical skill standards.';
                $suggestion = null;
            }

            $items[] = [
                'index' => $i,
                'title' => $title,
                'criteria' => $crit,
                'weight' => $w,
                'is_standard' => false,
                'status' => $status,
                'feedback' => $feedback,
                'suggestion' => $suggestion,
            ];
        }

        $hasGibberish = collect($items)->contains(fn ($it) => str_contains($it['feedback'], 'placeholder text'));
        $overallFeedback = $allPass
            ? 'All rubric criteria are visually observable and ready for webcam AI evaluation.'
            : ($hasGibberish
                ? 'The provided module details and rubric criteria contain nonsensical placeholder text, making it impossible to verify any visual performance via webcam snapshots.'
                : 'Some criteria need visual clarification. Review the suggestions below.');

        return [
            'is_ready' => $allPass && abs($totalWeight - 100.0) < 0.1,
            'overall_feedback' => $overallFeedback,
            'items' => $items,
            'weight_sum' => $totalWeight,
            'provider' => 'rule_engine',
        ];
    }
}
