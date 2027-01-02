<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->timestamp('skillcam_consent_at')->nullable()->after('assessments_submitted_at');
            $table->string('skillcam_consent_version', 40)->nullable()->after('skillcam_consent_at');
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            $table->dropColumn(['skillcam_consent_at', 'skillcam_consent_version']);
        });
    }
};
