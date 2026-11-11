<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Models\AssessmentModule;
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
            ->whereHas('aiModel', function ($query) use ($request) {
                $query->where(function ($q) use ($request) {
                    $q->where('status', 'active')
                        ->orWhere('owner_company_id', $request->user()->id);
                });
            })
            ->orderBy('name')
            ->get()
            ->map(fn ($m) => [
                'id' => $m->id,
                'name' => $m->name,
                'description' => $m->description,
                'instruction' => $m->instruction,
                'duration_seconds' => $m->duration_seconds,
                'pass_threshold' => (float) $m->pass_threshold,
                'sop_sequence' => $m->sop_sequence ?? [],
                'attempt_limit' => $m->attempt_limit ?? 'one',
                'result_policy' => $m->attempt_limit === 'many' ? ($m->result_policy ?? 'last') : null,
                'notify_student_before_retake' => (bool) ($m->notify_student_before_retake ?? false),
            ]);

        return $this->success($modules);
    }
}
