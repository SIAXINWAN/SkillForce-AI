<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            if (!Schema::hasColumn('assessment_modules', 'sop_sequence')) {
                $table->json('sop_sequence')->nullable()->after('instruction');
            }
            if (!Schema::hasColumn('assessment_modules', 'attempt_limit')) {
                $table->string('attempt_limit')->default('one')->after('pass_threshold');
            }
            if (!Schema::hasColumn('assessment_modules', 'result_policy')) {
                $table->string('result_policy')->nullable()->after('attempt_limit');
            }
        });
    }

    public function down(): void
    {
        Schema::table('assessment_modules', function (Blueprint $table) {
            $table->dropColumn(array_filter([
                Schema::hasColumn('assessment_modules', 'sop_sequence') ? 'sop_sequence' : null,
                Schema::hasColumn('assessment_modules', 'attempt_limit') ? 'attempt_limit' : null,
                Schema::hasColumn('assessment_modules', 'result_policy') ? 'result_policy' : null,
            ]));
        });
    }
};
