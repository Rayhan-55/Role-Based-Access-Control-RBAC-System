import React, { useEffect, useState } from 'react';
import { api, setToken, getToken } from './api.js';

// Human-readable labels + a short note shown on the role badge.
const ROLE_LABELS = {
  super_admin: 'Super Admin',
  moderator: 'Moderator',
  regular_user: 'Regular User',
  guest: 'Guest',
};

// Accounts created by the seed script - shown as one-tap login buttons so the
// demo is fast. (These are the same credentials printed by `npm run seed`.)
const DEMO_ACCOUNTS = [
  { username: 'admin', password: 'admin123', role: 'super_admin' },
  { username: 'mod', password: 'mod123', role: 'moderator' },
  { username: 'alice', password: 'alice123', role: 'regular_user' },
  { username: 'bob', password: 'bob123', role: 'regular_user' },
  { username: 'carol', password: 'carol123', role: 'regular_user' },
  { username: 'guest', password: 'guest123', role: 'guest' },
];

function RoleBadge({ role }) {
  return <span className={`badge badge-${role}`}>{ROLE_LABELS[role] || role}</span>;
}

function Banner({ message, onClose }) {
  if (!message) return null;
  return (
    <div className={`banner banner-${message.type}`} onClick={onClose}>
      {message.text}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [canCreatePost, setCanCreatePost] = useState(false);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);

  const notify = (text, type = 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  async function refresh() {
    const data = await api.listPosts();
    setPosts(data.posts);
    setCanCreatePost(data.canCreatePost);
  }

  // On load: figure out who we are (if a token is stored) and load posts.
  useEffect(() => {
    (async () => {
      try {
        if (getToken()) {
          const me = await api.me();
          setUser(me.user);
        }
        await refresh();
      } catch (_e) {
        setToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function doLogin(username, password) {
    try {
      const { token, user } = await api.login(username, password);
      setToken(token);
      setUser(user);
      await refresh();
      notify(`Logged in as ${username}`, 'success');
    } catch (e) {
      notify(e.message);
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    refresh();
  }

  if (loading) return <div className="loading">Loading…</div>;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">RBAC</span>
          <span className="brand-sub">role-based access demo</span>
        </div>
        <div className="whoami">
          {user ? (
            <>
              <span className="whoami-name">{user.username}</span>
              <RoleBadge role={user.role} />
              <button className="btn btn-ghost" onClick={logout}>Log out</button>
            </>
          ) : (
            <RoleBadge role="guest" />
          )}
        </div>
      </header>

      <Banner message={message} onClose={() => setMessage(null)} />

      {!user && <LoginPanel onLogin={doLogin} />}

      <main className="layout">
        <section className="feed">
          {canCreatePost && <CreatePost onCreated={refresh} notify={notify} />}
          {!user && (
            <p className="hint">You are browsing as a guest — read-only. Log in to post and comment.</p>
          )}
          {posts.length === 0 && <p className="hint">No posts yet.</p>}
          {posts.map((post) => (
            <PostCard key={post.id} post={post} user={user} onChange={refresh} notify={notify} />
          ))}
        </section>

        {user && user.role === 'super_admin' && <UsersPanel notify={notify} />}
      </main>
    </div>
  );
}

function LoginPanel({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Clicking a demo account only FILLS the form. You still have to press
  // "Log in" - access always goes through real credential authentication.
  function fill(account) {
    setUsername(account.username);
    setPassword(account.password);
  }

  function submit() {
    if (!username || !password) return;
    onLogin(username, password);
  }

  return (
    <section className="login">
      <div className="login-form">
        <h2>Log in</h2>
        <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
        <input
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <button className="btn btn-primary" onClick={submit}>Log in</button>
      </div>
      <div className="quick-login">
        <h3>Demo accounts</h3>
        <p className="hint">
          These are the seeded test accounts. Click one to fill the form, then press{' '}
          <strong>Log in</strong> — nothing happens until you actually authenticate.
        </p>
        <div className="quick-grid">
          {DEMO_ACCOUNTS.map((a) => (
            <button key={a.username} className="quick-btn" onClick={() => fill(a)}>
              <span className="quick-name">{a.username}</span>
              <RoleBadge role={a.role} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function CreatePost({ onCreated, notify }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  async function submit() {
    if (!title || !body) return notify('Add a title and body first.');
    try {
      await api.createPost(title, body);
      setTitle('');
      setBody('');
      await onCreated();
      notify('Post published.', 'success');
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div className="card create-post">
      <h3>New post</h3>
      <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea placeholder="What's on your mind?" value={body} onChange={(e) => setBody(e.target.value)} />
      <button className="btn btn-primary" onClick={submit}>Publish</button>
    </div>
  );
}

function PostCard({ post, user, onChange, notify }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(post.title);
  const [body, setBody] = useState(post.body);
  const [comment, setComment] = useState('');

  const canComment = !!user && user.role !== 'guest';

  async function saveEdit() {
    try {
      await api.updatePost(post.id, title, body);
      setEditing(false);
      await onChange();
      notify('Post updated.', 'success');
    } catch (e) {
      notify(e.message);
    }
  }

  async function remove() {
    if (!confirm('Delete this post?')) return;
    try {
      await api.deletePost(post.id);
      await onChange();
      notify('Post deleted.', 'success');
    } catch (e) {
      notify(e.message);
    }
  }

  async function addComment() {
    if (!comment) return;
    try {
      await api.addComment(post.id, comment);
      setComment('');
      await onChange();
    } catch (e) {
      notify(e.message);
    }
  }

  async function removeComment(id) {
    try {
      await api.deleteComment(id);
      await onChange();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <article className="card post">
      <div className="post-head">
        <div>
          <span className="author">{post.author_name}</span>
          <RoleBadge role={post.author_role} />
        </div>
        <div className="actions">
          {post.canEdit && !editing && (
            <button className="btn btn-small" onClick={() => setEditing(true)}>Edit</button>
          )}
          {post.canDelete && (
            <button className="btn btn-small btn-danger" onClick={remove}>Delete</button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="edit-form">
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="actions">
            <button className="btn btn-primary btn-small" onClick={saveEdit}>Save</button>
            <button className="btn btn-ghost btn-small" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="post-title">{post.title}</h3>
          <p className="post-body">{post.body}</p>
        </>
      )}

      <div className="comments">
        <div className="comments-label">Comments ({post.comments.length})</div>
        {post.comments.map((c) => (
          <div key={c.id} className="comment">
            <div className="comment-meta">
              <span className="author">{c.author_name}</span>
              <RoleBadge role={c.author_role} />
            </div>
            <span className="comment-body">{c.body}</span>
            {c.canDelete && (
              <button className="btn btn-tiny btn-danger" onClick={() => removeComment(c.id)}>
                Delete
              </button>
            )}
          </div>
        ))}

        {canComment && (
          <div className="add-comment">
            <input
              placeholder="Write a comment…"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addComment()}
            />
            <button className="btn btn-small" onClick={addComment}>Comment</button>
          </div>
        )}
      </div>
    </article>
  );
}

function UsersPanel({ notify }) {
  const [users, setUsers] = useState([]);

  async function load() {
    try {
      const data = await api.listUsers();
      setUsers(data.users);
    } catch (e) {
      notify(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(id) {
    if (!confirm('Delete this user?')) return;
    try {
      await api.deleteUser(id);
      await load();
      notify('User deleted.', 'success');
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <aside className="card users-panel">
      <h3>Users</h3>
      <p className="hint">Only a super admin can see and manage this panel.</p>
      {users.map((u) => (
        <div key={u.id} className="user-row">
          <span className="author">{u.username}</span>
          <RoleBadge role={u.role} />
          <button className="btn btn-tiny btn-danger" onClick={() => remove(u.id)}>Delete</button>
        </div>
      ))}
    </aside>
  );
}
