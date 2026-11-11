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

        $prompt = "You are a professional industrial safety and TVET skill inspector evaluating a student's practical demonstration.\n"
            . "Assessment Task: {$module->name}\n"
            . "Instruction: {$module->instruction}\n"
            . "Target Action: " . ($module->aiModel?->target_label ?? 'Standard Posture') . "\n"
            . "Required SOP Sequence: " . implode(' -> ', $module->sop_sequence ?? ['Standard']) . "\n"
            . "Measured Confidence Score: {$metrics['score']}%\n"
            . "Passed Threshold ({$module->pass_threshold}%): " . ($metrics['passed'] ? 'Yes' : 'No') . "\n";

        if (!empty($module->evaluation_scope)) {
            $prompt .= "Employer Inspection Scope & Checklist: {$module->evaluation_scope}\n";
        }

        if (!empty($metrics['sop']['violations'])) {
            $prompt .= "SOP Violations: " . implode('; ', $metrics['sop']['violations']) . "\n";
        }

        $prompt .= "\nExamine the provided sequential keyframe images (beginning, middle, ending). "
            . "Provide a professional, constructive evaluation in fluent English for the employer's hiring manager and technical examiner.\n"
            . "Return ONLY valid JSON with this exact schema (in English):\n"
            . "{\n"
            . "  \"overall_rating\": \"Excellent\" | \"Good\" | \"Pass\" | \"Needs Improvement\",\n"
            . "  \"summary\": \"One concise sentence summarizing the candidate's practical performance.\",\n"
            . "  \"key_observations\": [\n"
            . "    \"Beginning Phase: Specific observation on readiness and PPE donning\",\n"
            . "    \"Operation Phase: Specific observation on tool handling, gesture, and procedural compliance\",\n"
            . "    \"Ending Phase: Specific observation on completion, equipment reset, and safe wrap-up\"\n"
            . "  ],\n"
            . "  \"safety_risks\": [\"Specific safety hazard observed, or empty array if none\"],\n"
            . "  \"suggestions\": [\"Specific actionable practical improvement advice\"]\n"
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
            $summary = 'The candidate demonstrated proficient practical execution, strictly following safety regulations and standard operational postures.';
        } elseif ($score >= 70 && !$hasViolation) {
            $rating = 'Good';
            $summary = 'The candidate completed the core operations in accordance with standard safety protocols with clear procedural awareness.';
        } elseif ($passed) {
            $rating = 'Pass';
            $summary = 'The candidate achieved the minimum passing benchmark, though finer handling precision and posture stability can be improved.';
        } else {
            $rating = 'Needs Improvement';
            $summary = 'The candidate showed notable deviations from the standard industrial posture and protocol guidelines; remedial practice recommended.';
        }

        $observations = [
            'Beginning Phase: The candidate promptly oriented towards the camera and completed initial pre-work setup.',
            "Operation Phase: The primary skill demonstration aligned with the '{$module->name}' guidelines, maintaining a {$score}% measured confidence level.",
            'Ending Phase: The practical demonstration concluded steadily, completing the required assessment sequence.',
        ];

        $risks = [];
        if ($hasViolation) {
            foreach ($sop['violations'] as $v) {
                $risks[] = "SOP Violation: {$v}. Operating out of proper sequence poses potential workplace risk.";
            }
        } elseif ($score < 60) {
            $risks[] = 'Posture stability was inconsistent during operation, which may cause handling errors in live work environments.';
        }

        $suggestions = [
            'Reinforce standard muscle memory regarding grip distance, angles, and camera-facing posture during practical drills.',
            'Recommended to undergo targeted pre-job onboarding practice before operating in live workshops.',
        ];

        return [
            'overall_rating' => $rating,
            'summary' => $summary,
            'key_observations' => $observations,
            'safety_risks' => $risks,
            'suggestions' => $suggestions,
        ];
    }
}
