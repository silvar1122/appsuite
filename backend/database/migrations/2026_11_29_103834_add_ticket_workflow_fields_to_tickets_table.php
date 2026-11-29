<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement(
            "ALTER TABLE tickets MODIFY COLUMN status ENUM('open', 'in_progress', 'closed') NOT NULL DEFAULT 'open'",
        );

        DB::statement(
            'ALTER TABLE tickets DROP INDEX tickets_open_asset_id_unique',
        );

        DB::statement(
            "ALTER TABLE tickets MODIFY COLUMN open_asset_id BIGINT UNSIGNED GENERATED ALWAYS AS (IF(status IN ('open', 'in_progress'), asset_id, NULL)) STORED",
        );

        DB::statement(
            'ALTER TABLE tickets ADD UNIQUE INDEX tickets_open_asset_id_unique (open_asset_id)',
        );

        Schema::table('tickets', function (Blueprint $table) {
            $table->timestamp('started_at')->nullable();
            $table->foreignId('started_by_user_id')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();
            $table->foreignId('closed_by_user_id')
                ->nullable()
                ->constrained('users')
                ->restrictOnDelete();
            $table->string('resolution_remark', 2000)->nullable();
        });
    }

    public function down(): void
    {
        DB::table('tickets')
            ->where('status', 'in_progress')
            ->update(['status' => 'open']);

        DB::statement(
            'ALTER TABLE tickets DROP INDEX tickets_open_asset_id_unique',
        );

        DB::statement(
            "ALTER TABLE tickets MODIFY COLUMN open_asset_id BIGINT UNSIGNED GENERATED ALWAYS AS (IF(status = 'open', asset_id, NULL)) STORED",
        );

        DB::statement(
            "ALTER TABLE tickets MODIFY COLUMN status ENUM('open', 'closed') NOT NULL DEFAULT 'open'",
        );

        DB::statement(
            'ALTER TABLE tickets ADD UNIQUE INDEX tickets_open_asset_id_unique (open_asset_id)',
        );

        Schema::table('tickets', function (Blueprint $table) {
            $table->dropForeign(['started_by_user_id']);
            $table->dropForeign(['closed_by_user_id']);
            $table->dropColumn([
                'started_at',
                'started_by_user_id',
                'closed_by_user_id',
                'resolution_remark',
            ]);
        });
    }
};