<?php

namespace App\Http\Middleware;

use App\Models\AuditLog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class ThrottlePasswordResetRequests
{
    private const MAX_ACCOUNT_REQUESTS = 4;
    private const MAX_IP_REQUESTS = 20;
    private const WINDOW_SECONDS = 3600;

    private const MESSAGE =
        'If the email address is registered, a password reset link will be sent.';

    public function handle(Request $request, Closure $next): Response
    {
        if (!$request->isMethod('post') || !$request->is('forgot-password')) {
            return $next($request);
        }

        // Preserve Fortify's signed-out-only reset flow. These requests
        // continue to the guest middleware and are not counted.
        if (Auth::guard(config('fortify.guard', 'web'))->check()) {
            return $next($request);
        }

        $email = Str::lower(trim((string) $request->input('email', '')));

        // Let Fortify return its normal validation error for malformed email.
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 255) {
            return $next($request);
        }

        $keySecret = (string) config('app.key');
        $emailHash = hash_hmac('sha256', $email, $keySecret);
        $lockKey = "password-reset:locked:{$emailHash}";

        if (Cache::has($lockKey)) {
            return $this->genericResponse($request);
        }

        $ipHash = hash_hmac('sha256', (string) $request->ip(), $keySecret);
        $ipKey = "password-reset:ip:{$ipHash}";

        Cache::add($ipKey, 0, now()->addSeconds(self::WINDOW_SECONDS));
        $ipAttempts = (int) Cache::increment($ipKey);

        if ($ipAttempts > self::MAX_IP_REQUESTS) {
            return $this->genericResponse($request);
        }

        $accountKey = "password-reset:account:{$emailHash}";

        Cache::add($accountKey, 0, now()->addSeconds(self::WINDOW_SECONDS));
        $accountAttempts = (int) Cache::increment($accountKey);

        if (
            $accountAttempts >= self::MAX_ACCOUNT_REQUESTS
            && Cache::add($lockKey, true, now()->addSeconds(self::WINDOW_SECONDS))
        ) {
            Cache::forget($accountKey);
            $this->logLockout($request, $emailHash);
        }

        // The fourth request proceeds. Later requests during the lock
        // receive the same generic response as normal reset requests.
        return $next($request);
    }

    private function genericResponse(Request $request): Response
    {
        return $request->wantsJson()
            ? response()->json(['message' => self::MESSAGE], 200)
            : back()->with('status', self::MESSAGE);
    }

    private function logLockout(Request $request, string $emailHash): void
    {
        $log = new AuditLog();
        $log->actor_user_id = null;
        $log->event_type = 'security.password_reset_locked';
        $log->subject_type = 'password_reset_request';
        $log->subject_id = null;
        $log->metadata = [
            'email_fingerprint' => $emailHash,
            'request_limit' => self::MAX_ACCOUNT_REQUESTS,
            'lock_seconds' => self::WINDOW_SECONDS,
        ];
        $log->ip_address = $request->ip();
        $log->created_at = now();
        $log->save();
    }
}