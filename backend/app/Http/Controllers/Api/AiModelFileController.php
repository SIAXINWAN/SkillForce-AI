<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiModel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AiModelFileController extends Controller
{
    public function show(Request $request, string $id, string $file): StreamedResponse
    {
        $model = AiModel::where('status', 'active')->findOrFail($id);
        $user = $request->user() ?? auth('sanctum')->user();
        $isGlobal = $model->owner_company_id === null;
        $isOwner = $user?->isCompany() && $model->owner_company_id === $user->id;
        $isAdmin = $user?->isSuperadmin();
        $isUsedInAssessment = $model->assessmentModules()->where('status', 'active')->exists();
        $isStudentApplicant = $user?->isStudent()
            && $user->applications()
                ->whereHas('jobVacancy.assessmentModules', fn ($query) => $query
                    ->where('assessment_modules.ai_model_id', $model->id))
                ->exists();

        abort_unless($isGlobal || $isOwner || $isAdmin || $isUsedInAssessment || $isStudentApplicant, 404);
        $path = "ai_models/{$model->id}/{$file}";

        abort_unless(Storage::disk('local')->exists($path), 404);

        $type = $file === 'weights.bin' ? 'application/octet-stream' : 'application/json';

        return Storage::disk('local')->response($path, $file, ['Content-Type' => $type]);
    }
}
