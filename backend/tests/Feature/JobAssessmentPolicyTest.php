<?php

namespace Tests\Feature;

use App\Models\AiModel;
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

        $response = $this->actingAs($admin, 'sanctum')->post('/api/admin/ai-models/' . $model->id, [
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
}
