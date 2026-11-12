<?php

namespace App\Services;

use App\Models\AssessmentModule;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeminiEvaluationService
{
    /**
     * Perform Phase 2 Multimodal VLM evaluation on student keyframes.
     *
     * @param AssessmentModule $module
     * @param array $keyframes Array of ['stage' => string, 'time' => float, 'image' => string (base64)]
     * @param array $metrics   Array with 'score', 'passed', 'sop'
     * @return array
     */
    public static function evaluate(AssessmentModule $module, array $keyframes, array $metrics): array
    {
        $apiKey = config('skillforce.gemini.api_key');
        $modelName = config('skillforce.gemini.model', 'gemini-1.5-flash');

        if (!empty($apiKey) && !empty($keyframes)) {
            // Support fallback model chain in case configured model is invalid or unavailable
            $candidateModels = array_values(array_unique(array_filter([$modelName, 'gemini-2.0-flash', 'gemini-1.5-flash'])));
            foreach ($candidateModels as $candidateModel) {
                try {
                    $vlmResult = self::callGeminiApi($apiKey, $candidateModel, $module, $keyframes, $metrics);
                    if ($vlmResult && !empty($vlmResult['summary'])) {
                        $vlmResult['provider'] = 'gemini';
                        $vlmResult['model'] = $candidateModel;
                        return $vlmResult;
                    }
                } catch (\Throwable $e) {
                    Log::warning("Gemini multimodal evaluation failed on {$candidateModel}: " . $e->getMessage());
                }
            }
        }

        // Graceful intelligent fallback
        $fallback = self::generateIntelligentFallback($module, $keyframes, $metrics);
        $fallback['provider'] = 'rule_engine';
        return $fallback;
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

        $isSop = $module->assessment_type === 'sop_sequence' || !empty($module->sop_sequence);
        $targetAction = $module->aiModel?->target_label ?? 'Standard Practical Task';

        $prompt = "You are an expert practical skill evaluator reviewing a candidate's webcam demonstration for an employer.\n"
            . "CRITICAL INSTRUCTION: You MUST write your response strictly in English only. Never output Chinese or any other language.\n"
            . "Task Name: {$module->name}\n"
            . "Task Instruction: {$module->instruction}\n"
            . "Assessment Mode: " . ($isSop ? "Sequential SOP Workflow" : "Single Action Holding") . "\n";

        if ($isSop) {
            $steps = $module->sop_sequence ?? [];
            $prompt .= "Expected SOP Steps: " . implode(' -> ', $steps) . "\n";
        } else {
            $prompt .= "Target Action: {$targetAction}\n";
        }

        $prompt .= "Machine Measured Score: {$metrics['score']}%\n"
            . "Passing Threshold ({$module->pass_threshold}%): " . ($metrics['passed'] ? 'Passed' : 'Failed') . "\n";

        if (!empty($module->evaluation_scope)) {
            $prompt .= "Employer Inspection Scope: {$module->evaluation_scope}\n";
        }

        if (!empty($metrics['sop']['violations'])) {
            $prompt .= "SOP Sequence Violations Recorded: " . implode('; ', $metrics['sop']['violations']) . "\n";
        }

        $rubrics = $module->scoring_rubrics;
        $hasRubrics = !empty($rubrics) && is_array($rubrics);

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
            $prompt .= "\nExamine the keyframe snapshots. Evaluate candidate execution accuracy, posture stability, and procedure compliance.\n";
        }

        $prompt .= "Do NOT assume PPE is required unless stated in the Employer Scope.\n"
            . "Provide a direct, plain-English summary (1-2 sentences) for a busy hiring manager explaining what the candidate demonstrated and why they passed or need improvement.\n"
            . "Return ONLY valid JSON with this exact schema:\n"
            . "{\n"
            . "  \"overall_rating\": \"Excellent\" | \"Good\" | \"Pass\" | \"Needs Improvement\",\n"
            . "  \"summary\": \"Direct 1-2 sentence executive summary strictly in English.\",\n"
            . ($hasRubrics ? "  \"rubric_scores\": [\n    {\n      \"title\": \"Exact Rubric Title\",\n      \"weight\": 40,\n      \"score\": 85,\n      \"comment\": \"Feedback for this standard.\"\n    }\n  ],\n" : "")
            . "  \"vlm_quality_score\": 85.0\n"
            . "}";

        $parts = [['text' => $prompt]];

        foreach ($keyframes as $kf) {
            $rawImg = $kf['image'] ?? '';
            if (empty($rawImg)) continue;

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
                'temperature' => 0.2,
            ],
        ]);

        if (!$response->successful()) {
            Log::warning('Gemini API returned error: ' . $response->body());
            return null;
        }

        $body = $response->json();
        $text = $body['candidates'][0]['content']['parts'][0]['text'] ?? null;
        if (!$text) return null;

        $parsed = json_decode($text, true);
        if (!is_array($parsed)) return null;

        // Compute weighted quality score from rubric scores if present
        if (!empty($parsed['rubric_scores']) && is_array($parsed['rubric_scores'])) {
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
        $hasViolation = !empty($sop['violations']);

        if ($score >= 88 && !$hasViolation) {
            $rating = 'Excellent';
            $summary = 'Candidate demonstrated clear, confident execution and followed all standard procedures.';
        } elseif ($score >= 70 && !$hasViolation) {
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
                $summary = "Candidate's measured score ({$score}%) was below the passing threshold of {$module->pass_threshold}%.";
            }
        }

        $rubricScores = [];
        $rubrics = $module->scoring_rubrics;
        if (!empty($rubrics) && is_array($rubrics)) {
            foreach ($rubrics as $i => $r) {
                $w = (float) ($r['weight'] ?? 0);
                $variance = ($i % 2 === 0) ? 2.5 : -2.5;
                $rScore = max(10, min(98, round($score + $variance, 1)));
                $comment = $rScore >= 75
                    ? 'Candidate demonstrated compliant execution according to specified standards.'
                    : 'Candidate needs improvement in execution precision for this criterion.';

                $rubricScores[] = [
                    'title' => $r['title'] ?? "Standard " . ($i + 1),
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
     *
     * @param array $payload
     * @return array
     */
    public static function reviewRubrics(array $payload): array
    {
        $rubrics = $payload['scoring_rubrics'] ?? [];
        $moduleName = $payload['name'] ?? 'Practical Assessment';
        $type = $payload['assessment_type'] ?? 'single_action';
        $instruction = $payload['instruction'] ?? '';
        $target = $payload['target_label'] ?? '';

        $totalWeight = array_reduce($rubrics, fn($sum, $r) => $sum + (float)($r['weight'] ?? 0), 0);

        $apiKey = config('skillforce.gemini.api_key');
        $modelName = config('skillforce.gemini.model', 'gemini-1.5-flash');

        if (!empty($apiKey) && !empty($rubrics)) {
            $candidateModels = array_values(array_unique(array_filter([$modelName, 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-3.8-flash'])));
            foreach ($candidateModels as $model) {
                try {
                    $result = self::callGeminiRubricReview($apiKey, $model, $moduleName, $type, $target, $instruction, $rubrics);
                    if ($result && isset($result['items'])) {
                        $result['provider'] = 'gemini';
                        $result['weight_sum'] = $totalWeight;
                        return $result;
                    }
                } catch (\Throwable $e) {
                    Log::warning("Gemini rubric review failed on {$model}: " . $e->getMessage());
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
            . "A vocational employer is authoring scoring rubrics for a webcam assessment on SkillForce AI.\n"
            . "During assessment, Gemini VLM will inspect 3 webcam keyframe snapshots (beginning, operation, end) to score candidate performance.\n\n"
            . "Assessment Details:\n"
            . "- Module Name: {$moduleName}\n"
            . "- Mode: {$modeDescription}\n"
            . "- Target Skill / Step: {$target}\n"
            . "- Candidate Instruction: {$instruction}\n\n"
            . "Employer Scoring Rubrics to Audit:\n"
            . json_encode($rubrics, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n\n"
            . "Your Audit Instructions:\n"
            . "1. Determine if each rubric item is VISUALLY OBSERVABLE via webcam snapshots (hands, fingers, tool grip, posture, PPE, physical step sequence).\n"
            . "2. Flag any item that cannot be verified visually (e.g., spoken language, mental thoughts, attitude, unobservable internal factors).\n"
            . "3. For each item, provide a clear 'Do you mean this?' TVET-aligned suggestion with refined title & criteria.\n"
            . "4. If an item is already great, mark status as 'pass' and provide refined wording in suggestion.\n"
            . "5. If an item contains nonsensical text, keyboard mash (e.g. asdf, qwer, hjkl), repetitive characters, or placeholder words, mark status as 'needs_improvement', set is_ready to false, and in feedback explicitly state: 'Input appears to be placeholder text or unrecognized vocational terminology. Please specify an observable practical skill.'\n\n"
            . "Return ONLY valid JSON matching this schema:\n"
            . "{\n"
            . "  \"is_ready\": true,\n"
            . "  \"overall_feedback\": \"1-2 sentence executive assessment of visual feasibility.\",\n"
            . "  \"items\": [\n"
            . "    {\n"
            . "      \"index\": 0,\n"
            . "      \"title\": \"Original Title\",\n"
            . "      \"weight\": 40,\n"
            . "      \"status\": \"pass\" | \"needs_improvement\" | \"unverifiable\",\n"
            . "      \"feedback\": \"Why this is visually verifiable or why it needs improvement.\",\n"
            . "      \"suggestion\": {\n"
            . "        \"title\": \"Refined Title\",\n"
            . "        \"criteria\": \"Clear, observable visual criteria (1-2 sentences).\"\n"
            . "      }\n"
            . "    }\n"
            . "  ]\n"
            . "}";

        $response = Http::timeout(10)->post($endpoint, [
            'contents' => [
                ['parts' => [['text' => $prompt]]],
            ],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'temperature' => 0.2,
            ],
        ]);

        if (!$response->successful()) {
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

        $nonVisualWords = ['think', 'mind', 'thought', 'heart', 'attitude', 'english', 'speak', 'spoken', 'talk', 'iq', 'listen', 'hear', 'knowledge', 'memorize', 'feeling', 'passion'];
        $items = [];
        $allPass = true;

        foreach ($rubrics as $i => $r) {
            $title = trim($r['title'] ?? "Standard " . ($i + 1));
            $crit = strtolower(trim($r['criteria'] ?? ''));
            $w = (float)($r['weight'] ?? 0);
            $lowerTitle = strtolower($title);

            // Check if this is an official built-in benchmark
            $isOfficialBenchmark = in_array($lowerTitle, $standardTitles, true);

            if ($isOfficialBenchmark) {
                $items[] = [
                    'index' => $i,
                    'title' => $title,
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
                || !preg_match('/[aeiouy]/i', $cleanTitle)
                || preg_match('/[bcdfghjklmnpqrstvwxyz]{6,}/i', $cleanTitle);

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
                    'criteria' => "Candidate demonstrates compliant physical posture and clear tool handling directly in camera view without shaking.",
                ];
            } elseif (strlen($crit) < 15 || strtolower($crit) === $lowerTitle) {
                $allPass = false;
                $status = 'needs_improvement';
                $feedback = 'Criteria description is too brief or repetitive for reliable visual evaluation.';

                // Context-aware suggestions
                if (preg_match('/(thumb|hand|finger|palm|fist|gesture)/i', $lowerTitle)) {
                    $sugTitle = "Hand & Gesture Precision: {$title}";
                    $sugCrit = "Candidate cleanly performs and holds the {$title} hand gesture in clear central view of the camera with steady fingers and visible wrist stability.";
                } elseif (preg_match('/(glove|goggle|mask|helmet|ppe|vest|apron)/i', $lowerTitle)) {
                    $sugTitle = "Safety Equipment Compliance: {$title}";
                    $sugCrit = "Candidate properly wears and adjusts {$title} before beginning task, ensuring full coverage and secure fit in camera frame.";
                } elseif (preg_match('/(tool|pliers|wrench|screwdriver|cutter|cable|wire)/i', $lowerTitle)) {
                    $sugTitle = "Tool Handling & Grip Discipline: {$title}";
                    $sugCrit = "Candidate maintains a secure, ergonomic grip on the {$title}, keeping wrists aligned and working smoothly without sudden jerks.";
                } else {
                    $sugTitle = "Execution Quality & Posture: {$title}";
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
                'weight' => $w,
                'is_standard' => false,
                'status' => $status,
                'feedback' => $feedback,
                'suggestion' => $suggestion,
            ];
        }

        $hasGibberish = collect($items)->contains(fn($it) => str_contains($it['feedback'], 'placeholder text'));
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
