# KaryoDesk — Multi-Tenant Project Management System

> **Devixo Solutions — Web Development Internship (Task 04)**  
> A full-stack, multi-tenant project & task management application built with React, TypeScript, Node.js, Express, Prisma, and PostgreSQL.

![KaryoDesk Dashboard Preview](./client/public/dashboard.PNG)

---

## Key Features

### Authentication & Security
- **2-Step Registration & Workspace Setup:** Create a user account and initialize an organization workspace in one flow.
- **Strong Password Validation:** Enforced on both frontend (live checklist & strength meter) and backend (Zod regex rules: min 8 chars, uppercase, lowercase, number, special character).
- **JWT Authentication & Protected Routes:** Secure token-based auth with `bcryptjs` password hashing, `helmet`, `cors`, `express-rate-limit`, and centralized error handling.

### Dashboard & Analytics
- **Workspace Statistics:** Real-time summary cards for Total Projects, In-Progress Tasks, Completed Tasks, Overdue Tasks, and Team Members.
- **Recent Activity Feed:** Live timeline of recent task updates and comments across the workspace.
- **Search, Filters & Data Tables:** Inline project search, ownership filtering (`All`, `Owned by Me`, `Shared with Me`), and Grid / Table view toggle.

### Project & Task Management
- **Kanban Board:** Interactive project board with task status columns (`TODO`, `IN_PROGRESS`, `DONE`, `CANCELLED`), priorities, due dates, and a detailed task drawer with comments.
- **My Tasks View:** Paginated data table with debounced search, status/priority filters, and full CRUD operations.
- **Multi-Tenant Workspaces:** Switch between workspaces, invite team members, and manage project-level roles (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`).

### Bonus & Enterprise Features
- **Real-Time & Email Notifications:** Instant WebSocket updates via `Socket.io` + Inbox page + automated email notifications via `Nodemailer`.
- **Profile Avatar Upload:** Image upload (`JPG`, `PNG`, `WEBP`, max 2MB) powered by `Multer` with live preview in Settings and Sidebar.
- **Dedicated Admin Dashboard (`/admin`):** Role-protected governance panel for workspace analytics, user active/inactive status control, and project overview.
- **Billing & Mock Payment Flow:** Workspace `FREE` / `PRO` plan management with a mock checkout form and persistent payment transaction history.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, Redux Toolkit, TanStack React Query, Socket.io Client, Lucide Icons |
| **Backend** | Node.js, Express, TypeScript, Prisma ORM, Zod, Multer, Nodemailer, Socket.io, Helmet |
| **Database** | PostgreSQL |

---

## Local Setup & Installation

### Prerequisites
- Node.js (v18+)
- PostgreSQL database

### 1. Clone the Repository
```bash
git clone https://github.com/imtiazaly/Devixo_KaryoDesk.git
cd Devixo_KaryoDesk
```

### 2. Backend Setup (`server`)
```bash
cd server
npm install
```

Create a `.env` file in `server/` (you can copy from `.env.example`):
```env
PORT=5000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/karyodesk?schema=public"
JWT_SECRET="your_super_secret_key_at_least_32_characters_long"
JWT_EXPIRES_IN="1d"
CLIENT_URL="http://localhost:5173"

# Optional SMTP (Email Notifications)
SMTP_HOST=""
SMTP_PORT=587
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM="KaryoDesk <noreply@karyodesk.app>"
```

Run Prisma migrations and start the backend:
```bash
npx prisma migrate dev
npm run dev
```

### 3. Frontend Setup (`client`)
```bash
cd ../client
npm install
npm run dev
```

The app will be running at `http://localhost:5173` and the API at `http://localhost:5000/api/v1`.

---

## Production Build

```bash
# Build Backend
cd server && npm run build

# Build Frontend
cd ../client && npm run build
```

---

## Author
Developed as part of the **Devixo Solutions Web Development Internship (Task 04)**.