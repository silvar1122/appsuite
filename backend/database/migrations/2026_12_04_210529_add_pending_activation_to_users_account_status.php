<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("
            ALTER TABLE users
            MODIFY COLUMN account_status
            ENUM('pending_activation', 'active', 'deactivated')
            NOT NULL DEFAULT 'active'
        ");
    }

    public function down(): void
    {
        DB::table('users')
            ->where('account_status', 'pending_activation')
            ->update(['account_status' => 'deactivated']);

        DB::statement("
            ALTER TABLE users
            MODIFY COLUMN account_status
            ENUM('active', 'deactivated')
            NOT NULL DEFAULT 'active'
        ");
    }
};