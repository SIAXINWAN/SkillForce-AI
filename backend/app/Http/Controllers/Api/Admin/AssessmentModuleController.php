<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssessmentModuleRequest;
use App\Http\Resources\AssessmentModuleResource;
use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AssessmentModuleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = AssessmentModule::query()->with('aiModel')->withCount('jobVacancies');

        if ($search = $request->query('search')) {
            $query->where('name', 'like', "%{$search}%");
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return $this->paginated($query->latest('id')->paginate(10), AssessmentModuleResource::class);
    }

    public function store(AssessmentModuleRequest $request): JsonResponse
    {
        $module = AssessmentModule::create($request->validated());

        return $this->success($this->transform($module), 'Assessment module created', 201);
    }

    public function show(string $id): JsonResponse
    {
        return $this->success($this->transform(AssessmentModule::findOrFail($id)));
    }

    public function update(AssessmentModuleRequest $request, string $id): JsonResponse
    {
        $module = AssessmentModule::findOrFail($id);
        $module->update($request->validated());

        return $this->success($this->transform($module), 'Assessment module updated');
    }

    public function destroy(string $id): JsonResponse
    {
        $module = AssessmentModule::findOrFail($id);

        $inUse = $module->jobVacancies()->exists()
            || ApplicationAssessmentResult::where('assessment_module_id', $module->id)->exists();

        if ($inUse) {
            return $this->error('This module is used by job vacancies or has results. Set it to inactive instead.', 422);
        }

        $module->delete();

        return $this->success(null, 'Assessment module deleted');
    }

    private function transform(AssessmentModule $module): array
    {
        return (new AssessmentModuleResource(
            $module->load('aiModel')->loadCount('jobVacancies')
        ))->resolve();
    }
}
