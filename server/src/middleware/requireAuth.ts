
import type { RequestHandler } from "express";
import crypto from "node:crypto";
import pool from "../db.js";

const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    // Get the session token from the request header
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

    // Hash the token before checking the database
    const tokenHash = crypto
      .createHash("sha256")
      .update(sessionToken)
      .digest("hex");

    // Check whether the session exists and is still valid
    const result = await pool.query(
      `SELECT sessions.user_id, users.name, users.email
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = $1
       AND sessions.expires_at > NOW()
       AND sessions.revoked_at IS NULL`,
      [tokenHash]
    );

    if (result.rows.length === 0) {
      res.status(401).json({
        message: "Invalid or expired session",
      });
      return;
    }

    // Save the logged-in user's ID for the next handler
    res.locals.userId = result.rows[0].user_id;
    res.locals.userName = result.rows[0].name;
    res.locals.userEmail = result.rows[0].email;

    next();
  } catch (error) {
    next(error);
  }
};

export default requireAuth;
