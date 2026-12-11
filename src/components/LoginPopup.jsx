import React, { useState, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { auth } from "../firebase";
import "../styles/LoginPopup.css";
import logo from "../assets/logo1.png";
import groceryImage from "../assets/grocery-DzujNjWf.png";
import { useNavigate } from "react-router-dom";
import { PublicAPI } from "../api";

const LoginPopup = ({ isOpen, onClose }) => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [firebaseIdToken, setFirebaseIdToken] = useState("");

  if (!isOpen) return null;

  const validatePhone = (value) => /^[6-9]\d{9}$/.test(value);

  // ================= RECAPTCHA RESET =================

  const resetRecaptcha = () => {
    if (window.recaptchaVerifier) {
      try {
        window.recaptchaVerifier.clear();
      } catch (error) {
        console.warn("reCAPTCHA cleanup:", error);
      }
    }

    window.recaptchaVerifier = null;
  };

  // ================= RECAPTCHA SETUP =================

  const setupRecaptcha = () => {
    resetRecaptcha();

    window.recaptchaVerifier = new RecaptchaVerifier(auth, "send-otp-button", {
      size: "invisible",
    });

    return window.recaptchaVerifier;
  };

  // ================= SEND OTP =================

  const handleSendOtp = async () => {
    if (!validatePhone(phone)) {
      setMessage("Please enter a valid 10-digit mobile number.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const appVerifier = setupRecaptcha();

      const confirmation = await signInWithPhoneNumber(
        auth,
        "+91" + phone,
        appVerifier,
      );

      window.confirmationResult = confirmation;

      setFirebaseIdToken("");
      setOtp("");
      setStep(2);

      setMessage("OTP sent successfully. Please check your phone.");
    } catch (error) {
      console.error("SEND OTP ERROR:", error);
      resetRecaptcha();

      if (error.code === "auth/invalid-app-credential") {
        setMessage(
          "Firebase could not verify this app. Please check the authorized domain and Firebase API key configuration.",
        );
      } else if (error.code === "auth/unauthorized-domain") {
        setMessage(
          "This website domain is not authorized in Firebase Authentication.",
        );
      } else if (error.code === "auth/billing-not-enabled") {
        setMessage(
          "Firebase billing is not enabled for real SMS authentication.",
        );
      } else if (error.code === "auth/too-many-requests") {
        setMessage("Too many OTP attempts. Please wait before trying again.");
      } else {
        setMessage(error.message || "Failed to send OTP.");
      }
    } finally {
      setLoading(false);
    }
  };

  // ================= VERIFY OTP =================

  const handleVerifyOtp = async () => {
    if (!firebaseIdToken && otp.length !== 6) {
      setMessage("Please enter the 6-digit OTP.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      let idToken = firebaseIdToken;

      // STEP 1: Verify OTP with Firebase
      if (!idToken) {
        if (!window.confirmationResult) {
          throw new Error("Please request a new OTP.");
        }

        const confirmationResult = await window.confirmationResult.confirm(otp);

        const firebaseUser = confirmationResult.user;

        idToken = await firebaseUser.getIdToken(true);

        setFirebaseIdToken(idToken);

        console.log("Firebase UID:", firebaseUser.uid);
        console.log("Verified phone:", firebaseUser.phoneNumber);
      }

      // STEP 2: Verify Firebase token with Node.js backend
      const res = await PublicAPI.post(
        "/auth/firebase-login",
        {},
        {
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        },
      );

      console.log("BACKEND LOGIN RESPONSE:", res.data);

      if (!res.data?.success || !res.data?.token || !res.data?.customerId) {
        throw new Error(res.data?.message || "Backend authentication failed.");
      }

      // STEP 3: Save application JWT and customer ID
      localStorage.setItem("customerId", res.data.customerId);
      localStorage.setItem("token", res.data.token);

      // STEP 4: Update existing AuthContext
      login(res.data.token, res.data.customerId);

      // STEP 5: Clear authentication state
      setFirebaseIdToken("");
      window.confirmationResult = null;
      resetRecaptcha();

      alert("Login successful!");

      // STEP 6: Navigate based on profile status
      if (res.data.isNewUser) {
        navigate("/account");
      } else {
        navigate("/");
      }

      onClose();
    } catch (error) {
      console.error("VERIFY OTP / BACKEND LOGIN ERROR:", error);

      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Login failed. Please try again.";

      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // ================= CHANGE PHONE =================

  const handleChangePhone = () => {
    resetRecaptcha();

    window.confirmationResult = null;

    setStep(1);
    setOtp("");
    setFirebaseIdToken("");
    setMessage("");
  };

  // ================= CLOSE POPUP =================

  const handleClose = () => {
    resetRecaptcha();

    window.confirmationResult = null;

    setStep(1);
    setPhone("");
    setOtp("");
    setMessage("");
    setFirebaseIdToken("");

    onClose();
  };

  return (
    <div className="popup-overlay">
      <div className="popup-container">
        {/* LEFT */}

        <div className="popup-left">
          <div className="logo">
            <img src={logo} alt="logo" className="logo-img" />
          </div>

          <h3>Welcome to Captain’s Choice! Let’s Get Started!</h3>

          {step === 1 && (
            <>
              <label>Enter Phone Number</label>

              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                disabled={loading}
              />

              <button
                id="send-otp-button"
                className="continue-btn"
                onClick={handleSendOtp}
                disabled={loading}
                type="button"
              >
                {loading ? "Sending OTP..." : "Continue"}
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <label>Enter OTP</label>

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                disabled={loading || !!firebaseIdToken}
              />

              <button
                className="continue-btn"
                onClick={handleVerifyOtp}
                disabled={loading || (!firebaseIdToken && otp.length !== 6)}
                type="button"
              >
                {loading
                  ? "Verifying..."
                  : firebaseIdToken
                    ? "Complete Login"
                    : "Verify OTP"}
              </button>

              <button
                type="button"
                onClick={handleChangePhone}
                disabled={loading}
                className="continue-btn"
              >
                Change Phone Number
              </button>
            </>
          )}

          {message && (
            <p className="terms" role="status">
              {message}
            </p>
          )}

          <p className="terms">
            By continuing, you agree to our
            <span> Terms & Privacy Policy</span>
          </p>
        </div>

        {/* RIGHT */}

        <div className="popup-right">
          <img
            src={groceryImage}
            alt="Groceries"
            onError={(e) => {
              console.error("Image failed to load:", e.currentTarget.src);
            }}
          />
        </div>

        <span className="close-btn" onClick={handleClose}>
          ×
        </span>
      </div>
    </div>
  );
};

export default LoginPopup;
