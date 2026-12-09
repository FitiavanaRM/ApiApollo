import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Retourne l'utilisateur correspondant au token, ou null si pas de token valide
const getUserFromRequest = async (req) => {
  const authorization = req.headers.authorization || "";

  if (!authorization.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice(7);

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return await User.findById(payload.id);
  } catch (error) {
    // Token mal formé ou expiré
    return null;
  }
};

export default getUserFromRequest;