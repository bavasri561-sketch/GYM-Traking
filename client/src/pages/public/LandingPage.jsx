import React, { useState, useEffect } from 'react';
import { Dumbbell, TrendingDown, CheckCircle, ArrowRight, Sparkles, Mail, Phone, MapPin, Instagram, Facebook, Twitter } from 'lucide-react';
import { API_BASE } from '../../config/api';

export default function LandingPage({ setTab }) {
  const [plans, setPlans] = useState([]);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const res = await fetch(`${API_BASE}/memberships/plans`);
      const data = await res.json();
      if (data.success) setPlans(data.plans);
    } catch (err) {
      // Offline fallback plans
      setPlans([
        { id: 1, name: 'Monthly Starter', price: 29.99, duration_months: 1, features: ['Gym Floor Access', 'Locker Room', '1 Complimentary Fitness Assessment'] },
        { id: 2, name: 'Semi-Annual Shred', price: 149.99, duration_months: 6, features: ['Gym Floor Access', 'Locker Room', 'All Group Fitness Classes', '2 Personal Training Sessions'] },
        { id: 3, name: 'Annual Elite', price: 249.99, duration_months: 12, features: ['Full Multi-club Gym Access', 'Unlimited Group Fitness Classes', '6 Personal Training Sessions', 'Free Smoothies', 'Customized Diet Plan'] }
      ]);
    }
  };

  return (
    <div style={{ flex: 1 }}>
      <section className="hero-section">
        <div className="hero-text">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-secondary)', fontWeight: 'bold', fontSize: '0.95rem', marginBottom: '14px' }}>
            <Sparkles size={18} /> ELEVATE YOUR ATHLETIC PERFORMANCE
          </div>
          <h1>Shape Your Body,<br />Track Your Power.</h1>
          <p>Pulse Gym delivers premium, state-of-the-art conditioning facilities integrated with real-time biometric and workout indicators. Create personalized goals, log exercise milestones, and monitor your athletic evolution on premium dashboards.</p>
          <div style={{ display: 'flex', gap: '16px' }}>
            <button className="btn-glow btn-primary-neon" onClick={() => setTab('register')}>
              Start Free Trial <ArrowRight size={18} />
            </button>
            <button className="btn-glow btn-outline-glass" onClick={() => {
              const el = document.getElementById('pricing-anchor');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}>
              Explore Plans
            </button>
          </div>
        </div>

        <div className="floating-cards-showcase">
          <div className="glass-card glass-card-neon-purple" style={{ padding: '24px', maxWidth: '380px', transform: 'rotate(-2deg)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <Dumbbell className="neon-text-purple" size={24} />
                <div>
                  <h4 style={{ fontSize: '1rem' }}>Chest Workout</h4>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Today at 8:15 AM</span>
                </div>
              </div>
              <span className="status-pill active" style={{ height: 'fit-content' }}>Completed</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Incline Dumbbell Press</span>
                <span style={{ fontWeight: 'bold' }}>4 Sets x 10 Reps (55 lbs)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Overhead Barbell Press</span>
                <span style={{ fontWeight: 'bold' }}>3 Sets x 8 Reps (95 lbs)</span>
              </div>
            </div>
          </div>

          <div className="glass-card glass-card-neon-cyan" style={{ padding: '24px', maxWidth: '340px', transform: 'rotate(3deg)', alignSelf: 'flex-end', marginTop: '-30px', zIndex: 2 }}>
            <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
              <div className="icon-box icon-box-cyan">
                <TrendingDown size={20} />
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Current Progress</span>
                <h3 style={{ fontSize: '1.4rem', fontFamily: 'var(--font-display)' }}>181.2 <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>lbs</span></h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--success)' }}>↓ 3.8 lbs down this month</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing section */}
      <section id="pricing-anchor" style={{ padding: '60px 5% 100px 5%', background: 'rgba(241, 245, 249, 0.72)' }}>
        <div style={{ textAlign: 'center', marginBottom: '50px' }}>
          <h2 style={{ fontSize: '2.5rem', marginBottom: '12px' }}>Choose Your Power Package</h2>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '600px', margin: '0 auto' }}>Flexible plans built for long-term health tracking. Upgrade or modify your billing portal anytime.</p>
        </div>

        <div className="landing-plan-grid">
          {plans.map((p, idx) => (
            <div key={p.id} className={`glass-card ${idx === 2 ? 'glass-card-neon-purple' : 'glass-card-neon-cyan'}`} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              {idx === 2 && <span className="status-pill active" style={{ position: 'absolute', top: '15px', right: '15px', background: 'var(--accent-primary)', color: 'var(--text-primary)', border: 'none' }}>Best Value</span>}
              <div>
                <span style={{ color: 'var(--accent-secondary)', fontWeight: 'bold', fontSize: '0.8rem', textTransform: 'uppercase' }}>Plan {idx + 1}</span>
                <h3 style={{ fontSize: '1.6rem', marginTop: '4px', marginBottom: '14px' }}>{p.name}</h3>
                
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '20px' }}>
                  <span style={{ fontSize: '2.2rem', fontWeight: '800', fontFamily: 'var(--font-display)' }}>LKR {Number(p.price).toLocaleString('en-LK')}</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>/ {p.duration_months} Month{p.duration_months > 1 ? 's' : ''}</span>
                </div>

                <div style={{ height: '1px', background: 'var(--glass-border)', margin: '20px 0' }} />
                
                <ul className="feature-list">
                  {p.features && p.features.map((f, i) => (
                    <li key={i}><CheckCircle size={16} className="neon-text-cyan" /> {f}</li>
                  ))}
                </ul>
              </div>

              <button className={`btn-glow ${idx === 2 ? 'btn-primary-neon' : 'btn-outline-glass'}`} style={{ width: '100%', marginTop: '30px' }} onClick={() => setTab('register')}>
                Secure Access <ArrowRight size={16} />
              </button>
            </div>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-glow footer-glow-purple" />
        <div className="footer-glow footer-glow-cyan" />

        <div className="footer-content">
          <div className="footer-brand-column">
            <div className="footer-brand">
              <Dumbbell className="neon-text-purple" size={30} />
              <span>PULSE<span className="neon-text-cyan">GYM</span></span>
            </div>
            <p>Train smarter, stay consistent, and track every step of your fitness journey with one powerful gym platform.</p>
            <div className="footer-socials">
              <a href="https://www.instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={18} /></a>
              <a href="https://www.facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook"><Facebook size={18} /></a>
              <a href="https://www.twitter.com" target="_blank" rel="noreferrer" aria-label="Twitter"><Twitter size={18} /></a>
            </div>
          </div>

          <div className="footer-column">
            <h4>Quick Links</h4>
            <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Home</button>
            <button onClick={() => document.getElementById('pricing-anchor')?.scrollIntoView({ behavior: 'smooth' })}>Membership Plans</button>
            <button onClick={() => setTab('login')}>Member Login</button>
            <button onClick={() => setTab('register')}>Join Pulse Gym</button>
          </div>

          <div className="footer-column">
            <h4>Our Services</h4>
            <span>Workout Planning</span>
            <span>Progress Tracking</span>
            <span>Trainer Support</span>
            <span>Digital Membership</span>
          </div>

          <div className="footer-column footer-contact">
            <h4>Contact Us</h4>
            <span><MapPin size={17} /> 25 Fitness Avenue, Colombo</span>
            <a href="tel:+94112345678"><Phone size={17} /> +94 74 243 4902 </a>
            <a href="mailto:hello@pulsegym.com"><Mail size={17} /> hello@pulsegym.com</a>
            <div className="footer-hours">Mon–Sat: 5:00 AM – 09:00 PM</div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Pulse Gym. All rights reserved.</span>
          <span>Built for stronger bodies and better habits.</span>
        </div>
      </footer>
    </div>
  );
}

// ============================================================================
// LOGIN PORTAL VIEW
// ============================================================================
