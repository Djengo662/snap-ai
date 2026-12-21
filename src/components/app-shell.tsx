import { useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import {
  CalendarDays,
  Camera,
  House,
  Leaf,
  User,
  type LucideIcon,
} from "lucide-react";
import Dashboard from "./auth/dshboard";
import ProfileHistory from "./profile-history";
import Profile from "./profile";
import ScanScreen from "./scan-screen";

interface AppShellProps {
  uid: string;
  onLogout: () => void;
}

type Tab = "dashboard" | "scan" | "history" | "profile";

interface NavButtonProps {
  label: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
}

function NavButton({ label, icon: Icon, active, onClick }: NavButtonProps) {
  return (
    <ButtonBase
      disableRipple
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      sx={{
        height: "100%",
        flexDirection: "column",
        gap: 0.5,
        color: active ? "#A29BFE" : "#8B8E9F",
        fontFamily: "'DM Sans', sans-serif",
        fontSize: 11,
        fontWeight: active ? 600 : 500,
        transition: "color 0.2s",
        "&:focus-visible": { color: "#EEEEF2" },
      }}
    >
      <Icon size={24} strokeWidth={1.75} />
      {label}
    </ButtonBase>
  );
}

export default function AppShell({ uid, onLogout }: AppShellProps) {
  const [tab, setTab] = useState<Tab>("dashboard");

  const renderContent = () => {
    switch (tab) {
      case "dashboard":
        return <Dashboard uid={uid} />;
      case "history":
        return <ProfileHistory uid={uid} />;
      case "profile":
        return <Profile uid={uid} onLogout={onLogout} />;
      case "scan":
        return <ScanScreen uid={uid} />;
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        background: "#13141D",
        width: "100%",
        maxWidth: 480,
        mx: "auto",
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 2.5,
          py: 1.5,
          background: "#1A1B26",
          borderBottom: "0.5px solid #272A38",
          flexShrink: 0,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #6C5CE7, #A29BFE)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Leaf size={16} strokeWidth={1.75} color="white" />
          </Box>
          <Typography
            sx={{
              fontFamily: "'DM Sans', sans-serif",
              fontWeight: 700,
              color: "#EEEEF2",
              fontSize: 18,
              letterSpacing: "-0.3px",
            }}
          >
            SnapAi
          </Typography>
        </Box>

        <ButtonBase
          disableRipple
          aria-label="Profil"
          onClick={() => setTab("profile")}
          sx={{
            width: 34,
            height: 34,
            borderRadius: "50%",
            background: "#272A38",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            border:
              tab === "profile" ? "2px solid #6C5CE7" : "2px solid transparent",
            transition: "border 0.2s",
          }}
        >
          <User size={16} strokeWidth={1.75} color="#A0A3B0" />
        </ButtonBase>
      </Box>

      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          textAlign: "left",
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
        }}
      >
        {renderContent()}
      </Box>

      <Box
        component="nav"
        sx={{
          flexShrink: 0,
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          alignItems: "center",
          height: 76,
          background: "#1A1B26",
          borderTop: "0.5px solid #272A38",
        }}
      >
        <NavButton
          label="Heute"
          icon={House}
          active={tab === "dashboard"}
          onClick={() => setTab("dashboard")}
        />

        <ButtonBase
          disableRipple
          aria-label="Mahlzeit scannen"
          aria-current={tab === "scan" ? "page" : undefined}
          onClick={() => setTab("scan")}
          sx={{
            justifySelf: "center",
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: "#6C5CE7",
            transition: "transform 0.15s",
            "&:active": { transform: "scale(0.94)" },
            "&:focus-visible": {
              outline: "2px solid #A29BFE",
              outlineOffset: 3,
            },
          }}
        >
          <Camera size={26} strokeWidth={1.75} color="white" />
        </ButtonBase>

        <NavButton
          label="Verlauf"
          icon={CalendarDays}
          active={tab === "history"}
          onClick={() => setTab("history")}
        />
      </Box>
    </Box>
  );
}
