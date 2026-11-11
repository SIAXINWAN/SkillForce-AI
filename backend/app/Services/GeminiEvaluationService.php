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
            try {
                $vlmResult = self::callGeminiApi($apiKey, $modelName, $module, $keyframes, $metrics);
                if ($vlmResult) {
                    $vlmResult['provider'] = 'gemini';
                    $vlmResult['model'] = $modelName;
                    return $vlmResult;
                }
            } catch (\Throwable $e) {
                Log::warning('Gemini multimodal evaluation failed, falling back to rule-based engine: ' . $e->getMessage());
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

        $targetAction = $module->aiModel?->target_label ?? 'Standard Posture';
        $prompt = "You are an expert practical skill evaluator reviewing a candidate's webcam demonstration for an employer.\n"
            . "CRITICAL INSTRUCTION: You MUST write your response strictly in English only. Never output Chinese or any other language.\n"
            . "Task Name: {$module->name}\n"
            . "Task Instruction: {$module->instruction}\n"
            . "Target Action: {$targetAction}\n"
            . "Expected SOP Sequence: " . implode(' -> ', $module->sop_sequence ?? [$targetAction]) . "\n"
            . "Measured Score: {$metrics['score']}%\n"
            . "Passing Threshold ({$module->pass_threshold}%): " . ($metrics['passed'] ? 'Passed' : 'Failed') . "\n";

        if (!empty($module->evaluation_scope)) {
            $prompt .= "Employer Inspection Scope: {$module->evaluation_scope}\n";
        }

        if (!empty($metrics['sop']['violations'])) {
            $prompt .= "SOP Violations: " . implode('; ', $metrics['sop']['violations']) . "\n";
        }

        $prompt .= "\nExamine the provided keyframe images. Evaluate whether the candidate demonstrated the required target action ('{$targetAction}'). "
            . "Do NOT assume industrial PPE (like safety goggles, helmet, or gloves) or factory surroundings are required unless explicitly stated in the Employer Inspection Scope.\n"
            . "Provide a direct, plain-English summary (1-2 sentences) for a busy hiring manager explaining what the candidate demonstrated and why they passed or need improvement.\n"
            . "Language Requirement: Strictly English only.\n"
            . "Return ONLY valid JSON with this exact schema:\n"
            . "{\n"
            . "  \"overall_rating\": \"Excellent\" | \"Good\" | \"Pass\" | \"Needs Improvement\",\n"
            . "  \"summary\": \"Direct 1-2 sentence summary strictly in English.\"\n"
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
        return is_array($parsed) ? $parsed : null;
    }

    /**
     * Generate an intelligent, realistic TVET evaluation report when Gemini API is offline/not configured.
     */
    private static function generateIntelligentFallback(AssessmentModule $module, array $keyframes, array $metrics): array
    {
        $score = $metrics['score'] ?? 0;
        $passed = $metrics['passed'] ?? false;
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

        return [
            'overall_rating' => $rating,
            'summary' => $summary,
            'key_observations' => [],
            'safety_risks' => $hasViolation ? $sop['violations'] : [],
            'suggestions' => [],
        ];
    }
}
