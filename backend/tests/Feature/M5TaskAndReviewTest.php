<?php

namespace Tests\Feature;

use App\Models\ClientOrder;
use App\Models\CompanyProfile;
use App\Models\OrderAssignment;
use App\Models\StudentProfile;
use App\Models\TaskProgressLog;
use App\Models\TaskReview;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class M5TaskAndReviewTest extends TestCase
{
    use RefreshDatabase;

    private User $company;
    private User $student;
    private Worker $worker;
    private ClientOrder $order;
    private OrderAssignment $assignment;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Company
        $this->company = User::create([
            'name' => 'Metro Precision Engineering',
            'email' => 'metro@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create([
            'user_id' => $this->company->id,
            'company_name' => 'Metro Precision Engineering',
        ]);

        // 2. Student
        $this->student = User::create([
            'name' => 'Kevin Lee',
            'email' => 'kevin@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create([
            'user_id' => $this->student->id,
            'institution' => 'Melaka TVET Institute',
        ]);

        // 3. Worker (Kevin hired by Metro)
        $this->worker = Worker::create([
            'company_id' => $this->company->id,
            'student_id' => $this->student->id,
            'employment_type' => 'apprenticeship',
            'status' => 'active',
            'availability' => 'busy',
        ]);

        // 4. Client Order
        $this->order = ClientOrder::create([
            'company_id' => $this->company->id,
            'client_name' => 'Apex Semiconductor',
            'title' => 'Cleanroom Calibration & Maintenance',
            'status' => 'in_progress',
        ]);

        // 5. Order Assignment
        $this->assignment = OrderAssignment::create([
            'client_order_id' => $this->order->id,
            'worker_id' => $this->worker->id,
            'title' => 'Calibrate Pressure Sensors',
            'details' => 'Check sensor calibration against ISO-9001 specs.',
            'status' => 'assigned',
            'progress_percent' => 0,
        ]);
    }

    public function test_01_student_can_list_and_view_assigned_tasks(): void
    {
        Sanctum::actingAs($this->student);

        // List
        $response = $this->getJson('/api/student/tasks');
        $response->assertStatus(200)
            ->assertJsonPath('data.items.0.id', $this->assignment->id)
            ->assertJsonPath('data.items.0.title', 'Calibrate Pressure Sensors');

        // Detail
        $detail = $this->getJson("/api/student/tasks/{$this->assignment->id}");
        $detail->assertStatus(200)
            ->assertJsonPath('data.id', $this->assignment->id)
            ->assertJsonPath('data.status', 'assigned');
    }

    public function test_02_student_cannot_view_tasks_of_other_workers(): void
    {
        $otherStudent = User::create([
            'name' => 'Other Student',
            'email' => 'other@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create(['user_id' => $otherStudent->id]);

        Sanctum::actingAs($otherStudent);

        $response = $this->getJson("/api/student/tasks/{$this->assignment->id}");
        $response->assertStatus(404);
    }

    public function test_03_student_can_update_task_progress(): void
    {
        Sanctum::actingAs($this->student);

        $response = $this->patchJson("/api/student/tasks/{$this->assignment->id}/progress", [
            'progress_percent' => 45,
            'student_notes' => 'Checked baseline sensor readings.',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.progress_percent', 45);

        $this->assertDatabaseHas('order_assignments', [
            'id' => $this->assignment->id,
            'progress_percent' => 45,
            'student_notes' => 'Checked baseline sensor readings.',
        ]);
    }

    public function test_04_student_can_log_progress_with_proof_files(): void
    {
        Storage::fake('private');
        Sanctum::actingAs($this->student);

        $file = UploadedFile::fake()->image('sensor_readings.png', 800, 600);

        $response = $this->postJson("/api/student/tasks/{$this->assignment->id}/progress-log", [
            'progress_percent' => 60,
            'caption' => 'Replaced intake valve and re-tested pressure.',
            'private_note' => 'Will double check voltage tomorrow morning.',
            'files' => [$file],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('task_progress_logs', [
            'order_assignment_id' => $this->assignment->id,
            'caption' => 'Replaced intake valve and re-tested pressure.',
            'private_note' => 'Will double check voltage tomorrow morning.',
        ]);

        $this->assertDatabaseHas('task_proof_files', [
            'original_name' => 'sensor_readings.png',
        ]);

        // Status transitioned to in_progress
        $this->assignment->refresh();
        $this->assertSame('in_progress', $this->assignment->status);
        $this->assertSame(60, $this->assignment->progress_percent);
    }

    public function test_05_student_can_submit_task_work(): void
    {
        Sanctum::actingAs($this->student);

        $response = $this->postJson("/api/student/tasks/{$this->assignment->id}/submit", [
            'final_notes' => 'Calibration completed and verified by supervisor.',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.status', 'submitted')
            ->assertJsonPath('data.progress_percent', 100);

        $this->assignment->refresh();
        $this->assertSame('submitted', $this->assignment->status);
        $this->assertSame(100, $this->assignment->progress_percent);
        $this->assertNotNull($this->assignment->submitted_at);
    }

    public function test_06_student_cannot_modify_task_once_submitted(): void
    {
        $this->assignment->update([
            'status' => 'submitted',
            'progress_percent' => 100,
            'submitted_at' => now(),
        ]);

        Sanctum::actingAs($this->student);

        // Cannot update progress
        $res1 = $this->patchJson("/api/student/tasks/{$this->assignment->id}/progress", [
            'progress_percent' => 80,
        ]);
        $res1->assertStatus(422);

        // Cannot add progress log
        $res2 = $this->postJson("/api/student/tasks/{$this->assignment->id}/progress-log", [
            'caption' => 'Trying to log after submit',
        ]);
        $res2->assertStatus(422);
    }

    public function test_07_company_can_view_submitted_tasks_in_review_queue(): void
    {
        $this->assignment->update([
            'status' => 'submitted',
            'progress_percent' => 100,
            'submitted_at' => now(),
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->getJson('/api/company/reviews');
        $response->assertStatus(200)
            ->assertJsonPath('data.items.0.id', $this->assignment->id)
            ->assertJsonPath('data.items.0.status', 'submitted');
    }

    public function test_08_company_can_request_correction_on_task(): void
    {
        $this->assignment->update([
            'status' => 'submitted',
            'progress_percent' => 100,
            'submitted_at' => now(),
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->postJson("/api/company/assignments/{$this->assignment->id}/review", [
            'decision' => 'correction_requested',
            'feedback' => 'Pressure tolerance is out of range. Re-calibrate and re-submit.',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.assignment.status', 'needs_correction');

        $this->assignment->refresh();
        $this->assertSame('needs_correction', $this->assignment->status);
        $this->assertSame(0, $this->assignment->progress_percent);

        $this->assertDatabaseHas('task_reviews', [
            'order_assignment_id' => $this->assignment->id,
            'decision' => 'correction_requested',
            'rating' => null,
        ]);
    }

    public function test_09_company_approving_task_with_rating_completes_order(): void
    {
        $this->assignment->update([
            'status' => 'submitted',
            'progress_percent' => 100,
            'submitted_at' => now(),
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->postJson("/api/company/assignments/{$this->assignment->id}/review", [
            'decision' => 'approved',
            'rating' => 5,
            'feedback' => 'Outstanding calibration work according to strict ISO standards.',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.assignment.status', 'approved');

        $this->assignment->refresh();
        $this->assertSame('approved', $this->assignment->status);

        $this->assertDatabaseHas('task_reviews', [
            'order_assignment_id' => $this->assignment->id,
            'decision' => 'approved',
            'rating' => 5,
        ]);

        // When all assignments on order are approved, the order status completes automatically
        $this->order->refresh();
        $this->assertSame('completed', $this->order->status);
    }

    public function test_10_company_cannot_review_other_companies_assignments(): void
    {
        $otherCompany = User::create([
            'name' => 'Other Corp',
            'email' => 'othercorp@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create(['user_id' => $otherCompany->id, 'company_name' => 'Other Corp']);

        $this->assignment->update([
            'status' => 'submitted',
            'progress_percent' => 100,
            'submitted_at' => now(),
        ]);

        Sanctum::actingAs($otherCompany);

        $response = $this->postJson("/api/company/assignments/{$this->assignment->id}/review", [
            'decision' => 'approved',
            'rating' => 5,
            'feedback' => 'Hacking review',
        ]);
        $response->assertStatus(404);
    }
}
