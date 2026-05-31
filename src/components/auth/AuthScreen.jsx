import { useEffect, useState } from "react";
import { PasswordField } from "../PasswordField";
import { ThemeToggle } from "../ThemeToggle";

export function AuthScreen({ authMode, authError, onModeChange, onSubmit, theme, onThemeChange }) {
  const [loginMethod, setLoginMethod] = useState("login");

  useEffect(() => {
    setLoginMethod("login");
  }, [authMode]);

  return (
    <div className="auth-page">
      <ThemeToggle theme={theme} onChange={onThemeChange} />
      <form className="auth-card" onSubmit={onSubmit} autoComplete="on">
        <div className="logo-mark">К</div>
        <p className="eyebrow">Курсач</p>
        <h1>{authMode === "login" ? "Вход в мессенджер" : "Регистрация"}</h1>
        {authMode === "login" && (
          <div className="auth-method-switch" role="tablist" aria-label="Способ входа">
            <input type="hidden" name="login_method" value={loginMethod} />
            <button
              type="button"
              className={loginMethod === "login" ? "active" : ""}
              role="tab"
              aria-selected={loginMethod === "login"}
              onClick={() => setLoginMethod("login")}
            >
              По логину
            </button>
            <button
              type="button"
              className={loginMethod === "phone" ? "active" : ""}
              role="tab"
              aria-selected={loginMethod === "phone"}
              onClick={() => setLoginMethod("phone")}
            >
              По телефону
            </button>
          </div>
        )}
        {authMode === "register" && (
          <label>
            Имя
            <input name="display_name" type="text" placeholder="Введите имя" autoComplete="name" />
          </label>
        )}
        {(authMode === "register" || loginMethod === "phone") && (
          <label>
            Телефон
            <input
              name="phone"
              type="tel"
              placeholder="+79000000000"
              required
              autoComplete={authMode === "login" ? "tel" : "tel"}
            />
          </label>
        )}
        {(authMode === "register" || loginMethod === "login") && (
          <label>
            Логин
            <input
              name="login"
              type="text"
              placeholder="Введите логин"
              required
              autoComplete={authMode === "login" ? "username" : "username"}
            />
          </label>
        )}
        <PasswordField autoComplete={authMode === "login" ? "current-password" : "new-password"} />
        {authError && <p className="form-error">{authError}</p>}
        <button className="primary-button" type="submit">
          {authMode === "login" ? "Войти" : "Зарегистрироваться"}
        </button>
        <button className="text-button" type="button" onClick={() => onModeChange(authMode === "login" ? "register" : "login")}>
          {authMode === "login" ? "Создать аккаунт" : "Уже есть аккаунт"}
        </button>
      </form>
    </div>
  );
}
