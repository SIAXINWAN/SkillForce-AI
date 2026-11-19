import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { parseApiError } from '../../utils/apiError';
import { HOME } from '../../utils/roles';
import { Alert, Button, Card, Input, Select, Modal } from '../../components/ui';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Student / TVET Trainee' },
  { value: 'company', label: 'Company' },
];

function RequirementItem({ ok, label }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        color: ok ? '#15803d' : '#64748b',
        fontWeight: ok ? 600 : 400,
        transition: 'color 0.2s',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 14,
          height: 14,
          borderRadius: '50%',
          background: ok ? '#dcfce7' : '#e2e8f0',
          color: ok ? '#15803d' : '#94a3b8',
          fontSize: '10px',
          fontWeight: 700,
        }}
      >
        {ok ? '✓' : '•'}
      </span>
      <span>{label}</span>
    </div>
  );
}

export default function RegisterPage() {
  const { verifyRegistrationOtp } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    role: 'student',
    company_name: '',
  });

  const [error, setError] = useState({ message: '', errors: {} });
  const [sendingOtp, setSendingOtp] = useState(false);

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
  const hasMinLength = pwd.length >= 8;
  const hasUppercase = /[A-Z]/.test(pwd);
  const hasLowercase = /[a-z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>_\-=+~`[\]\\/]/.test(pwd);
  const isPasswordStrong = hasMinLength && hasUppercase && hasLowercase && hasNumber && hasSpecial;
  const passwordsMatch = !!pwd && !!form.password_confirmation && pwd === form.password_confirmation;

  // First step: Validate and send OTP
  const onInitiateRegister = async (e) => {
    e.preventDefault();
    setError({ message: '', errors: {} });

    // Client-side validations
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
    <div className="auth-page">
      <div className="auth-card" style={{ maxWidth: 460 }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src="/talentry-logo-full.jpg"
            alt="Talentry Logo"
            className="auth-brand-logo"
            style={{ maxWidth: 220, height: 'auto', display: 'inline-block', userSelect: 'none', pointerEvents: 'none' }}
          />
        </div>
        <Card title="Create your Talentry Account">
          <Alert>{error.message}</Alert>

          <form onSubmit={onInitiateRegister} noValidate>
            <Select
              label="I am registering as"
              name="role"
              required
              value={form.role}
              onChange={onChange}
              options={ROLE_OPTIONS}
              error={fieldError('role')}
            />

            <Input
              label="Full name"
              name="name"
              required
              placeholder="e.g. Alex Tan"
              value={form.name}
              onChange={onChange}
              error={fieldError('name')}
            />

            {form.role === 'company' && (
              <Input
                label="Company name"
                name="company_name"
                required
                placeholder="e.g. Precision Engineering Sdn Bhd"
                value={form.company_name}
                onChange={onChange}
                error={fieldError('company_name')}
              />
            )}

            <Input
              label="Email address"
              name="email"
              type="email"
              required
              placeholder="name@example.com"
              value={form.email}
              onChange={onChange}
              error={fieldError('email')}
            />

            <Input
              label="Password"
              name="password"
              type="password"
              required
              placeholder="Create a strong password"
              value={form.password}
              onChange={onChange}
              error={fieldError('password')}
            />

            {/* Interactive Password Requirements Checklist */}
            {form.password && (
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  padding: '10px 14px',
                  marginTop: '-4px',
                  marginBottom: '14px',
                  fontSize: '12px',
                }}
              >
                <div style={{ fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                  Password Security Requirements:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 8px' }}>
                  <RequirementItem ok={hasMinLength} label="8+ characters" />
                  <RequirementItem ok={hasUppercase} label="Uppercase (A-Z)" />
                  <RequirementItem ok={hasLowercase} label="Lowercase (a-z)" />
                  <RequirementItem ok={hasNumber} label="Number (0-9)" />
                  <RequirementItem ok={hasSpecial} label="Special character (!@#...)" />
                </div>
              </div>
            )}

            <Input
              label="Confirm Password"
              name="password_confirmation"
              type="password"
              required
              placeholder="Repeat your password"
              value={form.password_confirmation}
              onChange={onChange}
              error={fieldError('password_confirmation')}
            />

            {/* Password Match Confirmation Status */}
            {form.password_confirmation && (
              <div
                style={{
                  fontSize: '12px',
                  marginTop: '-6px',
                  marginBottom: '14px',
                  color: passwordsMatch ? '#15803d' : '#b91c1c',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontWeight: 500,
                }}
              >
                <span>{passwordsMatch ? '✓' : '✕'}</span>
                <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={sendingOtp}
              style={{ width: '100%', marginTop: 8 }}
            >
              {sendingOtp ? 'Sending Verification Code...' : 'Verify Email & Register'}
            </Button>
          </form>

          <p className="text-muted" style={{ marginTop: 16, textAlign: 'center' }}>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </Card>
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
              <div style={{ margin: '16px 0 20px', textAlign: 'center' }}>
                <Input
                  ref={otpInputRef}
                  id="registration-otp"
                  name="otp"
                  placeholder="------"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => {
                    // Only allow numeric input up to 6 digits
                    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setOtp(val);
                    if (otpError) setOtpError('');
                  }}
                  style={{
                    fontSize: '28px',
                    letterSpacing: '10px',
                    textAlign: 'center',
                    fontWeight: '700',
                    fontFamily: 'monospace',
                    height: '52px',
                    backgroundColor: '#f8fafc',
                  }}
                  autoFocus
                />
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginTop: 4 }}>
                  Code valid for 10 minutes
                </span>
              </div>
            </form>

            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12 }}>
              <span style={{ fontSize: '13px', color: '#64748b' }}>
                Didn&apos;t receive the code?
              </span>
              <button
                type="button"
                onClick={onResendOtp}
                disabled={countdown > 0 || sendingOtp}
                style={{
                  background: 'none',
                  border: 'none',
                  color: countdown > 0 ? '#94a3b8' : '#2563eb',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: countdown > 0 ? 'not-allowed' : 'pointer',
                  padding: 0,
                  textDecoration: countdown > 0 ? 'none' : 'underline',
                }}
              >
                {countdown > 0 ? `Resend Code (${countdown}s)` : 'Resend Code'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
