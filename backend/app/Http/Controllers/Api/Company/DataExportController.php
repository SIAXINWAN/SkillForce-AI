<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Controller;
use App\Models\Achievement;
use App\Models\Application;
use App\Models\ClientOrder;
use App\Models\ExpenseReceipt;
use App\Models\JobVacancy;
use App\Models\OrderAssignment;
use Illuminate\Http\Request;
use ZipArchive;

class DataExportController extends Controller
{
    public function export(Request $request)
    {
        $companyId = (int) $request->user()->id;
        if (! class_exists(ZipArchive::class)) {
            return response()->json(['success' => false, 'message' => 'ZIP export is unavailable because the PHP ZIP extension is not installed.'], 501);
        }
        $companyName = $request->user()->companyProfile?->company_name ?: $request->user()->name;
        $safeCompanyName = preg_replace('/[^\pL\pN_-]+/u', '_', trim($companyName)) ?: 'company';
        $safeCompanyName = trim($safeCompanyName, '_-') ?: 'company';
        $filename = $safeCompanyName.'_records_'.now()->format('Y-m-d').'.zip';
        $path = tempnam(sys_get_temp_dir(), 'talentry-export-');
        $zip = new ZipArchive();
        if ($zip->open($path, ZipArchive::OVERWRITE) !== true) {
            @unlink($path);
            return response()->json(['success' => false, 'message' => 'Could not create the company export archive.'], 500);
        }

        $addCsv = function (string $name, array $headers, iterable $rows) use ($zip): void {
            $stream = fopen('php://temp', 'r+');
            fputcsv($stream, $headers);
            foreach ($rows as $row) fputcsv($stream, array_map($this->csvValue(...), $row));
            rewind($stream);
            $zip->addFromString($name, stream_get_contents($stream));
            fclose($stream);
        };

        $addCsv('job_vacancies.csv', ['id','title','description','employment_type','status','salary_min','salary_max','closing_date','created_at'],
            JobVacancy::where('company_id', $companyId)->orderBy('id')->get(['id','title','description','employment_type','status','salary_min','salary_max','closing_date','created_at'])->map(fn ($r) => $r->toArray()));

        $applications = Application::whereHas('jobVacancy', fn ($q) => $q->where('company_id', $companyId))
            ->with(['jobVacancy:id,title,company_id','student:id,name,email','assessmentResults.assessmentModule:id,name'])
            ->orderBy('id')->get();
        $assessmentRows = [];
        foreach ($applications as $app) {
            if ($app->assessmentResults->isEmpty()) {
                $assessmentRows[] = [$app->id,$app->jobVacancy?->title,$app->student?->name,$app->student?->email,$app->status,$app->job_match_percent,null,null,null];
                continue;
            }
            foreach ($app->assessmentResults as $result) $assessmentRows[] = [$app->id,$app->jobVacancy?->title,$app->student?->name,$app->student?->email,$app->status,$app->job_match_percent,$result->assessmentModule?->name,$result->skillcam_score,$result->passed === null ? null : ($result->passed ? 'passed' : 'failed')];
        }
        $addCsv('applications_and_assessments.csv', ['application_id','job_title','candidate_name','candidate_email','application_status','overall_match_percent','assessment_name','assessment_score','assessment_status'], $assessmentRows);

        $orders = ClientOrder::where('company_id', $companyId)->orderBy('id')->get(['id','client_name','title','description','status','scheduled_date','deadline','created_at']);
        $addCsv('client_orders.csv', array_keys($orders->first()?->toArray() ?? ['id'=>null,'client_name'=>null,'title'=>null,'description'=>null,'status'=>null,'scheduled_date'=>null,'deadline'=>null,'created_at'=>null]), $orders->map(fn ($r) => $r->toArray()));

        $assignments = OrderAssignment::whereHas('clientOrder', fn ($q) => $q->where('company_id', $companyId))
            ->with(['clientOrder:id,title,company_id','worker.student:id,name,email','reviews'])
            ->orderBy('id')->get();
        $assignmentRows = $assignments->map(fn ($r) => [$r->id,$r->clientOrder?->title,$r->title,$r->worker?->student?->name,$r->worker?->student?->email,$r->status,$r->progress_percent,$r->dispatch_date,$r->submitted_at,$r->reviews->last()?->status,$r->reviews->last()?->reviewed_at]);
        $addCsv('work_assignments.csv', ['assignment_id','client_order','task_title','worker_name','worker_email','status','progress_percent','dispatch_date','submitted_at','review_status','reviewed_at'], $assignmentRows);

        $receipts = ExpenseReceipt::whereHas('assignment.clientOrder', fn ($q) => $q->where('company_id', $companyId))
            ->with(['assignment:id,client_order_id,title','student:id,name,email','payment:id,company_id,amount,paid_at'])
            ->orderBy('id')->get();
        $addCsv('expense_claims.csv', ['receipt_id','assignment_id','task_title','student_name','student_email','amount','expense_date','description','claim_status','company_notes','payment_id','payment_status','paid_at'], $receipts->map(fn ($r) => [$r->id,$r->assignment_id,$r->assignment?->title,$r->student?->name,$r->student?->email,$r->amount,$r->expense_date,$r->description,$r->status,$r->company_notes,$r->payment_id,$r->payment ? 'paid' : 'unpaid',$r->payment?->paid_at]));

        $credentials = Achievement::whereHas('worker', fn ($q) => $q->where('company_id', $companyId))
            ->with(['worker.student:id,name,email','assignment:id,title'])
            ->orderBy('id')->get();
        $addCsv('issued_credentials.csv', ['credential_id','type','title','student_name','student_email','issued_at','status','verification_hash','assignment_title'], $credentials->map(fn ($r) => [$r->id,$r->type,$r->title,$r->worker?->student?->name,$r->worker?->student?->email,$r->issued_at,$r->status,$r->verification_hash,$r->assignment?->title]));

        $zip->close();
        return response()->download($path, $filename, [
            'Content-Type' => 'application/zip',
            'Cache-Control' => 'no-store, private',
            'Access-Control-Expose-Headers' => 'Content-Disposition',
        ])->deleteFileAfterSend(true);
    }

    private function csvValue(mixed $value): mixed
    {
        if (! is_string($value)) return $value;
        // Prevent spreadsheet formula execution when CSV is opened in Excel.
        return preg_match('/^[\s]*[=+@\-]/u', $value) ? "'".$value : $value;
    }
}
