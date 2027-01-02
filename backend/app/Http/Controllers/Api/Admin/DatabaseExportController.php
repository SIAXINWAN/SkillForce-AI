<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Symfony\Component\Process\Process;
use Throwable;

class DatabaseExportController extends Controller
{
    public function export(Request $request)
    {
        $connection = config('database.default');
        $config = config("database.connections.{$connection}");
        if (($config['driver'] ?? null) !== 'mysql') {
            return response()->json(['success' => false, 'message' => 'Full SQL export is currently supported for MySQL databases only.'], 501);
        }

        $binary = config('skillforce.mysqldump_binary') ?: 'mysqldump';
        if ($binary === 'mysqldump' && PHP_OS_FAMILY === 'Windows') {
            $matches = glob(base_path('../../../bin/mysql/*/bin/mysqldump.exe')) ?: [];
            if ($matches) $binary = end($matches);
        }
        $base = [$binary, '--single-transaction', '--skip-lock-tables', '--no-tablespaces', '--hex-blob', '--host='.$config['host'], '--port='.$config['port'], '--user='.$config['username'], $config['database']];
        // Preserve Windows system variables (notably SYSTEMROOT/Winsock provider
        // configuration) while passing the password out-of-band from argv.
        $environment = array_merge(getenv(), ['MYSQL_PWD' => (string) ($config['password'] ?? '')]);
        try {
            $schema = new Process([...$base, '--no-data'], null, $environment);
            $schema->setTimeout(300);
            $schema->run();
            $data = new Process([...$base, '--no-create-info', '--ignore-table='.$config['database'].'.users', '--ignore-table='.$config['database'].'.personal_access_tokens'], null, $environment);
            $data->setTimeout(300);
            $data->run();
        } catch (Throwable $error) {
            report($error);
            return response()->json(['success' => false, 'message' => 'Could not start mysqldump. Install MySQL client tools or configure MYSQLDUMP_BINARY with the full executable path.'], 500);
        }
        if (! $schema->isSuccessful() || ! $data->isSuccessful()) {
            $detail = trim($schema->getErrorOutput().' '.$data->getErrorOutput());
            report(new \RuntimeException('Database export failed: '.$detail));
            return response()->json(['success' => false, 'message' => 'Database export failed. Verify the database credentials and mysqldump client configuration.'], 500);
        }

        $filename = 'talentry_database_'.now()->format('Y-m-d_His').'.sql';
        return response($schema->getOutput()."\n-- User account and personal access token rows are omitted to protect credentials.\n".$data->getOutput(), 200, [
            'Content-Type' => 'application/sql; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'no-store, private',
        ]);
    }
}
