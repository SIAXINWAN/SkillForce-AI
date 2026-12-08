<?php

namespace Tests\Feature;

use App\Jobs\ProcessGeminiVlmEvaluationJob;
use App\Jobs\ProcessSkillCamInferenceJob;
use App\Models\AiModel;
use App\Models\Application;
use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use App\Models\JobVacancy;
use App\Models\User;
use App\Services\AssessmentMediaUrl;
use App\Services\GeminiEvaluationService;
use App\Services\SkillCamInferenceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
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

    private function acceptSkillCamConsent(User $student, Application $application): void
    {
        $this->actingAs($student, 'sanctum')->postJson(
            "/api/student/applications/{$application->id}/skillcam-consent",
            ['policy_version' => 'skillcam-ai-v1.0-2026-12-08']
        )->assertOk();
    }

    private function fakeGeminiVideoEvaluation(array $evaluation, string $fileName): void
    {
        config(['skillforce.gemini.api_key' => 'test-api-key']);
        config(['skillforce.gemini.model' => 'gemini-3.5-flash']);
        $this->mock(SkillCamInferenceService::class)
            ->shouldReceive('extractSnapshots')
            ->andReturn([
                'snapshots' => [[
                    'stage' => 'Video Frame 1',
                    'time_sec' => 1.0,
                    'image' => 'data:image/jpeg;base64,'.base64_encode('fake-frame'),
                ]],
                'frame_count' => 1,
            ]);

        Http::fake([
            'generativelanguage.googleapis.com/upload/v1beta/files*' => Http::response(
                ['file' => ['uri' => "https://generativelanguage.googleapis.com/v1beta/files/{$fileName}", 'name' => "files/{$fileName}", 'state' => 'ACTIVE']],
                200,
                ['X-Goog-Upload-URL' => "https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id={$fileName}"]
            ),
            'generativelanguage.googleapis.com/v1beta/files/*' => Http::response([], 200),
            'generativelanguage.googleapis.com/v1beta/models/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [[
                        'text' => json_encode($evaluation),
                    ]]],
                ]],
            ], 200),
        ]);
    }

    private function createVideoVlmAttempt(
        AssessmentModule $module,
        User $company,
        User $student,
        string $videoPath
    ): ApplicationAssessmentResult {
        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Video Assessment Test',
            'description' => 'Assess practical task completion.',
            'requirements' => 'Complete the requested action.',
            'location' => 'Penang',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(14)->toDateString(),
        ]);
        $job->assessmentModules()->attach($module->id, ['weight' => 100, 'is_required' => true]);
        $application = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);
        Storage::disk('public')->put($videoPath, 'fake-video-content');
        $framePath = 'evidence/frames/test-proof.jpg';
        Storage::disk('public')->put($framePath, 'fake-proof-frame');

        return ApplicationAssessmentResult::create([
            'application_id' => $application->id,
            'assessment_module_id' => $module->id,
            'prediction_confidence' => 0,
            'skillcam_score' => null,
            'passed' => null,
            'raw_result' => [
                'engine' => 'video_vlm',
                'vlm_status' => 'processing',
                'video_path' => $videoPath,
                'captured_frames' => [[
                    'stage' => 'Proof',
                    'time_sec' => 1.0,
                    'path' => $framePath,
                ]],
            ],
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

    public function test_rubric_weights_must_be_positive(): void
    {
        $company = $this->createCompany();

        $response = $this->actingAs($company, 'sanctum')
            ->postJson('/api/company/owned-assessment-modules', [
                'name' => 'Positive Rubric Weights',
                'instruction' => 'Demonstrate the requested task.',
                'evaluation_engine' => 'video_vlm',
                'assessment_type' => 'single_action',
                'scoring_rubrics' => [
                    ['title' => 'Ignored Criterion', 'weight' => 0, 'criteria' => 'Unused rubric.'],
                    ['title' => 'Active Criterion', 'weight' => 100, 'criteria' => 'Relevant evidence.'],
                ],
                'duration_seconds' => 20,
                'pass_threshold' => 70,
                'status' => 'active',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['scoring_rubrics.0.weight']);
    }

    public function test_student_can_view_and_submit_video_for_video_vlm_assessment(): void
    {
        Storage::fake('public');
        Storage::fake('private');
        $this->mock(SkillCamInferenceService::class)
            ->shouldReceive('extractSnapshots')
            ->andReturn([
                'snapshots' => [[
                    'stage' => 'Video Frame 1',
                    'time_sec' => 1.0,
                    'image' => 'data:image/jpeg;base64,'.base64_encode('fake-frame'),
                ]],
                'frame_count' => 1,
            ]);

        // Fake Gemini File API + generateContent API
        Http::fake([
            'generativelanguage.googleapis.com/upload/v1beta/files*' => Http::response(
                ['file' => ['uri' => 'https://generativelanguage.googleapis.com/v1beta/files/demo123', 'name' => 'files/demo123', 'state' => 'ACTIVE']],
                200,
                ['X-Goog-Upload-URL' => 'https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id=abc']
            ),
            'generativelanguage.googleapis.com/v1beta/files/*' => Http::response([], 200),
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
                                        'completion_verification' => [
                                            'all_required_actions_completed' => true,
                                            'requirements' => [
                                                [
                                                    'step_number' => 1,
                                                    'requirement' => 'Wear ESD strap',
                                                    'status' => 'completed',
                                                    'evidence_timestamp_sec' => 2.0,
                                                    'evidence' => 'The ESD wrist strap is visible on the candidate.',
                                                ],
                                                [
                                                    'step_number' => 2,
                                                    'requirement' => 'Solder pin',
                                                    'status' => 'completed',
                                                    'evidence_timestamp_sec' => 8.0,
                                                    'evidence' => 'The candidate applies solder to the pin.',
                                                ],
                                            ],
                                            'missing_requirements' => [],
                                        ],
                                        'sop_verification' => [
                                            'steps_completed' => ['Wear ESD strap', 'Solder pin'],
                                            'steps_missing' => [],
                                            'sequence_correct' => true,
                                            'violations' => [],
                                        ],
                                        'rubric_scores' => [
                                            ['criterion_number' => 1, 'title' => 'Safety Compliance', 'weight' => 100, 'score' => 95, 'comment' => 'ESD strap worn properly.'],
                                            ['criterion_number' => 2, 'title' => 'Technique', 'weight' => 0, 'score' => 90, 'comment' => 'Steady 45-degree hand control.'],
                                        ],
                                        'vlm_quality_score' => 5.0,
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
        $job->assessmentModules()->attach($module->id, [
            'weight' => 100,
            'is_required' => true,
            'attempt_limit' => 'many',
            'result_policy' => 'last',
        ]);

        $application = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        $this->acceptSkillCamConsent($student, $application);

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

        $result = ApplicationAssessmentResult::where('application_id', $application->id)
            ->where('assessment_module_id', $module->id)
            ->firstOrFail();
        $cameraVideoPath = $result->raw_result['video_path'];
        $this->assertStringEndsWith('.webm', $cameraVideoPath);

        // A phone-uploaded MP4 can retake a camera-recorded WebM.
        $uploadRetake = $this->actingAs($student, 'sanctum')
            ->post("/api/student/applications/{$application->id}/assessment-results", [
                'assessment_module_id' => $module->id,
                'video' => UploadedFile::fake()->create('phone-upload.mp4', 512, 'video/mp4'),
            ], ['Accept' => 'application/json']);
        $uploadRetake->assertStatus(201);

        $uploadedVideoPath = $result->fresh()->raw_result['video_path'];
        $this->assertStringEndsWith('.mp4', $uploadedVideoPath);
        $this->assertNotSame($cameraVideoPath, $uploadedVideoPath);

        // The next camera recording is also accepted, and remains the current attempt.
        $cameraRetake = $this->actingAs($student, 'sanctum')
            ->post("/api/student/applications/{$application->id}/assessment-results", [
                'assessment_module_id' => $module->id,
                'video' => UploadedFile::fake()->create('camera-retake.webm', 512, 'video/webm'),
            ], ['Accept' => 'application/json']);
        $cameraRetake->assertStatus(201);

        $latestResult = $result->fresh();
        $latestVideoPath = $latestResult->raw_result['video_path'];
        $this->assertStringEndsWith('.webm', $latestVideoPath);
        $this->assertSame('passed', $latestResult->raw_result['sop_verification_status']);
        $this->assertSame(92.0, (float) $latestResult->skillcam_score);
        $this->assertTrue($latestResult->passed);
        $this->assertNotSame($uploadedVideoPath, $latestVideoPath);
        Storage::disk('private')->assertExists($cameraVideoPath);
        Storage::disk('private')->assertExists($uploadedVideoPath);
        Storage::disk('private')->assertExists($latestVideoPath);

        $staleEvaluation = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
            $result->id,
            $module->id,
            [],
            [],
            [],
            $cameraVideoPath
        );
        $this->assertNull($staleEvaluation);
        $this->assertSame($latestVideoPath, $result->fresh()->raw_result['video_path']);

        $evaluation = GeminiEvaluationService::evaluateVideo($module, $uploadedVideoPath);
        $this->assertSame(92.0, $evaluation['vlm_quality_score']);
        $this->assertSame(40.0, $evaluation['rubric_scores'][0]['weight']);
        Http::assertSent(function ($request) {
            $headers = array_change_key_case($request->headers(), CASE_LOWER);

            return ($headers['x-goog-upload-header-content-type'][0] ?? null) === 'video/mp4';
        });
        Http::assertSent(fn ($request) => str_contains($request->url(), '/v1beta/models/')
            && data_get($request->data(), 'contents.0.parts.0.fileData.mimeType') === 'video/mp4');
        Http::assertSent(fn ($request) => str_contains(
            (string) data_get($request->data(), 'contents.0.parts.1.text'),
            'output a separate action_timeline entry for every requested number'
        ));
        Http::assertSent(fn ($request) => str_contains(
            (string) data_get($request->data(), 'contents.0.parts.1.text'),
            'Company pass threshold: 70%'
        ));
        Http::assertSent(fn ($request) => $request->method() === 'DELETE'
            && str_contains($request->url(), '/v1beta/files/demo123'));
    }

    public function test_assessment_media_requires_a_valid_temporary_signature(): void
    {
        Storage::fake('public');
        Storage::fake('private');

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Private Media Test',
            'instruction' => 'Show the requested action.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $videoPath = 'evidence/videos/private-test.webm';
        $result = $this->createVideoVlmAttempt($module, $company, $student, $videoPath);
        Storage::disk('private')->put($videoPath, 'private video bytes');

        $signedUrl = AssessmentMediaUrl::for($result, 'video');
        $this->assertNotNull($signedUrl);
        $response = $this->get($signedUrl)->assertOk();
        $this->assertSame('private video bytes', $response->baseResponse->getFile()->getContent());

        $unsignedUrl = strtok($signedUrl, '?');
        $this->get($unsignedUrl)->assertForbidden();
    }

    public function test_gemini_evaluation_does_not_run_while_another_worker_holds_the_lock(): void
    {
        Storage::fake('public');
        Storage::fake('private');

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Locked Evaluation Test',
            'instruction' => 'Show the requested action.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $videoPath = 'evidence/videos/locked-test.webm';
        $result = $this->createVideoVlmAttempt($module, $company, $student, $videoPath);

        config(['cache.default' => 'array']);
        Http::fake();
        $lock = Cache::lock("gemini-vlm-evaluation:{$result->id}", 180);
        $this->assertTrue($lock->get());

        try {
            $evaluation = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
                $result->id,
                $module->id,
                [],
                [],
                [],
                $videoPath
            );

            $this->assertNull($evaluation);
            $this->assertSame('processing', $result->fresh()->raw_result['vlm_status']);
            Http::assertNothingSent();
        } finally {
            $lock->release();
        }

        $rawResult = $result->fresh()->raw_result;
        $rawResult['vlm_status'] = 'completed';
        $result->update([
            'skillcam_score' => 85,
            'passed' => true,
            'raw_result' => $rawResult,
        ]);

        $completed = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
            $result->id,
            $module->id,
            [],
            [],
            [],
            $videoPath
        );

        $this->assertSame(85.0, (float) $completed->skillcam_score);
        Http::assertNothingSent();
    }

    public function test_assessment_media_url_is_bound_to_the_current_file_version(): void
    {
        Storage::fake('public');
        Storage::fake('private');

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Versioned Media Test',
            'instruction' => 'Show the requested action.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $oldVideoPath = 'evidence/videos/old-attempt.webm';
        $result = $this->createVideoVlmAttempt($module, $company, $student, $oldVideoPath);
        Storage::disk('private')->put($oldVideoPath, 'old video bytes');
        $oldUrl = AssessmentMediaUrl::for($result, 'video');
        $this->assertNotNull($oldUrl);

        $newVideoPath = 'evidence/videos/new-attempt.webm';
        Storage::disk('private')->put($newVideoPath, 'new video bytes');
        $result->update([
            'raw_result' => array_merge($result->raw_result, ['video_path' => $newVideoPath]),
        ]);

        $this->get($oldUrl)->assertNotFound();

        $newUrl = AssessmentMediaUrl::for($result->fresh(), 'video');
        $this->assertNotNull($newUrl);
        $response = $this->get($newUrl)->assertOk();
        $this->assertSame('new video bytes', $response->baseResponse->getFile()->getContent());
    }

    public function test_teachable_machine_assessment_queues_server_inference_and_rejects_client_scores(): void
    {
        Storage::fake('private');
        Queue::fake();

        $company = $this->createCompany();
        $student = $this->createStudent();
        $model = AiModel::create([
            'name' => 'Server Inference Model',
            'model_path' => 'models/model.json',
            'metadata_path' => 'models/metadata.json',
            'weights_path' => 'models/weights.bin',
            'target_label' => 'Target',
            'status' => 'active',
        ]);
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => $model->id,
            'name' => 'Server Inference Assessment',
            'instruction' => 'Demonstrate the target action.',
            'evaluation_engine' => 'teachable_machine',
            'assessment_type' => 'single_action',
            'target_label' => 'Target',
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Server Inference Job',
            'description' => 'Demonstrate server-side scoring.',
            'requirements' => 'Complete the practical assessment.',
            'location' => 'Penang',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(14)->toDateString(),
        ]);
        $job->assessmentModules()->attach($module->id, ['weight' => 100, 'is_required' => true]);
        $application = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);

        $this->acceptSkillCamConsent($student, $application);

        $response = $this->actingAs($student, 'sanctum')
            ->post("/api/student/applications/{$application->id}/assessment-results", [
                'assessment_module_id' => $module->id,
                'video' => UploadedFile::fake()->create('demo.webm', 512, 'video/webm'),
            ], ['Accept' => 'application/json']);

        $response->assertStatus(201)
            ->assertJsonPath('data.result.skillcam_score', null);
        $result = ApplicationAssessmentResult::query()->where('application_id', $application->id)->firstOrFail();
        $this->assertSame('queued', $result->raw_result['inference_status']);
        Storage::disk('private')->assertExists($result->raw_result['video_path']);
        Queue::assertPushed(ProcessSkillCamInferenceJob::class);

        $spoofed = $this->actingAs($student, 'sanctum')
            ->post("/api/student/applications/{$application->id}/assessment-results", [
                'assessment_module_id' => $module->id,
                'video' => UploadedFile::fake()->create('spoofed.webm', 512, 'video/webm'),
                'frame_confidences' => [100, 100, 100],
            ], ['Accept' => 'application/json']);
        $spoofed->assertStatus(422)->assertJsonValidationErrors(['frame_confidences']);
    }

    public function test_company_candidate_order_prioritizes_required_qualification_over_match_score(): void
    {
        $company = $this->createCompany();
        $students = [
            $this->createStudent(),
            User::create([
                'name' => 'Pending Candidate',
                'email' => 'pending@student.edu.my',
                'password' => Hash::make('Password123!'),
                'role' => 'student',
                'status' => 'active',
            ]),
            User::create([
                'name' => 'Failed Candidate',
                'email' => 'failed@student.edu.my',
                'password' => Hash::make('Password123!'),
                'role' => 'student',
                'status' => 'active',
            ]),
        ];
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Required Qualification Gate',
            'instruction' => 'Complete the required action.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 10,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Qualification Sorting Job',
            'description' => 'Sort by qualification first.',
            'requirements' => 'Pass the required assessment.',
            'location' => 'Penang',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(14)->toDateString(),
        ]);
        $job->assessmentModules()->attach($module->id, ['weight' => 100, 'is_required' => true]);
        $applications = [];
        foreach ($students as $student) {
            $applications[] = Application::create([
                'job_vacancy_id' => $job->id,
                'student_id' => $student->id,
                'status' => 'pending',
            ]);
        }

        foreach ([
            [$applications[0], 10, true],
            [$applications[1], 98, null],
            [$applications[2], 100, false],
        ] as [$application, $score, $passed]) {
            $application->update(['job_match_percent' => $score]);
            ApplicationAssessmentResult::create([
                'application_id' => $application->id,
                'assessment_module_id' => $module->id,
                'prediction_confidence' => 80,
                'skillcam_score' => $score,
                'passed' => $passed,
                'raw_result' => ['vlm_status' => $passed === null ? 'pending_review' : 'completed'],
            ]);
        }

        $response = $this->actingAs($company, 'sanctum')
            ->getJson("/api/company/jobs/{$job->id}/applications");

        $response->assertOk()
            ->assertJsonPath('data.items.0.id', $applications[0]->id)
            ->assertJsonPath('data.items.0.qualification_status', 'qualified')
            ->assertJsonPath('data.items.1.id', $applications[1]->id)
            ->assertJsonPath('data.items.1.qualification_status', 'pending')
            ->assertJsonPath('data.items.2.id', $applications[2]->id)
            ->assertJsonPath('data.items.2.qualification_status', 'not_qualified');
    }

    public function test_video_vlm_sop_omissions_fail_even_when_the_numeric_score_passes(): void
    {
        Storage::fake('public');
        Storage::fake('private');
        config(['skillforce.gemini.api_key' => 'test-api-key']);
        config(['skillforce.gemini.model' => 'gemini-3.5-flash']);

        Http::fake([
            'generativelanguage.googleapis.com/upload/v1beta/files*' => Http::response(
                ['file' => ['uri' => 'https://generativelanguage.googleapis.com/v1beta/files/finger-demo', 'name' => 'files/finger-demo', 'state' => 'ACTIVE']],
                200,
                ['X-Goog-Upload-URL' => 'https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id=finger-demo']
            ),
            'generativelanguage.googleapis.com/v1beta/files/*' => Http::response([], 200),
            'generativelanguage.googleapis.com/v1beta/models/*' => Http::response([
                'candidates' => [[
                    'content' => ['parts' => [[
                        'text' => json_encode([
                            'overall_rating' => 'Good',
                            'summary' => 'Candidate skipped several required numbers.',
                            'action_timeline' => [
                                ['timestamp' => '00:02', 'action_sentence' => 'Candidate shows fingers 2 and 4.', 'status' => 'compliant'],
                                ['timestamp' => '00:05', 'action_sentence' => 'Candidate skips required numbers.', 'status' => 'missing_step'],
                            ],
                            'completion_verification' => [
                                'all_required_actions_completed' => false,
                                'requirements' => array_map(
                                    fn ($number) => [
                                        'step_number' => $number,
                                        'requirement' => "Show finger {$number}",
                                        'status' => in_array($number, [1, 3, 6, 9], true) ? 'incomplete' : 'completed',
                                        'evidence_timestamp_sec' => in_array($number, [1, 3, 6, 9], true) ? null : $number,
                                        'evidence' => in_array($number, [1, 3, 6, 9], true)
                                            ? "Finger {$number} is not shown in the required sequence."
                                            : "Candidate shows finger {$number}.",
                                    ],
                                    range(1, 10)
                                ),
                                'missing_requirements' => [
                                    'Show finger 1',
                                    'Show finger 3',
                                    'Show finger 6',
                                    'Show finger 9',
                                ],
                            ],
                            'sop_verification' => [
                                'steps_completed' => ['Show fingers 2, 4, 5, 7, 8, 10'],
                                'steps_missing' => ['Show fingers 1, 3, 6, 9'],
                                'sequence_correct' => false,
                                'violations' => ['Required counting steps were skipped.'],
                            ],
                            'vlm_quality_score' => 72.0,
                        ]),
                    ]]],
                ]],
            ], 200),
        ]);

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Show fingers 1 to 10',
            'instruction' => 'Show every number from 1 to 10 in sequence.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'sop_sequence',
            'sop_sequence' => array_map(fn ($number) => "Show finger {$number}", range(1, 10)),
            'scoring_rubrics' => [],
            'duration_seconds' => 20,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Practical Skills Assessor',
            'description' => 'Assess sequential practical tasks.',
            'requirements' => 'Follow required task steps.',
            'location' => 'Penang',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(14)->toDateString(),
        ]);
        $job->assessmentModules()->attach($module->id, ['weight' => 100, 'is_required' => true]);
        $application = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);
        $videoPath = 'evidence/videos/finger-count.webm';
        Storage::disk('public')->put($videoPath, 'fake-video-content');
        $result = ApplicationAssessmentResult::create([
            'application_id' => $application->id,
            'assessment_module_id' => $module->id,
            'prediction_confidence' => 0,
            'skillcam_score' => null,
            'passed' => null,
            'raw_result' => [
                'engine' => 'video_vlm',
                'vlm_status' => 'processing',
                'video_path' => $videoPath,
                'captured_frames' => [[
                    'stage' => 'Proof',
                    'time_sec' => 1.0,
                    'path' => 'evidence/frames/finger-proof.jpg',
                ]],
            ],
        ]);

        $evaluated = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
            $result->id,
            $module->id,
            [],
            [],
            [],
            $videoPath
        );

        $this->assertNotNull($evaluated);
        $this->assertSame(72.0, (float) $evaluated->skillcam_score);
        $this->assertFalse($evaluated->passed);
        $this->assertSame('completed', $evaluated->raw_result['vlm_status']);
        $this->assertSame('failed', $evaluated->raw_result['completion_verification_status']);
        $this->assertFalse($evaluated->raw_result['sop_verification']['sequence_correct']);
    }

    public function test_video_vlm_single_action_incompletion_cannot_pass_with_a_high_score(): void
    {
        Storage::fake('public');
        Storage::fake('private');
        $this->fakeGeminiVideoEvaluation([
            'overall_rating' => 'Excellent',
            'summary' => 'The candidate performed part of the task but stopped before completing it.',
            'action_timeline' => [],
            'completion_verification' => [
                'all_required_actions_completed' => false,
                'requirements' => [[
                    'step_number' => 1,
                    'requirement' => 'Show every number from 1 to 10',
                    'status' => 'incomplete',
                    'evidence_timestamp_sec' => null,
                    'evidence' => 'The video ends after the candidate shows only the first seven numbers.',
                ]],
                'missing_requirements' => ['Show every number from 1 to 10'],
            ],
            'vlm_quality_score' => 96.0,
        ], 'incomplete-demo');

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Single Action Completion Test',
            'instruction' => 'Show every number from 1 to 10.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 20,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $videoPath = 'evidence/videos/incomplete-demo.webm';
        $result = $this->createVideoVlmAttempt($module, $company, $student, $videoPath);

        $evaluated = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
            $result->id,
            $module->id,
            [],
            [],
            [],
            $videoPath
        );

        $this->assertNotNull($evaluated);
        $this->assertSame(96.0, (float) $evaluated->skillcam_score);
        $this->assertFalse($evaluated->passed);
        $this->assertSame('completed', $evaluated->raw_result['vlm_status']);
        $this->assertSame('failed', $evaluated->raw_result['completion_verification_status']);
    }

    public function test_video_vlm_unobservable_required_action_requires_manual_review(): void
    {
        Storage::fake('public');
        Storage::fake('private');
        $this->fakeGeminiVideoEvaluation([
            'overall_rating' => 'Pass',
            'summary' => 'The candidate appears to perform the task, but the required action is outside the camera frame.',
            'action_timeline' => [],
            'completion_verification' => [
                'all_required_actions_completed' => false,
                'requirements' => [[
                    'step_number' => 1,
                    'requirement' => 'Show every number from 1 to 10',
                    'status' => 'not_observable',
                    'evidence_timestamp_sec' => null,
                    'evidence' => 'The candidate’s hands are outside the camera frame.',
                ]],
                'missing_requirements' => [],
            ],
            'vlm_quality_score' => 96.0,
        ], 'unobservable-demo');

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Unobservable Action Test',
            'instruction' => 'Show every number from 1 to 10.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 20,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $videoPath = 'evidence/videos/unobservable-demo.webm';
        $result = $this->createVideoVlmAttempt($module, $company, $student, $videoPath);

        $evaluated = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
            $result->id,
            $module->id,
            [],
            [],
            [],
            $videoPath
        );

        $this->assertNotNull($evaluated);
        $this->assertNull($evaluated->skillcam_score);
        $this->assertNull($evaluated->passed);
        $this->assertSame('pending_review', $evaluated->raw_result['vlm_status']);
        $this->assertSame('pending_review', $evaluated->raw_result['completion_verification_status']);
    }

    public function test_best_retake_keeps_the_highest_passing_attempt(): void
    {
        Storage::fake('public');
        Storage::fake('private');
        $this->fakeGeminiVideoEvaluation([
            'overall_rating' => 'Good',
            'summary' => 'The candidate completed the required action.',
            'action_timeline' => [],
            'completion_verification' => [
                'all_required_actions_completed' => true,
                'requirements' => [[
                    'step_number' => 1,
                    'requirement' => 'Complete the practical task',
                    'status' => 'completed',
                    'evidence_timestamp_sec' => 2.0,
                    'evidence' => 'The candidate completes the required action.',
                ]],
                'missing_requirements' => [],
            ],
            'vlm_quality_score' => 80.0,
        ], 'best-retake');

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Best Retake Test',
            'instruction' => 'Complete the practical task.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 20,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $currentVideoPath = 'evidence/videos/current-retake.webm';
        $result = $this->createVideoVlmAttempt($module, $company, $student, $currentVideoPath);
        $job = $result->application->jobVacancy;
        $job->assessmentModules()->updateExistingPivot($module->id, [
            'attempt_limit' => 'many',
            'result_policy' => 'best',
        ]);

        $previousVideoPath = 'evidence/videos/previous-best.webm';
        Storage::disk('public')->put($previousVideoPath, 'previous best video');
        $previousRawResult = [
            'engine' => 'video_vlm',
            'vlm_status' => 'completed',
            'video_path' => $previousVideoPath,
            'ai_evaluation' => ['summary' => 'Previous passing attempt.'],
        ];
        $rawResult = $result->raw_result;
        $rawResult['previous_best'] = [
            'prediction_confidence' => 90,
            'skillcam_score' => 90,
            'passed' => true,
            'evidence_path' => 'evidence/frames/previous-proof.jpg',
            'raw_result' => $previousRawResult,
        ];
        $result->update([
            'skillcam_score' => null,
            'passed' => null,
            'raw_result' => $rawResult,
        ]);

        $evaluated = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
            $result->id,
            $module->id,
            [],
            [],
            [],
            $currentVideoPath
        );

        $this->assertNotNull($evaluated);
        $this->assertSame(90.0, (float) $evaluated->skillcam_score);
        $this->assertTrue($evaluated->passed);
        $this->assertSame($previousVideoPath, $evaluated->raw_result['video_path']);
        $this->assertSame(80.0, (float) $evaluated->raw_result['last_attempt_result']['skillcam_score']);
        $this->assertSame('completed', $evaluated->raw_result['vlm_status']);
    }

    public function test_failed_server_inference_preserves_the_previous_best_result(): void
    {
        Storage::fake('public');
        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Inference Failure Retake',
            'instruction' => 'Complete the practical task.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'scoring_rubrics' => [],
            'duration_seconds' => 20,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $videoPath = 'evidence/videos/failed-retake.webm';
        $result = $this->createVideoVlmAttempt($module, $company, $student, $videoPath);
        $result->application->jobVacancy->assessmentModules()->updateExistingPivot($module->id, [
            'attempt_limit' => 'many',
            'result_policy' => 'best',
        ]);
        $previousRawResult = [
            'engine' => 'teachable_machine_server',
            'vlm_status' => 'completed',
            'video_path' => 'evidence/videos/previous-best.webm',
        ];
        $rawResult = $result->raw_result;
        $rawResult['previous_best'] = [
            'prediction_confidence' => 90,
            'skillcam_score' => 90,
            'passed' => true,
            'evidence_path' => 'evidence/frames/previous-proof.jpg',
            'raw_result' => $previousRawResult,
        ];
        $result->update([
            'skillcam_score' => null,
            'passed' => null,
            'raw_result' => $rawResult,
        ]);

        $this->mock(SkillCamInferenceService::class)
            ->shouldReceive('evaluate')
            ->once()
            ->andThrow(new \RuntimeException('Inference runtime unavailable.'));

        $queueJob = \Mockery::mock(\Illuminate\Contracts\Queue\Job::class);
        $queueJob->shouldReceive('attempts')->andReturn(3);
        $inferenceJob = new ProcessSkillCamInferenceJob($result->id, $module->id, $videoPath);
        $inferenceJob->setJob($queueJob)->handle(app(SkillCamInferenceService::class));

        $result->refresh();
        $this->assertSame(90.0, (float) $result->skillcam_score);
        $this->assertTrue($result->passed);
        $this->assertSame($previousRawResult['video_path'], $result->raw_result['video_path']);
        $this->assertSame('pending_review', $result->raw_result['last_attempt_result']['vlm_status']);
    }

    public function test_video_vlm_fallback_requires_manual_scoring_and_uses_the_pass_threshold(): void
    {
        config(['skillforce.gemini.api_key' => null]);

        $company = $this->createCompany();
        $student = $this->createStudent();
        $module = AssessmentModule::create([
            'owner_company_id' => $company->id,
            'ai_model_id' => null,
            'name' => 'Manual Review Assessment',
            'instruction' => 'Demonstrate the required task.',
            'evaluation_engine' => 'video_vlm',
            'assessment_type' => 'single_action',
            'duration_seconds' => 20,
            'pass_threshold' => 70,
            'status' => 'active',
        ]);
        $job = JobVacancy::create([
            'company_id' => $company->id,
            'title' => 'Video Review Tester',
            'description' => 'Review video tasks',
            'requirements' => 'Practical demonstration',
            'location' => 'Penang',
            'employment_type' => 'full_time',
            'status' => 'open',
            'closing_date' => now()->addDays(14)->toDateString(),
        ]);
        $job->assessmentModules()->attach($module->id, ['weight' => 100, 'is_required' => true]);
        $application = Application::create([
            'job_vacancy_id' => $job->id,
            'student_id' => $student->id,
            'status' => 'pending',
        ]);
        $result = ApplicationAssessmentResult::create([
            'application_id' => $application->id,
            'assessment_module_id' => $module->id,
            'prediction_confidence' => 0,
            'skillcam_score' => null,
            'passed' => null,
            'raw_result' => [
                'engine' => 'video_vlm',
                'vlm_status' => 'processing',
                'video_path' => 'evidence/videos/demo.webm',
            ],
        ]);

        $result = ProcessGeminiVlmEvaluationJob::executeForAssessmentResult(
            $result->id,
            $module->id,
            [],
            [],
            [],
            'evidence/videos/demo.webm'
        );

        $this->assertNull($result->skillcam_score);
        $this->assertNull($result->passed);
        $this->assertSame('pending_review', $result->raw_result['vlm_status']);
        $this->assertNull($application->fresh()->job_match_percent);

        $this->actingAs($company, 'sanctum')
            ->patchJson("/api/company/applications/{$application->id}/assessment-results/{$result->id}/review", [
                'score' => 70,
                'decision' => 'failed',
            ])
            ->assertStatus(422);

        $reviewResponse = $this->actingAs($company, 'sanctum')
            ->patchJson("/api/company/applications/{$application->id}/assessment-results/{$result->id}/review", [
                'score' => 70,
                'decision' => 'passed',
            ]);

        $reviewResponse->assertOk()
            ->assertJsonPath('data.assessment_results.0.vlm_status', 'completed')
            ->assertJsonPath('data.assessment_results.0.skillcam_score', 70)
            ->assertJsonPath('data.assessment_results.0.passed', true)
            ->assertJsonPath('data.assessment_results.0.manual_review.decision', 'passed')
            ->assertJsonPath('data.job_match_percent', 70);
    }
}
