import requireAuth from "../middleware/requireAuth.js";
import {
  loginRateLimiter,
  emailVerificationRateLimiter,
  forgotPasswordRateLimiter,
  signupRateLimiter,
} from "../middleware/rateLimit.js";
import {
  registerUser,
  verifyEmail,
  loginUser,
  logoutUser,
  requestPasswordReset,
  resetPassword,
} from "../services/auth.service.js";
import express from "express";

const router = express.Router();

// Test authentication route
router.get("/test", (req, res) => {
  res.json({
    message: "Authentication route is working!",
  });
});

router.post("/signup", signupRateLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};

    // Check that all three values are strings
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      res.status(400).json({
        message: "Name, email, and password are required",
      });
      return;
    }

    // Remove extra spaces from name and email
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // Check name length
    if (cleanName.length < 2 || cleanName.length > 100) {
      res.status(400).json({
        message: "Name must be between 2 and 100 characters",
      });
      return;
    }

    // Check email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(cleanEmail)) {
      res.status(400).json({
        message: "Please enter a valid email address",
      });
      return;
    }

    // Check password length
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({
        message: "Password must be between 8 and 128 characters",
      });
      return;
    }

    const user = await registerUser(cleanName, cleanEmail, password);

    res.status(201).json({
      message: "User registered successfully",
      user,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Email already registered"
    ) {
      res.status(409).json({ message: error.message });
      return;
    }

    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

router.post("/verify-email", emailVerificationRateLimiter, async (req, res) => {
  try {
    const { email, code } = req.body;

    if (
  typeof email !== "string" ||
  typeof code !== "string" ||
  !email.trim() ||
  !/^\d{6}$/.test(code)
) {
  res.status(400).json({
    message: "A valid email and 6-digit verification code are required",
  });
  return;
}

const cleanEmail = email.trim().toLowerCase();

   await verifyEmail(cleanEmail, code);

    res.status(200).json({
      message: "Email verified successfully",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Invalid or expired verification code"
    ) {
      res.status(400).json({ message: error.message });
      return;
    }

    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
});
router.post("/login", loginRateLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
  typeof email !== "string" ||
  typeof password !== "string" ||
  !email.trim() ||
  !password
) {
  res.status(400).json({
    message: "Valid email and password are required",
  });
  return;
}

    const user = await loginUser(email, password);

        res.status(200).json({
      message: "Login successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      sessionToken: user.sessionToken,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "Invalid email or password" ||
        error.message === "Please verify your email before logging in")
    ) {
      res.status(401).json({ message: error.message });
      return;
    }

    console.error(error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.status(200).json({
    message: "You are authenticated",
    user: {
      id: res.locals.userId,
      name: res.locals.userName,
      email: res.locals.userEmail,
    },
  });
});


router.post("/logout", requireAuth, async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const sessionToken = authHeader.split(" ")[1];

    if (!sessionToken) {
      res.status(401).json({
        message: "Invalid authentication token",
      });
      return;
    }

    await logoutUser(sessionToken);

    res.status(200).json({
      message: "Logout successful",
    });
  } catch (error) {
    next(error);
  }
});


router.post("/forgot-password", forgotPasswordRateLimiter, async (req, res, next) => {
  try {
    const { email } = req.body;

    if (typeof email !== "string" || !email.trim()) {
  res.status(400).json({
    message: "Email is required",
  });
  return;
}

const cleanEmail = email.trim().toLowerCase();

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (!emailRegex.test(cleanEmail)) {
  res.status(400).json({
    message: "Please enter a valid email address",
  });
  return;
}

    await requestPasswordReset(cleanEmail);

    res.status(200).json({
      message: "If an account exists with this email, a password reset link has been sent.",
    });
  } catch (error) {
    next(error);
  }
});


router.post("/reset-password", async (req, res, next) => {
  try {
    const { resetToken, newPassword } = req.body;

    if (
  typeof resetToken !== "string" ||
  typeof newPassword !== "string" ||
  !resetToken.trim() ||
  !newPassword
) {
  res.status(400).json({
    message: "Reset token and new password are required",
  });
  return;
}

if (newPassword.length < 8 || newPassword.length > 128) {
  res.status(400).json({
    message: "Password must be between 8 and 128 characters",
  });
  return;
}

    await resetPassword(resetToken, newPassword);

    res.status(200).json({
      message: "Password reset successful",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Invalid or expired reset token"
    ) {
      res.status(400).json({ message: error.message });
      return;
    }

    next(error);
  }
});


export default router;

