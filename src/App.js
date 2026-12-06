import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import HomePage from "./components/HomePage";
import BooksPage from "./components/BooksPage";
import ChaptersPage from "./components/ChaptersPage";
import ChapterTextPage from "./components/ChapterTextPage";
import SearchResultsPage from "./components/SearchResultsPage";
import LoginPage from "./components/LoginPage";
import ProgressPage from "./components/ProgressPage";
import Navbar from "./components/Navbar";
import SignupPage from "./components/SignupPage";
import { ForgotPasswordPage, ResetPasswordPage } from "./components/PasswordRecoveryPage";
import PwaStatus from "./components/PwaStatus";
import InstallPage from "./components/InstallPage";
import PublicReadingPage from "./components/PublicReadingPage";
import { PUBLIC_READING_ONLY } from "./lib/appMode";

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Navbar />
          <PwaStatus />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/instalar" element={<InstallPage />} />
            <Route path="/leitura" element={<BooksPage />} />
            <Route path="/leitura/:book" element={<ChaptersPage />} />
            <Route path="/leitura/:book/:chapter" element={<ChapterTextPage />} />
            <Route path="/pesquisa" element={<SearchResultsPage />} />
            <Route path="/login" element={PUBLIC_READING_ONLY ? <PublicReadingPage /> : <LoginPage />} />
            <Route path="/esqueci-senha" element={PUBLIC_READING_ONLY ? <PublicReadingPage /> : <ForgotPasswordPage />} />
            <Route path="/redefinir-senha" element={PUBLIC_READING_ONLY ? <PublicReadingPage /> : <ResetPasswordPage />} />
            <Route path="/progresso" element={PUBLIC_READING_ONLY ? <PublicReadingPage /> : <ProgressPage />} />
            <Route path="/cadastro" element={PUBLIC_READING_ONLY ? <PublicReadingPage /> : <SignupPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
