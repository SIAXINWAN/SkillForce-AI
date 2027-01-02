<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('job_assessment_modules', function (Blueprint $table) {
            $table->string('attempt_limit')->default('one')->after('is_required');
            $table->string('result_policy')->nullable()->after('attempt_limit');
            $table->boolean('notify_student_before_retake')->default(false)->after('result_policy');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_assessment_modules', function (Blueprint $table) {
            $table->dropColumn(['attempt_limit', 'result_policy', 'notify_student_before_retake']);
        });
    }
};
