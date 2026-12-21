import { useState } from "react";
import {
  Alert,
  Box,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  Snackbar,
  Typography,
} from "@mui/material";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  Eye,
  EyeOff,
  Leaf,
} from "lucide-react";
import {
  Card,
  GradientButton,
  LogoCircle,
  SocialButton,
  StyledTextField,
  Wrap,
} from "../snap-box";
import { faGoogle } from "@fortawesome/free-brands-svg-icons/faGoogle";
import { faApple } from "@fortawesome/free-brands-svg-icons/faApple";
import {
  loginWithEmail,
  loginWithGoogle,
  createUserProfile,
  logout,
} from "../../firebase-config";
import { sendEmailVerification } from "firebase/auth";

interface LoginProps {
  onLogin: (uid: string) => void;
  onSwitch: () => void;
}

export default function Login({ onLogin, onSwitch }: LoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [toast, setToast] = useState({
    open: false,
    message: "",
    severity: "info" as "info" | "error" | "success",
  });

  const showToast = (
    message: string,
    severity: "info" | "error" | "success" = "info",
  ) => {
    setToast({ open: true, message, severity });
  };

  const handleLogin = async () => {
    if (!email || !password) {
      showToast("Bitte alle Felder ausfüllen.", "error");
      return;
    }

    setLoading(true);
    try {
      const result = await loginWithEmail(email, password);

      if (!result.user.emailVerified) {
        await logout();
        showToast("Bitte bestätige zuerst deine E-Mail-Adresse.", "error");
        return;
      }

      showToast("Willkommen zurück! 👋", "success");
      setTimeout(() => onLogin(result.user.uid), 800);
    } catch (err: any) {
      const code = err?.code ?? "";
      const msg =
        code === "auth/user-not-found" || code === "auth/wrong-password"
          ? "E-Mail oder Passwort falsch."
          : code === "auth/too-many-requests"
            ? "Zu viele Versuche. Bitte warte kurz."
            : code === "auth/invalid-email"
              ? "Ungültige E-Mail-Adresse."
              : "Anmeldung fehlgeschlagen. Bitte erneut versuchen.";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email || !password) {
      showToast("Bitte E-Mail und Passwort eingeben.", "error");
      return;
    }
    try {
      const result = await loginWithEmail(email, password);
      if (!result.user.emailVerified) {
        await sendEmailVerification(result.user);
        await logout();
        showToast("Bestätigungs-E-Mail erneut gesendet.", "success");
      } else {
        showToast("Deine E-Mail ist bereits bestätigt.", "success");
      }
    } catch {
      showToast("Fehler beim Senden. Bitte prüfe deine Eingaben.", "error");
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const result = await loginWithGoogle();
      await createUserProfile(result.user.uid, result.user.email ?? "");
      onLogin(result.user.uid);
    } catch (err: any) {
      if (err?.code !== "auth/popup-closed-by-user") {
        showToast("Google-Login fehlgeschlagen.", "error");
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <>
      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          sx={{
            borderRadius: 8,
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 13,
            ...(toast.severity === "info" && { backgroundColor: "#6C5CE7" }),
          }}
        >
          {toast.message}
          {toast.message.includes("bestätige") && (
            <Typography
              component="span"
              onClick={handleResendVerification}
              sx={{
                display: "block",
                fontSize: 11,
                mt: 0.5,
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Erneut senden
            </Typography>
          )}
        </Alert>
      </Snackbar>

      <Wrap>
        <Card>
          <LogoCircle>
            <Leaf size={34} strokeWidth={1.75} color="white" />
          </LogoCircle>

          <Typography
            variant="h5"
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              fontWeight: 700,
              color: "#EEEEF2",
              letterSpacing: "-0.5px",
              mb: 0.5,
            }}
          >
            SnapAi
          </Typography>
          <Typography
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: 13,
              color: "#6B6E7F",
              mb: 4,
            }}
          >
            Dein KI-Ernährungscoach
          </Typography>

          <StyledTextField
            fullWidth
            label="E-Mail"
            type="email"
            placeholder="max@beispiel.de"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            sx={{ mb: 1.5 }}
          />

          <StyledTextField
            fullWidth
            label="Passwort"
            type={showPw ? "text" : "password"}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPw((v) => !v)}
                      sx={{ color: "#6B6E7F" }}
                      size="small"
                    >
                      {showPw ? (<EyeOff size={16} strokeWidth={1.75} />) : (<Eye size={16} strokeWidth={1.75} />)}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
            sx={{ mb: 1 }}
          />

          <Box sx={{ width: "100%", textAlign: "right", mb: 3 }}>
            <Typography
              component="span"
              sx={{
                fontFamily: "'DM Sans', sans-serif",
                fontSize: 12,
                color: "#6C5CE7",
                cursor: "pointer",
                "&:hover": { textDecoration: "underline" },
              }}
            >
              Passwort vergessen?
            </Typography>
          </Box>

          <GradientButton onClick={handleLogin} disabled={loading}>
            {loading && (
              <CircularProgress size={16} sx={{ color: "white", mr: 1 }} />
            )}
            {loading ? "Anmelden..." : "Anmelden"}
          </GradientButton>

          <Divider
            sx={{
              width: "100%",
              my: 2.5,
              "&::before, &::after": { borderColor: "#272A38" },
              color: "#3D4055",
              fontFamily: "'DM Sans', sans-serif",
              fontSize: 11,
            }}
          >
            oder weiter mit
          </Divider>

          <Box sx={{ display: "flex", gap: 1.5, width: "100%", mb: 3 }}>
            <SocialButton
              onClick={handleGoogleLogin}
              fullWidth
              disabled={googleLoading}
            >
              {googleLoading ? (
                <CircularProgress size={14} sx={{ color: "#6B6E7F" }} />
              ) : (
                <FontAwesomeIcon icon={faGoogle} />
              )}
              Google
            </SocialButton>

            <SocialButton fullWidth disabled>
              <FontAwesomeIcon icon={faApple} />
              Apple
            </SocialButton>
          </Box>

          <Typography
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: 13,
              color: "#6B6E7F",
            }}
          >
            Noch kein Konto?{" "}
            <Typography
              component="span"
              onClick={onSwitch}
              sx={{
                color: "#A29BFE",
                fontWeight: 600,
                cursor: "pointer",
                "&:hover": { textDecoration: "underline" },
              }}
            >
              Registrieren
            </Typography>
          </Typography>
        </Card>
      </Wrap>
    </>
  );
}
