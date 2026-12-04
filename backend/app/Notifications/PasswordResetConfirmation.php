<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordResetConfirmation extends Notification
{
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $name = trim((string) $notifiable->first_name);

        return (new MailMessage)
            ->subject('Your AppSuite password was changed')
            ->greeting($name !== '' ? "Hello {$name}," : 'Hello,')
            ->line('The password for your AppSuite account was successfully changed.')
            ->line('If you did not make this change, contact your system administrator immediately.')
            ->salutation('AppSuite');
    }
}