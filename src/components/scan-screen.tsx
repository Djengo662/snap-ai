import { useRef, useState } from "react";
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  InputAdornment,
  Skeleton,
  Snackbar,
  Typography,
} from "@mui/material";
import {
  Camera,
  Check,
  Droplet,
  Drumstick,
  Flame,
  Images,
  RotateCcw,
  Sparkles,
  Utensils,
  Wheat,
} from "lucide-react";
import { GradientButton, SocialButton, StyledTextField } from "./snap-box";
import { saveMealEntry } from "../firebase-config";
import { cacheScan, getCachedScan, hashImage } from "../scan-cache";
import { Timestamp } from "firebase/firestore";

interface ScanScreenProps {
  uid: string;
}

interface AnalysisResult {
  foods: { name: string; calories: number; amount: string }[];
  totalCalories: number;
  macros: { protein: number; carbs: number; fat: number };
}

type ScanState = "idle" | "details" | "analyzing" | "result" | "saving";

// Verkleinert Fotos vor dem Upload: Vercel erlaubt max. 4,5 MB pro Request,
// Firestore max. 1 MB pro Dokument (das Bild wird dort mitgespeichert).
const MAX_IMAGE_SIZE = 1024;

const shrinkImage = (dataUrl: string): Promise<string> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(
        1,
        MAX_IMAGE_SIZE / Math.max(img.width, img.height),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    // Format vom Browser nicht lesbar (z. B. HEIC): Original verwenden
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

export default function ScanScreen({ uid }: ScanScreenProps) {
  const [scanState, setScanState] = useState<ScanState>("idle");
  const [imageBase64, setImageBase64] = useState<string>("");
  const [mimeType, setMimeType] = useState("image/jpeg");
  const [photoHash, setPhotoHash] = useState("");
  const [weight, setWeight] = useState("");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [toast, setToast] = useState({
    open: false,
    message: "",
    severity: "error" as "error" | "success",
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const showToast = (
    message: string,
    severity: "error" | "success" = "error",
  ) => {
    setToast({ open: true, message, severity });
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      showToast("Bitte ein Bild auswählen.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const original = e.target?.result as string;
      const image = await shrinkImage(original);
      setImageBase64(image.split(",")[1]);
      setMimeType(image === original ? file.type : "image/jpeg");
      setPhotoHash((await hashImage(original)) ?? "");
      setScanState("details");
    };
    reader.readAsDataURL(file);
  };

  const analyzeImage = async () => {
    const grams = Number(weight) || null;
    const dish = description.trim();

    // Gleiches Foto mit gleichen Angaben: gespeichertes Ergebnis verwenden
    const cacheKey = photoHash && JSON.stringify([photoHash, grams, dish]);
    const cached = cacheKey ? getCachedScan<AnalysisResult>(cacheKey) : null;
    if (cached) {
      setResult(cached);
      setScanState("result");
      return;
    }

    setScanState("analyzing");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64: imageBase64,
          mimeType,
          weight: grams,
          description: dish,
        }),
      });
      // Bei Abbrüchen schickt Vercel Text statt JSON
      const data = await response.json().catch(() => {
        throw new Error(
          "Der Server hat zu lange gebraucht. Bitte noch mal versuchen.",
        );
      });
      if (!response.ok) {
        throw new Error(data?.error ?? "Analyse fehlgeschlagen.");
      }

      if (cacheKey) cacheScan(cacheKey, data);
      setResult(data as AnalysisResult);
      setScanState("result");
    } catch (err: any) {
      showToast(
        err.message ?? "Analyse fehlgeschlagen. Bitte erneut versuchen.",
      );
      setScanState("details");
    }
  };

  const handleSave = async () => {
    if (!result) return;
    setScanState("saving");
    try {
      const today = new Date().toISOString().split("T")[0];
      await saveMealEntry({
        uid,
        imageBase64,
        foods: result.foods,
        totalCalories: result.totalCalories,
        macros: result.macros,
        aiProvider: "gemini",
        createdAt: Timestamp.now(),
        date: today,
      });
      showToast("Mahlzeit gespeichert! 🎉", "success");
      setTimeout(handleReset, 1000);
    } catch {
      showToast("Fehler beim Speichern.");
      setScanState("result");
    }
  };

  const handleReset = () => {
    setScanState("idle");
    setImageBase64("");
    setPhotoHash("");
    setWeight("");
    setDescription("");
    setResult(null);
  };

  const renderIdle = () => (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100%",
        gap: 2,
        p: 3,
      }}
    >
      <Box
        sx={{
          width: 88,
          height: 88,
          borderRadius: "50%",
          background: "linear-gradient(135deg, #6C5CE7, #00C9A7)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 0 40px rgba(108,92,231,0.3)",
          mb: 1,
        }}
      >
        <Camera size={34} strokeWidth={1.75} color="white" />
      </Box>

      <Typography
        sx={{
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: 700,
          color: "#EEEEF2",
          fontSize: 20,
          letterSpacing: "-0.3px",
        }}
      >
        Mahlzeit scannen
      </Typography>
      <Typography
        sx={{
          fontFamily: "'DM Sans', sans-serif",
          fontSize: 13,
          color: "#6B6E7F",
          textAlign: "center",
        }}
      >
        Fotografiere deine Mahlzeit und KI analysiert Kalorien & Nährwerte
        automatisch
      </Typography>

      <Box sx={{ display: "flex", gap: 1.5, width: "100%", mt: 2 }}>
        <SocialButton fullWidth onClick={() => cameraInputRef.current?.click()}>
          <Camera size={18} strokeWidth={1.75} />
          Kamera
        </SocialButton>
        <SocialButton fullWidth onClick={() => fileInputRef.current?.click()}>
          <Images size={18} strokeWidth={1.75} />
          Galerie
        </SocialButton>
      </Box>

      {/* Hidden file inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: "none" }}
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
    </Box>
  );

  const renderDetails = () => (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        analyzeImage();
      }}
      sx={{ p: 2.5 }}
    >
      <Box sx={{ borderRadius: 4, overflow: "hidden", mb: 2.5 }}>
        <img
          src={`data:${mimeType};base64,${imageBase64}`}
          alt="Mahlzeit"
          style={{
            width: "100%",
            height: 200,
            objectFit: "cover",
            display: "block",
          }}
        />
      </Box>

      <Typography
        sx={{
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: 700,
          color: "#EEEEF2",
          fontSize: 16,
        }}
      >
        Weißt du mehr über das Gericht?
      </Typography>
      <Typography
        sx={{
          fontFamily: "'DM Sans', sans-serif",
          fontSize: 13,
          color: "#8B8E9F",
          mt: 0.5,
          mb: 2.5,
        }}
      >
        Beides ist optional, macht die Kalorien aber genauer.
      </Typography>

      <StyledTextField
        fullWidth
        label="Gewicht ohne Teller"
        placeholder="z. B. 350"
        value={weight}
        onChange={(e) =>
          setWeight(e.target.value.replace(/\D/g, "").slice(0, 4))
        }
        slotProps={{
          htmlInput: { inputMode: "numeric" },
          input: {
            endAdornment: (
              <InputAdornment
                position="end"
                sx={{ "& .MuiTypography-root": { color: "#8B8E9F" } }}
              >
                g
              </InputAdornment>
            ),
          },
        }}
        sx={{ mb: 2 }}
      />
      <StyledTextField
        fullWidth
        multiline
        minRows={2}
        maxRows={4}
        label="Beschreibung"
        placeholder="z. B. Nudeln mit Sahnesoße und Hähnchen"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 300 } }}
        sx={{ mb: 2.5 }}
      />

      <Box sx={{ display: "flex", gap: 1.5 }}>
        <SocialButton fullWidth onClick={handleReset}>
          <RotateCcw size={18} strokeWidth={1.75} />
          Anderes Foto
        </SocialButton>
        <GradientButton type="submit" sx={{ flex: 1 }}>
          <Sparkles size={18} strokeWidth={1.75} style={{ marginRight: 8 }} />
          Analysieren
        </GradientButton>
      </Box>
    </Box>
  );

  const renderAnalyzing = () => (
    <Box sx={{ p: 2.5 }}>
      {/* Bild Preview */}
      <Box
        sx={{
          borderRadius: 4,
          overflow: "hidden",
          mb: 2.5,
          position: "relative",
        }}
      >
        <img
          src={`data:image/jpeg;base64,${imageBase64}`}
          alt="Mahlzeit"
          style={{
            width: "100%",
            height: 220,
            objectFit: "cover",
            display: "block",
          }}
        />
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            background: "rgba(13,14,22,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            gap: 1.5,
          }}
        >
          <CircularProgress size={36} sx={{ color: "#6C5CE7" }} />
          <Typography
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              color: "white",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            KI analysiert deine Mahlzeit...
          </Typography>
        </Box>
      </Box>

      {[1, 2, 3].map((i) => (
        <Box
          key={i}
          sx={{
            background: "#1A1B26",
            borderRadius: 3,
            p: 2,
            mb: 1.5,
            border: "0.5px solid #272A38",
            display: "flex",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Skeleton
            variant="circular"
            width={36}
            height={36}
            sx={{ bgcolor: "#272A38", flexShrink: 0 }}
          />
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="text" width="60%" sx={{ bgcolor: "#272A38" }} />
            <Skeleton variant="text" width="40%" sx={{ bgcolor: "#272A38" }} />
          </Box>
          <Skeleton variant="text" width={50} sx={{ bgcolor: "#272A38" }} />
        </Box>
      ))}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr 1fr",
          gap: 1,
          mt: 2,
        }}
      >
        {[1, 2, 3, 4].map((i) => (
          <Skeleton
            key={i}
            variant="rounded"
            height={60}
            sx={{ bgcolor: "#272A38", borderRadius: 2 }}
          />
        ))}
      </Box>
    </Box>
  );

  const renderResult = () => (
    <Box sx={{ p: 2.5 }}>
      {/* Bild */}
      <Box sx={{ borderRadius: 4, overflow: "hidden", mb: 2.5 }}>
        <img
          src={`data:image/jpeg;base64,${imageBase64}`}
          alt="Mahlzeit"
          style={{
            width: "100%",
            height: 200,
            objectFit: "cover",
            display: "block",
          }}
        />
      </Box>

      <Box
        sx={{
          background:
            "linear-gradient(135deg, rgba(108,92,231,0.15), rgba(0,201,167,0.1))",
          borderRadius: 3,
          p: 2,
          mb: 2,
          border: "0.5px solid rgba(108,92,231,0.3)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Box>
          <Typography
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              color: "#6B6E7F",
              fontSize: 11,
            }}
          >
            Gesamt
          </Typography>
          <Typography
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              fontWeight: 700,
              color: "#EEEEF2",
              fontSize: 28,
              letterSpacing: "-0.5px",
            }}
          >
            {result?.totalCalories}
            <Typography
              component="span"
              sx={{ fontSize: 14, color: "#6B6E7F", ml: 0.5 }}
            >
              kcal
            </Typography>
          </Typography>
        </Box>
        <Flame size={34} strokeWidth={1.75} color="#FF6B6B" />
      </Box>

      <Box sx={{ display: "flex", gap: 1, mb: 2.5, flexWrap: "wrap" }}>
        <Chip
          icon={<Drumstick size={16} strokeWidth={1.75} color="#A29BFE" />}
          label={`${result?.macros.protein}g Protein`}
          sx={{
            background: "rgba(108,92,231,0.15)",
            color: "#A29BFE",
            border: "0.5px solid rgba(108,92,231,0.3)",
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 12,
          }}
        />
        <Chip
          icon={<Wheat size={16} strokeWidth={1.75} color="#00C9A7" />}
          label={`${result?.macros.carbs}g Kohlenhydrate`}
          sx={{
            background: "rgba(0,201,167,0.1)",
            color: "#00C9A7",
            border: "0.5px solid rgba(0,201,167,0.3)",
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 12,
          }}
        />
        <Chip
          icon={<Droplet size={16} strokeWidth={1.75} color="#FDCB6E" />}
          label={`${result?.macros.fat}g Fett`}
          sx={{
            background: "rgba(253,203,110,0.1)",
            color: "#FDCB6E",
            border: "0.5px solid rgba(253,203,110,0.3)",
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 12,
          }}
        />
      </Box>

      <Typography
        sx={{
          fontFamily: "'DM Sans', sans-serif",
          fontWeight: 600,
          color: "#EEEEF2",
          fontSize: 14,
          mb: 1.5,
        }}
      >
        Erkannte Lebensmittel
      </Typography>
      {result?.foods.map((food, i) => (
        <Box
          key={i}
          sx={{
            background: "#1A1B26",
            borderRadius: 3,
            p: 1.5,
            mb: 1,
            border: "0.5px solid #272A38",
            display: "flex",
            alignItems: "center",
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              background: "rgba(108,92,231,0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Utensils size={16} strokeWidth={1.75} color="#6C5CE7" />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography
              sx={{
                fontFamily: "'DM Sans', sans-serif",
                fontWeight: 600,
                color: "#EEEEF2",
                fontSize: 13,
              }}
            >
              {food.name}
            </Typography>
            <Typography
              sx={{
                fontFamily: "'DM Sans', sans-serif",
                color: "#6B6E7F",
                fontSize: 11,
              }}
            >
              {food.amount}
            </Typography>
          </Box>
          <Typography
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              fontWeight: 600,
              color: "#A29BFE",
              fontSize: 13,
            }}
          >
            {food.calories} kcal
          </Typography>
        </Box>
      ))}

      <Box sx={{ display: "flex", gap: 1.5, mt: 2 }}>
        <SocialButton fullWidth onClick={handleReset}>
          <RotateCcw size={18} strokeWidth={1.75} />
          Neu scannen
        </SocialButton>
        <GradientButton
          onClick={handleSave}
          disabled={scanState === "saving"}
          sx={{ flex: 1 }}
        >
          {scanState === "saving" ? (
            <CircularProgress size={16} sx={{ color: "white", mr: 1 }} />
          ) : (
            <Check size={18} strokeWidth={1.75} style={{ marginRight: 8 }} />
          )}
          {scanState === "saving" ? "Speichern..." : "Speichern"}
        </GradientButton>
      </Box>
    </Box>
  );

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
          }}
        >
          {toast.message}
        </Alert>
      </Snackbar>

      <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        {scanState === "idle" && renderIdle()}
        {scanState === "details" && renderDetails()}
        {scanState === "analyzing" && renderAnalyzing()}
        {(scanState === "result" || scanState === "saving") && renderResult()}
      </Box>
    </>
  );
}
