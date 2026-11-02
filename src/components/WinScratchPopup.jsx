import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function WinScratchPopup({ onReveal, onClose }) {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1500 }}
    >
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.35)' }} onClick={onClose} />

      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        style={{ width: 380, maxWidth: '92%', borderRadius: 16, background: '#fff', padding: 24, boxShadow: '0 15px 40px rgba(0,0,0,0.18)', zIndex: 1600, textAlign: 'center' }}
      >
        <div style={{ fontSize: 44, marginBottom: 8 }}>🎁</div>
        <h3 style={{ margin: 0, fontSize: 20, color: '#0f172a', fontWeight: 800 }}>Donation Successful!</h3>
        <p style={{ color: '#475569', marginTop: 8, fontSize: 14 }}>You unlocked an exclusive reward scratch card for your kindness.</p>

        <div style={{ display: 'flex', gap: 10, marginTop: 18, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button onClick={onReveal} style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '11px 18px', borderRadius: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
            ✨ Reveal Reward
          </button>
          <button onClick={() => { onClose(); navigate("/donor"); }} style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', padding: '11px 16px', borderRadius: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
            ← Back to Dashboard
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
