<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('application_assessment_results', function (Blueprint $table) {
            $table->decimal('skillcam_score', 5, 2)->nullable()->change();
            $table->boolean('passed')->nullable()->default(null)->change();
        });
    }

    public function down(): void
    {
        DB::table('application_assessment_results')
            ->whereNull('skillcam_score')
            ->update(['skillcam_score' => 0]);
        DB::table('application_assessment_results')
            ->whereNull('passed')
            ->update(['passed' => false]);

        Schema::table('application_assessment_results', function (Blueprint $table) {
            $table->decimal('skillcam_score', 5, 2)->nullable(false)->change();
            $table->boolean('passed')->nullable(false)->default(false)->change();
        });
    }
};
