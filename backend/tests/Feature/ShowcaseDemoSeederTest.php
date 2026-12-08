<?php

namespace Tests\Feature;

use App\Models\ClientOrder;
use App\Models\CompanyProfile;
use App\Models\OrderAssignment;
use App\Models\TaskProgressLog;
use App\Models\TaskProofFile;
use App\Models\User;
use App\Models\Worker;
use Database\Seeders\ShowcaseDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ShowcaseDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_existing_approved_showcase_task_is_refreshed_and_proof_is_stored_on_private_disk(): void
    {
        Storage::fake('public');
        Storage::fake('private');

        $company = User::create([
            'name' => 'Showcase Client',
            'email' => 'showcase-client@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create([
            'user_id' => $company->id,
            'company_name' => 'Showcase Client',
        ]);

        $student = User::create([
            'name' => 'Showcase Student',
            'email' => 'showcase-student@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        $worker = Worker::create([
            'company_id' => $company->id,
            'student_id' => $student->id,
            'employment_type' => 'contract',
            'status' => 'active',
            'availability' => 'available',
        ]);
        $order = ClientOrder::create([
            'company_id' => $company->id,
            'client_name' => 'Southern Logistics',
            'title' => 'JB Smart Warehouse AGV Deployment',
            'status' => 'in_progress',
        ]);
        $assignment = OrderAssignment::create([
            'client_order_id' => $order->id,
            'worker_id' => $worker->id,
            'title' => 'AGV Magnetic Track Alignment',
            'status' => 'approved',
            'progress_percent' => 100,
            'submitted_at' => null,
        ]);

        $this->seed(ShowcaseDemoSeeder::class);

        $assignment->refresh();
        $this->assertSame('approved', $assignment->status);
        $this->assertNotNull($assignment->submitted_at);

        $log = TaskProgressLog::query()
            ->where('order_assignment_id', $assignment->id)
            ->firstOrFail();
        $proof = TaskProofFile::query()
            ->where('task_progress_log_id', $log->id)
            ->where('original_name', 'completion-proof.svg')
            ->firstOrFail();

        Storage::disk('private')->assertExists($proof->path);

        Sanctum::actingAs($student);
        $this->get("/api/student/proof-files/{$proof->id}")->assertOk();

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonCount(2, 'data.worker_stats.companies')
            ->assertJsonFragment(['employment_type' => 'contract'])
            ->assertJsonFragment(['employment_type' => 'full_time']);
    }
}
