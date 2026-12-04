<?php

namespace App\Actions\Fortify;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\ResetsUserPasswords;
use App\Notifications\PasswordResetConfirmation;
use Throwable;

class ResetUserPassword implements ResetsUserPasswords
{
    use PasswordValidationRules;

    /**
     * Validate and reset the user's forgotten password.
     *
     * @param  array<string, string>  $input
     *
     * @throws ValidationException
     */
    public function reset(User $user, array $input): void
    {
        $validated = Validator::make($input, [
            'password' => $this->passwordRules(),
        ])->validate();

        DB::transaction(function () use ($user, $validated): void {
            $lockedUser = User::query()
                ->lockForUpdate()
                ->findOrFail($user->getKey());

            $attributes = [
                'password' => Hash::make($validated['password']),
                'remember_token' => Str::random(60),
            ];

            if ($lockedUser->account_status === 'pending_activation') {
                $attributes['account_status'] = 'active';
            }

            $lockedUser->forceFill($attributes)->save();

            if (config('session.driver') === 'database') {
                DB::table(config('session.table', 'sessions'))
                    ->where('user_id', $lockedUser->getKey())
                    ->delete();
            }
        });

        try {
            $user->notify(new PasswordResetConfirmation());
        } catch (Throwable $exception) {
            report($exception);
        }
    }
}