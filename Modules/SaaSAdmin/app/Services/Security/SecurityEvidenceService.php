<?php

namespace Modules\SaaSAdmin\Services\Security;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SecurityEvidenceService
{
    public function generateForIncident(int $incidentId): ?int
    {
        if (! Schema::hasTable('platform_security_evidence')) {
            return null;
        }

        $existing = DB::table('platform_security_evidence')->where('incident_id', $incidentId)->first();
        if ($existing) {
            return $existing->id;
        }

        $incident = DB::table('platform_security_incidents')->where('id', $incidentId)->first();
        if (! $incident) {
            return null;
        }

        $evdRef = 'EVD-' . strtoupper(Str::random(8));
        $baseDir = sprintf(
            'security/evidence/%s/%s/%s/%s',
            now()->format('Y'),
            now()->format('m'),
            $incident->incident_reference,
            $evdRef
        );

        $disk = Storage::disk('local');
        $disk->makeDirectory($baseDir);

        $snapshot = [
            'schema_version' => '1.0',
            'evidence_reference' => $evdRef,
            'incident_reference' => $incident->incident_reference,
            'category' => $incident->category,
            'subtype' => $incident->subtype,
            'severity' => $incident->severity,
            'trusted_ip' => $incident->trusted_ip,
            'address_type' => $incident->address_type,
            'country_code' => $incident->country_code,
            'target_path' => $incident->target_path,
            'http_method' => $incident->http_method,
            'http_status' => $incident->http_status,
            'outcome' => $incident->outcome,
            'attempt_count_at_capture' => $incident->attempt_count,
            'first_observed_at' => $incident->first_observed_at,
            'generated_at' => now()->toIso8601String(),
            'reconstruction_note' => 'Server-generated response reconstruction (not visitor screen capture).',
        ];

        $jsonRel = "{$baseDir}/evidence.json";
        $disk->put($jsonRel, json_encode($snapshot, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        $pngRel = "{$baseDir}/reconstruction.png";
        $disk->put($pngRel, $this->renderMinimalPng($incident));

        $pdfRel = "{$baseDir}/report.pdf";
        $disk->put($pdfRel, $this->renderMinimalPdf($snapshot));

        $jsonFull = $disk->path($jsonRel);
        $pngFull = $disk->path($pngRel);
        $pdfFull = $disk->path($pdfRel);

        $totalBytes = (int) (filesize($jsonFull) + filesize($pngFull) + filesize($pdfFull));

        return DB::table('platform_security_evidence')->insertGetId([
            'evidence_reference' => $evdRef,
            'incident_id' => $incident->id,
            'incident_reference' => $incident->incident_reference,
            'version_number' => 1,
            'status' => 'generated',
            'formats' => json_encode(['json', 'png', 'pdf']),
            'json_path' => $jsonRel,
            'png_path' => $pngRel,
            'pdf_path' => $pdfRel,
            'json_sha256' => hash_file('sha256', $jsonFull),
            'png_sha256' => hash_file('sha256', $pngFull),
            'pdf_sha256' => hash_file('sha256', $pdfFull),
            'total_size_bytes' => $totalBytes,
            'viewport' => '1366x768',
            'snapshot' => json_encode($snapshot),
            'generated_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function verifyIntegrity(int $evidenceId): array
    {
        $evd = DB::table('platform_security_evidence')->where('id', $evidenceId)->first();
        if (! $evd) {
            abort(404, 'Evidence record not found.');
        }

        $disk = Storage::disk('local');
        $checks = [
            'json' => ['path' => $evd->json_path, 'expected' => $evd->json_sha256],
            'png' => ['path' => $evd->png_path, 'expected' => $evd->png_sha256],
            'pdf' => ['path' => $evd->pdf_path, 'expected' => $evd->pdf_sha256],
        ];

        $overall = 'verified';
        $details = [];

        foreach ($checks as $fmt => $info) {
            if (! $info['path'] || ! $disk->exists($info['path'])) {
                $overall = 'missing';
                $details[$fmt] = 'missing';
                continue;
            }
            $actual = hash_file('sha256', $disk->path($info['path']));
            if ($actual !== $info['expected']) {
                $overall = 'mismatch';
                $details[$fmt] = 'mismatch';
            } else {
                $details[$fmt] = 'verified';
            }
        }

        return [
            'evidence_reference' => $evd->evidence_reference,
            'status' => $overall,
            'details' => $details,
            'verified_at' => now()->toIso8601String(),
        ];
    }

    private function renderMinimalPng(object $incident): string
    {
        if (function_exists('imagecreatetruecolor')) {
            $im = imagecreatetruecolor(640, 360);
            $bg = imagecolorallocate($im, 8, 13, 25);
            $fg = imagecolorallocate($im, 238, 243, 255);
            $accent = imagecolorallocate($im, 129, 140, 248);
            imagefill($im, 0, 0, $bg);
            imagestring($im, 5, 24, 24, "SaaS ERP Security Reconstruction (HTTP {$incident->http_status})", $accent);
            imagestring($im, 3, 24, 60, "Incident: {$incident->incident_reference} | IP: {$incident->trusted_ip}", $fg);
            imagestring($im, 3, 24, 84, "Target: {$incident->target_path}", $fg);
            ob_start();
            imagepng($im);
            $data = (string) ob_get_clean();
            imagedestroy($im);

            return $data;
        }

        // Valid 1x1 PNG fallback
        return base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
    }

    private function renderMinimalPdf(array $snapshot): string
    {
        $title = "SaaS ERP Security Evidence Report - {$snapshot['evidence_reference']}";
        $line1 = "Incident: {$snapshot['incident_reference']} | Category: {$snapshot['category']}";
        $line2 = "IP: {$snapshot['trusted_ip']} | Target: {$snapshot['target_path']} | HTTP {$snapshot['http_status']}";
        $stream = "BT /F1 12 Tf 40 760 Td ({$title}) Tj 0 -24 Td ({$line1}) Tj 0 -18 Td ({$line2}) Tj ET";
        $len = strlen($stream);

        return "%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n4 0 obj<< /Length {$len} >>stream\n{$stream}\nendstream\nendobj\n5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\nxref\n0 6\n0000000000 65535 f \ntrailer<< /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF";
    }
}
