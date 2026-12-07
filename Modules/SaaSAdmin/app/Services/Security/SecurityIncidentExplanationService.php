<?php

namespace Modules\SaaSAdmin\Services\Security;

class SecurityIncidentExplanationService
{
    public function explain(array $incident, array $actor): array
    {
        $path = strtolower((string) ($incident['target_path'] ?? '/'));
        $category = (string) ($incident['category'] ?? 'security_exception');
        $ip = (string) ($incident['trusted_ip'] ?? '0.0.0.0');
        $httpStatus = (int) ($incident['http_status'] ?? 403);
        $outcome = (string) ($incident['outcome'] ?? 'denied');
        $isAuth = (bool) ($actor['snapshot']['authenticated'] ?? false);
        $actorName = $actor['snapshot']['name'] ?? 'Unknown visitor';
        $actorRole = $actor['snapshot']['role'] ?? null;

        if ($category === 'sensitive_resource') {
            $resourceInfo = $this->describeSensitiveResource($path);
            $title = $resourceInfo['title'];
            $titleBn = $resourceInfo['title_bn'];
            $why = $resourceInfo['why'];
            $targeted = $resourceInfo['targeted'];
            $consequences = $resourceInfo['consequences'];
        } else {
            $title = 'Geographic Access Policy Restriction';
            $titleBn = 'ভৌগোলিক অ্যাক্সেস নীতিমালা সীমাবদ্ধতা';
            $why = 'The request matched an active geographic or network access policy.';
            $targeted = 'Application route access governed by platform geographic policy.';
            $consequences = 'Unauthorized regional access could bypass intended geographic operating boundaries.';
        }

        $whoSummary = $isAuth
            ? "An authenticated account named {$actorName}" . ($actorRole ? " ({$actorRole})" : '') . " from IP {$ip}."
            : "An unidentified visitor from IP {$ip}. No authenticated ERP account could be established.";

        $summary = $isAuth
            ? "An authenticated account ({$actorName}) attempted to access {$incident['target_path']} from {$ip}. The request was {$outcome} (HTTP {$httpStatus})."
            : "An unidentified visitor attempted to access {$incident['target_path']} from {$ip}. The request was {$outcome} (HTTP {$httpStatus}).";

        $summaryBn = $isAuth
            ? "একটি লগইন করা অ্যাকাউন্ট ({$actorName}) {$ip} ঠিকানা থেকে {$incident['target_path']} অ্যাক্সেস করার চেষ্টা করেছে। অনুরোধটি প্রত্যাখ্যান করা হয়েছে (HTTP {$httpStatus})।"
            : "একজন অজ্ঞাত ভিজিটর {$ip} ঠিকানা থেকে {$incident['target_path']} অ্যাক্সেস করার চেষ্টা করেছে। অনুরোধটি প্রত্যাখ্যান করা হয়েছে (HTTP {$httpStatus})।";

        return [
            'title' => $title,
            'title_bn' => $titleBn,
            'summary' => $summary,
            'summary_bn' => $summaryBn,
            'who_involved' => $whoSummary,
            'why_restricted' => $why,
            'what_targeted' => $targeted,
            'potential_consequences' => $consequences,
            'system_response' => "Blocked by {$incident['detection_source']} with HTTP {$httpStatus}.",
            'data_disclosure' => 'No protected information disclosure observed in this incident.',
            'uncertainty_note' => $isAuth
                ? 'The authenticated account is known, but the intention of the individual operating the account cannot be independently established from this event alone.'
                : 'The visitor identity and intention remain unknown.',
            'recommended_actions' => $isAuth
                ? [
                    'Review related security incidents for this account.',
                    'Verify with the account holder whether the activity was authorized.',
                    'Revoke active sessions or require a password reset if unauthorized.',
                ]
                : [
                    'Monitor repeated attempts from this source IP.',
                    'Verify that web-server document root points strictly to public/.',
                    'Apply a temporary IP restriction if automated probing continues.',
                ],
        ];
    }

    private function describeSensitiveResource(string $path): array
    {
        if (str_contains($path, '.env')) {
            return [
                'title' => 'Confidential Environment File Probe (.env)',
                'title_bn' => 'গোপন এনভায়রনমেন্ট ফাইল (.env) অ্যাক্সেস চেষ্টা',
                'why' => 'The .env file is a private server configuration file and must never be accessible over HTTP.',
                'targeted' => 'Confidential application configuration, database credentials, encryption keys, and service secrets.',
                'consequences' => 'If exposed, attackers could compromise the database, forge sessions, or access third-party services.',
            ];
        }

        if (str_contains($path, 'database.php') || str_contains($path, 'config/')) {
            return [
                'title' => 'Application Configuration Probe',
                'title_bn' => 'অ্যাপ্লিকেশন কনফিগারেশন ফাইল অ্যাক্সেস চেষ্টা',
                'why' => 'Configuration files define internal database and service wiring.',
                'targeted' => 'Database connection structure and internal application configuration.',
                'consequences' => 'If exposed, internal infrastructure details and connection settings could be revealed.',
            ];
        }

        if (str_contains($path, '.git')) {
            return [
                'title' => 'Version Control Metadata Probe (.git)',
                'title_bn' => 'ভার্সন কন্ট্রোল মেটাডাটা (.git) অ্যাক্সেস চেষ্টা',
                'why' => 'Protected repository metadata must never be exposed publicly.',
                'targeted' => 'Source-code history, repository configuration, and internal commit metadata.',
                'consequences' => 'If exposed, attackers could reconstruct application source code.',
            ];
        }

        return [
            'title' => 'Protected System Resource Probe',
            'title_bn' => 'সুরক্ষিত সিস্টেম রিসোর্স অ্যাক্সেস চেষ্টা',
            'why' => 'The requested path belongs to protected internal application files or directories.',
            'targeted' => 'Internal source code, dependency manifests, or private storage.',
            'consequences' => 'If exposed, internal implementation details or private data could be disclosed.',
        ];
    }
}
