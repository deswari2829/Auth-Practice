import bcrypt from "bcrypt";
import crypto from "node:crypto";
import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app.js";
import pool from "../db.js";

describe("Authentication API", () => {
  it("should confirm that the authentication route is working", async () => {
    const response = await request(app).get("/api/auth/test");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      message: "Authentication route is working!",
    });
  });
    it("should reject an invalid email during signup", async () => {
    const response = await request(app)
      .post("/api/auth/signup")
      .send({
        name: "Test User",
        email: "not-an-email",
        password: "TestPass123",
      });

    expect(response.status).toBe(400);

    expect(response.body.message).toBe(
      "Please enter a valid email address"
    );
  });

  it("should reject a short password during signup", async () => {
  const response = await request(app)
    .post("/api/auth/signup")
    .send({
      name: "Test User",
      email: "password-test@example.com",
      password: "abc",
    });

  expect(response.status).toBe(400);

  expect(response.body.message).toBe(
    "Password must be between 8 and 128 characters"
  );
});
it("should reject login when email and password are missing", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({});

  expect(response.status).toBe(400);

  expect(response.body.message).toBe(
    "Valid email and password are required"
  );
});
it("should reject access to protected route without a token", async () => {
  const response = await request(app).get("/api/auth/me");

  expect(response.status).toBe(401);

  expect(response.body.message).toBe("Authentication required");
});

it("should register a user and save them in the test database", async () => {
  const email = `signup-test-${Date.now()}@example.com`;

  try {
    const response = await request(app)
      .post("/api/auth/signup")
      .send({
        name: "Database Test",
        email,
        password: "TestPass123",
      });

    expect(response.status).toBe(201);
    expect(response.body.message).toBe("User registered successfully");

    const userResult = await pool.query(
      "SELECT id, name, email FROM users WHERE email = $1",
      [email]
    );

    expect(userResult.rows.length).toBe(1);
    expect(userResult.rows[0].name).toBe("Database Test");

    const tokenResult = await pool.query(
      "SELECT id FROM email_verification_tokens WHERE user_id = $1",
      [userResult.rows[0].id]
    );

    expect(tokenResult.rows.length).toBe(1);
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
  }
});

it("should reject signup when the email is already registered", async () => {
  const email = `duplicate-test-${Date.now()}@example.com`;

  try {
    const firstResponse = await request(app)
      .post("/api/auth/signup")
      .send({
        name: "Duplicate Test",
        email,
        password: "TestPass123",
      });

    expect(firstResponse.status).toBe(201);

    const secondResponse = await request(app)
      .post("/api/auth/signup")
      .send({
        name: "Duplicate Test",
        email,
        password: "TestPass123",
      });

    expect(secondResponse.status).toBe(409);
    expect(secondResponse.body.message).toBe("Email already registered");
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
  }
});


it("should verify a user's email using a valid code", async () => {
  const email = `verify-test-${Date.now()}@example.com`;
  const code = "123456";

  try {
    const userResult = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ["Verification Test", email, "test-password-hash"]
    );

    const userId = userResult.rows[0].id;

    const tokenHash = crypto
      .createHash("sha256")
      .update(code)
      .digest("hex");

    await pool.query(
      `INSERT INTO email_verification_tokens
       (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
      [userId, tokenHash]
    );

    const response = await request(app)
      .post("/api/auth/verify-email")
      .send({ email, code });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Email verified successfully");

    const verifiedUser = await pool.query(
      "SELECT is_email_verified FROM users WHERE id = $1",
      [userId]
    );

    expect(verifiedUser.rows[0].is_email_verified).toBe(true);
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
  }
});


it("should log in a verified user and create a session", async () => {
  const email = `login-test-${Date.now()}@example.com`;
  const password = "TestPass123";

  try {
    const passwordHash = await bcrypt.hash(password, 12);

    const userResult = await pool.query(
      `INSERT INTO users (name, email, password_hash, is_email_verified)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id`,
      ["Login Test", email, passwordHash]
    );

    const userId = userResult.rows[0].id;

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email, password });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Login successful");
    expect(response.body.sessionToken).toBeDefined();

    const tokenHash = crypto
      .createHash("sha256")
      .update(response.body.sessionToken)
      .digest("hex");

    const sessionResult = await pool.query(
      "SELECT id FROM sessions WHERE user_id = $1 AND token_hash = $2",
      [userId, tokenHash]
    );

    expect(sessionResult.rows.length).toBe(1);
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
  }
});

it("should log out a user and revoke their session", async () => {
  const email = `logout-test-${Date.now()}@example.com`;
  const password = "TestPass123";

  try {
    const passwordHash = await bcrypt.hash(password, 12);

    const userResult = await pool.query(
      `INSERT INTO users (name, email, password_hash, is_email_verified)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id`,
      ["Logout Test", email, passwordHash]
    );

    const userId = userResult.rows[0].id;

    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({ email, password });

    expect(loginResponse.status).toBe(200);

    const sessionToken = loginResponse.body.sessionToken;

    const logoutResponse = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${sessionToken}`);

    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.body.message).toBe("Logout successful");

    const sessionResult = await pool.query(
      "SELECT revoked_at FROM sessions WHERE user_id = $1",
      [userId]
    );

    expect(sessionResult.rows.length).toBe(1);
    expect(sessionResult.rows[0].revoked_at).not.toBeNull();

    const protectedResponse = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${sessionToken}`);

    expect(protectedResponse.status).toBe(401);
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
  }
});


it("should create a password reset token for an existing user", async () => {
  const email = `reset-request-test-${Date.now()}@example.com`;

  try {
    const userResult = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id`,
      ["Reset Request Test", email, "test-password-hash"]
    );

    const userId = userResult.rows[0].id;

    const response = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email });

    expect(response.status).toBe(200);

    const tokenResult = await pool.query(
      `SELECT id, token_hash, expires_at
       FROM password_reset_tokens
       WHERE user_id = $1`,
      [userId]
    );

    expect(tokenResult.rows.length).toBe(1);
    expect(tokenResult.rows[0].token_hash).toBeTruthy();
    expect(new Date(tokenResult.rows[0].expires_at).getTime())
      .toBeGreaterThan(Date.now());
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
  }
});

it("should reset a user's password using a valid reset token", async () => {
  const email = `reset-test-${Date.now()}@example.com`;
  const oldPassword = "OldPass123";
  const newPassword = "NewPass456";
  const resetToken = crypto.randomBytes(32).toString("hex");

  try {
    const oldPasswordHash = await bcrypt.hash(oldPassword, 12);

    const userResult = await pool.query(
      `INSERT INTO users (name, email, password_hash, is_email_verified)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id`,
      ["Password Reset Test", email, oldPasswordHash]
    );

    const userId = userResult.rows[0].id;
    // Create an existing session for this user
const sessionToken = crypto.randomBytes(32).toString("hex");

const sessionTokenHash = crypto
  .createHash("sha256")
  .update(sessionToken)
  .digest("hex");

await pool.query(
  `INSERT INTO sessions (user_id, token_hash, expires_at)
   VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
  [userId, sessionTokenHash]
);

    const tokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    await pool.query(
      `INSERT INTO password_reset_tokens
       (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
      [userId, tokenHash]
    );

    const response = await request(app)
      .post("/api/auth/reset-password")
      .send({ resetToken, newPassword });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Password reset successful");

    const updatedUser = await pool.query(
      "SELECT password_hash FROM users WHERE id = $1",
      [userId]
    );

    expect(
      await bcrypt.compare(newPassword, updatedUser.rows[0].password_hash)
    ).toBe(true);

    expect(
      await bcrypt.compare(oldPassword, updatedUser.rows[0].password_hash)
    ).toBe(false);

    const usedToken = await pool.query(
      "SELECT used_at FROM password_reset_tokens WHERE token_hash = $1",
      [tokenHash]
    );

    expect(usedToken.rows[0].used_at).not.toBeNull();
    const revokedSession = await pool.query(
  "SELECT revoked_at FROM sessions WHERE token_hash = $1",
  [sessionTokenHash]
);

expect(revokedSession.rows.length).toBe(1);
expect(revokedSession.rows[0].revoked_at).not.toBeNull();
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
  }
});

});