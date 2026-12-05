# AscendFi — Project Instructions

## 1. Project Overview

- Project: AscendFi
- Tagline: Track. Manage. Ascend.
- Theme: Personal Finance & Expense Management System
- Purpose: University Full Stack Web Development Capstone
- Deadline: December 6, 2026, 11:59 PM

## 2. Security and Access Restrictions

- Work exclusively within the current AscendFi project directory.
- Do not read, modify or delete files outside this directory.
- Do not access SSH keys, browser data, personal files, shell configurations or unrelated credentials.
- Never execute sudo commands.
- Do not install global packages or modify system configurations.
- Request explicit permission before destructive operations or external service configuration.
- Never expose API keys, passwords, tokens or environment variables.
- Never commit .env files.
- Do not push to GitHub without permission.

## 3. Technology Stack

- Frontend: React.js with Vite
- Backend: Node.js and Express.js
- Database: MongoDB with Mongoose
- Architecture: MVC and modular routing
- Authentication: JWT, bcrypt and GitHub OAuth
- Real-time communication: EventEmitter and Socket.IO
- Email: Nodemailer
- Charts: Recharts
- Version control: Git and GitHub

## 4. Mandatory Features

- User registration, login and logout
- User and admin roles
- Protected routes
- Income and expense transaction CRUD
- Transaction categorization
- Monthly budget management
- Financial dashboard
- Expense analytics and charts
- Transaction history, filtering and reports
- Responsive user interface
- Frontend and backend validation
- Proper error handling

## 5. Additional Features

- Real-time budget threshold alerts
- CSV transaction export
- Email notifications for exceeded budgets
- GitHub OAuth login

## 6. UI Design

- Modern, professional fintech appearance
- Dark theme with emerald green accents
- Clean sidebar navigation
- Responsive dashboard with financial summary cards
- Interactive financial charts
- Currency: INR (₹)
- Avoid unnecessary animations and visual clutter.

## 7. Development Phases

Phase 1: Project structure, backend foundation, database schemas and API architecture.

Phase 2: Authentication, authorization and GitHub OAuth.

Phase 3: Transaction management, budgets, analytics and frontend integration.

Phase 4: EventEmitter, Socket.IO, email notifications and CSV export.

Phase 5: Testing, deployment and documentation.

## 8. Submission Deliverables

- Complete working full-stack application
- GitHub repository with meaningful commit history
- Live deployed application
- README with overview, features, technology stack and setup instructions
- API endpoint documentation
- Database schema documentation
- Sample data
- Application screenshots
- API testing evidence

## 9. Development Rules

- Follow the requirements of both capstone documents.
- Prioritize working functionality over unnecessary complexity.
- Keep code modular, readable and maintainable.
- Validate all user input.
- Ensure users cannot access other users' financial records.
- Store monetary values safely using integer minor units.
- Use environment variables for credentials.
- Do not fabricate test results or claim untested features are working.
- Do not implement future phases without approval.
- Test each phase before proceeding.

## 10. Token Efficiency

- Avoid repeatedly scanning the entire repository.
- Read only files relevant to the current task.
- Exclude node_modules, build outputs and unrelated files from inspection.
- Avoid unnecessary dependencies.
- Keep explanations and status reports concise.
- At the end of each phase, report completed tasks, modified files, test results, remaining issues and suggested Git commit message.