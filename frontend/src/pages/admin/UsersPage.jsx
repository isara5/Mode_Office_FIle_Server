import React, { useState, useEffect } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { UsersAPI, Departments } from "../../api";
import { Modal } from "../../components/Modal";

const DEFAULT_PERMISSIONS = {
  documents: "edit",
  tasks: "edit",
  govscribe: "edit",
};

const PERM_MODULES = [
  { key: "documents", label: "Documents" },
  { key: "tasks", label: "Projects" },
  { key: "govscribe", label: "GovScribe" },
];

export function UsersPage() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState({
    username: "", email: "", password: "",
    dept_id: "", role: "user", is_active: 1, permissions: { ...DEFAULT_PERMISSIONS },
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdUser, setPwdUser] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);

  const fetchAll = () => {
    UsersAPI.list().then((r) => setUsers(r.data));
    Departments.list().then((r) => setDepartments(r.data));
  };
  useEffect(fetchAll, []);

  const openCreate = () => {
    setEditUser(null);
    setForm({ username: "", email: "", password: "", dept_id: "", role: "user", is_active: 1, permissions: { ...DEFAULT_PERMISSIONS } });
    setError("");
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditUser(u);
    setForm({
      username: u.username,
      email: u.email,
      password: "",
      dept_id: u.dept_id || "",
      role: u.role,
      is_active: u.is_active,
      permissions: { ...DEFAULT_PERMISSIONS, ...(u.permissions || {}) },
    });
    setError("");
    setModalOpen(true);
  };

  const openPasswordModal = (u) => {
    setPwdUser(u);
    setNewPassword("");
    setPwdError("");
    setPwdModalOpen(true);
  };

  const handleSave = async () => {
    setError(""); setLoading(true);
    try {
      if (editUser) {
        const { password, ...payload } = form;
        await UsersAPI.update(editUser.id, payload);
      } else {
        await UsersAPI.create(form);
      }
      fetchAll();
      setModalOpen(false);
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to save");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    setPwdError("");
    if (!newPassword || newPassword.length < 6) {
      setPwdError("New password must be at least 6 characters");
      return;
    }

    setPwdLoading(true);
    try {
      await UsersAPI.changePassword(pwdUser.id, { new_password: newPassword });
      setPwdModalOpen(false);
    } catch (err) {
      setPwdError(err?.response?.data?.error || "Failed to update password");
    } finally {
      setPwdLoading(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!confirm(`Delete user account for ${u.username}?`)) return;
    try {
      await UsersAPI.delete(u.id);
      fetchAll();
    } catch (err) {
      alert(err?.response?.data?.error || "Failed to delete user");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button onClick={openCreate}
          className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-purple-500/20">
          <Plus className="w-4 h-4" /> Add User
        </button>
      </div>

      <div className="bg-[var(--bg-panel)] border border-[var(--border-main)] rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border-main)] bg-[var(--bg-soft)]">
              {["Username", "Email", "Department", "Role", "Status", ""].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-[var(--text-muted)] font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-[var(--border-main)] hover:bg-[var(--bg-soft)]">
                <td className="px-4 py-3 text-[var(--text-main)] font-medium">{u.username}</td>
                <td className="px-4 py-3 text-[var(--text-muted)]">{u.email}</td>
                <td className="px-4 py-3 text-[var(--text-muted)]">{u.dept_name || "-"}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium border ${u.role === "admin"
                    ? "bg-violet-600/10 text-violet-700 border-violet-600/30 dark:bg-violet-900/40 dark:text-violet-400 dark:border-violet-800/50"
                    : "bg-[var(--bg-soft)] text-[var(--text-main)] border-[var(--border-main)]"
                    }`}>{u.role}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={`w-2 h-2 rounded-full inline-block ${u.is_active ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"}`} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEdit(u)} className="text-[var(--text-soft)] hover:text-amber-400 p-1.5 rounded-lg hover:bg-amber-500/10" title="Edit user">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => openPasswordModal(u)} className="text-[var(--text-soft)] hover:text-cyan-400 p-1.5 rounded-lg hover:bg-cyan-500/10" title="Change password">
                      PW
                    </button>
                    <button onClick={() => handleDeleteUser(u)} className="text-[var(--text-soft)] hover:text-red-400 p-1.5 rounded-lg hover:bg-red-500/10" title="Delete user">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editUser ? "Edit User" : "Add User"}>
        <div className="space-y-4">
          {[
            { label: "Username", key: "username", type: "text" },
            { label: "Email", key: "email", type: "email" },
            ...(!editUser ? [{ label: "Password", key: "password", type: "password" }] : []),
          ].map(({ label, key, type }) => (
            <div key={key}>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5 uppercase tracking-wider">{label}</label>
              <input
                type={type}
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-4 py-2.5 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500"
              />
            </div>
          ))}
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5 uppercase tracking-wider">Department</label>
            <select value={form.dept_id} onChange={(e) => setForm({ ...form, dept_id: e.target.value })}
              className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-4 py-2.5 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500">
              <option value="">None</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.dept_name}</option>)}
            </select>
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5 uppercase tracking-wider">Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-4 py-2.5 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500">
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5 uppercase tracking-wider">Active</label>
              <select value={form.is_active} onChange={(e) => setForm({ ...form, is_active: parseInt(e.target.value) })}
                className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-4 py-2.5 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500">
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </select>
            </div>
          </div>
          {form.role === "admin" ? (
            <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs text-violet-700 dark:text-violet-300">
              Admin accounts have full access to all modules and can manage other users &amp; admins.
            </div>
          ) : (
            <div className="space-y-2 border-t border-[var(--border-main)] pt-3">
              <label className="block text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">
                Module Access Permissions
              </label>
              <div className="space-y-2">
                {PERM_MODULES.map(({ key, label }) => (
                  <div key={key} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--text-main)] font-medium">{label}</span>
                    <select
                      value={form.permissions?.[key] || DEFAULT_PERMISSIONS[key]}
                      onChange={(e) => setForm({ ...form, permissions: { ...form.permissions, [key]: e.target.value } })}
                      className="bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-2.5 py-1.5 text-[var(--text-main)] text-xs focus:outline-none focus:border-cyan-500"
                    >
                      <option value="none">No Access (Hidden)</option>
                      <option value="view">View Only</option>
                      <option value="edit">View &amp; Edit</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button onClick={handleSave} disabled={loading}
            className="mt-4 w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold py-3 rounded-lg transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50">
            {loading ? "Saving…" : "Save"}
          </button>
        </div>
      </Modal>

      <Modal open={pwdModalOpen} onClose={() => setPwdModalOpen(false)} title={`Set Password: ${pwdUser?.username || "User"}`}>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5 uppercase tracking-wider">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-lg px-4 py-2.5 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500"
            />
          </div>
          {pwdError && <p className="text-red-400 text-sm">{pwdError}</p>}
          <button onClick={handleChangePassword} disabled={pwdLoading}
            className="mt-4 w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold py-3 rounded-lg transition-all shadow-lg shadow-purple-500/20 disabled:opacity-50">
            {pwdLoading ? "Updating..." : "Update Password"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
