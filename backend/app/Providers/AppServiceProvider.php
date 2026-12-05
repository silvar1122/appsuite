<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

use Illuminate\Validation\Rules\Password;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use App\Services\AuditLogger;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\Event;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Password::defaults(
            fn() => Password::min(15)
                ->max(128)
                ->uncompromised()
        );

        ResetPassword::createUrlUsing(
            function (User $user, string $token): string {
                return rtrim(config('app.frontend_url'), '/')
                    . '/set-password?'
                    . http_build_query([
                        'token' => $token,
                        'email' => $user->email,
                    ]);
            }
        );

        Event::listen(Login::class, function (Login $event): void {
            if (!$event->user instanceof User) {
                return;
            }

            app(AuditLogger::class)->loginSucceeded(
                $event->user,
                $event->guard,
                request()->ip(),
            );
        });

        Event::listen(Failed::class, function (Failed $event): void {
            $identifier = $event->credentials[Fortify::username()] ?? '';

            app(AuditLogger::class)->loginFailed(
                $event->user instanceof User ? $event->user : null,
                $event->guard,
                is_string($identifier) ? $identifier : '',
                request()->ip(),
            );
        });

        Event::listen(TwoFactorAuthenticationFailed::class, function (TwoFactorAuthenticationFailed $event, ): void {
            if (!$event->user instanceof User) {
                return;
            }

            app(AuditLogger::class)->loginMfaFailed(
                $event->user,
                request()->ip(),
            );
        });
    }
}
