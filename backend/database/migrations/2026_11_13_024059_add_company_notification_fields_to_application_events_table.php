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
        Schema::table('application_events', function (Blueprint $table) {
            $table->boolean('notify_company')->default(false)->after('notify_student');
            $table->timestamp('company_read_at')->nullable()->after('read_at');

            $table->index(['application_id', 'notify_company']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('application_events', function (Blueprint $table) {
            $table->dropIndex(['application_id', 'notify_company']);
            $table->dropColumn(['notify_company', 'company_read_at']);
        });
    }
};
