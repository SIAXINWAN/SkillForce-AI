<?php

use App\Models\User;
use App\Models\OrderAssignment;
use App\Models\ClientOrder;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('resets progress to 0 on correction requested', function () {
    $company = User::factory()->company()->create();
    $order = ClientOrder::factory()->create(['company_id' => $company->id]);
    $worker = Worker::factory()->create();
    $assignment = OrderAssignment::factory()->create([
        'client_order_id' => $order->id,
        'worker_id' => $worker->id,
        'status' => 'submitted',
        'progress_percent' => 80,
    ]);

    $res = $this->actingAs($company, 'sanctum')
        ->post("/api/company/assignments/{$assignment->id}/review", [
            'decision' => 'correction_requested',
            'feedback' => 'fix it',
        ]);

    $res->assertStatus(200);
    $this->assertDatabaseHas('order_assignments', [
        'id' => $assignment->id,
        'status' => 'needs_correction',
        'progress_percent' => 0,
    ]);
});

it('locks progress at 100 on submit', function () {
    $student = User::factory()->student()->create();
    $worker = Worker::factory()->create(['student_id' => $student->id]);
    $assignment = OrderAssignment::factory()->create([
        'worker_id' => $worker->id,
        'status' => 'assigned',
        'progress_percent' => 50,
    ]);

    $res = $this->actingAs($student, 'sanctum')
        ->post("/api/student/tasks/{$assignment->id}/submit", [
            'student_notes' => 'done',
        ]);

    $res->assertStatus(200);
    $this->assertDatabaseHas('order_assignments', [
        'id' => $assignment->id,
        'status' => 'submitted',
        'progress_percent' => 100,
    ]);
});
