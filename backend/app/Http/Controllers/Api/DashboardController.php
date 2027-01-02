<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Achievement;
use App\Models\AiModel;
use App\Models\Application;
use App\Models\ApplicationAssessmentResult;
use App\Models\AssessmentModule;
use App\Models\ClientOrder;
use App\Models\ExpensePayment;
use App\Models\ExpenseReceipt;
use App\Models\JobVacancy;
use App\Models\OrderAssignment;
use App\Models\User;
use App\Models\Worker;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = match ($user->role) {
            'superadmin' => $this->getAdminDashboard($user),
            'company' => $this->getCompanyDashboard($user),
            'student' => $this->getStudentDashboard($user),
            default => [],
        };

        return $this->success($data);
    }

    private function getAdminDashboard(User $currentUser): array
    {
        // Exclude current admin and count platform members (students and companies)
        $otherUsersQuery = User::where('id', '!=', $currentUser->id)->whereIn('role', ['student', 'company']);
        $totalUsers = (clone $otherUsersQuery)->count();
        $totalStudents = (clone $otherUsersQuery)->where('role', 'student')->count();
        $totalCompanies = (clone $otherUsersQuery)->where('role', 'company')->count();

        $activeAiModels = AiModel::where('status', 'active')->count();
        $totalAiModels = AiModel::count();
        $totalModules = AssessmentModule::count();
        $totalJobs = JobVacancy::count();
        $totalApplications = Application::count();

        // 6-Month User Growth Trend (Students vs Companies)
        $monthlyGrowth = [];
        for ($i = 5; $i >= 0; $i--) {
            $monthStart = Carbon::now()->subMonths($i)->startOfMonth();
            $monthEnd = Carbon::now()->subMonths($i)->endOfMonth();
            $monthKey = $monthStart->format('M Y');

            $studentsCount = User::where('role', 'student')
                ->where('id', '!=', $currentUser->id)
                ->whereBetween('created_at', [$monthStart, $monthEnd])
                ->count();

            $companiesCount = User::where('role', 'company')
                ->where('id', '!=', $currentUser->id)
                ->whereBetween('created_at', [$monthStart, $monthEnd])
                ->count();

            $monthlyGrowth[] = [
                'month' => $monthKey,
                'students' => $studentsCount,
                'companies' => $companiesCount,
            ];
        }

        // Ecosystem Overview Breakdown (Students vs Companies)
        $ecosystem = [
            ['name' => 'Students', 'count' => $totalStudents, 'color' => '#3b82f6'],
            ['name' => 'Companies', 'count' => $totalCompanies, 'color' => '#10b981'],
        ];

        // Metric Cards with Interactive Links
        $cards = [
            [
                'key' => 'users',
                'label' => 'Total Registered Users',
                'value' => $totalUsers,
                'subtext' => "{$totalStudents} Students · {$totalCompanies} Companies (excl. you)",
                'link' => '/admin/users',
                'badge' => 'Platform',
                'badgeVariant' => 'blue',
            ],
            [
                'key' => 'ai_models',
                'label' => 'SkillCam AI Models',
                'value' => $activeAiModels,
                'subtext' => "{$activeAiModels} Active · {$totalAiModels} Total Models",
                'link' => '/admin/ai-models',
                'badge' => 'Vision Engine',
                'badgeVariant' => 'purple',
            ],
            [
                'key' => 'assessment_modules',
                'label' => 'Assessment Modules',
                'value' => $totalModules,
                'subtext' => 'Practical SOP & Visual Rubric Modules',
                'link' => '/admin/assessment-modules',
                'badge' => 'Standards',
                'badgeVariant' => 'green',
            ],
            [
                'key' => 'applications',
                'label' => 'Job Applications Logged',
                'value' => $totalApplications,
                'subtext' => "Across {$totalJobs} Posted Vacancies",
                'link' => '/admin/users',
                'badge' => 'Activity',
                'badgeVariant' => 'neutral',
            ],
        ];

        // Recent System Activity
        $recentUsers = User::where('id', '!=', $currentUser->id)
            ->latest()
            ->take(5)
            ->get(['id', 'name', 'email', 'role', 'status', 'created_at']);

        return [
            'overview' => [
                'role' => 'superadmin',
                'user_name' => $currentUser->name,
            ],
            'cards' => $cards,
            'charts' => [
                'user_growth' => $monthlyGrowth,
                'ecosystem' => $ecosystem,
            ],
            'recent_activity' => [
                'users' => $recentUsers,
            ],
        ];
    }

    private function getCompanyDashboard(User $company): array
    {
        $jobIds = $company->jobVacancies()->pluck('id');
        $openJobsCount = $company->jobVacancies()->where('status', 'open')->count();
        $totalJobsCount = $company->jobVacancies()->count();

        $applicationsQuery = Application::whereIn('job_vacancy_id', $jobIds);
        $totalApplicants = (clone $applicationsQuery)->count();
        $pendingApplicants = (clone $applicationsQuery)->where('status', 'pending')->count();
        $interviewingApplicants = (clone $applicationsQuery)->where('status', 'interviewing')->count();
        $shortlistedApplicants = (clone $applicationsQuery)->where('status', 'shortlisted')->count();
        $hiredCount = (clone $applicationsQuery)->where('status', 'hired')->count();
        $rejectedCount = (clone $applicationsQuery)->where('status', 'rejected')->count();

        // Worker & Operations metrics
        $activeWorkersCount = Worker::where('company_id', $company->id)->where('status', 'active')->count();
        $totalOrdersCount = ClientOrder::where('company_id', $company->id)->count();

        // Expense receipts pending review
        $pendingReceiptsCount = ExpenseReceipt::whereHas('assignment.clientOrder', function ($query) use ($company) {
            $query->where('company_id', $company->id);
        })->where('status', 'pending')->count();

        // Is this a newly registered company (no jobs, no applicants)?
        $isNewCompany = ($totalJobsCount === 0 && $totalApplicants === 0);

        // Metric Cards with interactive link routes
        $cards = [
            [
                'key' => 'open_jobs',
                'label' => 'Active Job Vacancies',
                'value' => $openJobsCount,
                'subtext' => "{$openJobsCount} Open · {$totalJobsCount} Total Created",
                'link' => '/company/jobs',
                'badge' => 'Recruitment',
                'badgeVariant' => 'blue',
            ],
            [
                'key' => 'pending_candidates',
                'label' => 'Pending Review Applicants',
                'value' => $pendingApplicants,
                'subtext' => "{$totalApplicants} Total Candidate Applications",
                'link' => '/company/applications',
                'badge' => $pendingApplicants > 0 ? 'Needs Action' : 'All Clear',
                'badgeVariant' => $pendingApplicants > 0 ? 'yellow' : 'green',
            ],
            [
                'key' => 'active_workers',
                'label' => 'Employed TVET Workers',
                'value' => $activeWorkersCount,
                'subtext' => "{$hiredCount} Candidates Hired All-time",
                'link' => '/company/workers',
                'badge' => 'Workforce',
                'badgeVariant' => 'purple',
            ],
            [
                'key' => 'pending_receipts',
                'label' => 'Pending Expense Receipts',
                'value' => $pendingReceiptsCount,
                'subtext' => 'Worker claims awaiting verification',
                'link' => '/company/receipts',
                'badge' => $pendingReceiptsCount > 0 ? 'Action Required' : 'Up to date',
                'badgeVariant' => $pendingReceiptsCount > 0 ? 'yellow' : 'neutral',
            ],
        ];

        // Hiring Funnel Data (Before Hired)
        $hiringFunnel = [
            ['stage' => 'Applied', 'count' => $totalApplicants, 'color' => '#3b82f6'],
            ['stage' => 'Shortlisted', 'count' => $shortlistedApplicants, 'color' => '#6366f1'],
            ['stage' => 'Interviewing', 'count' => $interviewingApplicants, 'color' => '#8b5cf6'],
            ['stage' => 'Hired', 'count' => $hiredCount, 'color' => '#10b981'],
        ];

        // Application status distribution (Before Hired)
        $statusDistribution = [
            ['label' => 'Pending', 'count' => $pendingApplicants, 'color' => '#f59e0b'],
            ['label' => 'Shortlisted', 'count' => $shortlistedApplicants, 'color' => '#3b82f6'],
            ['label' => 'Interviewing', 'count' => $interviewingApplicants, 'color' => '#8b5cf6'],
            ['label' => 'Hired', 'count' => $hiredCount, 'color' => '#10b981'],
            ['label' => 'Rejected', 'count' => $rejectedCount, 'color' => '#ef4444'],
        ];

        // Task order assignments execution pipeline (After Hired)
        $assignmentsQuery = OrderAssignment::whereHas('clientOrder', function ($q) use ($company) {
            $q->where('company_id', $company->id);
        });
        $totalAssignments = (clone $assignmentsQuery)->count();
        $ongoingAssignments = (clone $assignmentsQuery)->where('status', 'assigned')->count();
        $submittedAssignments = (clone $assignmentsQuery)->where('status', 'submitted')->count();
        $completedAssignments = (clone $assignmentsQuery)->where('status', 'approved')->count();
        $cancelledAssignments = (clone $assignmentsQuery)->where('status', 'cancelled')->count();

        $taskPipeline = [
            ['stage' => 'Assigned / In Progress', 'count' => $ongoingAssignments, 'color' => '#3b82f6'],
            ['stage' => 'Submitted (Under Review)', 'count' => $submittedAssignments, 'color' => '#f59e0b'],
            ['stage' => 'Approved (Done)', 'count' => $completedAssignments, 'color' => '#10b981'],
            ['stage' => 'Cancelled / Closed', 'count' => $cancelledAssignments, 'color' => '#94a3b8'],
        ];

        // Expense receipts distribution (After Hired)
        $receiptsQuery = ExpenseReceipt::whereHas('assignment.clientOrder', function ($q) use ($company) {
            $q->where('company_id', $company->id);
        });
        $pendingReceipts = (clone $receiptsQuery)->where('status', 'pending')->count();
        $approvedReceipts = (clone $receiptsQuery)->where('status', 'approved')->count();
        $paidReceipts = (clone $receiptsQuery)->where('status', 'paid')->count();
        $rejectedReceipts = (clone $receiptsQuery)->where('status', 'rejected')->count();

        $receiptDistribution = [
            ['label' => 'Pending Review', 'count' => $pendingReceipts, 'color' => '#f59e0b'],
            ['label' => 'Approved (Unpaid)', 'count' => $approvedReceipts, 'color' => '#3b82f6'],
            ['label' => 'Reimbursed (Paid)', 'count' => $paidReceipts, 'color' => '#10b981'],
            ['label' => 'Rejected', 'count' => $rejectedReceipts, 'color' => '#ef4444'],
        ];

        // Recent 5 Applications
        $recentApplications = Application::whereIn('job_vacancy_id', $jobIds)
            ->with(['student:id,name,email', 'jobVacancy:id,title'])
            ->latest()
            ->take(5)
            ->get()
            ->map(function ($app) {
                return [
                    'id' => $app->id,
                    'student_name' => $app->student?->name ?? 'Candidate',
                    'job_title' => $app->jobVacancy?->title ?? '-',
                    'status' => $app->status,
                    'applied_at' => $app->created_at?->format('d M Y, H:i'),
                ];
            });

        return [
            'overview' => [
                'role' => 'company',
                'is_new_company' => $isNewCompany,
                'company_name' => $company->companyProfile?->company_name ?? $company->name,
                'active_workers' => $activeWorkersCount,
            ],
            'cards' => $cards,
            'charts' => [
                'hiring_funnel' => $hiringFunnel,
                'status_distribution' => $statusDistribution,
                'before_hired' => [
                    'hiring_funnel' => $hiringFunnel,
                    'status_distribution' => $statusDistribution,
                ],
                'after_hired' => [
                    'task_pipeline' => $taskPipeline,
                    'receipt_distribution' => $receiptDistribution,
                    'total_assignments' => $totalAssignments,
                    'total_orders' => $totalOrdersCount,
                    'active_workers' => $activeWorkersCount,
                ],
            ],
            'recent_applications' => $recentApplications,
        ];
    }

    private function getStudentDashboard(User $student): array
    {
        // A student can work for several companies at the same time.
        $workers = Worker::where('student_id', $student->id)->with('company.companyProfile')->get();
        $activeWorkers = $workers->where('status', 'active')->values();
        $activeWorkersByCompany = $activeWorkers->keyBy('company_id');
        $isWorker = $activeWorkers->isNotEmpty();

        // Student Recruitment stats
        $applicationsQuery = Application::where('student_id', $student->id);
        $totalApplications = (clone $applicationsQuery)->count();
        $pendingApplications = (clone $applicationsQuery)->where('status', 'pending')->count();
        $interviewApplications = (clone $applicationsQuery)->where('status', 'interviewing')->count();
        $hiredApplications = (clone $applicationsQuery)->where('status', 'hired')->count();
        $hiredEmployments = (clone $applicationsQuery)
            ->where('status', 'hired')
            ->with('jobVacancy.company.companyProfile')
            ->latest('id')
            ->get()
            ->filter(fn ($application) => $application->jobVacancy
                && $activeWorkersByCompany->has($application->jobVacancy->company_id))
            ->unique(fn ($application) => $application->jobVacancy->company_id)
            ->values();
        $openJobsCount = JobVacancy::open()->count();

        // SkillCam Completed Assessments
        $completedAssessments = ApplicationAssessmentResult::whereHas('application', function ($q) use ($student) {
            $q->where('student_id', $student->id);
        })->count();

        // Is this a brand-new student with 0 applications and 0 assessments?
        $isNewStudent = ($totalApplications === 0 && $completedAssessments === 0 && !$isWorker);

        // Standard student metrics cards
        $cards = [
            [
                'key' => 'available_jobs',
                'label' => 'Available TVET Jobs',
                'value' => $openJobsCount,
                'subtext' => 'Opportunities matching TVET skills',
                'link' => '/student/jobs',
                'badge' => 'Explore',
                'badgeVariant' => 'blue',
            ],
            [
                'key' => 'applications',
                'label' => 'My Applications',
                'value' => $totalApplications,
                'subtext' => "{$interviewApplications} Interview Scheduled · {$pendingApplications} Pending",
                'link' => '/student/applications',
                'badge' => $interviewApplications > 0 ? 'Interview Alert' : 'Active',
                'badgeVariant' => $interviewApplications > 0 ? 'purple' : 'neutral',
            ],
            [
                'key' => 'assessments',
                'label' => 'Practical Assessments',
                'value' => $completedAssessments,
                'subtext' => 'Verified practical visual tests',
                'link' => '/student/applications',
                'badge' => 'Verified',
                'badgeVariant' => 'green',
            ],
        ];

        // Worker-specific metrics (if hired)
        $workerStats = null;
        if ($isWorker) {
            $workerIds = $workers->pluck('id');
            $assignments = OrderAssignment::whereIn('worker_id', $workerIds)->get();
            $totalAssignments = $assignments->count();
            $inProgressAssignments = $assignments->whereIn('status', ['assigned', 'in_progress'])->count();
            $needsCorrectionAssignments = $assignments->where('status', 'needs_correction')->count();
            $submittedAssignments = $assignments->where('status', 'submitted')->count();
            $completedAssignments = $assignments->where('status', 'approved')->count();

            // Receipts submitted by this worker (student_id on expense_receipts table)
            $receipts = ExpenseReceipt::where('student_id', $student->id)->get();
            $pendingReceipts = $receipts->where('status', 'pending')->count();
            $approvedReceipts = $receipts->where('status', 'approved')->count();
            $paidReceipts = $receipts->where('status', 'paid')->count();
            $totalClaimed = $receipts->whereIn('status', ['approved', 'paid'])->sum('amount');

            // Badges / Achievements
            $achievementsCount = Achievement::whereIn('worker_id', $workerIds)->count();

            $recentTasks = OrderAssignment::whereIn('worker_id', $workerIds)
                ->with('clientOrder:id,title,location,company_id', 'clientOrder.company.companyProfile')
                ->latest('id')
                ->take(4)
                ->get()
                ->map(fn ($t) => [
                    'id' => $t->id,
                    'title' => $t->clientOrder?->title ?? "Assignment #{$t->id}",
                    'company_name' => $t->clientOrder?->company?->companyProfile?->company_name ?? $t->clientOrder?->company?->name ?? 'Company',
                    'location' => $t->clientOrder?->location ?: 'On-site',
                    'status' => $t->status,
                    'progress_percentage' => (int) ($t->progress_percent ?? 0),
                    'dispatch_date' => $t->dispatch_date?->format('d M Y'),
                ]);

            $recentReceipts = ExpenseReceipt::where('student_id', $student->id)
                ->with('assignment.clientOrder:id,title')
                ->latest('id')
                ->take(4)
                ->get()
                ->map(fn ($r) => [
                    'id' => $r->id,
                    'title' => $r->description ?: ($r->category ?: 'Expense Claim'),
                    'task_title' => $r->assignment?->clientOrder?->title ?? 'General Claim',
                    'amount' => number_format((float) $r->amount, 2),
                    'status' => $r->status,
                    'expense_date' => $r->expense_date?->format('d M Y') ?? '-',
                ]);

            $workerStats = [
                'companies' => $hiredEmployments->map(function ($application) use ($activeWorkersByCompany) {
                    $job = $application->jobVacancy;
                    $worker = $activeWorkersByCompany->get($job->company_id);

                    return [
                        'id' => $job->company_id,
                        'name' => $job->company?->companyProfile?->company_name ?? $job->company?->name ?? 'Employer',
                        'role' => $job->title ?? 'Not specified',
                        'employment_type' => $job->employment_type,
                        'start_date' => $worker?->start_date?->format('d M Y') ?? '-',
                    ];
                })->values(),
                'tasks' => [
                    'total' => $totalAssignments,
                    'in_progress' => $inProgressAssignments,
                    'needs_correction' => $needsCorrectionAssignments,
                    'submitted' => $submittedAssignments,
                    'completed' => $completedAssignments,
                ],
                'receipts' => [
                    'pending' => $pendingReceipts,
                    'approved' => $approvedReceipts,
                    'paid' => $paidReceipts,
                    'total_claimed' => number_format($totalClaimed, 2),
                ],
                'achievements_count' => $achievementsCount,
                'recent_tasks' => $recentTasks,
                'recent_receipts' => $recentReceipts,
            ];

            // Add worker card to top metrics
            $cards[] = [
                'key' => 'worker_tasks',
                'label' => 'Assigned Work Tasks',
                'value' => $inProgressAssignments,
                'subtext' => "{$completedAssignments} Completed · {$inProgressAssignments} Ongoing",
                'link' => '/student/tasks',
                'badge' => 'Worker Duty',
                'badgeVariant' => 'purple',
            ];
        }

        // Recent applications list
        $recentApplications = Application::where('student_id', $student->id)
            ->with(['jobVacancy.company.companyProfile'])
            ->latest()
            ->take(5)
            ->get()
            ->map(function ($app) {
                return [
                    'id' => $app->id,
                    'job_title' => $app->jobVacancy?->title ?? 'Job Position',
                    'company_name' => $app->jobVacancy?->company?->companyProfile?->company_name ?? $app->jobVacancy?->company?->name ?? 'Company',
                    'status' => $app->status,
                    'applied_at' => $app->created_at?->format('d M Y'),
                ];
            });

        // Recommended jobs for student (matched against student's profile skills & programme)
        $studentProfile = $student->studentProfile;
        $studentSkills = collect($studentProfile?->skills ?? [])
            ->map(fn ($s) => mb_strtolower(trim((string) $s)))
            ->filter()
            ->values();
        $studentProgramme = mb_strtolower(trim((string) ($studentProfile?->programme ?? '')));

        $appliedJobIds = Application::where('student_id', $student->id)
            ->pluck('job_vacancy_id')
            ->all();

        $recommendedJobs = JobVacancy::open()
            ->with(['company.companyProfile'])
            ->latest()
            ->take(24)
            ->get()
            ->map(function ($j) use ($appliedJobIds, $studentSkills, $studentProgramme) {
                $haystack = mb_strtolower(implode(' ', array_filter([
                    $j->title,
                    $j->description,
                    $j->requirements,
                ])));

                $matchedSkills = $studentSkills->filter(fn ($skill) => str_contains($haystack, $skill))->values()->all();
                $programmeMatch = $studentProgramme !== '' && str_contains($haystack, $studentProgramme);
                $matchScore = count($matchedSkills) * 2 + ($programmeMatch ? 2 : 0);

                return [
                    'id' => $j->id,
                    'title' => $j->title,
                    'company_name' => $j->company?->companyProfile?->company_name ?? $j->company?->name ?? 'Company',
                    'location' => $j->location ?? 'Remote / Flexible',
                    'employment_type' => $j->employment_type,
                    'salary_min' => $j->salary_min !== null ? (float) $j->salary_min : null,
                    'salary_max' => $j->salary_max !== null ? (float) $j->salary_max : null,
                    'closing_date' => $j->closing_date?->format('d M Y'),
                    'has_applied' => in_array($j->id, $appliedJobIds, true),
                    'matched_skills' => array_slice($matchedSkills, 0, 3),
                    'is_recommended' => $matchScore > 0,
                    '_score' => $matchScore,
                ];
            })
            ->sortByDesc(fn ($j) => [$j['_score'], !$j['has_applied'] ? 1 : 0])
            ->take(6)
            ->map(fn ($j) => collect($j)->except('_score')->all())
            ->values();

        return [
            'overview' => [
                'role' => 'student',
                'is_worker' => $isWorker,
                'is_new_student' => $isNewStudent,
                'name' => $student->name,
                'has_profile_skills' => $studentSkills->isNotEmpty(),
            ],
            'cards' => $cards,
            'worker_stats' => $workerStats,
            'recent_applications' => $recentApplications,
            'recommended_jobs' => $recommendedJobs,
        ];
    }
}
