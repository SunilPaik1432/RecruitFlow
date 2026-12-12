# RecruitFlow

### Intelligent Recruitment and Applicant Tracking System

![MERN](https://img.shields.io/badge/Stack-MERN-blue)
![Tests](https://img.shields.io/badge/Tests-28%2F28%20Passed-brightgreen)
![Build](https://img.shields.io/badge/Build-Passing-brightgreen)

**Developer:** Sunil Paik

**Assessment:** Frigga Cloud - Software Developer Intern

## Project Overview

RecruitFlow is a full-stack recruitment management platform designed
to simplify candidate management, job tracking, recruitment workflows
and explainable candidate-to-job skill matching.

The application is inspired by practical IT recruitment workflows.

## Key Features

- Secure recruiter registration and authentication
- Candidate creation, viewing, editing and deletion
- Job management with required skills
- Search, filtering and pagination
- Recruitment application tracking
- Duplicate application prevention
- Validated recruitment stage transitions
- Explainable skill matching
- Matched and missing skill identification
- Recruitment activity history
- Real-data dashboard
- Responsive user interface
- Automated demo data seeding
- User-specific data isolation

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite, React Router |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| API | REST API, Axios |
| Authentication | JWT, HttpOnly Cookies, bcryptjs |
| Security | Helmet, CORS, CSRF, Rate Limiting |
| Backend Testing | Node.js Test Runner, Supertest |
| Frontend Testing | Vitest, React Testing Library |
| Development | VS Code, Code0, Git, GitHub |

## Application Architecture

React Frontend -> Express REST API -> Services and Models -> MongoDB

The application uses a modular monolithic architecture with
separate client and server directories.

[Architecture Documentation](docs/Architecture.md)

## Installation and Setup

Prerequisites:

- Node.js and npm
- MongoDB Community Server
- Git

Development environment:

- Node.js 26.15.0
- npm 11.21.3
- MongoDB 9.0.9

From the repository root, install dependencies:

    npm ci --prefix server
    npm ci --prefix client

Copy the server/.env.example file to server/.env.

Configure the following environment variables:

    NODE_ENV=development
    PORT=4000
    MONGODB_URI=mongodb://127.0.0.1:27017/recruitflow
    TEST_MONGODB_URI=mongodb://127.0.0.1:27017/recruitflow_test
    CLIENT_ORIGIN=http://localhost:5173

Generate two separate random secrets for JWT_SECRET and CSRF_SECRET.
Run this command twice to generate independent values:

    node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

Never commit the .env file or secret values.

## Run the Application

Start MongoDB and open two terminals.

Backend:

    npm --prefix server run dev

Frontend:

    npm --prefix client run dev

Frontend: http://localhost:5173

Backend: http://localhost:4000/api/v1

Health Check: http://localhost:4000/api/v1/health

## Demo Data

Register a local account using recruiter@example.com and a strong
password of your choice.

Run the following command from the project root:

    node server/scripts/seedJobsAndApplications.js

Enter the local demo account password and confirm the development
database when prompted.

The demo includes three fictional candidates, three jobs and six
applications covering all six recruitment stages.

## Explainable Skill Matching

RecruitFlow calculates skill compatibility by comparing normalized
candidate skills against unique required job skills.

Match Score = Matched Required Skills / Total Required Skills x 100

The engine is deterministic and rule-based. It does not use an
external AI model.

| Candidate | Job | Match |
|---|---|---:|
| Aarav Sharma | Java Developer | 100% |
| Priya Patil | MERN Stack Developer | 75% |
| Rahul Verma | Data Analyst | 100% |
| Aarav Sharma | Data Analyst | 33% |
| Rahul Verma | Java Developer | 33% |
| Priya Patil | Java Developer | 0% |

All six demo matching scores were verified through API requests.

## Testing and Quality Assurance

Final local regression results - December 12, 2026.

| Verification | Result |
|---|---|
| Backend Tests | 18/18 Passed |
| Frontend Tests | 10/10 Passed |
| Total Automated Tests | 28/28 Passed |
| Failed Tests | 0 |
| Automated Test Pass Rate | 100% |
| Backend Test Duration | 5.94 seconds |
| Frontend Test Duration | 3.85 seconds |
| Production Build | Passed |
| ESLint | Passed |
| Dependency Audits | Zero vulnerabilities reported |

Use only a dedicated, disposable recruitflow_test database for
backend testing. The tests clear records from that database.

Run verification:

    npm --prefix server test
    npm --prefix client test
    npm --prefix client run build
    npm --prefix client run lint
    npm --prefix server audit
    npm --prefix client audit

[Test Reports](Test-Reports/)

## Application Screenshots

### Recruitment Dashboard

![Dashboard](Evidence-Screenshots/ACT-04-09-Recruitment-Dashboard.png)

### Candidate Management

![Candidates](Evidence-Screenshots/ACT-04-04-Candidate-Management.png)

### Job Management

![Jobs](Evidence-Screenshots/ACT-04-06-Job-Management.png)

### Recruitment Pipeline

![Pipeline](Evidence-Screenshots/ACT-04-07-Recruitment-Pipeline.png)

### Smart Skill Matching

![Matching](Evidence-Screenshots/ACT-04-08-Smart-Skill-Matching.png)

### Secure Authentication

![Login](Evidence-Screenshots/ACT-04-01-RecruitFlow-Login.png)

## Code0 Development Experience

Code0 was used in four documented development activities:

1. Architecture planning and documentation.
2. Backend implementation, testing and security review.
3. React frontend implementation and integration.
4. Authenticated demo candidate seeding.

Additional job and application seeding was completed with ChatGPT
assistance after the Code0 daily tool limit was reached.

[Code0 Development Report](Code0-Usage/Code0-Development-Experience.md)

## Known Limitations and Future Enhancements

- Interview scheduling.
- CSV export and reporting.
- Dark mode.
- Multi-user team roles.
- Immediate server-side JWT revocation.
- Duplicate registration responses may reveal email existence.
- Demo seeding is not designed for concurrent execution.
- Automated browser end-to-end testing was not performed.
- Production deployment has not been performed.
- Skill matching is deterministic rather than semantic AI analysis.

## Author

**Sunil Paik**

B.Tech - Computer Science and Engineering

Developed for the Frigga Cloud Software Developer Intern Assessment.

