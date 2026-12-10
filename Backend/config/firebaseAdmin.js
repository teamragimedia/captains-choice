const admin = require("firebase-admin");
const fs = require("fs");
const path = require("path");

let serviceAccount;
let credentialSource;

try {
  const encodedCredentials = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;

  if (encodedCredentials) {
    // Hostinger production credentials
    const decodedCredentials = Buffer.from(
      encodedCredentials.trim(),
      "base64",
    ).toString("utf8");

    serviceAccount = JSON.parse(decodedCredentials);
    credentialSource = "Hostinger environment variable";
  } else {
    // Local development credentials
    const localCredentialsPath = path.join(
      __dirname,
      "firebase-service-account.json",
    );

    if (!fs.existsSync(localCredentialsPath)) {
      throw new Error(
        "Firebase credentials missing. Configure FIREBASE_SERVICE_ACCOUNT_BASE64 in Hostinger.",
      );
    }

    serviceAccount = require(localCredentialsPath);
    credentialSource = "Local service-account JSON";
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }

  console.log("Firebase Admin initialized successfully.");
  console.log("Firebase credential source:", credentialSource);
} catch (error) {
  console.error("Firebase Admin initialization failed:", error.message);
  throw error;
}

module.exports = admin;
