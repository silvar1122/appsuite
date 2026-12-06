# AppSuite an IT Asset Register

AppSuite is a web application for managing an organization’s IT assets and the employees who use them. It supports asset assignment and return tracking, employee and role administration, and issue tickets with an auditable workflow.

## Features

- Register, view, update, and retire assets. Assets can be assigned and returned, with assignment history recorded.
- Manage employees, including account activation, departments, locations, and role assignment.
- Define custom roles and assign permissions to roles.
- Let employees create tickets for assets assigned to them. Managers can move tickets into progress and close them with a resolution remark; who acted and when information are also recorded
- Review audit events for security and administrative actions.
- Sign in with email and password, complete MFA where required, and use password reset and invitation setup links.


## Technology

- **Backend:** PHP 8.5, Laravel 13, Fortify, Sanctum, and MySQL 8.4.
- **Frontend:** React 19 and Vite 8.
- **Local services:** Docker Compose and Mailpit for development email.


## Run locally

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


