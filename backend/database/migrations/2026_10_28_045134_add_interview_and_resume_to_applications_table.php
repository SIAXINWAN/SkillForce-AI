<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->timestamp('interview_at')->nullable()->after('company_notes');
            $table->text('interview_details')->nullable()->after('interview_at');
            $table->string('resume_path')->nullable()->after('interview_details');
            $table->string('resume_original_name')->nullable()->after('resume_path');
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropColumn(['interview_at', 'interview_details', 'resume_path', 'resume_original_name']);
        });
    }
};
