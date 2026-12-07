# AppSuite an IT Asset Register

AppSuite is a web application for managing an organization’s IT assets and the employees who use them. It supports asset assignment and return tracking, employee and role administration, and issue tickets with an auditable workflow.

## Features

- Register, view, update, and retire assets. Assets can be assigned and returned, with assignment history recorded.
- Manage employees, including account activation, departments, locations, and role assignment.
- Define custom roles and assign permissions to roles.
- Let employees create tickets for assets assigned to them. Managers can move tickets into progress and close them with a resolution remark; who acted and when information are also recorded
- Review audit events for security and administrative actions.
- Sign in with email and password, complete MFA where required, and use password reset and invitation setup links.

## Security features

- Cookies are configured with httpOnly, SameSite = strict.
- Blocked framing by setting Content-Security-Policy: frame-ancestors 'none' and  X-Frame-Options: 'DENY'
- Browser authentication uses Laravel sessions through Sanctum and Fortify, with CSRF protection for state-changing requests.
- API actions enforce authentication, active-account and MFA requirements, and server-side role permissions. The UI hides features but it is not the authorization boundary.
- Role-based access includes an MFA-required Asset Manager role; MFA can be required by a user’s assigned role.
- Password reset and account setup use emailed links. Successful password resets invalidate the account’s existing database sessions and send a notification on email.
- Audit logs record authentication, password reset and important asset, assignment, ticket, employee, and role actions.
- Docker containers use non-root users (`www-data` for Laravel and `appsuite` for the frontend).


## Technology

- **Backend:** PHP 8.5, Laravel 13, Fortify, Sanctum, and MySQL 8.4.
- **Frontend:** React 19 and Vite 8.
- **Local services:** Docker Compose and Mailpit for development email.

## Project layout

```text
backend/      Laravel API, authentication, authorization, migrations, and seeders
frontend/     React pages and API client
docker/       Docker-related supporting files
data/         Project data or local supporting data
compose.yaml  Local services and volumes
```


## Local installation instructions

Prerequisites: Docker Desktop with Docker Compose, Git, and a web browser.

1. Build and start the services:

   ```bash
   docker compose up -d --build
   ```

2. Generate the Laravel application key, migrate the database, and seed built-in roles and permissions:

   ```bash
   docker compose exec backend php artisan key:generate
   docker compose exec backend php artisan migrate --force
   docker compose exec backend php artisan db:seed
   ```

3. Create the initial Asset Manager account. The setup email is available in Mailpit:

   ```bash
   docker compose exec backend php artisan app:bootstrap-asset-manager
   ```

Open the frontend at [http://localhost:5173](http://localhost:5173). Open [Mailpit](http://localhost:8025) to view local invitation and password setup emails. 


## Testing process

Functional testing was performed using defined test cases to verify that all features work correctly. The repository was also connected to Semgrep for static security scanning. The scan identified one issue: no minimum release age is defined for dependencies. The recommendation is to set it to 7 days.


## Contribution and References

AppSuite uses the following frameworks and tools listed below

- [Laravel](https://laravel.com/docs) — PHP application framework.
- [Laravel Fortify](https://laravel.com/docs/fortify) — authentication, MFA, and password-reset features.
- [Laravel Sanctum](https://laravel.com/docs/sanctum) — session-based SPA authentication and CSRF protection.
- [React](https://react.dev/) and [Vite](https://vite.dev/) — frontend library and build tooling.
- [MySQL](https://dev.mysql.com/doc/) — relational database.
- [Docker Compose](https://docs.docker.com/compose/) — local container environment.
- [Semgrep](https://semgrep.dev/docs/) — static security scanning.
- [Mailpit](https://github.com/axllent/mailpit) — local email testing.