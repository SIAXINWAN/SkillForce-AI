import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { HOME } from '../../utils/roles';
import { Alert, Button, Input, Modal } from '../../components/ui';
import PasswordRequirements, { checkPasswordStrength } from '../../components/auth/PasswordRequirements';

export default function RegisterPage() {
  const { verifyRegistrationOtp } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'company' ? 'company' : 'student';

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    role: initialRole,
    company_name: '',
  });

  const [error, setError] = useState({ message: '', errors: {} });
  const [sendingOtp, setSendingOtp] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);

  // OTP Modal State
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const otpInputRef = useRef(null);

  // Countdown timer for resending OTP
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Focus OTP input when modal opens
  useEffect(() => {
    if (showOtpModal && otpInputRef.current) {
      setTimeout(() => otpInputRef.current?.focus(), 150);
    }
  }, [showOtpModal]);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (error.errors[e.target.name]) {
      setError((prev) => {
        const nextErrors = { ...prev.errors };
        delete nextErrors[e.target.name];
        return { ...prev, errors: nextErrors };
      });
    }
  };

  // Password Strength Indicators
  const pwd = form.password || '';
  const { isStrong: isPasswordStrong } = checkPasswordStrength(pwd);
  const passwordsMatch = !!pwd && !!form.password_confirmation && pwd === form.password_confirmation;

  // First step: Validate and send OTP
  const onInitiateRegister = async (e) => {
    e.preventDefault();
    setError({ message: '', errors: {} });

    const clientErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      clientErrors.name = ['Please enter your full name (at least 2 characters).'];
    }
    if (form.role === 'company' && (!form.company_name.trim() || form.company_name.trim().length < 2)) {
      clientErrors.company_name = ['Company name is required for company accounts.'];
    }
    if (!form.email.trim() || !/\S+@\S+\.\S+/.test(form.email.trim())) {
      clientErrors.email = ['Please provide a valid email address.'];
    }
    if (!isPasswordStrong) {
      clientErrors.password = ['Password does not meet the security requirements.'];
    }
    if (form.password !== form.password_confirmation) {
      clientErrors.password_confirmation = ['The password confirmation does not match.'];
    }

    if (Object.keys(clientErrors).length > 0) {
      setError({
        message: 'Please resolve the highlighted validation errors before proceeding.',
        errors: clientErrors,
      });
      return;
    }

    setSendingOtp(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
        role: form.role,
      };
      if (form.role === 'company') {
        payload.company_name = form.company_name.trim();
      }

      await client.post('/auth/register/send-otp', payload);
      setShowOtpModal(true);
      setCountdown(60);
      setOtp('');
      setOtpError('');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSendingOtp(false);
    }
  };

  // Resend OTP
  const onResendOtp = async () => {
    if (countdown > 0 || sendingOtp) return;
    setSendingOtp(true);
    setOtpError('');
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
        role: form.role,
      };
      if (form.role === 'company') {
        payload.company_name = form.company_name.trim();
      }

      await client.post('/auth/register/send-otp', payload);
      setCountdown(60);
    } catch (err) {
      const parsed = parseApiError(err);
      setOtpError(parsed.message || 'Failed to resend verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  // Submit OTP to complete registration
  const onVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    if (!otp || otp.trim().length !== 6) {
      setOtpError('Please enter the complete 6-digit verification code.');
      return;
    }

    setVerifyingOtp(true);
    setOtpError('');
    try {
      const payload = {
        otp: otp.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
        role: form.role,
      };
      if (form.role === 'company') {
        payload.company_name = form.company_name.trim();
      }

      const user = await verifyRegistrationOtp(payload);
      setShowOtpModal(false);
      navigate(HOME[user.role], { replace: true });
    } catch (err) {
      const parsed = parseApiError(err);
      setOtpError(parsed.message || 'Verification failed. Please check the code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const fieldError = (name) => error.errors[name]?.[0];

  return (
    <div className="auth-centered-bg">
      <div className="auth-centered-box" style={{ maxWidth: form.role === 'company' ? 510 : 470 }}>
        <div className="auth-card-clean">
          <div className="auth-brand-header">
            <Link to="/">
              <img
                src="/talentry-logo-cropped.png"
                alt="Talentry"
                className="auth-brand-logo-img"
              />
            </Link>
            <h1 className="auth-header-title">Create your Talentry Account</h1>
            <p className="auth-header-subtitle">Select your account type and get started</p>
          </div>

          {/* Sleek Segmented Role Selector */}
          <div className="auth-segmented-control">
            <button
              type="button"
              className={`auth-segment-btn ${form.role === 'student' ? 'active' : ''}`}
              onClick={() => setForm((f) => ({ ...f, role: 'student' }))}
            >
              🎓 Student / Trainee
            </button>
            <button
              type="button"
              className={`auth-segment-btn ${form.role === 'company' ? 'active' : ''}`}
              onClick={() => setForm((f) => ({ ...f, role: 'company' }))}
            >
              🏢 Company / Employer
            </button>
          </div>

          {error.message && <Alert>{error.message}</Alert>}

          <form onSubmit={onInitiateRegister} noValidate>
            {form.role === 'company' ? (
              <div className="auth-grid-2col">
                <Input
                  label="Contact Name"
                  name="name"
                  required
                  placeholder="e.g. Alex Tan"
                  value={form.name}
                  onChange={onChange}
                  error={fieldError('name')}
                />
                <Input
                  label="Company Name"
                  name="company_name"
                  required
                  placeholder="e.g. Precision Robotics"
                  value={form.company_name}
                  onChange={onChange}
                  error={fieldError('company_name')}
                />
              </div>
            ) : (
              <Input
                label="Full Name"
                name="name"
                required
                placeholder="e.g. Alex Tan"
                value={form.name}
                onChange={onChange}
                error={fieldError('name')}
              />
            )}

            <Input
              label="Email Address"
              name="email"
              type="email"
              required
              placeholder="name@example.com"
              value={form.email}
              onChange={onChange}
              error={fieldError('email')}
            />

            {/* 2-Column Grid for Password and Confirm Password */}
            <div className="auth-grid-2col">
              <Input
                label="Password"
                name="password"
                type="password"
                required
                placeholder="Create password"
                value={form.password}
                onChange={onChange}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                error={fieldError('password')}
              />
              <Input
                label="Confirm Password"
                name="password_confirmation"
                type="password"
                required
                placeholder="Repeat password"
                value={form.password_confirmation}
                onChange={onChange}
                error={fieldError('password_confirmation')}
              />
            </div>

            {/* Password Match Status indicator */}
            {form.password_confirmation && (
              <div
                style={{
                  fontSize: '12px',
                  marginTop: '-8px',
                  marginBottom: '10px',
                  color: passwordsMatch ? '#15803d' : '#b91c1c',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontWeight: 500,
                }}
              >
                <span>{passwordsMatch ? '✓' : '✕'}</span>
                <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
              </div>
            )}

            {/* Password Requirements Checklist */}
            <PasswordRequirements password={form.password} isFocused={passwordFocused} />

            <Button
              type="submit"
              variant="primary"
              disabled={sendingOtp}
              style={{ width: '100%', marginTop: 8 }}
            >
              {sendingOtp ? 'Sending Verification Code...' : 'Verify Email & Register'}
            </Button>
          </form>

          <p style={{ marginTop: 18, textAlign: 'center', marginBottom: 0, fontSize: '13.5px', color: '#64748b' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>

      {/* OTP Verification Modal */}
      {showOtpModal && (
        <Modal
          title="Verify Your Email Address"
          onClose={() => setShowOtpModal(false)}
          size="md"
          actions={
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
              <Button onClick={() => setShowOtpModal(false)} disabled={verifyingOtp}>
                Back to Edit
              </Button>
              <Button
                variant="primary"
                onClick={onVerifyOtpSubmit}
                disabled={verifyingOtp || otp.trim().length !== 6}
              >
                {verifyingOtp ? 'Verifying...' : 'Confirm & Register'}
              </Button>
            </div>
          }
        >
          <div style={{ padding: '4px 0' }}>
            <p style={{ margin: '0 0 16px', fontSize: '14px', color: '#475569' }}>
              We have sent a 6-digit verification code to <strong>{form.email}</strong>. Please enter the code below to complete your registration.
            </p>

            {otpError && (
              <Alert variant="error" style={{ marginBottom: 14 }}>
                {otpError}
              </Alert>
            )}

            <form onSubmit={onVerifyOtpSubmit}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: 6, color: '#334155' }}>
                  6-Digit Verification Code
                </label>
                <input
                  ref={otpInputRef}
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  style={{
                    width: '100%',
                    height: 48,
                    fontSize: 24,
                    letterSpacing: 8,
                    textAlign: 'center',
                    fontWeight: 700,
                    border: '1.5px solid #cbd5e1',
                    borderRadius: 10,
                    outline: 'none',
                    transition: 'border-color 0.15s, box-shadow 0.15s',
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#2563eb';
                    e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.12)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#cbd5e1';
                    e.target.style.boxShadow = 'none';
                  }}
                  disabled={verifyingOtp}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', color: '#64748b' }}>
                <span>Did not receive code?</span>
                <button
                  type="button"
                  onClick={onResendOtp}
                  disabled={countdown > 0 || sendingOtp}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: countdown > 0 ? '#94a3b8' : '#2563eb',
                    fontWeight: 600,
                    cursor: countdown > 0 ? 'not-allowed' : 'pointer',
                    padding: 0,
                  }}
                >
                  {countdown > 0 ? `Resend code in ${countdown}s` : 'Resend Code'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
