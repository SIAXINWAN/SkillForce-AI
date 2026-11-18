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
            $table->string('attempt_limit')->default('one');
            $table->string('result_policy')->default('last');
            $table->boolean('notify_student_before_retake')->default(false);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->dropColumn(['attempt_limit', 'result_policy', 'notify_student_before_retake']);
        });
    }
};
