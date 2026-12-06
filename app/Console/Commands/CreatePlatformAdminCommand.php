<?php

namespace App\Console\Commands;

use App\Models\PlatformAdmin;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class CreatePlatformAdminCommand extends Command
{
    protected $signature = 'platform:admin:create
        {--name= : Full name of the platform administrator}
        {--email= : Email address}
        {--password= : Password (min 8 chars)}
        {--role=super_admin : Role (super_admin, platform_admin, support_admin, auditor)}';

    protected $description = 'Bootstrap a SaaS Platform Administrator account';

    public function handle(): int
    {
        $name = $this->option('name') ?: $this->ask('Full Name');
        $email = $this->option('email') ?: $this->ask('Email Address');
        $password = $this->option('password') ?: $this->secret('Password (min 8 characters)');
        $role = $this->option('role') ?: 'super_admin';

        if (! $name || ! $email || ! $password || strlen($password) < 8) {
            $this->error('Valid name, email, and password (min 8 chars) are required.');

            return self::FAILURE;
        }

        if (PlatformAdmin::where('email', $email)->exists()) {
            $this->error("A platform administrator with email {$email} already exists.");

            return self::FAILURE;
        }

        $admin = PlatformAdmin::create([
            'name' => $name,
            'email' => $email,
            'password' => Hash::make($password),
            'role' => in_array($role, ['super_admin', 'platform_admin', 'support_admin', 'auditor'], true) ? $role : 'super_admin',
            'status' => 'active',
        ]);

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $admin->id,
            'action' => 'platform_admin_bootstrapped',
            'resource_type' => 'PlatformAdmin',
            'resource_id' => (string) $admin->id,
            'details' => "Bootstrapped {$admin->role}: {$admin->email}",
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $this->info("Platform administrator {$admin->email} ({$admin->role}) created successfully.");

        return self::SUCCESS;
    }
}
