<?php

namespace Tests\Feature;

use App\Models\ClientOrder;
use App\Models\CompanyProfile;
use App\Models\ExpensePayment;
use App\Models\ExpenseReceipt;
use App\Models\OrderAssignment;
use App\Models\StudentProfile;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class M7ExpenseReceiptAndPaymentTest extends TestCase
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
            'name' => 'AutoTech Manufacturing',
            'email' => 'autotech@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create([
            'user_id' => $this->company->id,
            'company_name' => 'AutoTech Manufacturing',
        ]);

        // 2. Student
        $this->student = User::create([
            'name' => 'Sarah Ahmad',
            'email' => 'sarah@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create([
            'user_id' => $this->student->id,
            'institution' => 'Selangor TVET Center',
        ]);

        // 3. Worker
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
            'client_name' => 'Proton Assembly Hub',
            'title' => 'Chassis Wiring & Sensor Inspection',
            'status' => 'in_progress',
        ]);

        // 5. Order Assignment
        $this->assignment = OrderAssignment::create([
            'client_order_id' => $this->order->id,
            'worker_id' => $this->worker->id,
            'title' => 'Inspect Wiring Harness B',
            'details' => 'Inspect wiring and log any component replacement receipts.',
            'status' => 'in_progress',
            'progress_percent' => 50,
        ]);
    }

    public function test_01_student_can_submit_expense_receipt_with_file(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->student);

        $file = UploadedFile::fake()->create('multimeter_wires_receipt.pdf', 250, 'application/pdf');

        $response = $this->postJson("/api/student/tasks/{$this->assignment->id}/receipts", [
            'amount' => 125.50,
            'expense_date' => '2026-11-20',
            'description' => 'Replaced high-voltage testing leads on site.',
            'receipt_file' => $file,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.amount', 125.50)
            ->assertJsonPath('data.status', 'pending');

        $this->assertDatabaseHas('expense_receipts', [
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 125.50,
            'status' => 'pending',
            'description' => 'Replaced high-voltage testing leads on site.',
        ]);
    }

    public function test_02_student_can_list_and_view_own_receipts(): void
    {
        $receipt = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 88.00,
            'expense_date' => '2026-11-18',
            'description' => 'Safety goggles and gloves replacement',
            'receipt_file' => 'receipts/sample.pdf',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->student);

        // List
        $resList = $this->getJson('/api/student/receipts');
        $resList->assertStatus(200)
            ->assertJsonPath('data.items.0.id', $receipt->id)
            ->assertJsonPath('data.items.0.amount', 88);

        // Detail
        $resDetail = $this->getJson("/api/student/receipts/{$receipt->id}");
        $resDetail->assertStatus(200)
            ->assertJsonPath('data.id', $receipt->id)
            ->assertJsonPath('data.description', 'Safety goggles and gloves replacement');
    }

    public function test_03_student_cannot_view_receipts_of_other_students(): void
    {
        $otherStudent = User::create([
            'name' => 'Other Student',
            'email' => 'otherstudent@skillforce.test',
            'password' => 'password',
            'role' => 'student',
            'status' => 'active',
        ]);
        StudentProfile::create(['user_id' => $otherStudent->id]);

        $receipt = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 50.00,
            'expense_date' => '2026-11-19',
            'description' => 'Battery pack',
            'receipt_file' => 'receipts/battery.pdf',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($otherStudent);

        $response = $this->getJson("/api/student/receipts/{$receipt->id}");
        $response->assertStatus(404);
    }

    public function test_04_company_can_view_receipts_of_their_projects(): void
    {
        $receipt = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 199.90,
            'expense_date' => '2026-11-21',
            'description' => 'Hydraulic clamp repair kit',
            'receipt_file' => 'receipts/hydraulic.png',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->company);

        $resList = $this->getJson('/api/company/receipts');
        $resList->assertStatus(200)
            ->assertJsonPath('data.items.0.id', $receipt->id)
            ->assertJsonPath('data.items.0.amount', 199.9);

        $resDetail = $this->getJson("/api/company/receipts/{$receipt->id}");
        $resDetail->assertStatus(200)
            ->assertJsonPath('data.id', $receipt->id);
    }

    public function test_company_can_load_lightweight_order_edit_data_without_assignments(): void
    {
        Sanctum::actingAs($this->company);

        $response = $this->getJson("/api/company/orders/{$this->order->id}/edit");

        $response->assertOk()
            ->assertJsonPath('data.id', $this->order->id)
            ->assertJsonPath('data.title', 'Chassis Wiring & Sensor Inspection')
            ->assertJsonPath('data.assignments_count', 1)
            ->assertJsonMissingPath('data.assignments');
    }

    public function test_05_company_cannot_access_other_companies_receipts(): void
    {
        $otherCompany = User::create([
            'name' => 'Foreign Motors',
            'email' => 'foreign@skillforce.test',
            'password' => 'password',
            'role' => 'company',
            'status' => 'active',
        ]);
        CompanyProfile::create(['user_id' => $otherCompany->id, 'company_name' => 'Foreign Motors']);

        $receipt = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 150.00,
            'expense_date' => '2026-11-20',
            'description' => 'Tools',
            'receipt_file' => 'receipts/tools.jpg',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($otherCompany);

        $response = $this->getJson("/api/company/receipts/{$receipt->id}");
        $response->assertStatus(404);
    }

    public function test_06_company_can_reject_receipt_with_reason(): void
    {
        $receipt = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 60.00,
            'expense_date' => '2026-11-20',
            'description' => 'Express parking ticket',
            'receipt_file' => 'receipts/parking.jpg',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->patchJson("/api/company/receipts/{$receipt->id}/reject", [
            'company_notes' => 'Parking is not covered under the apprentice expense policy.',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.status', 'rejected');

        $receipt->refresh();
        $this->assertSame('rejected', $receipt->status);
        $this->assertSame('Parking is not covered under the apprentice expense policy.', $receipt->company_notes);
    }

    public function test_07_company_can_approve_receipt(): void
    {
        $receipt = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 120.00,
            'expense_date' => '2026-11-20',
            'description' => 'Torque wrench rental for assembly inspection',
            'receipt_file' => 'receipts/torque.pdf',
            'status' => 'pending',
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->patchJson("/api/company/receipts/{$receipt->id}/approve");
        $response->assertStatus(200)
            ->assertJsonPath('data.status', 'approved');

        $receipt->refresh();
        $this->assertSame('approved', $receipt->status);
    }

    public function test_08_company_can_pay_approved_receipts_with_proof(): void
    {
        Storage::fake('public');

        $receipt1 = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 100.00,
            'expense_date' => '2026-11-20',
            'description' => 'Solder wire and flux',
            'receipt_file' => 'receipts/flux.jpg',
            'status' => 'approved',
        ]);

        $receipt2 = ExpenseReceipt::create([
            'assignment_id' => $this->assignment->id,
            'student_id' => $this->student->id,
            'amount' => 75.50,
            'expense_date' => '2026-11-21',
            'description' => 'Heat shrink tubing package',
            'receipt_file' => 'receipts/tubing.jpg',
            'status' => 'approved',
        ]);

        Sanctum::actingAs($this->company);

        $proofFile = UploadedFile::fake()->image('bank_transfer_slip.jpg', 600, 400);

        $response = $this->postJson('/api/company/receipts/pay', [
            'receipts_id' => [$receipt1->id, $receipt2->id],
            'payment_proof_file' => $proofFile,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.amount', '175.50')
            ->assertJsonPath('data.receipts_count', 2);

        $receipt1->refresh();
        $receipt2->refresh();
        $this->assertSame('paid', $receipt1->status);
        $this->assertSame('paid', $receipt2->status);
        $this->assertNotNull($receipt1->payment_id);
        $this->assertSame($receipt1->payment_id, $receipt2->payment_id);

        $this->assertDatabaseHas('expense_payments', [
            'id' => $receipt1->payment_id,
            'company_id' => $this->company->id,
            'amount' => 175.50,
        ]);
    }

    public function test_09_company_can_view_payment_history(): void
    {
        $payment = ExpensePayment::create([
            'company_id' => $this->company->id,
            'amount' => 250.00,
            'payment_proof_file' => 'proof_files/sample_slip.png',
            'paid_at' => now(),
        ]);

        Sanctum::actingAs($this->company);

        $response = $this->getJson('/api/company/receipts/payment-history');
        $response->assertStatus(200)
            ->assertJsonPath('data.items.0.id', $payment->id)
            ->assertJsonPath('data.items.0.amount', 250);
    }
}
