import { FormEvent, useEffect, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");

type User = { id: number; email: string; full_name: string; role: string };
type Student = {
  id: number; student_number: string; full_name: string; email: string;
  department: string; semester: number; phone: string | null;
};
type Course = { id: number; course_code: string; title: string; credits: number; department: string };
type Enrollment = { id: number; student_id: number; course_id: number; term: string; status: string };
type Attendance = { id: number; enrollment_id: number; session_date: string; status: string };
type Result = {
  id: number; enrollment_id: number; assessment_name: string;
  score: number; max_score: number; percentage: number;
};
type Tab = "students" | "courses" | "enrollments" | "attendance" | "results";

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
  const [activeTab, setActiveTab] = useState<Tab>("students");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [studentForm, setStudentForm] = useState({
    student_number: "", full_name: "", email: "",
    department: "Computer Science and Engineering", semester: "1", phone: ""
  });
  const [courseForm, setCourseForm] = useState({
    course_code: "", title: "", credits: "3", department: "Computer Science and Engineering"
  });
  const [enrollmentForm, setEnrollmentForm] = useState({ student_id: "", course_id: "", term: "Fall 2026" });
  const [attendanceForm, setAttendanceForm] = useState({
    enrollment_id: "", session_date: new Date().toISOString().slice(0, 10), status: "present"
  });
  const [resultForm, setResultForm] = useState({
    enrollment_id: "", assessment_name: "", score: "", max_score: "100"
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isStaff = user?.role === "admin" || user?.role === "instructor";
  const isAdmin = user?.role === "admin";

  async function refreshWorkspace(accessToken: string, role: string) {
    const [courseRows, enrollmentRows, attendanceRows, resultRows] = await Promise.all([
      request<Course[]>("/api/courses", {}, accessToken),
      request<Enrollment[]>("/api/enrollments", {}, accessToken),
      request<Attendance[]>("/api/attendance", {}, accessToken),
      request<Result[]>("/api/results", {}, accessToken)
    ]);
    const studentRows = role === "admin" || role === "instructor"
      ? await request<Student[]>("/api/students", {}, accessToken)
      : [];
    setCourses(courseRows);
    setEnrollments(enrollmentRows);
    setAttendance(attendanceRows);
    setResults(resultRows);
    setStudents(studentRows);
  }

  useEffect(() => {
    if (!token || !user) return;
    let active = true;
    refreshWorkspace(token, user.role).catch((err: Error) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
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
      setActiveTab(profile.role === "student" ? "courses" : "students");
      setNotice(mode === "register" ? "Account created. You are signed in." : "Welcome back.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function runMutation(path: string, method: string, payload: unknown, successMessage: string) {
    if (!token || !user) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(path, { method, body: JSON.stringify(payload) }, token);
      await refreshWorkspace(token, user.role);
      setNotice(successMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The operation could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runMutation("/api/students", "POST", {
      ...studentForm,
      semester: Number(studentForm.semester),
      phone: studentForm.phone.trim() || null
    }, "Student record created.");
    setStudentForm({
      student_number: "", full_name: "", email: "",
      department: "Computer Science and Engineering", semester: "1", phone: ""
    });
  }

  async function handleAddCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runMutation("/api/courses", "POST", {
      ...courseForm, course_code: courseForm.course_code.toUpperCase(), credits: Number(courseForm.credits)
    }, "Course created.");
    setCourseForm({ course_code: "", title: "", credits: "3", department: "Computer Science and Engineering" });
  }

  async function handleEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runMutation("/api/enrollments", "POST", {
      student_id: Number(enrollmentForm.student_id),
      course_id: Number(enrollmentForm.course_id),
      term: enrollmentForm.term
    }, "Student enrolled in course.");
  }

  async function handleAttendance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runMutation("/api/attendance", "POST", {
      enrollment_id: Number(attendanceForm.enrollment_id),
      session_date: attendanceForm.session_date,
      status: attendanceForm.status
    }, "Attendance recorded.");
  }

  async function handleResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runMutation("/api/results", "POST", {
      enrollment_id: Number(resultForm.enrollment_id),
      assessment_name: resultForm.assessment_name,
      score: Number(resultForm.score),
      max_score: Number(resultForm.max_score)
    }, "Assessment result saved.");
  }

  async function updateEnrollmentStatus(id: number, status: string) {
    await runMutation("/api/enrollments/" + id, "PATCH", { status }, "Enrollment status updated.");
  }

  async function handleDeleteStudent(studentId: number) {
    if (!token || !window.confirm("Delete this student record and its academic records?")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request<void>("/api/students/" + studentId, { method: "DELETE" }, token);
      if (user) await refreshWorkspace(token, user.role);
      setNotice("Student record deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete student.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    setToken(null);
    setUser(null);
    setStudents([]);
    setCourses([]);
    setEnrollments([]);
    setAttendance([]);
    setResults([]);
    setNotice("You have signed out.");
    setError("");
  }

  const courseFor = (id: number) => courses.find((course) => course.id === id);
  const studentFor = (id: number) => students.find((student) => student.id === id);
  const enrollmentFor = (id: number) => enrollments.find((enrollment) => enrollment.id === id);
  const tabs: { id: Tab; label: string }[] = isStaff
    ? [
        { id: "students", label: "Students" },
        { id: "courses", label: "Courses" },
        { id: "enrollments", label: "Enrollments" },
        { id: "attendance", label: "Attendance" },
        { id: "results", label: "Results" }
      ]
    : [
        { id: "courses", label: "Courses" },
        { id: "enrollments", label: "My enrollments" },
        { id: "attendance", label: "My attendance" },
        { id: "results", label: "My results" }
      ];

  if (!token || !user) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <div className="brand-mark">SMS</div>
          <p className="eyebrow">DAFFODIL INTERNATIONAL UNIVERSITY · CSE</p>
          <h1>Student Management System</h1>
          <p className="muted">A full-stack academic records workspace with role-based access.</p>
          <div className="tabs">
            <button type="button" className={mode === "login" ? "tab active" : "tab"} onClick={() => setMode("login")}>Sign in</button>
            <button type="button" className={mode === "register" ? "tab active" : "tab"} onClick={() => setMode("register")}>Create student account</button>
          </div>
          <form onSubmit={handleAuth} className="form-stack">
            {mode === "register" && (
              <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required /></label>
            )}
            <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={10} autoComplete={mode === "login" ? "current-password" : "new-password"} required /></label>
            <button className="primary-button" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
          </form>
          {mode === "register" && <p className="hint">New accounts receive the student role. Staff accounts are provisioned by an administrator.</p>}
          {error && <p className="alert error">{error}</p>}
          {notice && <p className="alert success">{notice}</p>}
          <p className="footnote">Demo security: access tokens are held in memory and cleared when the page is refreshed or closed.</p>
        </section>
      </main>
    );
  }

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
        <p className="eyebrow">DAFFODIL INTERNATIONAL UNIVERSITY · CSE</p>
        <h1>Welcome, {user.full_name.split(" ")[0]}.</h1>
        <p className="muted">{isStaff ? "Manage students, courses, enrollment, attendance, and assessments." : "Review your courses and academic progress."}</p>
      </section>

      {error && <p className="alert error">{error}</p>}
      {notice && <p className="alert success">{notice}</p>}

      <nav className="workspace-tabs" aria-label="Academic modules">
        {tabs.map((tab) => (
          <button key={tab.id} className={activeTab === tab.id ? "workspace-tab active" : "workspace-tab"} onClick={() => setActiveTab(tab.id)}>
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "students" && isStaff && (
        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading"><div><p className="eyebrow">DIRECTORY</p><h2>Student records</h2></div><span className="count-pill">{students.length} records</span></div>
            {students.length === 0 ? <p className="empty-state">No student records yet. Add the first record using the form.</p> : (
              <div className="table-wrap"><table>
                <thead><tr><th>Student</th><th>Department</th><th>Semester</th><th>Contact</th>{isAdmin && <th>Action</th>}</tr></thead>
                <tbody>{students.map((student) => (
                  <tr key={student.id}>
                    <td><strong>{student.full_name}</strong><span className="table-sub">{student.student_number} · {student.email}</span></td>
                    <td>{student.department}</td><td>{student.semester}</td><td>{student.phone || "—"}</td>
                    {isAdmin && <td><button className="danger-link" disabled={busy} onClick={() => handleDeleteStudent(student.id)}>Delete</button></td>}
                  </tr>
                ))}</tbody>
              </table></div>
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
      )}

      {activeTab === "courses" && (
        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading"><div><p className="eyebrow">CATALOG</p><h2>Course catalog</h2></div><span className="count-pill">{courses.length} courses</span></div>
            {courses.length === 0 ? <p className="empty-state">No courses have been published yet.</p> : (
              <div className="table-wrap"><table>
                <thead><tr><th>Course</th><th>Credits</th><th>Department</th></tr></thead>
                <tbody>{courses.map((course) => <tr key={course.id}><td><strong>{course.course_code} · {course.title}</strong></td><td>{course.credits}</td><td>{course.department}</td></tr>)}</tbody>
              </table></div>
            )}
          </article>
          {isAdmin && (
            <article className="panel form-panel">
              <p className="eyebrow">CATALOG</p><h2>Create a course</h2>
              <form onSubmit={handleAddCourse} className="form-stack">
                <label>Course code<input value={courseForm.course_code} onChange={(e) => setCourseForm({ ...courseForm, course_code: e.target.value })} required /></label>
                <label>Course title<input value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} required /></label>
                <label>Credits<input type="number" min="1" max="6" value={courseForm.credits} onChange={(e) => setCourseForm({ ...courseForm, credits: e.target.value })} required /></label>
                <label>Department<input value={courseForm.department} onChange={(e) => setCourseForm({ ...courseForm, department: e.target.value })} required /></label>
                <button className="primary-button" disabled={busy}>Create course</button>
              </form>
            </article>
          )}
        </section>
      )}

      {activeTab === "enrollments" && (
        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading"><div><p className="eyebrow">REGISTRATION</p><h2>{isStaff ? "Course enrollments" : "My enrollments"}</h2></div><span className="count-pill">{enrollments.length} records</span></div>
            {enrollments.length === 0 ? <p className="empty-state">No enrollment records found.</p> : (
              <div className="table-wrap"><table>
                <thead><tr>{isStaff && <th>Student ID</th>}<th>Course</th><th>Term</th><th>Status</th>{isStaff && <th>Update status</th>}</tr></thead>
                <tbody>{enrollments.map((enrollment) => (
                  <tr key={enrollment.id}>
                    {isStaff && <td>{studentFor(enrollment.student_id)?.student_number || enrollment.student_id}</td>}
                    <td><strong>{courseFor(enrollment.course_id)?.course_code || "Course"} · {courseFor(enrollment.course_id)?.title || "Unknown course"}</strong></td>
                    <td>{enrollment.term}</td><td><span className="status-pill">{enrollment.status}</span></td>
                    {isStaff && <td><select value={enrollment.status} disabled={busy} onChange={(e) => updateEnrollmentStatus(enrollment.id, e.target.value)}><option value="enrolled">Enrolled</option><option value="completed">Completed</option><option value="dropped">Dropped</option></select></td>}
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </article>
          {isStaff && (
            <article className="panel form-panel">
              <p className="eyebrow">REGISTRATION</p><h2>Enroll a student</h2>
              <form onSubmit={handleEnrollment} className="form-stack">
                <label>Student<select value={enrollmentForm.student_id} onChange={(e) => setEnrollmentForm({ ...enrollmentForm, student_id: e.target.value })} required><option value="">Choose a student</option>{students.map((s) => <option key={s.id} value={s.id}>{s.student_number} · {s.full_name}</option>)}</select></label>
                <label>Course<select value={enrollmentForm.course_id} onChange={(e) => setEnrollmentForm({ ...enrollmentForm, course_id: e.target.value })} required><option value="">Choose a course</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.course_code} · {c.title}</option>)}</select></label>
                <label>Term<input value={enrollmentForm.term} onChange={(e) => setEnrollmentForm({ ...enrollmentForm, term: e.target.value })} placeholder="Fall 2026" required /></label>
                <button className="primary-button" disabled={busy || !students.length || !courses.length}>Create enrollment</button>
              </form>
            </article>
          )}
        </section>
      )}

      {activeTab === "attendance" && (
        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading"><div><p className="eyebrow">CLASS RECORDS</p><h2>{isStaff ? "Attendance register" : "My attendance"}</h2></div><span className="count-pill">{attendance.length} entries</span></div>
            {attendance.length === 0 ? <p className="empty-state">No attendance entries found.</p> : (
              <div className="table-wrap"><table>
                <thead><tr><th>Date</th><th>Course</th><th>Status</th></tr></thead>
                <tbody>{attendance.map((record) => {
                  const enrollment = enrollmentFor(record.enrollment_id);
                  const course = enrollment ? courseFor(enrollment.course_id) : undefined;
                  return <tr key={record.id}><td>{record.session_date}</td><td>{course?.course_code || "Course"} · {course?.title || "Academic record"}</td><td><span className="status-pill">{record.status}</span></td></tr>;
                })}</tbody>
              </table></div>
            )}
          </article>
          {isStaff && (
            <article className="panel form-panel">
              <p className="eyebrow">CLASS RECORDS</p><h2>Record attendance</h2>
              <form onSubmit={handleAttendance} className="form-stack">
                <label>Enrollment<select value={attendanceForm.enrollment_id} onChange={(e) => setAttendanceForm({ ...attendanceForm, enrollment_id: e.target.value })} required><option value="">Choose an enrollment</option>{enrollments.map((en) => <option key={en.id} value={en.id}>#{en.id} · {studentFor(en.student_id)?.full_name || "Student"} · {courseFor(en.course_id)?.course_code || "Course"}</option>)}</select></label>
                <label>Session date<input type="date" value={attendanceForm.session_date} onChange={(e) => setAttendanceForm({ ...attendanceForm, session_date: e.target.value })} required /></label>
                <label>Attendance status<select value={attendanceForm.status} onChange={(e) => setAttendanceForm({ ...attendanceForm, status: e.target.value })}><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="excused">Excused</option></select></label>
                <button className="primary-button" disabled={busy || !enrollments.length}>Save attendance</button>
              </form>
            </article>
          )}
        </section>
      )}

      {activeTab === "results" && (
        <section className="content-grid">
          <article className="panel">
            <div className="panel-heading"><div><p className="eyebrow">ASSESSMENTS</p><h2>{isStaff ? "Assessment results" : "My results"}</h2></div><span className="count-pill">{results.length} scores</span></div>
            {results.length === 0 ? <p className="empty-state">No assessment results have been recorded.</p> : (
              <div className="table-wrap"><table>
                <thead><tr><th>Assessment</th><th>Course</th><th>Score</th><th>Percentage</th></tr></thead>
                <tbody>{results.map((record) => {
                  const enrollment = enrollmentFor(record.enrollment_id);
                  const course = enrollment ? courseFor(enrollment.course_id) : undefined;
                  return <tr key={record.id}><td><strong>{record.assessment_name}</strong></td><td>{course?.course_code || "Course"}</td><td>{record.score} / {record.max_score}</td><td><strong>{record.percentage.toFixed(2)}%</strong></td></tr>;
                })}</tbody>
              </table></div>
            )}
          </article>
          {isStaff && (
            <article className="panel form-panel">
              <p className="eyebrow">ASSESSMENTS</p><h2>Publish a result</h2>
              <form onSubmit={handleResult} className="form-stack">
                <label>Enrollment<select value={resultForm.enrollment_id} onChange={(e) => setResultForm({ ...resultForm, enrollment_id: e.target.value })} required><option value="">Choose an enrollment</option>{enrollments.map((en) => <option key={en.id} value={en.id}>#{en.id} · {studentFor(en.student_id)?.full_name || "Student"} · {courseFor(en.course_id)?.course_code || "Course"}</option>)}</select></label>
                <label>Assessment name<input value={resultForm.assessment_name} onChange={(e) => setResultForm({ ...resultForm, assessment_name: e.target.value })} placeholder="Midterm exam" required minLength={2} /></label>
                <div className="form-row">
                  <label>Score<input type="number" min="0" step="0.01" value={resultForm.score} onChange={(e) => setResultForm({ ...resultForm, score: e.target.value })} required /></label>
                  <label>Maximum score<input type="number" min="0.01" step="0.01" value={resultForm.max_score} onChange={(e) => setResultForm({ ...resultForm, max_score: e.target.value })} required /></label>
                </div>
                <button className="primary-button" disabled={busy || !enrollments.length}>Save assessment result</button>
              </form>
            </article>
          )}
        </section>
      )}

      <footer className="app-footer">Student Management System · CSE portfolio project · API-backed academic records</footer>
    </main>
  );
}
