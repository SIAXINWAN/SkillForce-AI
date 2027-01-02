<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Models\AssessmentModule;
use App\Services\GeminiEvaluationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AssessmentModuleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $modules = AssessmentModule::query()
            ->where('status', 'active')
            ->where(function ($query) use ($request) {
                $query->whereNull('owner_company_id')
                    ->orWhere('owner_company_id', $request->user()->id);
            })
            ->where(function ($query) use ($request) {
                $query->where('evaluation_engine', 'video_vlm')
                    ->orWhereHas('aiModel', function ($subQuery) use ($request) {
                        $subQuery->where(function ($q) use ($request) {
                            $q->where('status', 'active')
                                ->orWhere('owner_company_id', $request->user()->id);
                        });
                    });
            })
            ->orderBy('name')
            ->get()
            ->map(fn ($m) => [
                'id' => $m->id,
                'name' => $m->name,
                'description' => $m->description,
                'instruction' => $m->instruction,
                'evaluation_engine' => $m->evaluation_engine ?? 'teachable_machine',
                'duration_seconds' => $m->duration_seconds,
                'pass_threshold' => (float) $m->pass_threshold,
                'sop_sequence' => $m->sop_sequence ?? [],
                'attempt_limit' => $m->attempt_limit ?? 'one',
                'result_policy' => $m->attempt_limit === 'many' ? ($m->result_policy ?? 'last') : null,
                'notify_student_before_retake' => (bool) ($m->notify_student_before_retake ?? false),
            ]);

        return $this->success($modules);
    }

    public function reviewRubrics(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'nullable|string|max:255',
            'assessment_type' => 'nullable|string|in:single_action,sop_sequence',
            'target_label' => 'nullable|string|max:100',
            'instruction' => 'nullable|string',
            'scoring_rubrics' => 'required|array',
            'scoring_rubrics.*.title' => 'required|string|max:100',
            'scoring_rubrics.*.weight' => 'required|numeric|min:1|max:100',
            'scoring_rubrics.*.criteria' => 'required|string|max:500',
        ]);

        $result = GeminiEvaluationService::reviewRubrics($validated);
        return $this->success($result);
    }
}
