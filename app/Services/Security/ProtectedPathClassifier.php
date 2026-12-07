<?php

namespace App\Services\Security;

class ProtectedPathClassifier
{
    public static function classify(string $path): ?string
    {
        $normalized = strtolower(trim(str_replace('\\', '/', $path), '/'));

        if ($normalized === '') {
            return null;
        }

        if (str_contains($normalized, '..')) {
            return 'path_traversal';
        }

        $exactFiles = [
            'composer.json' => 'dependency_manifest',
            'composer.lock' => 'dependency_manifest',
            'package.json' => 'dependency_manifest',
            'package-lock.json' => 'dependency_manifest',
            'yarn.lock' => 'dependency_manifest',
            'pnpm-lock.yaml' => 'dependency_manifest',
            'artisan' => 'source_code',
            'phpunit.xml' => 'configuration',
            'phpunit.xml.dist' => 'configuration',
            'tsconfig.json' => 'configuration',
            'agents.md' => 'documentation',
            'erp_handover.md' => 'documentation',
        ];

        if (isset($exactFiles[$normalized])) {
            return $exactFiles[$normalized];
        }

        $prefixes = [
            '.env' => 'environment',
            '.git' => 'version_control',
            '.github' => 'version_control',
            'config/' => 'configuration',
            'app/' => 'source_code',
            'bootstrap/' => 'source_code',
            'database/' => 'source_code',
            'routes/' => 'source_code',
            'resources/' => 'source_code',
            'modules/' => 'source_code',
            'vendor/' => 'source_code',
            'node_modules/' => 'source_code',
            'tests/' => 'source_code',
            'storage/' => 'private_storage',
            'docs/' => 'documentation',
            'vite.config.' => 'configuration',
        ];

        foreach ($prefixes as $prefix => $category) {
            if ($normalized === rtrim($prefix, '/') || str_starts_with($normalized, $prefix)) {
                return $category;
            }
        }

        if (preg_match('/\.(sql|bak|log|pem|key|env)$/i', $normalized)) {
            return 'sensitive_artifact';
        }

        return null;
    }
}
