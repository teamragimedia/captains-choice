import { useState } from "react";
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
} from "firebase/auth";
import { auth } from "./firebase";

export default function PhoneOtpTest() {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const sendOTP = async () => {
    try {
      setLoading(true);
      setMessage("");

      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(
          auth,
          "recaptcha-container",
          { size: "normal" },
        );
      }

      await window.recaptchaVerifier.render();

      const result = await signInWithPhoneNumber(
        auth,
        phone,
        window.recaptchaVerifier,
      );

      setConfirmation(result);
      setMessage("OTP sent successfully!");
    } catch (error) {
      console.error(error);
      window.recaptchaVerifier?.clear();
      window.recaptchaVerifier = null;
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    try {
      setLoading(true);

      const result = await confirmation.confirm(otp);

      const user = result.user;
      const token = await user.getIdToken();

      console.log("Firebase UID:", user.uid);
      console.log("Verified phone:", user.phoneNumber);
      console.log("Firebase ID Token:", token);

      setMessage("Phone verified successfully!");

      await signOut(auth);

      setConfirmation(null);
      setOtp("");
    } catch (error) {
      console.error(error);
      setMessage("OTP verification failed: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 space-y-4">
      <h2 className="text-2xl font-bold">Captain's Choice OTP Test</h2>

      {!confirmation ? (
        <>
          <input
            type="tel"
            placeholder="+919876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border rounded-lg p-3"
          />

          <button
            onClick={sendOTP}
            disabled={loading}
            className="w-full bg-black text-white p-3 rounded-lg"
          >
            {loading ? "Sending..." : "Send OTP"}
          </button>
        </>
      ) : (
        <>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            className="w-full border rounded-lg p-3"
          />

          <button
            onClick={verifyOTP}
            disabled={loading || otp.length !== 6}
            className="w-full bg-black text-white p-3 rounded-lg"
          >
            {loading ? "Verifying..." : "Verify OTP"}
          </button>
        </>
      )}

      <div id="recaptcha-container"></div>

      {message && <p>{message}</p>}
    </div>
  );
}
