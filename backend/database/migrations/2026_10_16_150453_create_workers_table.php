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
        Schema::create('workers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('users');
            $table->foreignId('student_id')->constrained('users');
            $table->foreignId('application_id')->nullable()->constrained('applications')->nullOnDelete();
            $table->string('employment_type');
            $table->string('availability')->default('available');
            $table->string('status')->default('active');
            $table->date('start_date')->nullable();
            $table->timestamps();

            $table->unique(['company_id', 'student_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('workers');
    }
};
