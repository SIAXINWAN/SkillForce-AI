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
    ctaLabel: 'Start as Student',
    ctaTo: '/register?role=student',
  },
  company: {
    badge: 'For Employers & Workshop Mentors',
    title: 'Screen Verified Technicians Before Day One',
    image: '/images/company-dashboard.jpg',
    imageAlt: 'Workshop supervisor reviewing candidate skills',
    bullets: [
      { bold: 'Zero-Training AI:', text: 'Write plain-English SOP rules — no ML dataset needed.' },
      { bold: 'Full Video Audit:', text: 'Inspect timestamped AI action logs & visual proof.' },
      { bold: 'Structured Reviews:', text: 'Assign daily tasks, rate quality & track attendance.' },
      { bold: 'Controlled Payouts:', text: 'Approve receipt claims and issue verified badges.' },
    ],
    ctaLabel: 'Hire Verified Talent',
    ctaTo: '/register?role=company',
  },
};

const FEATURE_CARDS = [
  {
    id: 'video-vlm',
    icon: '🎬',
    title: 'Zero-Training Video AI',
    shortDesc: 'Write SOP rules in plain English — Gemini AI watches video and grades automatically.',
    accent: '#7c3aed',
    gradient: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
    border: '#ddd6fe',
    badgeText: 'Gemini 3.5 VLM',
    tagline: 'No ML datasets or camera training required',
    details: 'Employers simply type task instructions, optional sequential SOP steps, and weighted rubrics in plain sentences. Candidates record a continuous video demonstration right in the browser, and Gemini Video AI outputs timestamped action logs, exact proof snapshots, and rubric-by-rubric scores.',
    highlights: [
      'Chain-of-Observation temporal action captioning',
      'AI-selected visual proof frame at exact peak action timestamp',
      'Automatic weighted rubric grading & improvement feedback',
    ],
    ctaLabel: 'Try Zero-Training AI',
    ctaTo: '/register?role=company',
  },
  {
    id: 'edge-vision',
    icon: '⚡',
    title: 'Edge Vision Option',
    shortDesc: 'Train custom browser vision models for real-time confidence meters during drills.',
    accent: '#2563eb',
    gradient: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
    border: '#bfdbfe',
    badgeText: 'TensorFlow.js',
    tagline: 'Sub-50ms in-browser posture & tool detection',
    details: 'For high-frequency repetitive drills, organizations can deploy custom Teachable Machine vision models that run directly inside the candidate’s browser with live confidence bars, instant posture indicators, and hybrid AI keyframe auditing.',
    highlights: [
      'Real-time live confidence meter & target hold timer',
      'Sequential SOP state-machine verification',
      'Zero external video bandwidth during live frame checks',
    ],
    ctaLabel: 'Explore Vision Models',
    ctaTo: '/register?role=company',
  },
  {
    id: 'attendance',
    icon: '📍',
    title: 'GPS & QR Attendance',
    shortDesc: 'Verified workshop clock-ins and streamlined digital leave approvals.',
    accent: '#059669',
    gradient: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
    border: '#a7f3d0',
    badgeText: 'Geo-Verified',
    tagline: 'Accurate internship logbooks without WhatsApp chaos',
    details: 'Once hired, students transition seamlessly into Worker mode. Every shift clock-in, daily task progress log, and supervisor 5-star review is geo-stamped and stored in a clean audit trail.',
    highlights: [
      'Workshop location verification on every check-in',
      'Daily progress logs with photo/document proof',
      '5-star supervisor ratings synced to Digital Portfolio',
    ],
    ctaLabel: 'See Worker Workspace',
    ctaTo: '/register?role=student',
  },
  {
    id: 'expenses',
    icon: '💳',
    title: 'Expense & Payouts',
    shortDesc: 'Receipt uploads, mentor approvals & payment slips with full audit logs.',
    accent: '#d97706',
    gradient: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
    border: '#fde68a',
    badgeText: 'Audit Ready',
    tagline: 'Transparent allowance & tool reimbursement tracking',
    details: 'Employed trainees can attach receipts directly to assigned tasks, while finance and workshop mentors review, approve, and mark payouts with downloadable payment slips and complete status history.',
    highlights: [
      'Task-linked receipt uploads with instant status tracking',
      'One-click employer approval & payout batching',
      'Full financial audit log for institutions & sponsors',
    ],
    ctaLabel: 'Get Started Free',
    ctaTo: '/register?role=company',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do companies need AI expertise or training images to use SkillCam?',
    a: 'No. With Zero-Training Video AI (Gemini VLM), employers simply write task instructions and scoring criteria in plain English. Gemini watches the continuous video and grades against your exact SOPs automatically.',
  },
  {
    q: 'How does the transition from Student to Worker work on Talentry?',
    a: 'Students use one unified account. Before being hired, their dashboard works like a TVET JobStreet board to discover and apply for roles. Once hired by an employer, their workspace automatically unlocks Worker Operations for assigned tasks, logs, and expense claims.',
  },
  {
    q: 'What makes the Digital Skill Passport tamper-proof?',
    a: 'Every verified assessment and 5-star completed workplace task is backed by real video snapshots, AI observation timelines, and employer sign-offs, generating a unique verification link.',
  },
  {
    q: 'Does SkillCam work on normal laptops and mobile browsers?',
    a: 'Yes! Candidates only need a standard webcam or phone camera in Chrome, Edge, or Safari—no special hardware or app installation required.',
  },
];

export default function LandingPage() {
  const [activeRole, setActiveRole] = useState('student');
  const [tick, setTick] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [modalOrigin, setModalOrigin] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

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

  // Close shared element modal on Escape
  useEffect(() => {
    if (!selectedFeature) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedFeature(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedFeature]);

  // Cursor-reactive hero background spotlight
  const handlePointerSpotlight = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
  };

  // Magnetic button effect
  const handleMagneticMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
    e.currentTarget.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  };

  const handleMagneticLeave = (e) => {
    e.currentTarget.style.transform = '';
  };

  // 3D Tilt + Cursor Spotlight on Feature Cards
  const handleCardMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 10;
    const rotX = (0.5 - py) * 10;
    e.currentTarget.style.setProperty('--cx', `${(px * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty('--cy', `${(py * 100).toFixed(1)}%`);
    e.currentTarget.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-4px)`;
  };

  const handleCardLeave = (e) => {
    e.currentTarget.style.transform = '';
  };

  // Shared Element Transition Modal opener
  const openFeatureDetail = (feature, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setModalOrigin({
      x: rect.left + rect.width / 2 - window.innerWidth / 2,
      y: rect.top + rect.height / 2 - window.innerHeight / 2,
    });
    setSelectedFeature(feature);
  };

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
            <a href="#faq">FAQ</a>
          </nav>

          <div className="landing-nav-actions">
            <Link to="/login" className="landing-btn-ghost">
              Sign In
            </Link>
            <Link
              to="/register"
              className="landing-btn-primary landing-magnetic-btn"
              onMouseMove={handleMagneticMove}
              onMouseLeave={handleMagneticLeave}
            >
              Get Started
            </Link>
            <button
              type="button"
              className={`landing-mobile-toggle ${mobileMenuOpen ? 'is-open' : ''}`}
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>

        {/* Responsive Mobile Drawer */}
        <div className={`landing-mobile-drawer ${mobileMenuOpen ? 'is-open' : ''}`}>
          <div className="landing-mobile-drawer-inner">
            <a href="#why-talentry" onClick={() => setMobileMenuOpen(false)}>Why Talentry</a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
            <a href="#roles" onClick={() => setMobileMenuOpen(false)}>For Students &amp; Companies</a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
          </div>
        </div>
      </header>

      {/* 1. Hero Banner (Cursor-Reactive Aurora + Straddling Desktop Logo) */}
      <section className="landing-hero" onMouseMove={handlePointerSpotlight}>
        <div className="landing-container landing-hero-grid">
          <div>
            <div className={`landing-hero-logo-wrap ${scrolled ? 'is-scrolled' : ''}`}>
              <img src="/talentry-logo-cropped.png" alt="Talentry — Show Your Skills. Land the Role." />
            </div>

            <div className="landing-pill" style={{ display: 'flex', width: 'fit-content' }}>
              <span className="landing-pulse-spark">✨</span> AI-Powered TVET Skill Verification &amp; Internship Platform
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
              <Link
                to="/register?role=student"
                className="landing-btn-primary landing-magnetic-btn landing-ripple-btn"
                onMouseMove={handleMagneticMove}
                onMouseLeave={handleMagneticLeave}
              >
                🎓 I&apos;m a Student — Find Internships
              </Link>
              <Link
                to="/register?role=company"
                className="landing-btn-secondary landing-magnetic-btn"
                onMouseMove={handleMagneticMove}
                onMouseLeave={handleMagneticLeave}
              >
                🏢 I&apos;m an Employer — Hire Talent
              </Link>
            </div>

            <div className="landing-hero-meta">
              <span className="landing-tooltip-chip" data-tip="Type plain English SOPs—no dataset training">
                ✓ Zero-Training Video AI
              </span>
              <span className="landing-tooltip-chip" data-tip="Chronological action logs & proof snapshots">
                ✓ Live Camera SOP Audit
              </span>
              <span className="landing-tooltip-chip" data-tip="Shareable credentials verified by mentors">
                ✓ Verified Skill Passport
              </span>
            </div>
          </div>

          {/* Interactive Auto-Cycling SkillCam Live Camera Card */}
          <div className="landing-hero-stage-col">
            <div
              className="skillcam-demo-card landing-tilt-subtle"
              onMouseMove={handleCardMove}
              onMouseLeave={handleCardLeave}
            >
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
                <div className="skillcam-scan-line" />
                <div className="skillcam-camera-overlay">
                  <div className="skillcam-hud-top">
                    <span className="skillcam-rec-pill">
                      <span className="skillcam-demo-dot" /> 00:{activeStepIdx === 0 ? '03' : activeStepIdx === 1 ? '09' : '16'}
                    </span>
                    <span className="skillcam-detect-badge">{currentScenario.liveDetection}</span>
                  </div>

                  <div
                    style={{
                      background: 'rgba(15, 23, 42, 0.8)',
                      backdropFilter: 'blur(6px)',
                      color: '#f8fafc',
                      padding: '8px 12px',
                      borderRadius: 8,
                      fontSize: '12px',
                      fontWeight: 600,
                      border: '1px solid rgba(56, 189, 248, 0.35)',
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
                <span className="skillcam-passed-pill">PASSED ✓</span>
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

      {/* Colorful Scroll-Triggered Count-Up Metrics Strip */}
      <section className="landing-stats-strip">
        <div className="landing-container landing-stats-grid">
          <div className="landing-stat-item stat-blue">
            <div className="landing-stat-num">
              <CountUp end={15} suffix="s" />
            </div>
            <div className="landing-stat-label">Video Skill Proof</div>
            <div className="landing-stat-sub">Real camera execution over paper CVs</div>
          </div>
          <div className="landing-stat-item stat-violet">
            <div className="landing-stat-num">
              <CountUp end={3} suffix=" Steps" />
            </div>
            <div className="landing-stat-label">Zero-Training Setup</div>
            <div className="landing-stat-sub">Type SOPs, publish, and auto-grade</div>
          </div>
          <div className="landing-stat-item stat-emerald">
            <div className="landing-stat-num">
              <CountUp end={5} suffix="★" />
            </div>
            <div className="landing-stat-label">Mentor Task Reviews</div>
            <div className="landing-stat-sub">Daily progress &amp; proof-file audit</div>
          </div>
          <div className="landing-stat-item stat-amber">
            <div className="landing-stat-num">
              <CountUp end={100} suffix="%" />
            </div>
            <div className="landing-stat-label">Verifiable Badges</div>
            <div className="landing-stat-sub">Unique verification hash per credential</div>
          </div>
        </div>
      </section>

      {/* 2. Why Talentry (Colorful Pipeline + Interactive Comparison Cards) */}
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

          <div className="landing-pipeline-banner">
            <div className="landing-pipeline-step">
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="12" fill="#2563EB" fillOpacity="0.14" />
                <rect x="10" y="15" width="20" height="18" rx="4" stroke="#2563EB" strokeWidth="2.5" />
                <path d="M30 21L38 16V32L30 27V21Z" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
              </svg>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>1. Continuous Video</strong>
                <span style={{ fontSize: 12.5, color: '#475569' }}>Recorded directly via webcam</span>
              </div>
            </div>

            <div className="landing-pipeline-step">
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="12" fill="#7C3AED" fillOpacity="0.14" />
                <path d="M13 18H35M13 24H29M13 30H23" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="33" cy="30" r="4" stroke="#7C3AED" strokeWidth="2.5" />
              </svg>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>2. Timestamped Sentences</strong>
                <span style={{ fontSize: 12.5, color: '#475569' }}>Gemini transcribes every action</span>
              </div>
            </div>

            <div className="landing-pipeline-step">
              <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="12" fill="#059669" fillOpacity="0.14" />
                <path d="M24 11L35 16V24C35 30.6 30.3 36.2 24 38C17.7 36.2 13 30.6 13 24V16L24 11Z" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M19 24L22.5 27.5L30 20" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div>
                <strong style={{ display: 'block', fontSize: 14.5 }}>3. Rubric &amp; SOP Score</strong>
                <span style={{ fontSize: 12.5, color: '#475569' }}>Verified pass/fail &amp; exact proof</span>
              </div>
            </div>
          </div>

          <div className="landing-compare-grid">
            <div className="landing-compare-card legacy" onMouseMove={handleCardMove} onMouseLeave={handleCardLeave}>
              <h3 style={{ margin: 0, fontSize: '18px', color: '#be123c' }}>
                ❌ Traditional Hiring
              </h3>
              <ul className="landing-compare-list">
                <li><span>•</span><span><strong>Paper Bias:</strong> Hands-on talent gets filtered out by plain CVs.</span></li>
                <li><span>•</span><span><strong>Blind Onboarding:</strong> No proof of tool safety before day one.</span></li>
                <li><span>•</span><span><strong>Messy Tracking:</strong> Tasks &amp; claims lost in WhatsApp &amp; Excel.</span></li>
              </ul>
            </div>

            <div className="landing-compare-card solution" onMouseMove={handleCardMove} onMouseLeave={handleCardLeave}>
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

      {/* 3. How It Works */}
      <section id="how-it-works" className="landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">How It Works</div>
            <h2 className="landing-section-title">From Camera Demo to Paid Placement in 3 Steps</h2>
          </div>

          <div className="landing-steps-grid">
            <div className="landing-step-card step-blue" onMouseMove={handleCardMove} onMouseLeave={handleCardLeave}>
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

            <div className="landing-step-card step-violet" onMouseMove={handleCardMove} onMouseLeave={handleCardLeave}>
              <div className="landing-step-graphic" style={{ background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)' }}>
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

            <div className="landing-step-card step-emerald" onMouseMove={handleCardMove} onMouseLeave={handleCardLeave}>
              <div className="landing-step-graphic" style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)' }}>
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

      {/* 4. Feature Spotlight (Interactive 3D Tilt Cards + Shared Element Transition!) */}
      <section id="features" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Platform Capabilities</div>
            <h2 className="landing-section-title">Built for Modern Technical Workforce</h2>
            <p className="landing-section-desc">
              Hover to inspect — click any capability card to expand its full interactive breakdown.
            </p>
          </div>

          <div className="landing-passport-spotlight">
            <img src="/images/tvet-passport.jpg" alt="Verified Digital Skill Passport" className="landing-passport-img" />
            <div className="landing-passport-body">
              <span className="landing-pill" style={{ width: 'fit-content', marginBottom: 10 }}>
                🛡️ Verified Digital Skill Passport
              </span>
              <h3 style={{ margin: '0 0 8px', fontSize: '21px' }}>Tamper-Proof Credentials Backed by AI &amp; Mentors</h3>
              <p style={{ margin: 0, color: '#475569', fontSize: '14.5px', lineHeight: 1.6 }}>
                Every SkillCam assessment, 5-star mentor task review, and earned badge builds a portable portfolio with a unique verification link for future employers.
              </p>
            </div>
          </div>

          <div className="landing-features-grid">
            {FEATURE_CARDS.map((feat) => (
              <button
                key={feat.id}
                type="button"
                className="landing-feature-card landing-spotlight-card"
                style={{
                  '--card-accent': feat.accent,
                  '--card-bg': feat.gradient,
                  '--card-border': feat.border,
                }}
                onMouseMove={handleCardMove}
                onMouseLeave={handleCardLeave}
                onClick={(e) => openFeatureDetail(feat, e)}
              >
                <div className="landing-feature-top-row">
                  <div className="landing-feature-badge" style={{ background: feat.gradient, borderColor: feat.border }}>
                    {feat.icon}
                  </div>
                  <span className="landing-feature-tag" style={{ color: feat.accent, background: feat.gradient }}>
                    {feat.badgeText}
                  </span>
                </div>
                <h3 style={{ margin: '0 0 6px', fontSize: '16px', color: '#0f172a' }}>{feat.title}</h3>
                <p style={{ margin: 0, color: '#64748b', lineHeight: 1.5, fontSize: '13.5px' }}>
                  {feat.shortDesc}
                </p>
                <span className="landing-feature-reveal" style={{ color: feat.accent }}>
                  Inspect capability →
                </span>
              </button>
            ))}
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

              <Link
                to={roleData.ctaTo}
                className="landing-btn-primary landing-magnetic-btn"
                onMouseMove={handleMagneticMove}
                onMouseLeave={handleMagneticLeave}
              >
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

      {/* 6. Interactive FAQ Accordion (折叠展开 + 图标形变) */}
      <section id="faq" className="landing-section">
        <div className="landing-container" style={{ maxWidth: 860 }}>
          <div className="landing-section-header">
            <div className="landing-section-eyebrow">Common Questions</div>
            <h2 className="landing-section-title">Everything You Need to Know</h2>
          </div>

          <div className="landing-faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className={`landing-faq-item ${isOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="landing-faq-trigger"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <span className="landing-faq-icon" aria-hidden="true">+</span>
                  </button>
                  <div className="landing-faq-panel">
                    <div className="landing-faq-panel-inner">{item.a}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Final CTA Banner (Cursor-Reactive Glow) */}
      <section className="landing-cta-banner" onMouseMove={handlePointerSpotlight}>
        <div className="landing-container" style={{ position: 'relative', zIndex: 2 }}>
          <h2 style={{ fontSize: 'clamp(26px, 4vw, 36px)', fontWeight: 800, margin: '0 0 14px' }}>
            Ready to Show Your Skills &amp; Land the Role?
          </h2>
          <p style={{ fontSize: '16px', color: '#cbd5e1', maxWidth: 580, margin: '0 auto 28px', lineHeight: 1.6 }}>
            Join Talentry today for AI-powered practical skill verification and end-to-end internship management.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
            <Link
              to="/register?role=student"
              className="landing-btn-primary landing-magnetic-btn"
              style={{ padding: '12px 28px', fontSize: '15px' }}
              onMouseMove={handleMagneticMove}
              onMouseLeave={handleMagneticLeave}
            >
              🎓 Start as Student
            </Link>
            <Link
              to="/register?role=company"
              className="landing-btn-secondary landing-magnetic-btn"
              style={{ padding: '12px 28px', fontSize: '15px' }}
              onMouseMove={handleMagneticMove}
              onMouseLeave={handleMagneticLeave}
            >
              🏢 Hire Verified Talent
            </Link>
          </div>
        </div>
      </section>

      {/* 8. Footer */}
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

      {/* Shared Element Transition Modal (共享元素转场详情弹窗) */}
      {selectedFeature && (
        <div className="landing-shared-backdrop" onClick={() => setSelectedFeature(null)}>
          <div
            className="landing-shared-sheet"
            style={{
              '--origin-x': `${modalOrigin?.x ?? 0}px`,
              '--origin-y': `${modalOrigin?.y ?? 0}px`,
              '--sheet-accent': selectedFeature.accent,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="landing-shared-hero" style={{ background: selectedFeature.gradient, borderBottom: `1px solid ${selectedFeature.border}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div className="landing-shared-icon">{selectedFeature.icon}</div>
                <div>
                  <span className="landing-feature-tag" style={{ color: selectedFeature.accent, background: '#ffffff', border: `1px solid ${selectedFeature.border}` }}>
                    {selectedFeature.badgeText}
                  </span>
                  <h2 style={{ margin: '6px 0 2px', fontSize: '24px', color: '#0f172a' }}>{selectedFeature.title}</h2>
                  <p style={{ margin: 0, fontSize: '13.5px', color: '#475569', fontWeight: 500 }}>{selectedFeature.tagline}</p>
                </div>
              </div>
              <button
                type="button"
                className="landing-shared-close"
                aria-label="Close detail"
                onClick={() => setSelectedFeature(null)}
              >
                ✕
              </button>
            </div>

            <div className="landing-shared-body">
              <p style={{ margin: '0 0 18px', fontSize: '15px', lineHeight: 1.7, color: '#334155' }}>
                {selectedFeature.details}
              </p>

              <div style={{ fontSize: '12.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', marginBottom: 10 }}>
                Key Capabilities
              </div>
              <ul className="landing-shared-list">
                {selectedFeature.highlights.map((h, i) => (
                  <li key={i}>
                    <span style={{ color: selectedFeature.accent, fontWeight: 800 }}>✓</span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
                <button type="button" className="landing-btn-secondary" onClick={() => setSelectedFeature(null)}>
                  Close
                </button>
                <Link
                  to={selectedFeature.ctaTo}
                  className="landing-btn-primary"
                  style={{ background: selectedFeature.accent }}
                >
                  {selectedFeature.ctaLabel} →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
