<?php

namespace Database\Seeders;

use App\Models\Achievement;
use App\Models\Application;
use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use App\Models\ClientOrder;
use App\Models\CompanyProfile;
use App\Models\ExpenseReceipt;
use App\Models\JobVacancy;
use App\Models\OrderAssignment;
use App\Models\TaskProgressLog;
use App\Models\TaskProofFile;
use App\Models\TaskReview;
use App\Models\User;
use App\Models\Worker;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

class ShowcaseDemoSeeder extends Seeder
{
    private const SHOWCASE_PROOF_PATH = 'showcase/badge-datacenter.svg';

    public function run(): void
    {
        $this->ensureShowcaseMedia();
        $this->cleanupOldShowcaseData();

        $existingCompany = User::where('role', 'company')
            ->where('email', 'not like', '%@example.test')
            ->first();

        $existingStudent = User::where('role', 'student')
            ->where('email', 'not like', '%@example.test')
            ->first();

        if (! $existingStudent) {
            $existingStudent = User::firstOrCreate(
                ['email' => 'showcase.student@example.test'],
                [
                    'name' => 'Aiman Hakim',
                    'password' => Hash::make('Password123!'),
                    'role' => 'student',
                    'email_verified_at' => now(),
                ]
            );
        }

        // 1. Create 5 realistic Malaysian tech/engineering companies
        $companySpecs = [
            [
                'email' => 'hr@apexcloud.example.test',
                'name' => 'Apex Cloud Systems Sdn Bhd',
                'industry' => 'Cloud & Data Center Infrastructure',
                'address' => 'Cyberjaya, Selangor',
                'website' => 'https://apexcloud.example.test',
                'description' => 'Enterprise cloud infrastructure, structured cabling, and server rack commissioning.',
            ],
            [
                'email' => 'talent@greenvolt.example.test',
                'name' => 'GreenVolt Engineering Sdn Bhd',
                'industry' => 'Renewable Energy & Solar PV',
                'address' => 'Bayan Lepas, Penang',
                'website' => 'https://greenvolt.example.test',
                'description' => 'Commercial rooftop solar installation, inverter commissioning, and EV charger maintenance.',
            ],
            [
                'email' => 'careers@novagrid.example.test',
                'name' => 'NovaGrid Automation Sdn Bhd',
                'industry' => 'Industrial Automation & IoT',
                'address' => 'Shah Alam, Selangor',
                'website' => 'https://novagrid.example.test',
                'description' => 'PLC panel assembly, factory sensor retrofitting, and preventive maintenance.',
            ],
            [
                'email' => 'jobs@straittech.example.test',
                'name' => 'StraitTech Robotics Sdn Bhd',
                'industry' => 'Smart Manufacturing & Robotics',
                'address' => 'Johor Bahru, Johor',
                'website' => 'https://straittech.example.test',
                'description' => 'Automated guided vehicle (AGV) deployment, cobot calibration, and vision QA systems.',
            ],
            [
                'email' => 'people@harbourgrid.example.test',
                'name' => 'HarbourGrid Energy Sdn Bhd',
                'industry' => 'Power Distribution & Smart Metering',
                'address' => 'Ayer Keroh, Melaka',
                'website' => 'https://harbourgrid.example.test',
                'description' => 'Substation switchgear testing, smart meter rollout, and industrial power audits.',
            ],
        ];

        $companies = [];
        foreach ($companySpecs as $idx => $spec) {
            $companyUser = User::firstOrCreate(
                ['email' => $spec['email']],
                [
                    'name' => $spec['name'],
                    'password' => Hash::make('Password123!'),
                    'role' => 'company',
                    'email_verified_at' => now()->subMonths(5 - ($idx % 5)),
                    'created_at' => now()->subMonths(5 - ($idx % 5)),
                ]
            );

            CompanyProfile::firstOrCreate(
                ['user_id' => $companyUser->id],
                [
                    'company_name' => $spec['name'],
                    'industry' => $spec['industry'],
                    'address' => $spec['address'],
                    'website' => $spec['website'],
                    'description' => $spec['description'],
                ]
            );

            $companies[] = $companyUser;
        }

        if ($existingCompany) {
            array_unshift($companies, $existingCompany);
        }

        $modules = AssessmentModule::limit(3)->get();

        // 2. Create 15 diverse Job Vacancies across Malaysia
        $jobTemplates = [
            ['Data Center Rack & Cabling Technician', 'contract', 6, 2800, 3600, 'Cyberjaya, Selangor'],
            ['Cloud Server Hardware Technician', 'full_time', null, 3200, 4200, 'Kuala Lumpur'],
            ['Fiber Optic Splicing Assistant', 'part_time', null, 1800, 2400, 'Cyberjaya, Selangor'],
            ['Solar PV Field Maintenance Assistant', 'part_time', null, 1800, 2500, 'Bayan Lepas, Penang'],
            ['Commercial Rooftop Solar Installer', 'contract', 4, 2600, 3400, 'Bayan Lepas, Penang'],
            ['EV Charger Commissioning Technician', 'full_time', null, 3000, 3900, 'Kuala Lumpur'],
            ['Industrial IoT Sensor Installer', 'contract', 3, 2500, 3200, 'Shah Alam, Selangor'],
            ['PLC Control Panel Assembler', 'full_time', null, 2900, 3800, 'Shah Alam, Selangor'],
            ['Factory Conveyor Maintenance Tech', 'part_time', null, 1700, 2300, 'Melaka'],
            ['AGV Fleet Support Technician', 'full_time', null, 3100, 4100, 'Johor Bahru, Johor'],
            ['Cobot Calibration Junior Specialist', 'contract', 6, 2800, 3500, 'Johor Bahru, Johor'],
            ['Vision QA Camera Setup Assistant', 'part_time', null, 1900, 2400, 'Penang'],
            ['Smart Meter Field Technician', 'contract', 5, 2400, 3100, 'Ayer Keroh, Melaka'],
            ['Switchgear Preventive Maintenance Tech', 'full_time', null, 3300, 4300, 'Melaka'],
            ['Electrical Safety & Earthing Auditor', 'part_time', null, 2000, 2600, 'Kuala Lumpur'],
        ];

        $jobs = [];
        foreach ($jobTemplates as $i => [$title, $type, $duration, $minSal, $maxSal, $location]) {
            $company = $companies[$i % count($companies)];
            $job = JobVacancy::firstOrCreate(
                ['company_id' => $company->id, 'title' => $title],
                [
                    'description' => "Showcase role for {$title} in {$location}. Hands-on TVET execution with SkillCam verification.",
                    'requirements' => 'PPE compliance, basic diagnostic tools, and willingness to learn on-site.',
                    'location' => $location,
                    'employment_type' => $type,
                    'contract_duration' => $duration,
                    'salary_min' => $minSal,
                    'salary_max' => $maxSal,
                    'status' => 'open',
                    'closing_date' => now()->addMonths(2)->toDateString(),
                ]
            );

            foreach ($modules as $module) {
                $job->assessmentModules()->syncWithoutDetaching([
                    $module->id => ['weight' => 1, 'is_required' => true],
                ]);
            }

            $jobs[] = $job->fresh('assessmentModules');
        }

        // 3. Create 8 virtual Malaysian student accounts
        $virtualStudents = [];
        $studentNames = [
            ['Nurul Aisyah', 'nurul.aisyah@example.test'],
            ['Tan Wei Ming', 'tan.weiming@example.test'],
            ['Kavitha Nair', 'kavitha.nair@example.test'],
            ['Muhammad Danish', 'muhammad.danish@example.test'],
            ['Lim Jia Hui', 'lim.jiahui@example.test'],
            ['Siti Nurhaliza', 'siti.nurhaliza@example.test'],
            ['Arvind Raj', 'arvind.raj@example.test'],
            ['Chloe Wong', 'chloe.wong@example.test'],
        ];

        foreach ($studentNames as $idx => [$name, $email]) {
            $virtualStudents[] = User::firstOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => Hash::make('Password123!'),
                    'role' => 'student',
                    'email_verified_at' => now()->subMonths(5 - ($idx % 5)),
                    'created_at' => now()->subMonths(5 - ($idx % 5)),
                ]
            );
        }

        // Seed applications + complete SkillCam results for virtual students
        $statuses = ['pending', 'shortlisted', 'interviewing', 'hired', 'rejected'];
        foreach ($virtualStudents as $sIdx => $vStudent) {
            $targetJob = $jobs[$sIdx % count($jobs)];
            $appStatus = $statuses[$sIdx % count($statuses)];
            $app = Application::firstOrCreate(
                ['job_vacancy_id' => $targetJob->id, 'student_id' => $vStudent->id],
                [
                    'status' => $appStatus,
                    'cover_note' => 'Completed TVET practical training and ready for immediate deployment.',
                    'created_at' => now()->subDays(15 + $sIdx * 7),
                ]
            );

            if (in_array($appStatus, ['shortlisted', 'interviewing', 'hired'], true)) {
                $this->seedPassingAssessments($app, $targetJob, 76 + ($sIdx * 2));
            }
        }

        // 4. Main demo student: 10 Applications strictly obeying SkillCam rules
        // Keep 2-3 pending applications WITHOUT assessments for live SkillCam recording demo
        $mainStatuses = [
            'hired', 'hired', 'shortlisted', 'shortlisted', 'interviewing',
            'interviewing', 'pending', 'pending', 'pending', 'rejected',
        ];
        $hiredApplicationsByCompany = [];
        foreach ($mainStatuses as $idx => $status) {
            $job = $jobs[$idx % count($jobs)];
            $app = Application::firstOrCreate(
                ['job_vacancy_id' => $job->id, 'student_id' => $existingStudent->id],
                [
                    'status' => $status,
                    'cover_note' => "Application #{$idx} for {$job->title} — showcasing full SkillCam assessment lifecycle.",
                    'created_at' => now()->subDays(5 + $idx * 14),
                ]
            );

            if ($app->status === 'hired') {
                $hiredApplicationsByCompany[$job->company_id] = [
                    'application' => $app,
                    'employment_type' => $job->employment_type,
                ];
            }

            if (in_array($status, ['shortlisted', 'interviewing', 'hired'], true)) {
                $this->seedPassingAssessments($app, $job, 78 + (($idx * 3) % 18));
            }
        }

        // 5. Main demo student: 10 Cross-Company Tasks strictly obeying submission/review rules
        $taskSpecs = [
            ['Patch Panel & Fiber Trunk Termination', 'in_progress', 65, 'Cyberjaya Tier-3 Server Rack Commissioning', 'MenaraTech Holdings'],
            ['Server Rack Dual-Bus PDU Cabling', 'assigned', 0, 'Cyberjaya Tier-3 Server Rack Commissioning', 'MenaraTech Holdings'],
            ['Inverter DC Isolator & Earthing Check', 'approved', 100, 'Penang Logistics Hub Solar Inverter Retrofit', 'Straits Freight Sdn Bhd'],
            ['Rooftop Solar String Voltage Audit', 'submitted', 100, 'Penang Logistics Hub Solar Inverter Retrofit', 'Straits Freight Sdn Bhd'],
            ['PLC Panel I/O Terminal Labeling', 'in_progress', 45, 'Shah Alam Assembly Line IoT Retrofit', 'Precision Auto Sdn Bhd'],
            ['Vibration Sensor Gateway Calibration', 'submitted', 100, 'Shah Alam Assembly Line IoT Retrofit', 'Precision Auto Sdn Bhd'],
            ['AGV Magnetic Track Alignment', 'approved', 100, 'JB Smart Warehouse AGV Deployment', 'Southern Logistics'],
            ['Cobot Safety Light Curtain Test', 'approved', 100, 'JB Smart Warehouse AGV Deployment', 'Southern Logistics'],
            ['Smart Meter RS485 Bus Commissioning', 'in_progress', 30, 'Melaka Industrial Park Smart Metering', 'Melaka Grid Corp'],
            ['Switchgear Thermal Imaging Baseline', 'approved', 100, 'Melaka Industrial Park Smart Metering', 'Melaka Grid Corp'],
        ];

        $assignments = [];
        $approvedAssignments = [];
        foreach ($taskSpecs as $idx => [$taskTitle, $taskStatus, $progress, $orderTitle, $clientName]) {
            $company = $companies[$idx % count($companies)];
            $worker = Worker::firstOrCreate(
                ['company_id' => $company->id, 'student_id' => $existingStudent->id],
                [
                    'employment_type' => $idx % 2 === 0 ? 'contract' : 'part_time',
                    'availability' => 'available',
                    'status' => 'active',
                    'start_date' => now()->subDays(90 - $idx * 5)->toDateString(),
                ]
            );
            $hiredApplication = $hiredApplicationsByCompany[$company->id] ?? null;
            if ($hiredApplication) {
                $worker->update([
                    'application_id' => $hiredApplication['application']->id,
                    'employment_type' => $hiredApplication['employment_type'],
                    'status' => 'active',
                ]);
            }

            $order = ClientOrder::firstOrCreate(
                ['company_id' => $company->id, 'title' => $orderTitle],
                [
                    'client_name' => $clientName,
                    'client_contact' => '03-8890-44'.str_pad((string) (10 + $idx), 2, '0', STR_PAD_LEFT),
                    'description' => "Field engineering delivery for {$orderTitle}.",
                    'location' => $company->companyProfile?->address ?? 'Kuala Lumpur',
                    'scheduled_date' => now()->subDays(30 - $idx * 2)->toDateString(),
                    'deadline' => now()->addDays(15 + $idx)->toDateString(),
                    'status' => $taskStatus === 'approved' ? 'completed' : 'in_progress',
                ]
            );

            $isSubmittedOrApproved = in_array($taskStatus, ['submitted', 'approved'], true);
            $assignment = OrderAssignment::updateOrCreate(
                ['client_order_id' => $order->id, 'title' => $taskTitle],
                [
                    'worker_id' => $worker->id,
                    'details' => "Execute {$taskTitle} following standard SOP and upload completion proof.",
                    'dispatch_date' => now()->subDays(20 - $idx)->toDateString(),
                    'dispatch_notes' => 'Follow PPE checklist and log progress.',
                    'progress_percent' => $progress,
                    'status' => $taskStatus,
                    'submitted_at' => $isSubmittedOrApproved ? now()->subDays(2) : null,
                ]
            );

            // Strictly only submitted & approved tasks have submission logs & proof files
            if ($isSubmittedOrApproved) {
                $log = TaskProgressLog::firstOrCreate(
                    ['order_assignment_id' => $assignment->id, 'progress_percent' => 100],
                    [
                        'caption' => "Completed {$taskTitle} on-site and uploaded verification proof.",
                        'private_note' => 'Verified all safety checks before submission.',
                    ]
                );

                TaskProofFile::updateOrCreate(
                    ['task_progress_log_id' => $log->id, 'original_name' => 'completion-proof.svg'],
                    [
                        'path' => self::SHOWCASE_PROOF_PATH,
                        'mime_type' => 'image/svg+xml',
                        'size_bytes' => 1024,
                    ]
                );
            }

            // Strictly only approved tasks have TaskReview
            if ($taskStatus === 'approved') {
                TaskReview::firstOrCreate(
                    ['order_assignment_id' => $assignment->id, 'reviewer_id' => $company->id],
                    [
                        'decision' => 'approved',
                        'feedback' => 'Verified on-site measurements and photo proof. Clean execution.',
                        'rating' => 5,
                        'reviewed_at' => now()->subDays(1),
                    ]
                );
                $approvedAssignments[] = [$assignment, $company, $worker];
            }

            $assignments[] = $assignment;
        }

        // 6. Main demo student: 10 Expense Receipts
        $receiptSpecs = [
            ['ESD Wrist Straps & Cable Labels', 68.50, 'pending', 'showcase/receipt-hardware.svg'],
            ['MC4 Solar Connectors & IP68 Glands', 145.00, 'approved', 'showcase/receipt-ppe.svg'],
            ['Cat6A Shielded Patch Cords (10-pack)', 120.00, 'paid', 'showcase/receipt-hardware.svg'],
            ['Insulated Screwdriver & Plier Set', 185.00, 'paid', 'showcase/receipt-hardware.svg'],
            ['Safety Helmet & Reflective Vest', 92.00, 'approved', 'showcase/receipt-ppe.svg'],
            ['OM4 Fiber Optic Cleaning Pen', 54.00, 'pending', 'showcase/receipt-hardware.svg'],
            ['Heat-Shrink Tubing & Ferrules Kit', 42.80, 'rejected', 'showcase/receipt-hardware.svg'],
            ['Digital Multimeter Test Leads', 78.00, 'paid', 'showcase/receipt-ppe.svg'],
            ['Conduit Clamps & Mounting Brackets', 110.50, 'approved', 'showcase/receipt-hardware.svg'],
            ['Site Parking & Toll Reimbursement', 28.40, 'pending', 'showcase/receipt-ppe.svg'],
        ];

        foreach ($receiptSpecs as $idx => [$rTitle, $amount, $rStatus, $file]) {
            $assignment = $assignments[$idx % count($assignments)];
            ExpenseReceipt::firstOrCreate(
                ['assignment_id' => $assignment->id, 'student_id' => $existingStudent->id, 'description' => $rTitle],
                [
                    'amount' => $amount,
                    'expense_date' => now()->subDays(2 + $idx * 6)->toDateString(),
                    'receipt_file' => $file,
                    'status' => $rStatus,
                ]
            );
        }

        // 7. Digital Portfolio Achievements: ONLY for approved tasks
        $achievementTemplates = [
            ['Solar PV Safety & Inverter Commissioning', 'certificate', 'showcase/cert-engineering.svg', 'Completed commercial solar inverter retrofit with full DC/AC isolation and earthing verification.'],
            ['AGV & Robotics Field Support', 'badge', 'showcase/badge-datacenter.svg', 'Executed magnetic track alignment and safety light curtain calibration.'],
            ['Industrial Safety & Cobot Calibration', 'badge', 'showcase/badge-iot.svg', 'Maintained 100% PPE compliance and zero-incident execution on-site.'],
            ['Smart Grid & Switchgear Diagnostics', 'certificate', 'showcase/cert-safety.svg', 'Verified switchgear thermal baseline and smart meter RS485 bus commissioning.'],
        ];

        foreach ($approvedAssignments as $idx => [$assignment, $company, $worker]) {
            $tpl = $achievementTemplates[$idx % count($achievementTemplates)];
            [$aTitle, $aType, $filePath, $desc] = $tpl;

            Achievement::firstOrCreate(
                ['worker_id' => $worker->id, 'title' => $aTitle],
                [
                    'assignment_id' => $assignment->id,
                    'type' => $aType,
                    'file_type' => 'image',
                    'file_path' => $filePath,
                    'description' => $desc,
                    'feedback' => 'Verified by employer supervisor — strong technical execution.',
                    'issued_at' => now()->subDays(1 + $idx * 5),
                    'verification_hash' => hash('sha256', "showcase-{$worker->id}-{$assignment->id}-{$aTitle}"),
                ]
            );
        }
    }

    private function seedPassingAssessments(Application $application, JobVacancy $job, int $baseScore): void
    {
        foreach ($job->assessmentModules as $mIdx => $module) {
            $score = min(96, max(75, $baseScore + ($mIdx * 3)));
            ApplicationAssessmentResult::firstOrCreate(
                [
                    'application_id' => $application->id,
                    'assessment_module_id' => $module->id,
                ],
                [
                    'prediction_confidence' => round($score / 100, 2),
                    'skillcam_score' => $score,
                    'passed' => true,
                    'completed_at' => now()->subDays(4 + $mIdx),
                    'raw_result' => [
                        'vlm_status' => 'completed',
                        'machine_score' => $score,
                    ],
                ]
            );
        }
    }

    private function cleanupOldShowcaseData(): void
    {
        $demoUserIds = User::where('email', 'like', '%@example.test')->pluck('id');
        if ($demoUserIds->isEmpty()) {
            return;
        }

        // Remove achievements pointing to showcase media
        Achievement::where('file_path', 'like', 'showcase/%')->delete();

        // Remove orders, jobs, workers, and applications owned by @example.test demo accounts
        ClientOrder::whereIn('company_id', $demoUserIds)->delete();
        JobVacancy::whereIn('company_id', $demoUserIds)->delete();
        Worker::whereIn('company_id', $demoUserIds)->orWhereIn('student_id', $demoUserIds)->delete();
        Application::whereIn('student_id', $demoUserIds)->delete();
    }

    private function ensureShowcaseMedia(): void
    {
        $disk = Storage::disk('public');

        $badges = [
            'showcase/badge-datacenter.svg' => ['#1d4ed8', '#eff6ff', 'DATA CENTER', 'CABLING PRO'],
            'showcase/badge-solar.svg' => ['#059669', '#ecfdf5', 'SOLAR PV', 'GREEN VOLT'],
            'showcase/badge-iot.svg' => ['#7c3aed', '#f5f3ff', 'INDUSTRIAL', 'IOT & PLC'],
        ];

        foreach ($badges as $path => [$accent, $bg, $line1, $line2]) {
            if (! $disk->exists($path)) {
                $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
  <rect width="400" height="400" rx="24" fill="{$bg}"/>
  <circle cx="200" cy="185" r="115" fill="#ffffff" stroke="{$accent}" stroke-width="12"/>
  <circle cx="200" cy="185" r="92" fill="{$accent}" opacity="0.1"/>
  <text x="200" y="175" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="{$accent}">{$line1}</text>
  <text x="200" y="208" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#0f172a">{$line2}</text>
  <rect x="115" y="325" width="170" height="34" rx="17" fill="{$accent}"/>
  <text x="200" y="347" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#ffffff">TALENTRY VERIFIED</text>
</svg>
SVG;
                $disk->put($path, $svg);
            }
        }

        $privateDisk = Storage::disk('private');
        if (! $privateDisk->exists(self::SHOWCASE_PROOF_PATH)
            && ! $privateDisk->put(self::SHOWCASE_PROOF_PATH, $disk->get(self::SHOWCASE_PROOF_PATH))) {
            throw new \RuntimeException('Unable to write the showcase task proof to private storage.');
        }

        $certs = [
            'showcase/cert-engineering.svg' => ['#0f766e', 'CERTIFICATE OF COMPETENCY', 'Solar PV &amp; Inverter Commissioning'],
            'showcase/cert-safety.svg' => ['#1e40af', 'CERTIFICATE OF EXCELLENCE', 'Workplace Electrical Safety'],
        ];

        foreach ($certs as $path => [$accent, $header, $subtitle]) {
            if (! $disk->exists($path)) {
                $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420" viewBox="0 0 600 420">
  <rect width="600" height="420" rx="16" fill="#ffffff" stroke="{$accent}" stroke-width="10"/>
  <rect x="18" y="18" width="564" height="384" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
  <text x="300" y="95" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="{$accent}" letter-spacing="2">{$header}</text>
  <line x1="140" y1="120" x2="460" y2="120" stroke="#cbd5e1" stroke-width="2"/>
  <text x="300" y="190" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="bold" fill="#0f172a">Awarded to TVET Candidate</text>
  <text x="300" y="245" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#334155">{$subtitle}</text>
  <circle cx="300" cy="330" r="34" fill="{$accent}" opacity="0.15" stroke="{$accent}" stroke-width="3"/>
  <text x="300" y="335" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="{$accent}">VERIFIED</text>
</svg>
SVG;
                $disk->put($path, $svg);
            }
        }

        $receipts = [
            'showcase/receipt-hardware.svg' => ['TECH HARDWARE SUPPLY SDN BHD', 'INV-2026-8841', 'ESD Straps &amp; Cabling Kit', 'RM 68.50'],
            'showcase/receipt-ppe.svg' => ['MYSAFETY PPE TRADING', 'INV-2026-9102', 'MC4 Connectors &amp; PPE Gear', 'RM 145.00'],
        ];

        $receiptDisk = Storage::disk('private');
        foreach ($receipts as $path => [$vendor, $inv, $item, $total]) {
            if (! $receiptDisk->exists($path)) {
                $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="380" height="480" viewBox="0 0 380 480">
  <rect width="380" height="480" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  <text x="190" y="55" text-anchor="middle" font-family="monospace" font-size="15" font-weight="bold" fill="#0f172a">{$vendor}</text>
  <text x="190" y="80" text-anchor="middle" font-family="monospace" font-size="12" fill="#64748b">Receipt No: {$inv}</text>
  <line x1="30" y1="105" x2="350" y2="105" stroke="#cbd5e1" stroke-dasharray="4 4" stroke-width="2"/>
  <text x="35" y="150" font-family="monospace" font-size="13" fill="#334155">Item: {$item}</text>
  <text x="35" y="185" font-family="monospace" font-size="13" fill="#334155">Qty : 1 Lot</text>
  <line x1="30" y1="340" x2="350" y2="340" stroke="#cbd5e1" stroke-dasharray="4 4" stroke-width="2"/>
  <text x="35" y="385" font-family="monospace" font-size="16" font-weight="bold" fill="#0f172a">TOTAL PAID: {$total}</text>
  <text x="190" y="440" text-anchor="middle" font-family="monospace" font-size="11" fill="#94a3b8">Thank you for your business</text>
</svg>
SVG;
                $receiptDisk->put($path, $svg);
            }
        }
    }
}
