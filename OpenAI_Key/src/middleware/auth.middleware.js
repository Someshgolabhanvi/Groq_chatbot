import User from "../models/user.model.js";
import { verifyAccessToken } from "../utils/jwt.util.js";

export const authenticate = async (req, res, next) => {
  try {
    // 1. Read Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access token is required"
      });
    }

    // 2. Extract token
    const token = authHeader.slice(7).trim();

    if (!token || token.includes(" ")) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization header"
      });
    }

    // 3. Verify token signature and expiration
    const decoded = verifyAccessToken(token);

    // 4. Ensure the token contains a user ID
    if (!decoded.sub) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token"
      });
    }

    // 5. Check that the user still exists
    const user = await User.findById(decoded.sub).select(
      "_id name email"
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User no longer exists"
      });
    }

    // 6. Attach authenticated user information to request
    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email
    };

    // 7. Continue to the next middleware/controller
    next();
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired access token"
      });
    }

    console.error("Authentication middleware error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong during authentication"
    });
  }
};