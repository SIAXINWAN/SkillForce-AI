<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\AssessmentModule;
use App\Models\JobVacancy;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class M3SkillCamVideoVlmTest extends TestCase
{
    use RefreshDatabase;

    private function createCompany(): User
    {
        return User::create([
            'name' => 'TechCorp Sdn Bhd',
            'email' => 'company@techcorp.com',
            'password' => Hash::make('Password123!'),
            'role' => 'company',
            'status' => 'active',
        ]);
    }

    private function createStudent(): User
    {
        return User::create([
            'name' => 'Ahmad Razak',
            'email' => 'ahmad@student.edu.my',
            'password' => Hash::make('Password123!'),
            'role' => 'student',
            'status' => 'active',
        ]);
    }

    public function test_company_can_create_zero_training_video_vlm_module_without_ai_model(): void
    {
        $company = $this->createCompany();

        $response = $this->actingAs($company, 'sanctum')
            ->postJson('/api/company/owned-assessment-modules', [
                'name' => 'Precision Soldering SOP',
                'instruction' => 'Demonstrate wearing ESD strap and soldering 2 pins cleanly.',
                'evaluation_engine' => 'video_vlm',
                'assessment_type' => 'sop_sequence',
                'sop_sequence' => [
                    'Wear ESD wrist strap',
                    'Hold soldering iron at 45 degrees',
                    'Apply solder wire cleanly',
                ],
                'scoring_rubrics' => [
                    ['title' => 'Safety Compliance', 'weight' => 40, 'criteria' => 'Candidate wears ESD wrist strap before touching board.'],
                    ['title' => 'Technique', 'weight' => 60, 'criteria' => 'Steady 45 degree iron posture without shaking.'],
                ],
                'duration_seconds' => 20,
                'pass_threshold' => 70,
                'status' => 'active',
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.evaluation_engine', 'video_vlm')
            ->assertJsonPath('data.ai_model', null);

        $this->assertDatabaseHas('assessment_modules', [
            'name' => 'Precision Soldering SOP',
            'evaluation_engine' => 'video_vlm',
            'ai_model_id' => null,
        ]);
    }

    public function test_company_cannot_create_teachable_machine_module_without_ai_model(): void
    {
        $company = $this->createCompany();

        $response = $this->actingAs($company, 'sanctum')
            ->postJson('/api/company/owned-assessment-modules', [
                'name' => 'Missing Model Test',
                'instruction' => 'Hold safety goggles.',
                'evaluation_engine' => 'teachable_machine',
                'assessment_type' => 'single_action',
                'duration_seconds' => 10,
                'pass_threshold' => 70,
                'status' => 'active',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['ai_model_id']);
    }

    public function test_student_can_view_and_submit_video_for_video_vlm_assessment(): void
    {
        Storage::fake('public');

        // Fake Gemini File API + generateContent API
        Http::fake([
            'generativelanguage.googleapis.com/upload/v1beta/files*' => Http::response(
                ['file' => ['uri' => 'https://generativelanguage.googleapis.com/v1beta/files/demo123', 'name' => 'files/demo123', 'state' => 'ACTIVE']],
                200,
                ['X-Goog-Upload-URL' => 'https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id=abc']
            ),
            'generativelanguage.googleapis.com/v1beta/models/*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                [
                                    'text' => json_encode([
                                        'overall_rating' => 'Excellent',
                                        'summary' => 'Candidate followed all soldering steps safely and steadily.',
                                        'action_timeline' => [
                                            ['timestamp' => '00:02', 'action_sentence' => 'Candidate puts on ESD wrist strap securely.', 'status' => 'compliant'],
                                            ['timestamp' => '00:08', 'action_sentence' => 'Candidate holds soldering iron at 45 degrees steadily.', 'status' => 'compliant'],
                                        ],
                                        'rubric_scores' => [
                                            ['title' => 'Safety Compliance', 'weight' => 40, 'score' => 95, 'comment' => 'ESD strap worn properly.'],
                                            ['title' => 'Technique', 'weight' => 60, 'score' => 90, 'comment' => 'Steady 45-degree hand control.'],
                                        ],
                                        'vlm_quality_score' => 92.0,
                                    ]),
                                ],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        config(['skillforce.gemini.api_key' => 'test-api-key']);
        config(['skillforce.gemini.model' => 'gemini-3.5-flash']);

        $company = $this->createCompany();
        $student = $this->createStudent();

        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Soldering Video Test',
            'instruction' => 'Perform soldering SOP.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'sop_sequence',
            'sop_sequence' => ['Wear ESD strap', 'Solder pin'],
            'scoring_rubrics' => [
                ['title' => 'Safety Compliance', 'weight' => 40, 'criteria' => 'Wear ESD strap'],
                ['title' => 'Technique', 'weight' => 60, 'criteria' => 'Hold iron steady'],
            ],
            'duration_seconds' => 20,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);

        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Electronics Technician',
            'description' => 'Assemble PCBs',
            'requirements' => 'Soldering skills',
            'location' => 'Penang',
            'employment_type' => 'contract',
            'contract_duration' => 6,
            'status' => 'open',
            'closing_date' => now()->addDays(14)->toDateString(),
        ]);
        $job->assessmentModules()->attach($module->id, ['weight' => 100, 'is_required' => true]);

        $application = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        // 1. Verify student gets evaluation_engine: 'video_vlm' without crashing on null aiModel
        $showResponse = $this->actingAs($student, 'sanctum')
            ->getJson("/api/student/applications/{$application->id}/assessment");

        $showResponse->assertStatus(200)
            ->assertJsonPath('data.modules.0.evaluation_engine', 'video_vlm')
            ->assertJsonPath('data.modules.0.ai_model.id', null);

        // 2. Submit recorded WebM video
        $videoFile = UploadedFile::fake()->create('demo.webm', 512, 'video/webm');
        $submitResponse = $this->actingAs($student, 'sanctum')
            ->post("/api/student/applications/{$application->id}/assessment-results", [
                'assessment_module_id' => $module->id,
                'video' => $videoFile,
            ], ['Accept' => 'application/json']);

        $submitResponse->assertStatus(201);

        // Verify stored video file
        $files = Storage::disk('public')->files('evidence/videos');
        $this->assertNotEmpty($files);
    }
}
