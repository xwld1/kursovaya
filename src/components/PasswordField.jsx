import { useState } from "react";

export function PasswordField({ name = "password", placeholder = "Введите пароль", required = true, autoComplete }) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="password-field">
      Пароль
      <div className="password-field-row">
        <input
          name={name}
          type={visible ? "text" : "password"}
          placeholder={placeholder}
          required={required}
          autoComplete={autoComplete}
          spellCheck={false}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
          title={visible ? "Скрыть пароль" : "Показать пароль"}
        >
          {visible ? (
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M3 3l18 18M10.5 10.7A4 4 0 0 0 12 16a4 4 0 0 0 3.5-2M6.2 6.2C4.5 7.5 2.6 9.6 1 12c2 4 6 7 11 7 1.8 0 3.5-.5 5-1.3M9.9 5.1A10.8 10.8 0 0 1 12 5c5 0 9 3 11 7a11.6 11.6 0 0 1-2.2 3.2" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
    </label>
  );
}
