# Full-Stack Development

Coursework, experiments, assignments, certification, and the deployed **LOCUS — Campus Lost & Found Platform** built with Node.js, Express.js, GraphQL, MongoDB, and Mongoose.

## Live Project

**LOCUS — Campus Lost & Found Platform:**  
https://projectcse26.vercel.app/

> Deployed on Vercel from the [`Project/`](./Project) directory.

---

## Repository Structure

```text
Full-Stack-Development/
├── Project/         # Deployed full-stack app: LOCUS — Campus Lost & Found Platform
├── Exp-1/           # Node.js EventEmitter, DOM-like events & Event Loop
├── Exp-2/           # File System (fs) synchronous CRUD operations
├── Exp-3/           # Basic HTTP server using Node.js http module
├── Exp-4/           # GraphQL API with Express & GraphiQL
├── Exp-5/           # Student CRUD REST API using built-in http module
├── Exp-6/           # Express server serving HTML pages via fs.readFile()
├── Exp-7/           # MongoDB setup (studentDB.students) with native driver
├── Exp-8/           # MongoDB CRUD operations with native driver
├── Exp-9/           # Express + MongoDB Student REST API
├── Exp-10/          # Git & GitHub workflow folder
├── Assignment-1/    # Product Management REST API (Express)
├── Assignment-2/    # Library Management System (HTML/CSS/JS + Express)
├── Assignment-3/    # Static File & Custom Header HTTP Server
├── Assignment-4/    # Railway Ticket Booking GraphQL API
├── Assignment-5/    # Modular Student Records REST API (Mongoose + MongoDB)
└── Certification/   # MongoDB certification PDF
```

---

## Main Project: `Project/` (LOCUS)

**LOCUS** is a full-stack campus lost-and-found web application featuring authentication, item reporting/browsing, claim workflows, GraphQL support, and event-driven activity logging (configured for both local Node.js and Vercel serverless deployment).

- **Live URL:** https://projectcse26.vercel.app/
- **Tech Stack:** Node.js, Express.js, MongoDB, Mongoose, GraphQL (`express-graphql`), JWT (`jsonwebtoken`), `bcryptjs`, Tailwind CSS
- **Run Locally:**
  ```bash
  cd Project
  npm install
  # Configure environment variables in Project/.env (MONGO_URI, JWT_SECRET, PORT)
  npm start
  ```

---

## Experiments (`Exp-1` – `Exp-10`)

| Folder | Topic | Run |
| --- | --- | --- |
| `Exp-1` | Custom EventEmitter, DOM-like event handling simulation & Event Loop | `node index.js` |
| `Exp-2` | File CRUD operations using built-in `fs` module | `node index.js` |
| `Exp-3` | Basic HTTP server returning `Hello World`, status `200`, and headers | `node index.js` |
| `Exp-4` | GraphQL API with Express and GraphiQL (`/graphql`) | `npm install && node index.js` |
| `Exp-5` | Student CRUD REST API using built-in `http` module | `node index.js` |
| `Exp-6` | Express server serving `home.html`, `about.html`, and `contact.html` via `fs.readFile()` | `npm install && node index.js` |
| `Exp-7` | MongoDB database (`studentDB`) and collection (`students`) setup | `npm install && node index.js` |
| `Exp-8` | MongoDB CRUD operations (`insertMany`, `$gt`, `$set`, `deleteOne`) | `npm install && node index.js` |
| `Exp-9` | Student REST API with Express.js and native MongoDB driver | `npm install && node index.js` |
| `Exp-10` | Git & GitHub submission workflow | — |

---

## Assignments (`Assignment-1` – `Assignment-5`)

| Folder | Title | Run |
| --- | --- | --- |
| `Assignment-1` | Product Management REST API (Express, in-memory) | `npm install && node server.js` |
| `Assignment-2` | Library Management System (Dashboard UI + Express API) | `npm install && node server.js` |
| `Assignment-3` | Static File & Custom Header Server (`http.createServer`) | `node index.js` |
| `Assignment-4` | Railway Ticket Booking GraphQL API (enums, nested queries, seat validation) | `npm install && node index.js` |
| `Assignment-5` | Student Records REST API with MongoDB & Mongoose (modular MVC) | `npm install && npm start` |

---

## Certification

- `Certification/Mongo DB by unstop.pdf`

---

## Notes

- `node_modules/` and `.env` files are excluded via `.gitignore`.
- For MongoDB-backed modules (`Exp-7`, `Exp-8`, `Exp-9`, `Assignment-5`, `Project`), provide a local MongoDB instance or a MongoDB Atlas connection string via `MONGO_URI`.
