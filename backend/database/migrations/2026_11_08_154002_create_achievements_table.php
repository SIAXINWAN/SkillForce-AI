<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('achievements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('worker_id')
                ->constrained('workers')
                ->cascadeOnDelete();
            $table->foreignId('assignment_id')
                ->nullable()
                ->constrained('order_assignments')
                ->cascadeOnDelete();
            $table->string('title');
            $table->text('description');
            $table->text('feedback')->nullable();
            $table->string('type'); // badge or certificate
            $table->string('file_type'); // image or pdf
            $table->string('file_path');
            $table->string('verification_hash')->unique();
            $table->timestamp('issued_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('achievements');
    }
};
