<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Models\AssessmentModule;
use Illuminate\Http\JsonResponse;

class AssessmentModuleController extends Controller
{
    public function index(): JsonResponse
    {
        $modules = AssessmentModule::where('status', 'active')
            ->orderBy('name')
            ->get()
            ->map(fn($m) => [
                'id' => $m->id,
                'name' => $m->name,
                'description' => $m->description,
                'instruction' => $m->instruction,
                'duration_seconds' => $m->duration_seconds,
                'pass_threshold' => (float) $m->pass_threshold,
            ]);

        return $this->success($modules);
    }
}
