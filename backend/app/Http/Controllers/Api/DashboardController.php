<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AiModel;
use App\Models\AssessmentModule;
use App\Models\ApplicationAssessmentResult;
use App\Models\JobVacancy;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        $stats = match ($user->role) {
            'superadmin' => [
                ['key' => 'users', 'label' => 'Total Users', 'value' => User::count()],
                ['key' => 'ai_models', 'label' => 'Active AI Models', 'value' => AiModel::where('status', 'active')->count()],
                ['key' => 'assessment_modules', 'label' => 'Assessment Modules', 'value' => AssessmentModule::count()],
            ],
            'company' => [
                ['key' => 'open_jobs', 'label' => 'Open Jobs', 'value' => $user->jobVacancies()->where('status', 'open')->count()],
                ['key' => 'applicants', 'label' => 'Total Applicants', 'value' => $user->jobVacancies()->withCount('applications')->get()->sum('applications_count')],
                ['key' => 'hired_candidates', 'label' => 'Hired Candidates', 'value' => $user->jobVacancies()->whereHas('applications', fn ($query) => $query->where('status', 'hired'))->withCount(['applications' => fn ($query) => $query->where('status', 'hired')])->get()->sum('applications_count')],
            ],
            'student' => [
                ['key' => 'available_jobs', 'label' => 'Available Jobs', 'value' => JobVacancy::open()->count()],
                ['key' => 'applications', 'label' => 'My Applications', 'value' => $user->applications()->count()],
                ['key' => 'completed_assessments', 'label' => 'Completed Assessments', 'value' => ApplicationAssessmentResult::whereHas('application', fn ($query) => $query->where('student_id', $user->id))->count()],
            ],
            default => [],
        };

        return $this->success(['stats' => $stats]);
    }
}
