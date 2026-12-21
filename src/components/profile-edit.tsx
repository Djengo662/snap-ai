import { useState } from "react";
import {
  Alert,
  Box,
  CircularProgress,
  MenuItem,
  Snackbar,
  Typography,
} from "@mui/material";
import { Timestamp } from "firebase/firestore";
import { Check } from "lucide-react";
import {
  calcDailyCalories,
  updateUserProfile,
  type UserProfile,
} from "../firebase-config";
import { GradientButton, SocialButton, StyledTextField } from "./snap-box";

type Goal = NonNullable<UserProfile["goal"]>;

interface ProfileEditProps {
  uid: string;
  profile: UserProfile;
  onCancel: () => void;
  onSaved: (changes: Partial<UserProfile>) => void;
}

// Akzeptiert Komma und Punkt, z. B. "82,5"
const toNumber = (value: string) => Number(value.trim().replace(",", "."));

const toInput = (value?: number) => value?.toString().replace(".", ",") ?? "";

export default function ProfileEdit({
  uid,
  profile,
  onCancel,
  onSaved,
}: ProfileEditProps) {
  const [weight, setWeight] = useState(toInput(profile.weight));
  const [height, setHeight] = useState(toInput(profile.height));
  const [age, setAge] = useState(toInput(profile.age));
  const [goal, setGoal] = useState<Goal>(profile.goal ?? "maintain");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const kg = toNumber(weight);
  const cm = toNumber(height);
  const years = toNumber(age);

  // Gleiche Grenzen wie beim Onboarding
  const weightOk = kg >= 20 && kg <= 300;
  const heightOk = cm >= 100 && cm <= 250;
  const ageOk = Number.isInteger(years) && years >= 10 && years <= 120;
  const valid = weightOk && heightOk && ageOk;

  const target = valid
    ? calcDailyCalories(years, kg, cm, profile.gender ?? "other", goal)
    : null;

  const handleSave = async () => {
    if (target === null) return;
    setSaving(true);
    const changes = {
      weight: kg,
      height: cm,
      age: years,
      goal,
      dailyCalorieTarget: target,
      updatedAt: Timestamp.now(),
    };
    try {
      await updateUserProfile(uid, changes);
      onSaved(changes);
    } catch {
      setError("Fehler beim Speichern. Bitte erneut versuchen.");
      setSaving(false);
    }
  };

  return (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        handleSave();
      }}
      sx={{ p: 2.5 }}
    >
      <Snackbar
        open={!!error}
        autoHideDuration={3000}
        onClose={() => setError("")}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert severity="error" variant="filled" onClose={() => setError("")}>
          {error}
        </Alert>
      </Snackbar>

      <Typography
        sx={{
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: 700,
          color: "#EEEEF2",
          fontSize: 22,
          letterSpacing: "-0.3px",
          mb: 2.5,
        }}
      >
        Daten anpassen
      </Typography>

      <StyledTextField
        fullWidth
        label="Gewicht (kg)"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        error={!weightOk}
        helperText={weightOk ? undefined : "Bitte 20 bis 300 kg eingeben."}
        slotProps={{ htmlInput: { inputMode: "decimal" } }}
        sx={{ mb: 2 }}
      />
      <StyledTextField
        fullWidth
        label="Größe (cm)"
        value={height}
        onChange={(e) => setHeight(e.target.value)}
        error={!heightOk}
        helperText={heightOk ? undefined : "Bitte 100 bis 250 cm eingeben."}
        slotProps={{ htmlInput: { inputMode: "decimal" } }}
        sx={{ mb: 2 }}
      />
      <StyledTextField
        fullWidth
        label="Alter"
        value={age}
        onChange={(e) => setAge(e.target.value)}
        error={!ageOk}
        helperText={ageOk ? undefined : "Bitte 10 bis 120 Jahre eingeben."}
        slotProps={{ htmlInput: { inputMode: "numeric" } }}
        sx={{ mb: 2 }}
      />
      <StyledTextField
        fullWidth
        select
        label="Ziel"
        value={goal}
        onChange={(e) => setGoal(e.target.value as Goal)}
        sx={{ mb: 2.5, "& .MuiSelect-icon": { color: "#8B8E9F" } }}
      >
        <MenuItem value="lose">Abnehmen</MenuItem>
        <MenuItem value="maintain">Gewicht halten</MenuItem>
        <MenuItem value="gain">Zunehmen</MenuItem>
      </StyledTextField>

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: "#1A1B26",
          border: "0.5px solid #272A38",
          borderRadius: 3,
          p: 2,
          mb: 2.5,
        }}
      >
        <Typography
          sx={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 13,
            color: "#8B8E9F",
          }}
        >
          Neues Tagesziel
        </Typography>
        <Typography
          sx={{
            fontFamily: "'DM Sans', sans-serif",
            fontWeight: 700,
            fontSize: 18,
            color: "#A29BFE",
          }}
        >
          {target === null ? "–" : `${target} kcal`}
        </Typography>
      </Box>

      <Box sx={{ display: "flex", gap: 1.5 }}>
        <SocialButton fullWidth onClick={onCancel} disabled={saving}>
          Abbrechen
        </SocialButton>
        <GradientButton
          type="submit"
          disabled={saving || !valid}
          sx={{ flex: 1 }}
        >
          {saving ? (
            <CircularProgress size={16} sx={{ color: "white", mr: 1 }} />
          ) : (
            <Check size={18} strokeWidth={1.75} style={{ marginRight: 8 }} />
          )}
          {saving ? "Speichern..." : "Speichern"}
        </GradientButton>
      </Box>
    </Box>
  );
}
