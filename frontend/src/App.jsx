import React, { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { NavCtx } from "./layout/Sidebar";
import { Shell } from "./layout/Shell";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { CompletedDocumentsPage } from "./pages/CompletedPage";
import { CompletedTasksPage } from "./pages/CompletedTasksPage";
import { TasksPage } from "./pages/TasksPage";
import { LogsPage } from "./pages/LogsPage";
import { UsersPage } from "./pages/admin/UsersPage";
import { DepartmentsPage } from "./pages/admin/DepartmentsPage";
import { PersonsPage } from "./pages/admin/PersonsPage";
import { AssetsPage } from "./pages/admin/AssetsPage";
import { AssetDivisionHistoryPage } from "./pages/admin/AssetDivisionHistoryPage";
import { GovScribePage } from "./pages/GovScribePage";

function AppRouter() {
  const { user } = useAuth();
  const [page, setPage] = useState(() =>
    new URLSearchParams(window.location.search).has("asset") ? "assets" : "dashboard"
  );

  useEffect(() => {
    if (user?.role !== "admin" && page === "logs") {
      setPage("dashboard");
    }
  }, [page, user?.role]);

  if (!user) return <LoginPage />;

  const PageContent = {
    dashboard:            DashboardPage,
    documents:            DocumentsPage,
    tasks:                TasksPage,
    completedTasks:       CompletedTasksPage,
    completedDocuments:   CompletedDocumentsPage,
    govscribe:            GovScribePage,
    logs:                 LogsPage,
    users:                UsersPage,
    departments:          DepartmentsPage,
    persons:              PersonsPage,
    assets:               AssetsPage,
    assetDivisionHistory: AssetDivisionHistoryPage,
  }[page] || DashboardPage;

  return (
    <NavCtx.Provider value={{ page, setPage }}>
      <Shell>
        <PageContent />
      </Shell>
    </NavCtx.Provider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}