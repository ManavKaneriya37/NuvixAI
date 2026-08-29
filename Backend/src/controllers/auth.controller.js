const User = require("../models/user.model");
const bcrypt = require("bcrypt");

function buildUserPayload(user) {
  return {
    id: user._id,
    email: user.email,
    fullname: user.fullname,
    avatar: user.avatar || "",
    provider: user.provider || "local",
  };
}

function setAuthCookie(res, token) {
  res.cookie("token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.ENVIRONMENT === "PRODUCTION",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

async function getCurrentUser(req, res) {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    return res.status(200).json({
      success: true,
      user: buildUserPayload(user),
    });
  } catch (error) {
    console.error("Error fetching current user:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch user." });
  }
}

async function registerUser(req, res) {
  const {
    email,
    password,
    fullname: { firstname, lastname },
  } = req.body;

  try {
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists." });
    }

    const hashedPassword = await User.hashPassword(password);

    const newUser = new User({
      email: email.toLowerCase(),
      password: hashedPassword,
      fullname: {
        firstname,
        lastname,
      },
      provider: "local",
    });

    await newUser.save();

    const token = await newUser.generateAuthToken();
    setAuthCookie(res, token);

    res.status(201).json({
      status: true,
      message: "User registered successfully",
      token,
      user: buildUserPayload(newUser),
    });
  } catch (error) {
    console.error("Error registering user:", error.message);
    res
      .status(500)
      .json({ status: false, message: "Something wrong with Signup." });
  }
}

async function loginUser(req, res) {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    if (!user.password) {
      return res.status(400).json({ message: "This account uses Google sign-in. Please use Google login." });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const token = await user.generateAuthToken();

    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: buildUserPayload(user),
    });
  } catch (error) {
    console.error("Error logging in user:", error.message);
    res
      .status(500)
      .json({ success: false, message: "Something wrong with Login." });
  }
}

async function googleLogin(req, res) {
  const { credential } = req.body || {};

  if (!credential) {
    return res.status(400).json({ success: false, message: "Google credential is required." });
  }

  try {
    const googleResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    const googlePayload = await googleResponse.json();
    const expectedAudience = process.env.GOOGLE_AUTH_API;

    if (
      !googleResponse.ok ||
      !googlePayload.email ||
      (googlePayload.email_verified !== true && googlePayload.email_verified !== "true") ||
      (expectedAudience && googlePayload.aud && googlePayload.aud !== expectedAudience)
    ) {
      return res.status(401).json({ success: false, message: "Invalid Google credential." });
    }

    const email = String(googlePayload.email).toLowerCase();
    const firstname = googlePayload.given_name || email.split("@")[0] || "User";
    const lastname = googlePayload.family_name || "Google";

    let user = await User.findOne({ email });

    if (!user) {
      const randomPassword = await User.hashPassword(`${Date.now()}-${Math.random()}-${email}`);
      user = new User({
        email,
        password: randomPassword,
        fullname: { firstname, lastname },
        provider: "google",
        googleId: googlePayload.sub,
        avatar: googlePayload.picture || "",
      });
    } else {
      user.provider = "google";
      user.googleId = googlePayload.sub;
      user.avatar = googlePayload.picture || user.avatar || "";
      user.fullname = {
        firstname: user.fullname?.firstname || firstname,
        lastname: user.fullname?.lastname || lastname,
      };
      if (!user.password) {
        user.password = await User.hashPassword(`${Date.now()}-${Math.random()}-${email}`);
      }
    }

    await user.save();

    const token = await user.generateAuthToken();
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: "Google login successful",
      token,
      user: buildUserPayload(user),
    });
  } catch (error) {
    console.error("Error logging in with Google:", error.message);
    return res.status(500).json({ success: false, message: "Google login failed." });
  }
}

function logoutUser(req, res) {
  res.clearCookie("token", { httpOnly: true });
  return res.status(200).json({ success: true, message: "Logged out successfully." });
}

module.exports = {
  registerUser,
  loginUser,
  googleLogin,
  getCurrentUser,
  logoutUser,
};
