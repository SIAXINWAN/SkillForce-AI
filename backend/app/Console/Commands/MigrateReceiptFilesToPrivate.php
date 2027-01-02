<?php

namespace App\Console\Commands;

use App\Models\ExpensePayment;
use App\Models\ExpenseReceipt;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class MigrateReceiptFilesToPrivate extends Command
{
    protected $signature = 'receipts:secure-files {--dry-run : Report public receipt files without moving them}';

    protected $description = 'Move existing receipt and payment proof files from public to private storage.';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $paths = ExpenseReceipt::query()->whereNotNull('receipt_file')->pluck('receipt_file')
            ->merge(ExpensePayment::query()->whereNotNull('payment_proof_file')->pluck('payment_proof_file'))
            ->merge(Storage::disk('public')->allFiles('receipts'))
            ->merge(Storage::disk('public')->allFiles('proof_files'))
            ->filter(fn ($path) => is_string($path) && $path !== '')
            ->unique();
        $count = 0;
        $failures = 0;

        foreach ($paths as $path) {
            // Only migrate known receipt folders; never trust arbitrary database paths for filesystem access.
            $isUpload = str_starts_with($path, 'receipts/') || str_starts_with($path, 'proof_files/');
            $isShowcaseReceipt = in_array($path, [
                'showcase/receipt-hardware.svg',
                'showcase/receipt-ppe.svg',
            ], true);
            if (! $isUpload && ! $isShowcaseReceipt) {
                $this->warn("Skipped unexpected file path: {$path}");
                continue;
            }
            if (! Storage::disk('public')->exists($path)) {
                continue;
            }
            $count++;
            if ($dryRun) {
                $this->line("Would migrate {$path}");
                continue;
            }

            try {
                if (! Storage::disk('private')->exists($path)) {
                    $stream = Storage::disk('public')->readStream($path);
                    if ($stream === false) {
                        throw new \RuntimeException("Could not read {$path} from public storage.");
                    }
                    try {
                        $stored = Storage::disk('private')->writeStream($path, $stream);
                    } finally {
                        if (is_resource($stream)) {
                            fclose($stream);
                        }
                    }
                    if (! $stored) {
                        throw new \RuntimeException("Could not write {$path} to private storage.");
                    }
                }
                if (! Storage::disk('public')->delete($path)) {
                    throw new \RuntimeException("Could not remove {$path} from public storage.");
                }
            } catch (\Throwable $exception) {
                $failures++;
                $this->error("Failed to migrate {$path}: {$exception->getMessage()}");
            }
        }

        $this->info(($dryRun ? 'Public files identified: ' : 'Files migrated: ').$count);
        if ($failures > 0) {
            $this->error("Migration failures: {$failures}");
            return self::FAILURE;
        }
        return self::SUCCESS;
    }
}
