<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\PlatformRbacService;
use Modules\SaaSAdmin\Services\Security\SecurityEvidenceService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SecurityEvidenceController extends Controller
{
    public function __construct(
        private readonly SecurityEvidenceService $evidence,
        private readonly PlatformRbacService $rbac
    ) {
    }

    private function actor(): PlatformAdmin
    {
        /** @var PlatformAdmin|null $user */
        $user = Auth::guard('platform')->user();
        if (! $user) {
            abort(401);
        }

        return $user;
    }

    private function authorizePermission(string $permission): PlatformAdmin
    {
        $actor = $this->actor();
        if (! $this->rbac->hasPermission($actor, $permission)) {
            abort(403, "Missing required platform permission: {$permission}");
        }

        return $actor;
    }

    public function index(): Response
    {
        $actor = $this->authorizePermission('security.sessions.view');

        $records = DB::table('platform_security_evidence as e')
            ->join('platform_security_incidents as i', 'i.id', '=', 'e.incident_id')
            ->orderByDesc('e.id')
            ->limit(50)
            ->get([
                'e.*',
                'i.category',
                'i.severity',
                'i.trusted_ip',
                'i.country_code',
                'i.target_path',
                'i.http_status',
                'i.actor_type',
                'i.actor_snapshot',
                'i.explanation',
            ])
            ->map(function ($row) {
                $row->formats = json_decode($row->formats ?? '[]', true) ?: [];
                $row->snapshot = json_decode($row->snapshot ?? '[]', true) ?: [];
                $row->actor_snapshot = json_decode($row->actor_snapshot ?? '[]', true) ?: null;
                $row->explanation = json_decode($row->explanation ?? '[]', true) ?: null;

                return $row;
            });

        $kpis = [
            'total_sets' => DB::table('platform_security_evidence')->count(),
            'png_count' => DB::table('platform_security_evidence')->whereNotNull('png_path')->count(),
            'pdf_count' => DB::table('platform_security_evidence')->whereNotNull('pdf_path')->count(),
            'pending_count' => DB::table('platform_security_evidence')->where('status', 'pending')->count(),
            'failed_count' => DB::table('platform_security_evidence')->where('status', 'failed')->count(),
            'total_bytes' => (int) DB::table('platform_security_evidence')->sum('total_size_bytes'),
        ];

        return Inertia::render('platform/pages/Security/Evidence', [
            'admin' => [
                'id' => $actor->id,
                'name' => $actor->name,
                'email' => $actor->email,
                'role' => $actor->role,
                'permissions' => $this->rbac->getPermissionsForAdmin($actor),
            ],
            'kpis' => $kpis,
            'analytics' => [
                'formats' => [
                    ['name' => 'PNG', 'count' => $kpis['png_count'], 'color' => '#0EA5E9'],
                    ['name' => 'PDF', 'count' => $kpis['pdf_count'], 'color' => '#F43F5E'],
                    ['name' => 'JSON', 'count' => $kpis['total_sets'], 'color' => '#8B5CF6'],
                ],
                'categories' => DB::table('platform_security_evidence as e')
                    ->join('platform_security_incidents as i', 'i.id', '=', 'e.incident_id')
                    ->selectRaw('i.category, COUNT(*) as count')
                    ->groupBy('i.category')
                    ->get(),
            ],
            'evidenceList' => $records,
        ]);
    }

    public function verify(int $evidence): JsonResponse
    {
        $this->authorizePermission('security.sessions.view');

        return response()->json($this->evidence->verifyIntegrity($evidence));
    }

    public function download(int $evidence, string $format): BinaryFileResponse
    {
        $this->authorizePermission('security.sessions.view');

        $row = DB::table('platform_security_evidence')->where('id', $evidence)->first();
        if (! $row) {
            abort(404);
        }

        $path = match ($format) {
            'json' => $row->json_path,
            'png' => $row->png_path,
            'pdf' => $row->pdf_path,
            default => abort(404),
        };

        $disk = Storage::disk('local');
        if (! $path || ! $disk->exists($path)) {
            abort(404, 'Evidence file missing.');
        }

        return response()->download($disk->path($path), "{$row->evidence_reference}.{$format}");
    }

    public function preview(int $evidence, string $format): BinaryFileResponse
    {
        $this->authorizePermission('security.sessions.view');

        $row = DB::table('platform_security_evidence')->where('id', $evidence)->first();
        if (! $row) {
            abort(404);
        }

        $path = match ($format) {
            'png' => $row->png_path,
            'pdf' => $row->pdf_path,
            default => abort(404),
        };

        $disk = Storage::disk('local');
        if (! $path || ! $disk->exists($path)) {
            abort(404, 'Evidence file missing.');
        }

        $mime = $format === 'png' ? 'image/png' : 'application/pdf';

        return response()->file($disk->path($path), [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline; filename="' . $row->evidence_reference . '.' . $format . '"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=300',
        ]);
    }

    public function generateLatest(): RedirectResponse
    {
        $this->authorizePermission('settings.update');
        $latest = DB::table('platform_security_incidents')->orderByDesc('id')->first();
        if ($latest) {
            $this->evidence->generateForIncident($latest->id);
        }

        return back()->with('status', 'evidence-generated');
    }
}
