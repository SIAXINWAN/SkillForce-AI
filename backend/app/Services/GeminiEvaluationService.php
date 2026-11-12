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
}
