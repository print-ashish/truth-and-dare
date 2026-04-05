import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { db } from '../lib/firebase';
import { collection, addDoc, query, where, onSnapshot, orderBy, serverTimestamp } from 'firebase/firestore';
import { Send, CheckCircle2, ChevronLeft, Heart, FireExtinguisher, Zap } from 'lucide-react';

export default function PublicProfile() {
  const { userId } = useParams();
  const [formData, setFormData] = useState({ message: '', type: 'truth' });
  const [completed, setCompleted] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const q = query(
      collection(db, 'challenges'),
      where('creatorId', '==', userId),
      where('status', '==', 'completed'),
      orderBy('respondedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setCompleted(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (err) => {
      console.error("Firestore error:", err);
      setError(err.message);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.message.trim()) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'challenges'), {
        creatorId: userId,
        type: formData.type,
        message: formData.message,
        status: 'pending',
        timestamp: serverTimestamp()
      });
      setSuccess(true);
      setFormData({ ...formData, message: '' });
      setTimeout(() => setSuccess(false), 4000);
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setSending(false);
    }
  };

  if (loading) return (
    <div className="app-shell justify-center fade-up">
      <Zap className="opacity-10 animate-pulse text-primary" size={80} />
      <span className="text-[12px] font-black tracking-widest uppercase opacity-20">Loading...</span>
    </div>
  );

  return (
    <div className="app-shell fade-up">
      <header style={{ width: '100%' }}>
         <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Link to="/" className="item-badge" style={{ background: '#000', border: '1px solid #333', textDecoration: 'none', color: '#fff', display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>
              <ChevronLeft size={12} /> GET YOUR LINK
            </Link>
         </div>
         <h1>Go Anonymous</h1>
         <p className="subtitle mx-auto">Send an anonymous truth or dare. Your identity is hidden from the receiver.</p>
      </header>

      <div className="card">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', width: '100%', marginBottom: '1rem' }}>
          <button 
            type="button"
            onClick={() => setFormData({ ...formData, type: 'truth' })}
            className={`btn ${formData.type === 'truth' ? 'btn-p' : 'btn-s'}`}
            style={{ fontSize: '0.8rem', height: '3.5rem' }}
          >
            TRUTH
          </button>
          <button 
            type="button"
            onClick={() => setFormData({ ...formData, type: 'dare' })}
            className={`btn ${formData.type === 'dare' ? 'btn-p' : 'btn-s'}`}
            style={{ fontSize: '0.8rem', height: '3.5rem' }}
          >
            DARE
          </button>
        </div>

        <textarea 
          placeholder={`Type your anonymous ${formData.type}...`}
          value={formData.message}
          onChange={(e) => setFormData({ ...formData, message: e.target.value })}
          required
          maxLength={200}
        />
        
        <button 
          onClick={handleSubmit}
          disabled={sending || success || !formData.message.trim()}
          className="btn btn-p"
        >
          {success ? "MESSAGE SENT!" : "SEND ANONYMOUS"}
        </button>
      </div>

      <div className="feed py-12">
        <div className="divider">
          <div className="divider-line"></div>
          <p className="divider-text">RESPONSE HISTORY</p>
          <div className="divider-line"></div>
        </div>

        {error && error.includes("index") ? (
          <div className="card" style={{ border: '2px solid var(--primary)', background: 'rgba(255,0,128,0.05)' }}>
             <p className="text-[10px] font-black text-primary uppercase tracking-widest text-center">Setup Required</p>
             <p className="text-sm text-dim mb-8 text-center leading-relaxed">Firestore needs an index to show response history.</p>
             <a href={error.match(/https?:\/\/[^\s]+/)?.[0]} target="_blank" className="btn btn-p" style={{ fontSize: '0.8rem', height: '3.5rem' }}>
                CLICK TO CREATE INDEX
             </a>
          </div>
        ) : (
          completed.length === 0 ? (
            <div className="item opacity-10 py-20">
               <FireExtinguisher size={80} />
               <p className="item-badge">THE TIMELINE IS EMPTY...</p>
            </div>
          ) : (
            completed.map(c => (
              <div key={c.id} className="item">
                 <span className={`item-badge ${c.type === 'truth' ? '' : 'bg-secondary'}`} style={{ background: c.type === 'dare' ? 'var(--accent)' : '' }}>{c.type}</span>
                 <p className="item-msg">"{c.message}"</p>
                 <div className="item-reply">
                   <h4 className="text-[10px] font-black text-white/50 uppercase tracking-widest mb-4">CREATOR RESPONDED:</h4>
                   {c.responseImage && <img src={c.responseImage} alt="Response" style={{ width: '100%', borderRadius: '1.5rem', marginBottom: '2rem', boxShadow: '0 20px 40px rgba(0,0,0,0.5)' }} />}
                   <p>"{c.response}"</p>
                 </div>
              </div>
            ))
          )
        )}
      </div>
    </div>
  );
}
