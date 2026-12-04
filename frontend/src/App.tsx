import { FormEvent, useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

type User = {
  id: number;
  email: string;
  full_name: string;
  role: string;
};

type Student = {
  id: number;
  student_number: string;
  full_name: string;
  email: string;
  department: string;
  semester: number;
  phone: string | null;
};

type StudentPayload = Omit<Student, "id">;

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);

  const response = await fetch(API_BASE + path, { ...options, headers });
  if (!response.ok) {
    let message = "Request failed (" + response.status + ")";
    try {
      const body = await response.json();
      message = body.detail || message;
    } catch {
      // Keep the status-based message when the response is not JSON.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [studentForm, setStudentForm] = useState({
    student_number: "",
    full_name: "",
    email: "",
    department: "Computer Science and Engineering",
    semester: "1",
    phone: ""
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!token || !user || !["admin", "instructor"].includes(user.role)) {
      setStudents([]);
      return;
    }
    request<Student[]>("/api/students", {}, token)
      .then(setStudents)
      .catch((err: Error) => setError(err.message));
  }, [token, user]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "register") {
        await request<User>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ full_name: name, email, password })
        });
      }
      const auth = await request<{ access_token: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      const profile = await request<User>("/api/auth/me", {}, auth.access_token);
      setToken(auth.access_token);
      setUser(profile);
      setPassword("");
      setNotice(mode === "register" ? "Account created. You are signed in." : "Welcome back.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload: StudentPayload = {
        ...studentForm,
        semester: Number(studentForm.semester),
        phone: studentForm.phone.trim() || null
      };
      const created = await request<Student>("/api/students", {
        method: "POST",
        body: JSON.stringify(payload)
      }, token);
      setStudents((current) => [...current, created].sort((a, b) => a.student_number.localeCompare(b.student_number)));
      setStudentForm({
        student_number: "",
        full_name: "",
        email: "",
        department: "Computer Science and Engineering",
        semester: "1",
        phone: ""
      });
      setNotice("Student record created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create student.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteStudent(studentId: number) {
    if (!token || !window.confirm("Delete this student record?")) return;
    setError("");
    setNotice("");
    try {
      await request<void>("/api/students/" + studentId, { method: "DELETE" }, token);
      setStudents((current) => current.filter((student) => student.id !== studentId));
      setNotice("Student record deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete student.");
    }
  }

  function signOut() {
    setToken(null);
    setUser(null);
    setStudents([]);
    setNotice("You have signed out.");
    setError("");
  }

  if (!token || !user) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <div className="brand-mark">SMS</div>
          <p className="eyebrow">DAFFODIL INTERNATIONAL UNIVERSITY · CSE</p>
          <h1>Student Management System</h1>
          <p className="muted">A portfolio project for managing student records with role-based access.</p>
          <div className="tabs">
            <button className={mode === "login" ? "tab active" : "tab"} onClick={() => setMode("login")}>Sign in</button>
            <button className={mode === "register" ? "tab active" : "tab"} onClick={() => setMode("register")}>Create student account</button>
          </div>
          <form onSubmit={handleAuth} className="form-stack">
            {mode === "register" && (
              <label>
                Full name
                <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required />
              </label>
            )}
            <label>
              Email address
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
            </label>
            <label>
              Password
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
            </label>
            <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
          </form>
          {mode === "register" && <p className="hint">New registrations receive the student role. Staff accounts are provisioned by an administrator.</p>}
          {error && <p className="alert error">{error}</p>}
          {notice && <p className="alert success">{notice}</p>}
          <p className="footnote">Demo note: access tokens are held in memory and are cleared when you close or refresh this page.</p>
        </section>
      </main>
    );
  }

  const isStaff = user.role === "admin" || user.role === "instructor";

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark small">SMS</div>
          <div><strong>Student Management</strong><span>Academic records workspace</span></div>
        </div>
        <div className="account">
          <div><strong>{user.full_name}</strong><span>{user.role}</span></div>
          <button className="ghost-button" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <section className="welcome">
        <p className="eyebrow">OVERVIEW</p>
        <h1>Good to see you, {user.full_name.split(" ")[0]}.</h1>
        <p className="muted">Manage academic records in one simple workspace.</p>
      </section>

      {error && <p className="alert error">{error}</p>}
      {notice && <p className="alert success">{notice}</p>}

      {isStaff ? (
        <>
          <section className="stats-grid">
            <article className="stat-card"><span>Total student records</span><strong>{students.length}</strong></article>
            <article className="stat-card"><span>Your access level</span><strong className="role-value">{user.role}</strong></article>
            <article className="stat-card"><span>API status</span><strong className="online">Connected</strong></article>
          </section>

          <section className="content-grid">
            <article className="panel">
              <div className="panel-heading"><div><p className="eyebrow">DIRECTORY</p><h2>Student records</h2></div><span className="count-pill">{students.length} records</span></div>
              {students.length === 0 ? <p className="empty-state">No student records yet. Add the first record using the form.</p> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Student</th><th>Department</th><th>Semester</th><th>Contact</th>{user.role === "admin" && <th>Action</th>}</tr></thead>
                    <tbody>
                      {students.map((student) => (
                        <tr key={student.id}>
                          <td><strong>{student.full_name}</strong><span className="table-sub">{student.student_number} · {student.email}</span></td>
                          <td>{student.department}</td>
                          <td>{student.semester}</td>
                          <td>{student.phone || "—"}</td>
                          {user.role === "admin" && <td><button className="danger-link" onClick={() => handleDeleteStudent(student.id)}>Delete</button></td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="panel form-panel">
              <p className="eyebrow">DIRECTORY</p><h2>Add a student</h2>
              <form onSubmit={handleAddStudent} className="form-stack">
                <label>Student number<input value={studentForm.student_number} onChange={(e) => setStudentForm({ ...studentForm, student_number: e.target.value })} required minLength={2} /></label>
                <label>Full name<input value={studentForm.full_name} onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })} required minLength={2} /></label>
                <label>Email<input type="email" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} required /></label>
                <label>Department<input value={studentForm.department} onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })} required /></label>
                <div className="form-row">
                  <label>Semester<input type="number" min="1" max="20" value={studentForm.semester} onChange={(e) => setStudentForm({ ...studentForm, semester: e.target.value })} required /></label>
                  <label>Phone<input value={studentForm.phone} onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })} /></label>
                </div>
                <button className="primary-button" disabled={busy}>{busy ? "Saving…" : "Add student record"}</button>
              </form>
            </article>
          </section>
        </>
      ) : (
        <section className="panel student-view">
          <p className="eyebrow">STUDENT ACCOUNT</p>
          <h2>Your account is active</h2>
          <p className="muted">You are signed in as a student. Student-directory access is reserved for instructors and administrators. Your personal academic dashboard will be added with the enrollment and results modules.</p>
        </section>
      )}
      <footer className="app-footer">Student Management System · CSE portfolio project · API-backed demo</footer>
    </main>
  );
}
