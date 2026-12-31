import React, { useState } from "react";
import { AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

export function LoginPage() {
  const { login } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(identifier, password);
    } catch (err) {
      setError(err?.response?.data?.error || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle dignified architectural grid & warm ambient glow */}
      <div
        className="absolute inset-0 pointer-events-none opacity-15"
        style={{
          backgroundImage:
            "linear-gradient(rgba(148,197,255,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(148,197,255,0.22) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-24 w-[460px] h-[460px] rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        <div className="flex justify-end gap-1.5 mb-3">
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${lang === "en" ? "bg-amber-400 text-slate-950 border-amber-300" : "bg-white/10 text-white border-white/20 hover:bg-white/20"}`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang("si")}
            className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${lang === "si" ? "bg-amber-400 text-slate-950 border-amber-300" : "bg-white/10 text-white border-white/20 hover:bg-white/20"}`}
          >
            සිංහල
          </button>
        </div>
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-22 h-22 mb-4 bg-white rounded-full p-3 shadow-xl ring-4 ring-amber-400/35">
            <img src="/emblem.svg" alt="Sri Lanka National Emblem" className="w-16 h-16 object-contain" />
          </div>
          <p className="text-amber-300 font-bold text-[11px] uppercase tracking-[0.22em]">
            {t.ministry}
          </p>
          <h1 className="text-2xl font-extrabold text-white tracking-tight mt-1">
            {t.systemTitle}
          </h1>
          <div className="w-16 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent mx-auto mt-3" />
        </div>

        <div className="bg-white/95 backdrop-blur-md border border-slate-200/80 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-sm font-extrabold text-slate-900 mb-6 uppercase tracking-wider border-b border-slate-100 pb-3">
            {t.signInHeading}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-2 uppercase tracking-wider">
                {t.usernameOrEmail}
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/15 transition-all text-sm"
                placeholder="username or you@mde.gov.lk"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-2 uppercase tracking-wider">
                {t.password}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/15 transition-all text-sm"
                placeholder="••••••••"
                required
              />
            </div>
            {error && (
              <div className="flex items-center gap-2 text-red-700 text-xs bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
                <span className="font-semibold">{error}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-900 hover:bg-blue-800 text-white font-bold py-3.5 rounded-xl transition-all duration-200 disabled:opacity-50 shadow-lg shadow-blue-950/25 uppercase tracking-wider text-xs"
            >
              {loading ? t.signingIn : t.signIn}
            </button>

            <button
              type="button"
              onClick={() => setError(t.contactDirector)}
              className="w-full text-xs font-bold text-blue-900 hover:text-blue-700 transition-colors uppercase tracking-wider"
            >
              {t.noAccount}
            </button>
          </form>
        </div>
        <p className="text-center text-slate-300/80 text-xs mt-6 font-medium">
          {t.copyright}
        </p>
      </div>
    </div>
  );
}
