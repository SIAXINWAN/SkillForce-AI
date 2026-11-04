<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Models\AssessmentModule;
use Illuminate\Http\JsonResponse;

class AssessmentModuleController extends Controller
{
    public function index(): JsonResponse
    {
        $modules = AssessmentModule::query()
            ->where('status', 'active')
            ->whereHas('aiModel', fn ($query) => $query->where('status', 'active'))
            ->orderBy('name')
            ->get()
            ->map(fn ($m) => [
                'id' => $m->id,
                'name' => $m->name,
                'description' => $m->description,
                'instruction' => $m->instruction,
                'duration_seconds' => $m->duration_seconds,
                'pass_threshold' => (float) $m->pass_threshold,
                'attempt_limit' => $m->attempt_limit ?? 'one',
                'result_policy' => $m->attempt_limit === 'many' ? ($m->result_policy ?? 'last') : null,
                'notify_student_before_retake' => (bool) ($m->notify_student_before_retake ?? false),
            ]);

        return $this->success($modules);
    }
}
