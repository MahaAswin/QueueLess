import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  helperText,
  leftIcon,
  className = '',
  id,
  type,
  style,
  ...props
}, ref) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  const isPasswordField = type === 'password';
  const resolvedType = isPasswordField ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="form-group">
      {label && (
        <label htmlFor={inputId} className="form-label">
          {label}
        </label>
      )}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {leftIcon && (
          <span style={{ position: 'absolute', left: 12, color: 'var(--color-text-light)', display: 'flex', alignItems: 'center', pointerEvents: 'none' }}>
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          autoComplete={props.autoComplete ?? (isPasswordField ? 'current-password' : 'on')}
          autoCorrect={props.autoCorrect ?? (isPasswordField ? 'off' : 'on')}
          spellCheck={props.spellCheck ?? !isPasswordField}
          className={`form-input ${className}`}
          style={{
            paddingLeft: leftIcon ? 38 : 14,
            paddingRight: isPasswordField ? 40 : undefined,
            borderColor: error ? 'var(--color-error)' : undefined,
            ...style,
          }}
          {...props}
        />
        {isPasswordField && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            title={showPassword ? 'Hide password' : 'Show password'}
            style={{
              position: 'absolute',
              right: 10,
              background: 'transparent',
              border: 'none',
              padding: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-text-light)',
              cursor: 'pointer',
            }}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
      {error && <span style={{ color: 'var(--color-error)', fontSize: 12, marginTop: 4, display: 'block' }}>{error}</span>}
      {!error && helperText && <span style={{ color: 'var(--color-text-light)', fontSize: 12, marginTop: 4, display: 'block' }}>{helperText}</span>}
    </div>
  );
});

Input.displayName = 'Input';
