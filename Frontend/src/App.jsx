import { useEffect, useState } from "react";
import SignupPage from "./pages/signup/Signup";
import LoginPage from "./pages/login/Login";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Home from "./pages/home/Home";
import AuthWrapper from "./components/AuthWrapper";

const getSystemTheme = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

function App() {
  const [isDark, setIsDark] = useState(getSystemTheme);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const handleChange = (e) => {
      setIsDark(e.matches);
    };

    mediaQuery.addEventListener("change", handleChange);

    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    const theme = isDark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;

    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor?.setAttribute("content", isDark ? "#111827" : "#f8fafc");
  }, [isDark]);

  return (
    <>
      <Toaster position="bottom-right" theme={isDark ? "dark" : "light"} />
      <div className={`app-theme ${isDark ? "theme-dark" : "theme-light"}`}>
        <BrowserRouter>
          <Routes>
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <AuthWrapper>
                  <Home />
                </AuthWrapper>
              }
            />
          </Routes>
        </BrowserRouter>
      </div>
    </>
  );
}

export default App;
