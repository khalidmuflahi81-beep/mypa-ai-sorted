import jwt from "jsonwebtoken";
import { findUserById } from "./userStore.js";

export function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [type, token] = header.split(" ");

    if (type !== "Bearer" || !token) {
      return res.status(401).json({ error: "Missing auth token" });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = findUserById(payload.sub);

    if (!user) return res.status(401).json({ error: "User not found" });

    req.user = { id: user.id, email: user.email, name: user.name };
    next();
  } catch (e) {
    return res.status(401).json({ error: "Invalid/expired token" });
  }
}

