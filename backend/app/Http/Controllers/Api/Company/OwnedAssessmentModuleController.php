<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Http\Requests\AssessmentModuleRequest;
use App\Http\Resources\AssessmentModuleResource;
use App\Models\AssessmentModule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OwnedAssessmentModuleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return $this->success(AssessmentModuleResource::collection(
            $request->user()->ownedAssessmentModules()->with('aiModel')->latest('id')->get()
        ));
    }

    public function store(AssessmentModuleRequest $request): JsonResponse
    {
        $data = $request->validated();
        if (!empty($data['ai_model_id'])) {
            $this->assertModelAccess($request, (int) $data['ai_model_id']);
        }

        $module = $request->user()->ownedAssessmentModules()->create($data);

        return $this->success((new AssessmentModuleResource($module->load('aiModel')))->resolve(), 'Assessment module created', 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $module = $request->user()->ownedAssessmentModules()->with('aiModel')->findOrFail($id);

        return $this->success((new AssessmentModuleResource($module))->resolve());
    }

    public function update(AssessmentModuleRequest $request, string $id): JsonResponse
    {
        $module = $request->user()->ownedAssessmentModules()->findOrFail($id);
        $data = $request->validated();
        if (!empty($data['ai_model_id'])) {
            $this->assertModelAccess($request, (int) $data['ai_model_id']);
        }
        $module->update($data);

        return $this->success((new AssessmentModuleResource($module->load('aiModel')))->resolve(), 'Assessment module updated');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $module = $request->user()->ownedAssessmentModules()->findOrFail($id);
        if ($module->jobVacancies()->exists()) {
            return $this->error('This module is used by a job vacancy. Set it to inactive instead.', 422);
        }

        $module->delete();

        return $this->success(null, 'Assessment module deleted');
    }

    private function assertModelAccess(Request $request, int $modelId): void
    {
        abort_unless(
            $request->user()->ownedAiModels()->whereKey($modelId)->exists()
                || \App\Models\AiModel::whereKey($modelId)->whereNull('owner_company_id')->where('status', 'active')->exists(),
            404
        );
    }
}
