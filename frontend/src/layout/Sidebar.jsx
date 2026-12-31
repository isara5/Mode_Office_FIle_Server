import React, { createContext } from "react";
import {
  LayoutDashboard,
  FileText,
  ListChecks,
  CheckCheck,
  ScrollText,
  Users,
  Building2,
  KeyRound,
  LogOut,
  ShieldCheck,
  Sparkles,
  Database,
  History,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { Modal } from "../components/Modal";

export const NavCtx = createContext(null);

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "tasks", label: "Projects", icon: ListChecks },
  { id: "govscribe", label: "GovScribe", icon: Sparkles },
];

export const ADMIN_NAV = [
  { id: "users", label: "Users", icon: Users },
  { id: "departments", label: "Departments", icon: Building2 },
  { id: "persons", label: "Responsible Persons", icon: ShieldCheck },
  { id: "assets", label: "Assets", icon: Database },
  { id: "assetDivisionHistory", label: "Asset Division History", icon: History },
  { id: "logs", label: "Audit Logs", icon: ScrollText },
];

export function Sidebar({ open, onClose }) {
  const { user, logout, changePassword } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { page, setPage } = React.useContext(NavCtx);
  const [pwdOpen, setPwdOpen] = React.useState(false);
  const [currentPwd, setCurrentPwd] = React.useState("");
  const [newPwd, setNewPwd] = React.useState("");
  const [confirmPwd, setConfirmPwd] = React.useState("");
  const [pwdLoading, setPwdLoading] = React.useState(false);
  const [pwdError, setPwdError] = React.useState("");
  const [pwdSuccess, setPwdSuccess] = React.useState("");

  const resetPwdForm = () => {
    setCurrentPwd("");
    setNewPwd("");
    setConfirmPwd("");
    setPwdError("");
    setPwdSuccess("");
  };

  const handleChangePassword = async () => {
    setPwdError("");
    setPwdSuccess("");

    if (!currentPwd || !newPwd) {
      setPwdError("Current and new password are required");
      return;
    }
    if (newPwd.length < 6) {
      setPwdError("New password must be at least 6 characters");
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError("Passwords do not match");
      return;
    }

    setPwdLoading(true);
    try {
      await changePassword(currentPwd, newPwd);
      setPwdSuccess("Password changed successfully");
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } catch (err) {
      setPwdError(err?.response?.data?.error || "Failed to change password");
    } finally {
      setPwdLoading(false);
    }
  };

  const NavBtn = ({ item }) => (
    <button
      onClick={() => { setPage(item.id); onClose?.(); }}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-all duration-200 ${page === item.id
        ? "active-sidebar-tab text-[#6366f1] font-bold"
        : "text-slate-600 dark:text-[#9591af] hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl"
        }`}
    >
      <item.icon className={`w-4 h-4 flex-shrink-0 transition-colors ${page === item.id ? "text-[#6366f1]" : "text-slate-500 dark:text-[#9591af]"}`} />
      {t[item.id] || item.label}
    </button>
  );

  return (
    <aside
      className={`print:hidden fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#0c0919] border-r border-slate-200 dark:border-white/5 flex flex-col transition-transform duration-300 ${open ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
    >
      <div className="p-5 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center p-1.5 bg-white dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm">
            <img src="/emblem.svg" alt="Sri Lanka National Emblem" className="w-full h-full object-contain" />
          </div>
          <div>
            <p className="text-slate-900 dark:text-white text-[12px] font-extrabold leading-tight whitespace-nowrap">{t.brandTitle}</p>
            <p className="text-slate-500 dark:text-[#8b85ad] text-[9px] uppercase tracking-wider font-bold">{t.brandSub}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.filter((item) => {
          if (user?.role === "admin") {
            return true;
          }
          const perms = user?.permissions;
          if (!perms || typeof perms !== "object") return true;
          return perms[item.id] !== "none";
        }).map((item) => (
          <NavBtn key={item.id} item={item} />
        ))}
        {user?.role === "admin" && (
          <>
            <div className="pt-4 pb-1 px-4">
              <p className="text-[10px] font-bold text-slate-500 dark:text-purple-300/40 uppercase tracking-widest">
                {t.administration}
              </p>
            </div>
            {ADMIN_NAV.map((item) => (
              <NavBtn key={item.id} item={item} />
            ))}
          </>
        )}

        {/* GovScribe AI promo card — shown only when user has GovScribe access */}
        {(user?.role === "admin" || !user?.permissions || user.permissions.govscribe !== "none") && (
          <div className="mx-1 my-6 p-4 rounded-2xl bg-white dark:bg-slate-900/30 border border-slate-200 dark:border-white/5 shadow-sm relative overflow-hidden flex flex-col gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Sparkles className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">GovScribe Hub AI</p>
              <p className="text-[10px] text-slate-500 dark:text-[#85819d] mt-0.5 leading-normal">{t.govscribeDesc}</p>
            </div>
            <button
              onClick={() => setPage("govscribe")}
              className="w-full text-center text-[10px] font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-xl py-2 transition-all shadow-sm shadow-purple-500/20"
            >
              {t.openGovscribe}
            </button>
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-1.5 mb-2">
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${lang === "en" ? "bg-indigo-600 text-white border-indigo-600" : "bg-transparent text-slate-600 dark:text-[#9591af] border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"}`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang("si")}
            className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${lang === "si" ? "bg-indigo-600 text-white border-indigo-600" : "bg-transparent text-slate-600 dark:text-[#9591af] border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"}`}
          >
            සිංහල
          </button>
        </div>
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-[#3b3260] flex items-center justify-center text-white text-sm font-bold flex-shrink-0 border border-white/40 shadow-sm">
            {user?.username?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-slate-900 dark:text-white text-sm font-bold truncate">{user?.username}</p>
            <p className="text-slate-500 dark:text-[#8b85ad] text-xs truncate capitalize">{user?.role}</p>
          </div>
          <button
            onClick={logout}
            className="text-slate-500 dark:text-[#9591af] hover:text-red-500 transition-colors p-1.5 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={() => {
            resetPwdForm();
            setPwdOpen(true);
          }}
          className="mt-2 w-full flex items-center justify-center gap-2 text-xs font-bold text-slate-600 dark:text-[#9591af] border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 rounded-xl py-2 transition-all"
        >
          <KeyRound className="w-3.5 h-3.5 text-indigo-500" /> {t.changePassword}
        </button>
      </div>

      <Modal open={pwdOpen} onClose={() => setPwdOpen(false)} title="Change Password">
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-0.5 uppercase tracking-wider">Current Password</label>
            <input
              type="password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-xl px-4 py-2 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-0.5 uppercase tracking-wider">New Password</label>
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-xl px-4 py-2 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-0.5 uppercase tracking-wider">Confirm New Password</label>
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="w-full bg-[var(--bg-soft)] border border-[var(--border-main)] rounded-xl px-4 py-2 text-[var(--text-main)] text-sm focus:outline-none focus:border-cyan-500"
            />
          </div>
          {pwdError && <p className="text-red-500 text-sm font-semibold">{pwdError}</p>}
          {pwdSuccess && <p className="text-emerald-600 dark:text-emerald-400 text-sm font-semibold">{pwdSuccess}</p>}
          <button
            onClick={handleChangePassword}
            disabled={pwdLoading}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold py-2.5 rounded-xl disabled:opacity-50 transition-all shadow-lg shadow-purple-500/20"
          >
            {pwdLoading ? "Updating..." : "Update Password"}
          </button>
        </div>
      </Modal>
    </aside>
  );
}
