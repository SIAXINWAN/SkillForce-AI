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
        Schema::table('assessment_modules', function (Blueprint $table) {
            if (Schema::hasColumn('assessment_modules', 'attempt_limit')) {
                $table->dropColumn(['attempt_limit', 'result_policy', 'notify_student_before_retake']);
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->string('attempt_limit')->default('one');
            $table->string('result_policy')->nullable();
            $table->boolean('notify_student_before_retake')->default(false);
        });
    }
};
