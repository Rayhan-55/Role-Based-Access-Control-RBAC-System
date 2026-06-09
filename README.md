# Role-Based Access Control (RBAC) System

A small full-stack app demonstrating four user roles with strict, server-enforced permissions for posts and comments.

- **Backend:** Node.js + Express, JWT auth, bcrypt password hashing, a lightweight file-backed data store (zero native build, runs on any Node version).
- **Frontend:** React + Vite. Action buttons (edit / delete / comment) appear only when the logged-in user is actually allowed to perform them.

All access decisions are made on the **server**. The frontend only shows or hides buttons based on permission flags the server sends — it never grants access on its own.

---

## Roles & permissions

| Role | Posts | Comments | Users |
|------|-------|----------|-------|
| **Super Admin** | Create; update/delete **any** post | Delete **any** comment | Full access — can delete any user |
| **Moderator** | Create; delete **any** post (cannot edit others' posts) | Delete **any** comment | **Cannot** manage users |
| **Regular User** | Create; update/delete **only their own** posts | Comment; delete **own** comments **and** any comment on **their own** posts | None |
| **Guest** | Read only | Read only | None |

> A request with no login token is treated as a **guest** (read-only).

### The comment rule, exactly as specified

If **User A** creates a post and **User B** comments on it:

- **A** (post owner) can delete **B's** comment ✔
- **B** can delete **B's** own comment ✔
- **C** (any other regular user) **cannot** delete B's comment ✘

All of this logic lives in one readable file: [`backend/src/permissions.js`](backend/src/permissions.js).

---

## Running it locally

You need **Node.js 16+** and npm. Open two terminals.

### 1. Backend (terminal 1)

```bash
cd backend
npm install
npm run seed     # creates test users + sample posts/comments
npm start        # runs on http://localhost:4000
```

### 2. Frontend (terminal 2)

```bash
cd frontend
npm install
npm run dev      # runs on http://localhost:5173
```

Open **http://localhost:5173** in your browser.

---

## Test accounts

`npm run seed` creates one account per role. On the login screen you can click any of these to **fill the login form**, then press **Log in** — access always goes through real credential authentication (passwords are bcrypt-hashed and verified on the server, and every request is checked against a JWT). To remove the demo helper for a production-style build, delete the `quick-login` block in `frontend/src/App.jsx`.

| Username | Password | Role |
|----------|----------|------|
| `admin`  | `admin123`  | Super Admin |
| `mod`    | `mod123`    | Moderator |
| `alice`  | `alice123`  | Regular User (User A) |
| `bob`    | `bob123`    | Regular User (User B) |
| `carol`  | `carol123`  | Regular User (User C) |
| `guest`  | `guest123`  | Guest |

---

## How the permissions work

Every protected route asks the permission layer a yes/no question instead of checking roles inline. For example, deleting a comment:

```js
function canDeleteComment(user, comment, post) {
  if (roleOf(user) === 'super_admin') return true;   // full access
  if (roleOf(user) === 'moderator')  return true;    // any comment
  if (!user) return false;                            // guest
  if (comment.author_id === user.id) return true;     // own comment
  if (post.author_id === user.id)    return true;     // owner of the post
  return false;                                       // everyone else (User C)
}
```

The list endpoint attaches `canEdit` / `canDelete` flags to each post and comment using these same functions, so the UI and the server can never disagree.

---

## API reference

| Method | Endpoint | Who | Purpose |
|--------|----------|-----|---------|
| POST | `/api/auth/register` | anyone | Sign up (regular_user or guest only) |
| POST | `/api/auth/login` | anyone | Log in, returns a JWT |
| GET | `/api/posts` | anyone | List posts + comments (with permission flags) |
| POST | `/api/posts` | non-guest | Create a post |
| PUT | `/api/posts/:id` | owner / super admin | Update a post |
| DELETE | `/api/posts/:id` | owner / mod / super admin | Delete a post |
| POST | `/api/posts/:id/comments` | non-guest | Add a comment |
| DELETE | `/api/comments/:id` | author / post owner / mod / super admin | Delete a comment |
| GET | `/api/users` | super admin | List users |
| DELETE | `/api/users/:id` | super admin | Delete a user |

Disallowed actions return **401** (not logged in) or **403** (logged in but not permitted).

---

## Project structure

```
rbac-system/
├── backend/
│   └── src/
│       ├── index.js            # Express app + route wiring
│       ├── db.js               # data store (repository pattern)
│       ├── permissions.js      # ALL role rules live here
│       ├── seed.js             # test users + sample data
│       ├── middleware/auth.js  # JWT verify, attaches req.user
│       └── routes/             # auth, posts, comments, users
└── frontend/
    └── src/
        ├── App.jsx             # role-aware UI
        ├── api.js              # fetch wrapper + token handling
        └── styles.css
```

## A note on the data store

To keep setup to a single `npm install` with no database server and no native compilation, data is persisted to a JSON file via a small repository layer in `db.js`. Because all storage is isolated there, swapping in PostgreSQL, MySQL, or MongoDB later means rewriting only that one file — the routes and permission logic stay exactly the same.
