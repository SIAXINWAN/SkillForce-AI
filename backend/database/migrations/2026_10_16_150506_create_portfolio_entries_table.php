<?php
//
//use Illuminate\Database\Migrations\Migration;
//use Illuminate\Database\Schema\Blueprint;
//use Illuminate\Support\Facades\Schema;
//
//return new class extends Migration
//{
//    /**
//     * Run the migrations.
//     */
//    public function up(): void
//    {
//        Schema::create('portfolio_entries', function (Blueprint $table) {
//            $table->id();
//            $table->foreignId('student_id')->constrained('users');
//            $table->foreignId('company_id')->constrained('users');
//            $table->foreignId('order_assignment_id')->unique()->constrained('order_assignments');
//            $table->string('title');
//            $table->text('description')->nullable();
//            $table->unsignedTinyInteger('rating')->nullable();
//            $table->text('feedback')->nullable();
//            $table->timestamp('completed_at')->nullable();
//            $table->timestamps();
//        });
//    }
//
//    /**
//     * Reverse the migrations.
//     */
//    public function down(): void
//    {
//        Schema::dropIfExists('portfolio_entries');
//    }
//};
