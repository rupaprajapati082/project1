import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './Login.css';

export default function Login({ onBackHome }) {
    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const { login, register } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            if (isSignUp) {
                if (password !== confirmPassword) throw new Error('Passwords do not match');
                await register(email, username, password);
            } else {
                await login(email, password);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const switchMode = () => {
        setIsSignUp(!isSignUp);
        setError('');
        setEmail('');
        setPassword('');
        setUsername('');
        setConfirmPassword('');
    };

    return (
        <div className="auth-bg">
            {/* Animated particles overlay */}
            <div className="particles">
                {Array.from({ length: 20 }).map((_, i) => (
                    <div key={i} className="particle" style={{
                        left: `${Math.random() * 100}%`,
                        animationDelay: `${Math.random() * 8}s`,
                        animationDuration: `${6 + Math.random() * 6}s`,
                        width: `${2 + Math.random() * 4}px`,
                        height: `${2 + Math.random() * 4}px`,
                    }} />
                ))}
            </div>

            {/* Back to Home link */}
            <button className="back-home-link" onClick={onBackHome}>
                ← Back to Home
            </button>

            {/* Auth Card */}
            <div className="auth-card">
                {/* Logo */}
                <div className="auth-logo">
                    <span className="auth-logo-icon">⚡</span>
                    <span className="auth-logo-text">RealFinance</span>
                </div>

                <h1 className="auth-title">
                    {isSignUp ? 'Create your account' : 'Welcome to RealFinance'}
                </h1>

                {!isSignUp && (
                    <p className="auth-switch-text">
                        Don't have an account yet?{' '}
                        <button className="auth-link" onClick={switchMode}>Sign up.</button>
                    </p>
                )}

                {isSignUp && (
                    <p className="auth-switch-text">
                        Already have an account?{' '}
                        <button className="auth-link" onClick={switchMode}>Login.</button>
                    </p>
                )}

                {error && (
                    <div className="auth-error">
                        <span>⚠️ {error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="auth-form">
                    <div className="auth-field">
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Email"
                            required
                            autoComplete="email"
                        />
                    </div>

                    {isSignUp && (
                        <div className="auth-field">
                            <input
                                id="username"
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Username"
                                required
                                autoComplete="username"
                            />
                        </div>
                    )}

                    <div className="auth-field">
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password"
                            required
                            autoComplete={isSignUp ? 'new-password' : 'current-password'}
                        />
                    </div>

                    {isSignUp && (
                        <div className="auth-field">
                            <input
                                id="confirmPassword"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Confirm Password"
                                required
                                autoComplete="new-password"
                            />
                        </div>
                    )}

                    <button type="submit" disabled={loading} className="auth-submit-btn">
                        {loading ? (
                            <span className="btn-spinner"></span>
                        ) : (
                            isSignUp ? 'Create Account' : 'Login'
                        )}
                    </button>
                </form>

                {!isSignUp && (
                    <p className="auth-forgot">
                        Forgot your password?{' '}
                        <button className="auth-link">Reset here.</button>
                    </p>
                )}

                <div className="auth-demo">
                    <div className="demo-divider"><span>Demo Credentials</span></div>
                    <div className="demo-info">
                        <span>📧 demo@example.com</span>
                        <span>🔑 demo123</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
