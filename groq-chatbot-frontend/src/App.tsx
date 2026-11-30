
import { useEffect, useState } from "react";
import { useAuth } from "./context/AuthContext";
import AuthScreen from "./components/AuthScreen";
import ChatPage from "./pages/ChatPage";

export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "groq-chatbot-theme";

function App() {
  const { user, loading } = useAuth();

  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

    return savedTheme === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((currentTheme) =>
      currentTheme === "light" ? "dark" : "light"
    );
  };

const searchParams = new URLSearchParams(window.location.search);
const accountAction = searchParams.get("action");

  if (accountAction === "verify" || accountAction === "reset") {
    return <AuthScreen />;
  }

  if (loading) {
    return (
      <div className="auth-loading">
        Restoring your session...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <ChatPage
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}

export default App;