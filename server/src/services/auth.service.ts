
import { sendVerificationEmail } from "../mailer.js";
import crypto from "node:crypto";
import bcrypt from "bcrypt";
import pool from "../db.js";


export function generateVerificationCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export async function registerUser(
  name: string,
  email: string,
  password: string
) {
  // Check whether the email is already registered
  const existingUser = await pool.query(
    "SELECT id FROM users WHERE email = $1",
    [email]
  );

  if (existingUser.rows.length > 0) {
    throw new Error("Email already registered");
  }

  // Hash the password before storing it
  const passwordHash = await bcrypt.hash(password, 12);

  // Create the new user
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, name, email, is_email_verified, created_at`,
    [name, email, passwordHash]
  );

  const user = result.rows[0];

const verificationCode = generateVerificationCode();
const tokenHash = crypto
  .createHash("sha256")
  .update(verificationCode)
  .digest("hex");

const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

await pool.query(
  `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
   VALUES ($1, $2, $3)`,
  [user.id, tokenHash, expiresAt]
);

await sendVerificationEmail(user.email, verificationCode);

return user;
}

export async function verifyEmail(email: string, code: string) {
  const client = await pool.connect();

  try {
    // Start transaction
    await client.query("BEGIN");

    // Hash the verification code
    const tokenHash = crypto
      .createHash("sha256")
      .update(code)
      .digest("hex");

    // Find and lock a valid verification token
    const result = await client.query(
      `SELECT evt.id, evt.user_id
       FROM email_verification_tokens evt
       JOIN users u ON u.id = evt.user_id
       WHERE u.email = $1
         AND evt.token_hash = $2
         AND evt.expires_at > NOW()
         AND evt.used_at IS NULL
       FOR UPDATE OF evt`,
      [email, tokenHash]
    );

    if (result.rows.length === 0) {
      throw new Error("Invalid or expired verification code");
    }

    const verificationRecord = result.rows[0];

    // Mark the user's email as verified
    await client.query(
      `UPDATE users
       SET is_email_verified = TRUE,
           updated_at = NOW()
       WHERE id = $1`,
      [verificationRecord.user_id]
    );

    // Mark the verification token as used
    await client.query(
      `UPDATE email_verification_tokens
       SET used_at = NOW()
       WHERE id = $1`,
      [verificationRecord.id]
    );

    // Commit changes
    await client.query("COMMIT");

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
}

export async function loginUser(email: string, password: string) {
  const result = await pool.query(
    `SELECT id, name, email, password_hash, is_email_verified
     FROM users
     WHERE email = $1`,
    [email]
  );

  if (result.rows.length === 0) {
    throw new Error("Invalid email or password");
  }

  const user = result.rows[0];

  const passwordMatches = await bcrypt.compare(
    password,
    user.password_hash
  );

  if (!passwordMatches) {
    throw new Error("Invalid email or password");
  }

  if (!user.is_email_verified) {
    throw new Error("Please verify your email before logging in");
  }
const sessionToken = crypto.randomBytes(32).toString("hex");
const sessionTokenHash = crypto
  .createHash("sha256")
  .update(sessionToken)
  .digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await pool.query(
  `INSERT INTO sessions (user_id, token_hash, expires_at)
   VALUES ($1, $2, $3)`,
  [user.id, sessionTokenHash, expiresAt]
);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    sessionToken,
  };
}


export async function logoutUser(sessionToken: string) {
  const tokenHash = crypto
    .createHash("sha256")
    .update(sessionToken)
    .digest("hex");

  await pool.query(
    `UPDATE sessions
     SET revoked_at = NOW()
     WHERE token_hash = $1
     AND revoked_at IS NULL`,
    [tokenHash]
  );
}
export async function requestPasswordReset(email: string) {
  // Find the user using their email
  const result = await pool.query(
    "SELECT id, email FROM users WHERE email = $1",
    [email]
  );

  if (result.rows.length === 0) {
    return;
  }

  const user = result.rows[0];

  // Generate a secure random reset token
  const resetToken = crypto.randomBytes(32).toString("hex");

  // Hash the token before storing it
  const tokenHash = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  // Set token expiry to 15 minutes
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  // Save the hashed token in PostgreSQL
  await pool.query(
    `INSERT INTO password_reset_tokens
     (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [user.id, tokenHash, expiresAt]
  );

  // Display the reset token in the terminal for development
  console.log("PASSWORD RESET TOKEN:", resetToken);
}


export async function resetPassword(
  resetToken: string,
  newPassword: string
) {
  const client = await pool.connect();

  try {
    // Start transaction
    await client.query("BEGIN");

    // Hash the reset token
    const tokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    // Find and lock a valid reset token
    const result = await client.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1
         AND expires_at > NOW()
         AND used_at IS NULL
       FOR UPDATE`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      throw new Error("Invalid or expired reset token");
    }

    const resetRecord = result.rows[0];

    // Hash the new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update the user's password
    await client.query(
      `UPDATE users
       SET password_hash = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [passwordHash, resetRecord.user_id]
    );

    // Mark the reset token as used
    await client.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE id = $1`,
      [resetRecord.id]
    );

    // Revoke all existing sessions
    await client.query(
      `UPDATE sessions
       SET revoked_at = NOW()
       WHERE user_id = $1
         AND revoked_at IS NULL`,
      [resetRecord.user_id]
    );

    // Commit all changes
    await client.query("COMMIT");

  } catch (error) {
    // Undo changes if anything fails
    await client.query("ROLLBACK");
    throw error;

  } finally {
    // Release database connection
    client.release();
  }
}
