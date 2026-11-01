import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import myImage from "../assets/vegiee.jpg";
import { register } from "../api";
import "./Signup.css";

const REQUIRED_MARK = "*";

const RegisterPage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    userType: 'Donor',
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "phoneNumber") {
      const digitsOnly = value.replace(/\D/g, "");
      setFormData(prev => ({
        ...prev,
        [name]: digitsOnly.slice(0, 10)
      }));
      return;
    }

    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!/^[0-9]{10}$/.test(formData.phoneNumber)) {
      setErrorMessage("Phone number must be exactly 10 digits");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setErrorMessage("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phoneNumber,
        password: formData.password,
        role: formData.userType,
        joined: new Date().toLocaleDateString(),
      });

      setSubmitting(false);

      if (!res || !res.user) {
        setErrorMessage(res?.error || "Registration failed. Please try again.");
        return;
      }

      if (formData.userType === "Donor") {
        navigate("/donor");
      } else if (formData.userType === "Receiver") {
        navigate("/receiver");
      } else if (formData.userType === "Volunteer") {
        navigate("/volunteer");
      } else {
        navigate("/dashboard");
      }
    } catch (error) {
      setSubmitting(false);
      setErrorMessage(error.message || "Registration failed. Please try again.");
    }
  };

  return (
    <div className="signup-container">
      {/* Left Column: Background Image with Overlay Text */}
      <aside className="signup-overlay">
        <img
          src={myImage}
          alt="Street food community sharing"
          className="signup-overlay-img"
        />
        <div className="signup-overlay-content">
          <h1 className="signup-overlay-title">We can end hunger together</h1>
          <p className="signup-overlay-subtitle">
            Connecting surplus food from donors to communities and shelters in real-time.
          </p>
        </div>
      </aside>

      {/* Right Column: Registration Form */}
      <main className="signup-form-column">
        <div className="signup-form-wrapper">
          <h2 className="signup-title">Create an Account</h2>
          <p className="signup-subtitle">Join the mission to eliminate food waste</p>

          <div className="signup-role-container">
            <label className="signup-label">I Want To {REQUIRED_MARK}</label>

            <div className="signup-role-buttons">
              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, userType: "Donor" }))}
                className={`signup-role-btn ${formData.userType === "Donor" ? "active-donor" : ""}`}
              >
                🍱 Donate Food
              </button>

              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, userType: "Receiver" }))}
                className={`signup-role-btn ${formData.userType === "Receiver" ? "active-receiver" : ""}`}
              >
                🍽 NGO / Shelter
              </button>

              <button
                type="button"
                onClick={() => setFormData(prev => ({ ...prev, userType: "Volunteer" }))}
                className={`signup-role-btn ${formData.userType === "Volunteer" ? "active-volunteer" : ""}`}
              >
                👤 Volunteer
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="signup-form">
            {/* Full Name Input */}
            <div className="signup-input-group">
              <label htmlFor="fullName" className="signup-label">Full Name {REQUIRED_MARK}</label>
              <input
                type="text"
                id="fullName"
                name="fullName"
                placeholder="Enter your full name"
                value={formData.fullName}
                onChange={handleChange}
                required
                className="signup-input"
              />
            </div>

            {/* Email Input */}
            <div className="signup-input-group">
              <label htmlFor="email" className="signup-label">Email Address {REQUIRED_MARK}</label>
              <input
                type="email"
                id="email"
                name="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleChange}
                required
                className="signup-input"
              />
            </div>

            {/* Phone Number Input */}
            <div className="signup-input-group">
              <label htmlFor="phoneNumber" className="signup-label">Phone Number {REQUIRED_MARK}</label>
              <input
                type="tel"
                id="phoneNumber"
                name="phoneNumber"
                placeholder="10-digit mobile number"
                value={formData.phoneNumber}
                onChange={handleChange}
                required
                className="signup-input"
              />
            </div>

            {/* Password Input */}
            <div className="signup-input-group">
              <label htmlFor="password" className="signup-label">Password {REQUIRED_MARK}</label>
              <input
                type="password"
                id="password"
                name="password"
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                required
                className="signup-input"
              />
            </div>

            {/* Confirm Password Input */}
            <div className="signup-input-group">
              <label htmlFor="confirmPassword" className="signup-label">Confirm Password {REQUIRED_MARK}</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                placeholder="Confirm password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                className="signup-input"
              />
            </div>

            {errorMessage && (
              <div style={{
                color: '#b91c1c',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                padding: '10px 12px',
                borderRadius: '8px',
                fontSize: '0.88rem',
                fontWeight: '600'
              }}>
                {errorMessage}
              </div>
            )}

            {/* Submit Button */}
            <button type="submit" className="signup-submit-btn" disabled={submitting}>
              {submitting ? "Creating Account..." : "Register"}
            </button>
          </form>

          {/* Login Redirection link */}
          <p className="signup-footer-text">
            Already have an account? <Link to="/login" className="signup-link">Login</Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default RegisterPage;
