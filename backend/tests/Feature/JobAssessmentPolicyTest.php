<?php

namespace Tests\Feature;

use App\Models\AiModel;
use App\Models\Application;
use App\Models\AssessmentModule;
use App\Models\JobVacancy;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class JobAssessmentPolicyTest extends TestCase
{
    use RefreshDatabase;

    public function test_company_job_allows_single_attempt_without_result_policy(): void
    {
        $company = User::create([
            'name' => 'Company One',
            'email' => 'company1@example.com',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);

        $model = AiModel::create([
            'name' => 'Safety Glasses',
            'description' => 'Demo model',
            'model_path' => '/tmp/model.json',
            'metadata_path' => '/tmp/metadata.json',
            'weights_path' => '/tmp/weights.bin',
            'target_label' => 'Glasses On',
            'status' => 'active',
        ]);

        $module = AssessmentModule::create([
            'ai_model_id' => $model->id,
            'name' => 'Safety Glasses Detection',
            'description' => 'Check glasses',
            'instruction' => 'Look at the camera',
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);

        $response = $this->actingAs($company, 'sanctum')->postJson('/api/company/jobs', [
            'title' => 'Junior Technician',
            'description' => 'Entry-level technician role',
            'requirements' => 'Ready for safety check',
            'location' => 'Kuala Lumpur',
            'employment_type' => 'contract',
            'contract_duration' => 6,
            'status' => 'open',
            'closing_date' => now()->addDays(30)->format('Y-m-d'),
            'assessment_modules' => [[
                'assessment_module_id' => $module->id,
                'weight' => 2,
                'is_required' => true,
                'attempt_limit' => 'one',
            ]],
        ]);

        $response->assertStatus(201);
        $job = JobVacancy::first();
        $this->assertNotNull($job);
        $this->assertDatabaseHas('job_assessment_modules', [
            'job_vacancy_id' => $job->id,
            'assessment_module_id' => $module->id,
            'attempt_limit' => 'one',
            'result_policy' => null,
        ]);
    }

    public function test_company_job_requires_result_policy_for_multiple_attempts(): void
    {
        $company = User::create([
            'name' => 'Company Two',
            'email' => 'company2@example.com',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);

        $model = AiModel::create([
            'name' => 'Safety Gloves',
            'description' => 'Demo model',
            'model_path' => '/tmp/model2.json',
            'metadata_path' => '/tmp/metadata2.json',
            'weights_path' => '/tmp/weights2.bin',
            'target_label' => 'Gloves On',
            'status' => 'active',
        ]);

        $module = AssessmentModule::create([
            'ai_model_id' => $model->id,
            'name' => 'Safety Gloves Detection',
            'description' => 'Check gloves',
            'instruction' => 'Wear gloves',
            'duration_seconds' => 15,
            'pass_threshold' => 75,
            'status' => 'active',
        ]);

        $response = $this->actingAs($company, 'sanctum')->postJson('/api/company/jobs', [
            'title' => 'Site Safety Officer',
            'description' => 'Safety role',
            'requirements' => 'Must wear PPE',
            'location' => 'Johor',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(30)->format('Y-m-d'),
            'assessment_modules' => [[
                'assessment_module_id' => $module->id,
                'weight' => 1,
                'is_required' => true,
                'attempt_limit' => 'many',
                'notify_student_before_retake' => true,
            ]],
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['assessment_modules.0.result_policy']);
    }

    public function test_company_job_details_include_assessment_module_scoring_details(): void
    {
        $company = User::create([
            'name' => 'Detail Company',
            'email' => 'job-detail@example.com',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);
        $model = AiModel::create([
            'name' => 'SOP Model',
            'description' => 'Assessment model',
            'model_path' => '/tmp/sop-model.json',
            'metadata_path' => '/tmp/sop-metadata.json',
            'weights_path' => '/tmp/sop-weights.bin',
            'target_label' => 'Ready',
            'status' => 'active',
        ]);
        $module = AssessmentModule::create([
            'ai_model_id' => $model->id,
            'name' => 'PPE Inspection',
            'description' => 'Inspect the required PPE',
            'instruction' => 'Follow each SOP step',
            'assessment_type' => 'sop_sequence',
            'sop_sequence' => ['Inspect gloves', 'Inspect goggles'],
            'scoring_rubrics' => [[
                'title' => 'PPE accuracy',
                'weight' => 100,
                'criteria' => 'Correctly identifies all required PPE.',
                'is_standard' => false,
            ]],
            'duration_seconds' => 45,
            'pass_threshold' => 80,
            'status' => 'active',
        ]);
        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Safety Technician',
            'description' => 'Inspect worksite safety.',
            'employment_type' => 'full_time',
            'status' => 'open',
        ]);
        $job->assessmentModules()->attach($module->id, [
            'weight' => 1,
            'is_required' => true,
        ]);

        $this->actingAs($company, 'sanctum')
            ->getJson("/api/company/jobs/{$job->id}")
            ->assertOk()
            ->assertJsonPath('data.assessment_modules.0.assessment_type', 'sop_sequence')
            ->assertJsonPath('data.assessment_modules.0.pass_threshold', 80)
            ->assertJsonPath('data.assessment_modules.0.duration_seconds', 45)
            ->assertJsonPath('data.assessment_modules.0.sop_sequence.1', 'Inspect goggles')
            ->assertJsonPath('data.assessment_modules.0.scoring_rubrics.0.criteria', 'Correctly identifies all required PPE.');
    }

    public function test_company_assessment_catalogue_filters_to_active_model_and_module(): void
    {
        $company = User::create([
            'name' => 'Catalog Company',
            'email' => 'catalog@example.com',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);

        $activeModel = AiModel::create([
            'name' => 'Active Model',
            'description' => 'Live',
            'model_path' => '/tmp/active.json',
            'metadata_path' => '/tmp/active-metadata.json',
            'weights_path' => '/tmp/active-weights.bin',
            'target_label' => 'On',
            'status' => 'active',
        ]);

        $inactiveModel = AiModel::create([
            'name' => 'Inactive Model',
            'description' => 'Hidden',
            'model_path' => '/tmp/inactive.json',
            'metadata_path' => '/tmp/inactive-metadata.json',
            'weights_path' => '/tmp/inactive-weights.bin',
            'target_label' => 'Off',
            'status' => 'inactive',
        ]);

        AssessmentModule::create([
            'ai_model_id' => $activeModel->id,
            'name' => 'Visible Module',
            'description' => 'Visible',
            'instruction' => 'Visible instruction',
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);

        AssessmentModule::create([
            'ai_model_id' => $inactiveModel->id,
            'name' => 'Hidden Module',
            'description' => 'Hidden',
            'instruction' => 'Should not appear',
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);

        $response = $this->actingAs($company, 'sanctum')->getJson('/api/company/assessment-modules');

        $response->assertOk();
        $response->assertJsonCount(1, 'data');
        $response->assertJsonPath('data.0.name', 'Visible Module');
    }

    public function test_ai_model_cannot_be_activated_if_target_label_is_missing_from_metadata(): void
    {
        Storage::fake('local');

        $admin = User::create([
            'name' => 'Admin User',
            'email' => 'admin@example.com',
            'password' => Hash::make('password'),
            'role' => 'superadmin',
            'status' => 'active',
        ]);

        $model = AiModel::create([
            'name' => 'Broken Safety Model',
            'description' => 'Draft model',
            'model_path' => '',
            'metadata_path' => '',
            'weights_path' => '',
            'target_label' => 'Glasses On',
            'status' => 'inactive',
        ]);

        $modelJson = tempnam(sys_get_temp_dir(), 'model');
        $metadataJson = tempnam(sys_get_temp_dir(), 'meta');
        $weightsBin = tempnam(sys_get_temp_dir(), 'weights');

        file_put_contents($modelJson, '{"modelTopology":{},"weightsManifest":[{"paths":["weights.bin"]}]}');
        file_put_contents($metadataJson, '{"labels":["Gloves On","Safety Glasses"]}');
        file_put_contents($weightsBin, 'fake-bin');

        $response = $this->actingAs($admin, 'sanctum')->post('/api/admin/ai-models/'.$model->id, [
            'name' => 'Broken Safety Model',
            'description' => 'Draft model',
            'target_label' => 'Missing Label',
            'status' => 'active',
            'model_json' => new UploadedFile($modelJson, 'model.json', 'application/json', null, true),
            'metadata_json' => new UploadedFile($metadataJson, 'metadata.json', 'application/json', null, true),
            'weights_bin' => new UploadedFile($weightsBin, 'weights.bin', 'application/octet-stream', null, true),
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['target_label']);
    }

    public function test_retakable_assessment_stays_unlocked_until_student_final_submit(): void
    {
        \Illuminate\Support\Facades\Mail::fake();
        \Illuminate\Support\Facades\Queue::fake();
        \Illuminate\Support\Facades\Storage::fake('private');

        $company = User::create([
            'name' => 'Retake Co',
            'email' => 'retake-co@example.com',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);
        $student = User::create([
            'name' => 'Retake Student',
            'email' => 'retake-student@example.com',
            'password' => Hash::make('password'),
            'role' => 'student',
            'status' => 'active',
        ]);

        $model = AiModel::create([
            'name' => 'PPE Model',
            'description' => 'Active',
            'model_path' => '/tmp/model.json',
            'metadata_path' => '/tmp/metadata.json',
            'weights_path' => '/tmp/weights.bin',
            'target_label' => 'Gloves',
            'status' => 'active',
        ]);
        $module = AssessmentModule::create([
            'ai_model_id' => $model->id,
            'name' => 'Gloves Check',
            'description' => 'Wear gloves',
            'instruction' => 'Show gloves',
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);

        $job = \App\Models\JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Technician',
            'description' => 'Tech role',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(14)->format('Y-m-d'),
        ]);
        $job->assessmentModules()->attach($module->id, [
            'weight' => 1,
            'is_required' => true,
            'attempt_limit' => 'many',
            'result_policy' => 'best',
            'notify_student_before_retake' => true,
        ]);

        $application = \App\Models\Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        $this->actingAs($student, 'sanctum')->postJson(
            "/api/student/applications/{$application->id}/skillcam-consent",
            ['policy_version' => 'skillcam-ai-v1.0-2026-12-08']
        )->assertOk();

        // First attempt queues server-side processing without locking the application.
        $first = $this->actingAs($student, 'sanctum')->post("/api/student/applications/{$application->id}/assessment-results", [
            'assessment_module_id' => $module->id,
            'video' => \Illuminate\Http\UploadedFile::fake()->create('attempt-1.mp4', 512, 'video/mp4'),
        ]);
        $first->assertStatus(201);
        $first->assertJsonPath('data.assessment_complete', false);
        $first->assertJsonPath('data.assessments_locked', false);

        // A retake is rejected while the current attempt is being processed.
        $processingRetake = $this->actingAs($student, 'sanctum')->post("/api/student/applications/{$application->id}/assessment-results", [
            'assessment_module_id' => $module->id,
            'video' => \Illuminate\Http\UploadedFile::fake()->create('processing-retake.mp4', 512, 'video/mp4'),
        ]);
        $processingRetake->assertStatus(422);

        $result = \App\Models\ApplicationAssessmentResult::query()
            ->where('application_id', $application->id)
            ->where('assessment_module_id', $module->id)
            ->firstOrFail();
        $rawResult = $result->raw_result;
        $rawResult['vlm_status'] = 'completed';
        $rawResult['inference_status'] = 'completed';
        $result->update([
            'skillcam_score' => 50,
            'passed' => false,
            'raw_result' => $rawResult,
        ]);

        // Retake succeeds after processing and before final submit.
        $retake = $this->actingAs($student, 'sanctum')->post("/api/student/applications/{$application->id}/assessment-results", [
            'assessment_module_id' => $module->id,
            'video' => \Illuminate\Http\UploadedFile::fake()->create('attempt-2.mp4', 512, 'video/mp4'),
        ]);
        $retake->assertStatus(201);

        $result->refresh();
        $this->assertNull($result->skillcam_score);
        $rawResult = $result->raw_result;
        $rawResult['vlm_status'] = 'completed';
        $rawResult['inference_status'] = 'completed';
        $result->update([
            'skillcam_score' => 65,
            'passed' => false,
            'raw_result' => $rawResult,
        ]);

        // Student explicitly submits final assessment -> locks scores
        $final = $this->actingAs($student, 'sanctum')->postJson("/api/student/applications/{$application->id}/assessments/submit");
        $final->assertOk();
        $final->assertJsonPath('data.assessments_locked', true);

        // Further retake attempts are blocked
        $blocked = $this->actingAs($student, 'sanctum')->post("/api/student/applications/{$application->id}/assessment-results", [
            'assessment_module_id' => $module->id,
            'video' => \Illuminate\Http\UploadedFile::fake()->create('attempt-after-submit.mp4', 512, 'video/mp4'),
        ]);
        $blocked->assertStatus(422);
    }

    public function test_company_cannot_change_application_status_before_final_assessment_submission(): void
    {
        $company = User::create([
            'name' => 'Pipeline Co',
            'email' => 'pipeline-co@example.com',
            'password' => Hash::make('password'),
            'role' => 'company',
            'status' => 'active',
        ]);
        $student = User::create([
            'name' => 'Pipeline Student',
            'email' => 'pipeline-student@example.com',
            'password' => Hash::make('password'),
            'role' => 'student',
            'status' => 'active',
        ]);
        $model = AiModel::create([
            'name' => 'Pipeline Model',
            'description' => 'Assessment model',
            'model_path' => '/tmp/pipeline-model.json',
            'metadata_path' => '/tmp/pipeline-metadata.json',
            'weights_path' => '/tmp/pipeline-weights.bin',
            'target_label' => 'Ready',
            'status' => 'active',
        ]);
        $module = AssessmentModule::create([
            'ai_model_id' => $model->id,
            'name' => 'Pipeline Assessment',
            'description' => 'Assessment module',
            'instruction' => 'Complete the task',
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Junior Electrician',
            'description' => 'Electrical role',
            'employment_type' => 'full_time',
            'status' => 'open',
        ]);
        $job->assessmentModules()->attach($module->id, [
            'weight' => 1,
            'is_required' => true,
            'attempt_limit' => 'one',
        ]);
        $application = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        $blocked = $this->actingAs($company, 'sanctum')->patchJson("/api/company/applications/{$application->id}/status", [
            'status' => 'shortlisted',
        ]);

        $blocked->assertStatus(422)
            ->assertJsonPath('message', 'The candidate must submit their final assessment before the application status can be changed.');
        $this->assertDatabaseHas('applications', [
            'id' => $application->id,
            'status' => 'pending',
        ]);

        $application->update(['assessments_submitted_at' => now()]);

        $allowed = $this->actingAs($company, 'sanctum')->patchJson("/api/company/applications/{$application->id}/status", [
            'status' => 'shortlisted',
        ]);

        $allowed->assertOk()->assertJsonPath('data.status', 'shortlisted');
    }
}
