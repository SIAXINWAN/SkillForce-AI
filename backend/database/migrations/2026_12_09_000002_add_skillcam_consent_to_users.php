<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('skillcam_consent_at')->nullable()->after('terms_version');
            $table->string('skillcam_consent_version', 40)->nullable()->after('skillcam_consent_at');
        });

        // Preserve existing valid consent while lifting it from application scope to student scope.
        if (Schema::hasTable('applications') && Schema::hasColumn('applications', 'skillcam_consent_at')) {
            DB::table('applications')
                ->whereNotNull('skillcam_consent_at')
                ->whereNotNull('skillcam_consent_version')
                ->orderBy('id')
                ->get(['student_id', 'skillcam_consent_at', 'skillcam_consent_version'])
                ->each(function ($consent) {
                    DB::table('users')->where('id', $consent->student_id)->update([
                        'skillcam_consent_at' => $consent->skillcam_consent_at,
                        'skillcam_consent_version' => $consent->skillcam_consent_version,
                    ]);
                });
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['skillcam_consent_at', 'skillcam_consent_version']);
        });
    }
};
