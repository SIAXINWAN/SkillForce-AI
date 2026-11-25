import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './LandingPage.css';

function CountUp({ end, suffix = '', duration = 1200 }) {
  const [value, setValue] = useState(0);
  const [started, setStarted] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return undefined;
    if (end === 0) {
      setValue(0);
      return undefined;
    }

    let frameId;
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * end));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [started, end, duration]);

  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
}

const SKILLCAM_SCENARIOS = [
  {
    id: 'soldering',
    label: 'PCB Soldering SOP',
    image: '/images/skillcam-soldering.jpg',
    taskTitle: 'TASK: Precision PCB Soldering & ESD Safety SOP',
    liveDetection: '✓ ESD Wrist Strap + 45° Grip (96%)',
    score: '94.2%',
    rating: 'Excellent',
    steps: [
      { time: '00:03', text: 'Secures ESD wrist strap onto left wrist before touching PCB.' },
      { time: '00:09', text: 'Holds soldering iron steadily at 45° grip angle without tremor.' },
      { time: '00:16', text: 'Withdraws solder wire smoothly before lifting iron tip. Passed ✓' },
    ],
  },
  {
    id: 'electrical',
    label: '3-Phase Relay Testing',
    image: '/images/tvet-electrical.jpg',
    taskTitle: 'TASK: 3-Phase Relay Panel & Multimeter Safety Check',
    liveDetection: '✓ Safety Goggles + Insulated Gloves (98%)',
    score: '96.5%',
    rating: 'Excellent',
    steps: [
      { time: '00:02', text: 'Wears clear safety goggles and insulated rubber work gloves.' },
      { time: '00:07', text: 'Sets multimeter selector cleanly before contacting terminals.' },
      { time: '00:14', text: 'Maintains steady probe alignment across L1-L2-L3 terminals. Passed ✓' },
    ],
  },
];

const ROLE_CONTENT = {
  student: {
    badge: 'For TVET Students & Apprentices',
    title: 'Prove Real Hands-On Talent Without Relying on Paper',
    image: '/images/student-internship.jpg',
    imageAlt: 'TVET intern checking in at workshop',
    bullets: [
      { bold: '15s Camera Demos:', text: 'Show real tool mastery from your phone or laptop.' },
      { bold: 'Instant AI Feedback:', text: 'Actionable safety & posture tips on every attempt.' },
      { bold: 'All-in-One Logbook:', text: 'GPS/QR clock-in, 5-star reviews & tracked claims.' },
      { bold: 'Digital Skill Passport:', text: 'Share tamper-proof credentials with employers.' },
    ],
    ctaLabel: 'Register as Student',
    ctaTo: '/register?role=student',
  },
  company: {
    badge: 'For Employers & Mentors',
    title: 'Hire Job-Ready Technicians with Zero AI Training',
    image: '/images/company-dashboard.jpg',
    imageAlt: 'Engineering supervisor reviewing candidate video on laptop',
    bullets: [
      { bold: 'Zero Model Training:', text: 'Type SOP rules in plain English — AI grades videos.' },
      { bold: 'Timestamped Evidence:', text: 'Watch full demos with step-by-step AI logs.' },
      { bold: 'Unified Supervision:', text: 'Approve daily tasks, attendance & claims in one place.' },
      { bold: 'Verified Talent Pool:', text: 'Shortlist candidates with proven workshop scores.' },
    ],
    ctaLabel: 'Register as Company',
    ctaTo: '/register?role=company',
  },
};

export default function LandingPage() {
  const [activeRole, setActiveRole] = useState('student');
  const [tick, setTick] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  // Single deterministic timer: avoids React StrictMode double-update bugs
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 1300);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scenarioIdx = Math.floor(tick / 3) % SKILLCAM_SCENARIOS.length;
  const activeStepIdx = tick % 3;
  const currentScenario = SKILLCAM_SCENARIOS[scenarioIdx];
  const roleData = ROLE_CONTENT[activeRole];

  return (
    <div className="landing-page">
      {/* Sticky Navbar */}
      <header className={`landing-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="landing-container landing-nav-inner">
          <Link to="/" className={`landing-brand ${scrolled ? 'is-visible' : 'is-hidden-top'}`}>
            <img src="/talentry-icon.png" alt="Talentry" className="brand-icon" />
            <img src="/talentry-wordmark.png" alt="Talentry" className="brand-wordmark" />
          </Link>

          <nav className="landing-nav-links">
            <a href="#why-talentry">Why Talentry</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#features">Features</a>
            <a href="#roles">For Students &amp; Companies</a>
          </nav>

          <div className="landing-nav-actions">
            <Link to="/login" className="landing-btn-ghost">
              Sign In
            </Link>
            <Link to="/register" className="landing-btn-primary">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Hero Banner (With Large Straddling Talentry Brand Title Logo) */}
      <section className="landing-hero">
        <div className="landing-container landing-hero-grid">
          <div>
            <div className={`landing-hero-logo-wrap ${scrolled ? 'is-scrolled' : ''}`}>
              <img src="/talentry-logo-cropped.png" alt="Talentry — Show Your Skills. Land the Role." />
            </div>

            <div className="landing-pill" style={{ display: 'flex', width: 'fit-content' }}>
              <span>✨</span> AI-Powered TVET Skill Verification &amp; Internship Platform
            </div>

            <h1 className="landing-hero-title">
              Show Your Skills. <br />
              <span>Land the Role.</span>
            </h1>

            <p className="landing-hero-subtitle">
              Verify real hands-on skills through <strong>SkillCam AI</strong> continuous camera analysis,
              match with technical employers, and manage the entire internship lifecycle in one workspace.
            </p>

            <div className="landing-hero-ctas">
              <Link to="/register?role=student" className="landing-btn-primary">
                🎓 I&apos;m a Student — Find Internships
              </Link>
              <Link to="/register?role=company" className="landing-btn-secondary">
                🏢 I&apos;m an Employer — Hire Talent
              </Link>
            </div>

            <div className="landing-hero-meta">
              <span>✓ Zero-Training Video AI</span>
              <span>✓ Live Camera SOP Audit</span>
              <span>✓ Verified Skill Passport</span>
            </div>
          </div>

          {/* Interactive Auto-Cycling SkillCam Live Camera Card */}
          <div>
            <div className="skillcam-demo-card">
              <div className="skillcam-demo-header">
                <span>📷 SKILLCAM AI · LIVE CAMERA AUDIT</span>
                <span className="skillcam-demo-live">
                  <span className="skillcam-demo-dot" /> REC · GEMINI VLM
                </span>
              </div>

              <div className="skillcam-camera-stage">
                <img
                  key={currentScenario.id}
                  src={currentScenario.image}
                  alt={currentScenario.label}
                  style={{ objectPosition: 'center 20%' }}
                />
                <div className="skillcam-reticle" />
                <div className="skillcam-scan-line" />
                <div className="skillcam-hud-overlay">
                  <div className="skillcam-hud-top">
                    <span className="skillcam-rec-pill">
                      <span className="skillcam-demo-dot" />
                      {currentScenario.steps[activeStepIdx]?.time || '00:03'}
                    </span>
                    <span className="skillcam-detect-pill">
                      {currentScenario.liveDetection}
                    </span>
                  </div>
                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.78)',
                      backdropFilter: 'blur(4px)',
                      padding: '6px 10px',
                      borderRadius: 6,
                      fontSize: '11.5px',
                      color: '#93c5fd',
                      fontWeight: 700,
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                    }}
                  >
                    {currentScenario.taskTitle}
                  </div>
                </div>
              </div>

              <div className="skillcam-demo-log">
                {currentScenario.steps.map((step, idx) => (
                  <div
                    key={step.time}
                    className={`skillcam-demo-step ${activeStepIdx === idx ? 'active' : ''}`}
                  >
                    <span className="skillcam-demo-time">{step.time}</span>
                    <span>{step.text}</span>
                  </div>
                ))}
              </div>

              <div className="skillcam-demo-scorebar">
                <div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase' }}>
                    AI Quality Score
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: '#ffffff' }}>
                    {currentScenario.score}{' '}
                    <span style={{ fontSize: '13px', color: '#4ade80', fontWeight: 700 }}>
                      · {currentScenario.rating}
                    </span>
                  </div>
                </div>
                <span
                  style={{
                    background: '#16a34a',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '6px 12px',
                    borderRadius: '999px',
                  }}
                >
                  PASSED ✓
                </span>
              </div>
            </div>

            <div className="skillcam-scenario-switcher">
              {SKILLCAM_SCENARIOS.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`skillcam-scenario-btn ${scenarioIdx === idx ? 'active' : ''}`}
                  onClick={() => setTick(idx * 3)}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Triggered Count-Up Metrics Strip */}
      <section className="landing-stats-strip">
        <div className="landing-container landing-stats-grid">
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={15} suffix="s" />
            </div>
            <div className="landing-stat-label">Video Skill Proof</div>
            <div className="landing-stat-sub">Real camera execution over paper CVs</div>
          </div>
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={3} suffix=" Steps" />
            </div>
            <div className="landing-stat-label">Zero-Training Setup</div>
            <div className="landing-stat-sub">Type SOPs, publish, and auto-grade</div>
          </div>
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={5} suffix="★" />
            </div>
            <div className="landing-stat-label">Mentor Task Reviews</div>
            <div className="landing-stat-sub">Daily progress &amp; proof-file audit</div>
          </div>
          <div className="landing-stat-item">
            <div className="landing-stat-num">
              <CountUp end={100} suffix="%" />
            </div>
            <div className="landing-stat-label">Verifiable Badges</div>
            <div className="landing-stat-sub">Unique verification hash per credential</div>
          </div>
        </div>
      </section>

      {/* 2. Why Talentry (Visual Pipeline Diagram + Comparison) */}
      <section id="why-talentry" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Why Talentry</div>
            <h2 className="landing-section-title">
              Real Skills Deserve Better Than a Paper Resume
            </h2>
            <p className="landing-section-desc">
              See practical mastery in action before day one of onboarding.
            </p>
          </div>

          {/* Crisp SVG AI Pipeline Graphic */}
          <div style={{ background: 'linear-gradient(90deg, #eff6ff, #f5f3ff, #ecfdf5)', border: '1px solid #dbeafe', borderRadius: 16, padding: '22px 28px', marginBottom: 28, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 18, alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="12" fill="#2563EB" fillOpacity="0.12" />
                <rect x="10" y="15" width="20" height="18" rx="4" stroke="#2563EB" strokeWidth="2.5" />
                <path d="M30 21L38 16V32L30 27V21Z" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
              </svg>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>1. Continuous Video</strong>
                <span style={{ fontSize: 12.5, color: '#475569' }}>Recorded directly via webcam</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="12" fill="#7C3AED" fillOpacity="0.12" />
                <path d="M13 18H35M13 24H29M13 30H23" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="33" cy="30" r="4" stroke="#7C3AED" strokeWidth="2.5" />
              </svg>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>2. Timestamped Sentences</strong>
                <span style={{ fontSize: 12.5, color: '#475569' }}>Gemini transcribes every action</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="12" fill="#16A34A" fillOpacity="0.12" />
                <path d="M24 11L35 16V24C35 30.6 30.3 36.2 24 38C17.7 36.2 13 30.6 13 24V16L24 11Z" stroke="#16A34A" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M19 24L22.5 27.5L30 20" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>3. Rubric &amp; SOP Score</strong>
                <span style={{ fontSize: 12.5, color: '#475569' }}>Verified pass/fail &amp; evidence</span>
              </div>
            </div>
          </div>

          <div className="landing-compare-grid">
            <div className="landing-compare-card">
              <h3 style={{ margin: 0, fontSize: '18px', color: '#991b1b' }}>
                ❌ Traditional Hiring
              </h3>
              <ul className="landing-compare-list">
                <li><span>•</span><span><strong>Paper Bias:</strong> Hands-on talent gets filtered out by plain CVs.</span></li>
                <li><span>•</span><span><strong>Blind Onboarding:</strong> No proof of tool safety before day one.</span></li>
                <li><span>•</span><span><strong>Messy Tracking:</strong> Tasks &amp; claims lost in WhatsApp &amp; Excel.</span></li>
              </ul>
            </div>

            <div className="landing-compare-card solution">
              <h3 style={{ margin: 0, fontSize: '18px', color: '#1d4ed8' }}>
                ✅ The Talentry Standard
              </h3>
              <ul className="landing-compare-list">
                <li><span>✓</span><span><strong>SkillCam Proof:</strong> 15s video demos prove real practical skill.</span></li>
                <li><span>✓</span><span><strong>Zero-Training AI:</strong> Plain-text SOPs graded automatically.</span></li>
                <li><span>✓</span><span><strong>Full Audit Trail:</strong> GPS attendance, 5★ tasks &amp; claims in one hub.</span></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How It Works (Rich SVG Graphics per Step) */}
      <section id="how-it-works" className="landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">How It Works</div>
            <h2 className="landing-section-title">From Camera Demo to Paid Placement in 3 Steps</h2>
          </div>

          <div className="landing-steps-grid">
            <div className="landing-step-card">
              <div className="landing-step-graphic">
                <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
                  <rect x="14" y="14" width="44" height="44" rx="12" fill="#DBEAFE" />
                  <rect x="22" y="24" width="28" height="8" rx="4" fill="#2563EB" />
                  <rect x="22" y="36" width="20" height="6" rx="3" fill="#60A5FA" />
                  <circle cx="48" cy="46" r="8" fill="#1D4ED8" />
                  <path d="M45 46L47.5 48.5L52 44" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div className="landing-step-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span className="badge badge-blue">Step 1</span>
                  <h3 style={{ margin: 0, fontSize: '17.5px' }}>Explore &amp; Apply</h3>
                </div>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.55, fontSize: '13.5px' }}>
                  Students browse open internships and apply, while companies define practical SOP criteria.
                </p>
              </div>
            </div>

            <div className="landing-step-card">
              <div className="landing-step-graphic" style={{ background: 'linear-gradient(135deg, #f5f3ff 0%, #f8fafc 100%)' }}>
                <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
                  <rect x="12" y="18" width="48" height="36" rx="10" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="2" />
                  <circle cx="36" cy="36" r="9" stroke="#7C3AED" strokeWidth="2.5" />
                  <circle cx="36" cy="36" r="4" fill="#7C3AED" />
                  <circle cx="51" cy="25" r="3" fill="#EF4444" />
                </svg>
              </div>
              <div className="landing-step-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span className="badge" style={{ background: '#f5f3ff', color: '#6d28d9' }}>Step 2</span>
                  <h3 style={{ margin: 0, fontSize: '17.5px' }}>Demonstrate via SkillCam</h3>
                </div>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.55, fontSize: '13.5px' }}>
                  Record a short demo in the browser. Gemini AI transcribes actions and scores SOP compliance.
                </p>
              </div>
            </div>

            <div className="landing-step-card">
              <div className="landing-step-graphic" style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #f8fafc 100%)' }}>
                <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
                  <path d="M36 12L54 20V34C54 45.5 46.2 55.4 36 59C25.8 55.4 18 45.5 18 34V20L36 12Z" fill="#DCFCE7" stroke="#16A34A" strokeWidth="2.5" />
                  <path d="M28 36L33.5 41.5L45 30" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div className="landing-step-body">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span className="badge badge-green">Step 3</span>
                  <h3 style={{ margin: 0, fontSize: '17.5px' }}>Onboard &amp; Get Certified</h3>
                </div>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.55, fontSize: '13.5px' }}>
                  Complete daily tasks, log attendance, and earn verified employer badges backed by real evidence.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Feature Spotlight (Unique Passport Visual + 4 Graphic Icon Cards) */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Platform Capabilities</div>
            <h2 className="landing-section-title">Built for Modern Technical Workforce</h2>
          </div>

          <div style={{ marginBottom: 24, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, overflow: 'hidden', display: 'grid', gridTemplateColumns: '1fr 1.15fr', boxShadow: '0 8px 24px -10px rgba(15, 23, 42, 0.1)' }}>
            <img src="/images/tvet-passport.jpg" alt="Verified Digital Skill Passport" style={{ width: '100%', height: '240px', objectFit: 'cover', display: 'block' }} />
            <div style={{ padding: '26px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span className="landing-pill" style={{ width: 'fit-content', marginBottom: 10 }}>
                🛡️ Verified Digital Skill Passport
              </span>
              <h3 style={{ margin: '0 0 8px', fontSize: '21px' }}>Tamper-Proof Credentials Backed by AI &amp; Mentors</h3>
              <p style={{ margin: 0, color: '#64748b', fontSize: '14.5px', lineHeight: 1.6 }}>
                Every SkillCam assessment, 5-star mentor task review, and earned badge builds a portable portfolio with a unique verification link for future employers.
              </p>
            </div>
          </div>

          <div className="landing-features-grid">
            <div className="landing-feature-card">
              <div className="landing-feature-badge">🎬</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>Zero-Training Video AI</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Write SOP rules in plain English — Gemini AI watches video and grades automatically.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-badge">⚡</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>Edge Vision Option</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Train custom browser vision models for real-time confidence meters during drills.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-badge">📍</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>GPS &amp; QR Attendance</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Verified workshop clock-ins and streamlined digital leave approvals.
              </p>
            </div>

            <div className="landing-feature-card">
              <div className="landing-feature-badge">💳</div>
              <h3 style={{ margin: '0 0 6px', fontSize: '15.5px' }}>Expense &amp; Payouts</h3>
              <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13px' }}>
                Receipt uploads, mentor approvals &amp; payment slips with full audit logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Role Switcher with Properly Framed Photos */}
      <section id="roles" className="landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Tailored Value</div>
            <h2 className="landing-section-title">Designed for Students &amp; Employers</h2>
          </div>

          <div className="landing-tabs">
            <button
              type="button"
              className={`landing-tab-btn ${activeRole === 'student' ? 'active' : ''}`}
              onClick={() => setActiveRole('student')}
            >
              🎓 For Students &amp; Trainees
            </button>
            <button
              type="button"
              className={`landing-tab-btn ${activeRole === 'company' ? 'active' : ''}`}
              onClick={() => setActiveRole('company')}
            >
              🏢 For Companies &amp; Mentors
            </button>
          </div>

          <div className="landing-role-panel">
            <div>
              <div className="landing-pill">{roleData.badge}</div>
              <h3 style={{ fontSize: '26px', margin: '0 0 18px', lineHeight: 1.25 }}>
                {roleData.title}
              </h3>

              <ul className="landing-compare-list" style={{ marginTop: 0, marginBottom: 24 }}>
                {roleData.bullets.map((b, i) => (
                  <li key={i}>
                    <span style={{ color: '#16a34a', fontWeight: 800 }}>✓</span>
                    <span>
                      <strong>{b.bold}</strong> {b.text}
                    </span>
                  </li>
                ))}
              </ul>

              <Link to={roleData.ctaTo} className="landing-btn-primary">
                {roleData.ctaLabel} →
              </Link>
            </div>

            <div className="landing-role-photo">
              <img
                src={roleData.image}
                alt={roleData.imageAlt}
                style={{ objectPosition: 'center top' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6. Final CTA Banner */}
      <section className="landing-cta-banner">
        <div className="landing-container">
          <h2 style={{ fontSize: '34px', fontWeight: 800, margin: '0 0 14px' }}>
            Ready to Show Your Skills &amp; Land the Role?
          </h2>
          <p style={{ fontSize: '16px', color: '#cbd5e1', maxWidth: 580, margin: '0 auto 28px', lineHeight: 1.6 }}>
            Join Talentry today for AI-powered practical skill verification and end-to-end internship management.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
            <Link to="/register?role=student" className="landing-btn-primary" style={{ padding: '12px 28px', fontSize: '15px' }}>
              🎓 Start as Student
            </Link>
            <Link to="/register?role=company" className="landing-btn-secondary" style={{ padding: '12px 28px', fontSize: '15px' }}>
              🏢 Hire Verified Talent
            </Link>
          </div>
        </div>
      </section>

      {/* 7. Footer */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src="/talentry-white-logo.png" alt="Talentry" style={{ height: 28, width: 'auto' }} />
            <span>© {new Date().getFullYear()} Talentry. All rights reserved.</span>
          </div>

          <div className="landing-footer-links">
            <Link to="/login">Sign In</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
