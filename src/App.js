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

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Navbar />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/leitura" element={<BooksPage />} />
            <Route path="/leitura/:book" element={<ChaptersPage />} />
            <Route path="/leitura/:book/:chapter" element={<ChapterTextPage />} />
            <Route path="/pesquisa" element={<SearchResultsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
            <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
            <Route path="/progresso" element={<ProgressPage />} />
            <Route path="/cadastro" element={<SignupPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
