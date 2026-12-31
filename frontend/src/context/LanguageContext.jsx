import React, { createContext, useContext, useEffect, useState } from "react";

const translations = {
  en: {
    brandTitle: "MoDE File Server",
    brandSub: "Files & Asset Register",
    ministry: "Ministry of Digital Economy",
    systemTitle: "Office File Server & Asset Register",
    dashboard: "Dashboard",
    documents: "Documents",
    tasks: "Projects",
    govscribe: "GovScribe",
    administration: "Administration",
    users: "Users",
    departments: "Departments",
    persons: "Responsible Persons",
    assets: "Assets",
    assetDivisionHistory: "Asset Division History",
    logs: "Audit Logs",
    govscribeDesc: "Generate official administrative correspondence with Gemini AI.",
    openGovscribe: "Open GovScribe",
    changePassword: "Change Password",
    logout: "Logout",
    signInHeading: "Sign in to your account",
    usernameOrEmail: "Username or Email",
    password: "Password",
    signIn: "Sign In",
    signingIn: "Signing in...",
    noAccount: "No account? Sign up",
    contactDirector: "If you want to use this system, please contact the IT Director and get your credentials.",
    copyright: "© 2026 Ministry of Digital Economy, Sri Lanka. All rights reserved.",
  },
  si: {
    brandTitle: "MoDE ලිපිගොනු සේවාදායකය",
    brandSub: "ලිපිගොනු සහ වත්කම් ලේඛනය",
    ministry: "ඩිජිටල් ආර්ථික අමාත්‍යාංශය",
    systemTitle: "කාර්යාල ලිපිගොනු සේවාදායකය සහ වත්කම් ලේඛනය",
    dashboard: "පුවරුව",
    documents: "ලේඛන",
    tasks: "ව්‍යාපෘති",
    govscribe: "GovScribe",
    administration: "පරිපාලනය",
    users: "පරිශීලකයින්",
    departments: "අංශ",
    persons: "වගකිවයුතු නිලධාරීන්",
    assets: "වත්කම්",
    assetDivisionHistory: "වත්කම් අංශ ඉතිහාසය",
    logs: "විගණන ලේඛන",
    govscribeDesc: "Gemini AI සමඟ නිල පරිපාලන ලිපි සකස් කරන්න.",
    openGovscribe: "GovScribe විවෘත කරන්න",
    changePassword: "මුරපදය වෙනස් කරන්න",
    logout: "ඉවත් වන්න",
    signInHeading: "ඔබේ ගිණුමට පිවිසෙන්න",
    usernameOrEmail: "පරිශීලක නාමය හෝ ඊමේල්",
    password: "මුරපදය",
    signIn: "පිවිසෙන්න",
    signingIn: "පිවිසෙමින් පවතී...",
    noAccount: "ගිණුමක් නැද්ද? ලියාපදිංචි වන්න",
    contactDirector: "මෙම පද්ධතිය භාවිතා කිරීමට IT අධ්‍යක්ෂතුමා අමතා ඔබේ පිවිසුම් තොරතුරු ලබා ගන්න.",
    copyright: "© 2026 ඩිජිටල් ආර්ථික අමාත්‍යාංශය, ශ්‍රී ලංකාව. සියලු හිමිකම් ඇවිරිණි.",
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setRawLang] = useState(() => {
    const saved = localStorage.getItem("fileserver-language") || "en";
    return saved === "si" ? "si" : "en";
  });

  const setLang = (next) => {
    setRawLang(next === "si" ? "si" : "en");
  };

  useEffect(() => {
    localStorage.setItem("fileserver-language", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = translations[lang] || translations.en;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) return { lang: "en", setLang: () => {}, t: translations.en };
  return ctx;
}
