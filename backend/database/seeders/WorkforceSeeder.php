<?php

namespace Database\Seeders;

use App\Models\ClientOrder;
use App\Models\OrderAssignment;
use App\Models\PortfolioEntry;
use App\Models\TaskReview;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Database\Seeder;

class WorkforceSeeder extends Seeder
{
    public function run(): void
    {
        $company = User::where('email', 'fightillendx7@gmail.com')->first()
            ?? User::where('email', 'company@skillforce.test')->first()
            ?? User::where('role', 'company')->first();

        $student1 = User::where('email', 'happysia7@gmail.com')->first()
            ?? User::where('email', 'student@skillforce.test')->first()
            ?? User::where('role', 'student')->first();

        $student2 = User::where('email', 'student2@skillforce.test')->first()
            ?? User::where('role', 'student')->skip(1)->first()
            ?? $student1;

        $worker1 = Worker::create([
            'company_id' => $company->id,
            'student_id' => $student1->id,
            'employment_type' => 'contract',
            'availability' => 'available',
            'status' => 'active',
            'start_date' => '2026-10-01',
        ]);

        $worker2 = Worker::create([
            'company_id' => $company->id,
            'student_id' => $student2->id,
            'employment_type' => 'part_time',
            'availability' => 'busy',
            'status' => 'active',
            'start_date' => '2026-09-15',
        ]);

        $order1 = ClientOrder::create([
            'company_id' => $company->id,
            'client_name' => 'Mr. Tan',
            'client_contact' => '012-3456789',
            'title' => 'Rewire kitchen of a terrace house',
            'description' => 'Replace old wiring and install a new distribution board.',
            'location' => 'Ayer Keroh, Melaka',
            'scheduled_date' => '2026-10-25',
            'deadline' => '2026-11-05',
            'status' => 'in_progress',
        ]);

        $order2 = ClientOrder::create([
            'company_id' => $company->id,
            'client_name' => 'Ms. Lim',
            'client_contact' => '019-8765432',
            'title' => 'Install ceiling fans and lights',
            'description' => 'Living room and two bedrooms.',
            'location' => 'Bukit Baru, Melaka',
            'scheduled_date' => '2026-10-28',
            'deadline' => '2026-11-10',
            'status' => 'in_progress',
        ]);

        // Student 1: one new task (used to test that students cannot see each other's tasks)
        OrderAssignment::create([
            'client_order_id' => $order1->id,
            'worker_id' => $worker1->id,
            'title' => 'Replace kitchen distribution board',
            'details' => 'Install a new 8-way distribution board and label all circuits.',
            'dispatch_date' => '2026-10-25',
            'dispatch_notes' => 'Bring safety gloves and goggles.',
            'progress_percent' => 0,
            'status' => 'assigned',
        ]);

        // Student 2: 6 tasks, one per status
        OrderAssignment::create([
            'client_order_id' => $order2->id,
            'worker_id' => $worker2->id,
            'title' => 'Install ceiling fans (living room)',
            'details' => 'Install 2 ceiling fans and test the switches.',
            'dispatch_date' => '2026-10-28',
            'dispatch_notes' => 'Bring your own ladder.',
            'progress_percent' => 0,
            'status' => 'assigned',
        ]);

        OrderAssignment::create([
            'client_order_id' => $order2->id,
            'worker_id' => $worker2->id,
            'title' => 'Install ceiling lights (bedrooms)',
            'details' => 'Install 4 LED ceiling lights in two bedrooms.',
            'dispatch_date' => '2026-10-29',
            'progress_percent' => 40,
            'student_notes' => 'First bedroom is done.',
            'status' => 'in_progress',
        ]);

        OrderAssignment::create([
            'client_order_id' => $order1->id,
            'worker_id' => $worker2->id,
            'title' => 'Run new cables to kitchen sockets',
            'details' => 'Run 2.5mm cables to 6 new sockets.',
            'dispatch_date' => '2026-10-26',
            'progress_percent' => 100,
            'student_notes' => 'All sockets installed and tested.',
            'submitted_at' => now()->subHours(3),
            'status' => 'submitted',
        ]);

        $correction = OrderAssignment::create([
            'client_order_id' => $order1->id,
            'worker_id' => $worker2->id,
            'title' => 'Label circuits on the main panel',
            'details' => 'Label every breaker on the main panel.',
            'dispatch_date' => '2026-10-24',
            'progress_percent' => 100,
            'student_notes' => 'Labels attached.',
            'submitted_at' => now()->subDays(2),
            'status' => 'needs_correction',
        ]);

        TaskReview::create([
            'order_assignment_id' => $correction->id,
            'reviewer_id' => $company->id,
            'decision' => 'correction_requested',
            'feedback' => 'Some labels are unclear. Please rewrite them and resubmit.',
            'rating' => null,
            'reviewed_at' => now()->subDay(),
        ]);

        $approved = OrderAssignment::create([
            'client_order_id' => $order1->id,
            'worker_id' => $worker2->id,
            'title' => 'Install outdoor security light',
            'details' => 'Install one motion-sensor security light at the front gate.',
            'dispatch_date' => '2026-10-20',
            'progress_percent' => 100,
            'student_notes' => 'Installed and tested at night.',
            'submitted_at' => now()->subDays(4),
            'status' => 'approved',
        ]);


        TaskReview::create([
            'order_assignment_id' => $approved->id,
            'reviewer_id' => $company->id,
            'decision' => 'approved',
            'feedback' => 'Neat wiring and good safety awareness.',
            'rating' => 5,
            'reviewed_at' => now()->subDays(3),
        ]);

        PortfolioEntry::create([
            'student_id' => $student2->id,
            'company_id' => $company->id,
            'order_assignment_id' => $approved->id,
            'title' => $approved->title,
            'description' => $approved->details,
            'rating' => 5,
            'feedback' => 'Neat wiring and good safety awareness.',
            'completed_at' => now()->subDays(3),
        ]);

        OrderAssignment::create([
            'client_order_id' => $order2->id,
            'worker_id' => $worker2->id,
            'title' => 'Install garden lights (cancelled by client)',
            'details' => 'The client cancelled this part of the order.',
            'dispatch_date' => '2026-10-30',
            'progress_percent' => 0,
            'status' => 'cancelled',
        ]);
    }
}
