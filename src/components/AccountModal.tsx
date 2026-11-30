"use client";

import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { formatDateTimeTh } from "@/lib/workoutHelpers";
import type { UserProfile, WatWeightState } from "@/types/workout";
import {
  getSupabaseBrowserClient,
  isBrowserSupabaseConfigured,
} from "@/utils/supabase/client";

interface AccountModalProps {
  open: boolean;
  user: SupabaseUser | null;
  state: WatWeightState;
  syncing: boolean;
  onClose: () => void;
  onAuthSuccess: () => Promise<void>;
  onForceSyncNow: () => Promise<void>;
  onSignedOut: () => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onImportJsonText: (rawText: string) => void;
  onResetCurrentProgram: () => void;
  onToast: (msg: string) => void;
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  }
  if (lower.includes("user already registered")) {
    return "อีเมลนี้สมัครสมาชิกไว้แล้ว กรุณากดเข้าสู่ระบบ";
  }
  if (lower.includes("password should be at least")) {
    return "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร";
  }
  if (lower.includes("email not confirmed")) {
    return "กรุณายืนยันอีเมลในกล่องจดหมายก่อนเข้าสู่ระบบ (หรือปิด Confirm Email ใน Supabase)";
  }
  if (lower.includes("provider is not enabled")) {
    return "ยังไม่ได้เปิดใช้งาน Google Login ใน Supabase (ตั้งค่าได้ที่ Authentication → Providers → Google)";
  }
  return message;
}

export function AccountModal({
  open,
  user,
  state,
  syncing,
  onClose,
  onAuthSuccess,
  onForceSyncNow,
  onSignedOut,
  onUpdateProfile,
  onImportJsonText,
  onResetCurrentProgram,
  onToast,
}: AccountModalProps) {
  const [activeTab, setActiveTab] = useState<"account" | "profile" | "json">(
    "account"
  );

  // Auth form state
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Profile form state
  const [displayName, setDisplayName] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [targetWeightKg, setTargetWeightKg] = useState("");
  const [goalNote, setGoalNote] = useState("");

  // JSON & Reset
  const [jsonPaste, setJsonPaste] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const supabaseReady = isBrowserSupabaseConfigured();

  useEffect(() => {
    if (!open) return;
    setAuthError(null);
    setAuthNotice(null);
    setConfirmReset(false);
    setDisplayName(state.profile.displayName || "");
    setHeightCm(
      state.profile.heightCm ? String(state.profile.heightCm) : ""
    );
    setTargetWeightKg(
      state.profile.targetWeightKg ? String(state.profile.targetWeightKg) : ""
    );
    setGoalNote(state.profile.goalNote || "");
  }, [open, state.profile]);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthError("ยังไม่ได้ตั้งค่า Supabase บนระบบ");
      return;
    }

    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);

    try {
      if (authMode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setAuthError(translateAuthError(error.message));
          return;
        }
        setPassword("");
        await onAuthSuccess();
        onToast("เข้าสู่ระบบสำเร็จ");
      } else {
        const cleanName = signupName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: cleanName ? { display_name: cleanName } : undefined,
          },
        });
        if (error) {
          setAuthError(translateAuthError(error.message));
          return;
        }

        if (cleanName && !state.profile.displayName) {
          onUpdateProfile({
            ...state.profile,
            displayName: cleanName,
          });
        }

        if (data.session) {
          setPassword("");
          await onAuthSuccess();
          onToast("สมัครสมาชิกและเข้าสู่ระบบเรียบร้อย");
        } else {
          setAuthNotice(
            "ส่งลิงก์ยืนยันไปที่อีเมลของคุณแล้ว กรุณากดยืนยันในอีเมลเพื่อเข้าสู่ระบบ (หรือปิด Confirm Email ใน Supabase Auth)"
          );
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthError("ยังไม่ได้ตั้งค่า Supabase บนระบบ");
      return;
    }
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
        setAuthBusy(false);
      }
    } catch {
      setAuthError("ไม่สามารถเปิดหน้าเข้าสู่ระบบด้วย Google ได้");
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !email.trim()) {
      setAuthError("กรุณากรอกอีเมลก่อนกดลืมรหัสผ่าน");
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback`,
        }
      );
      if (error) {
        setAuthError(translateAuthError(error.message));
      } else {
        setAuthNotice("ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้วครับ");
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setAuthBusy(true);
    try {
      await supabase.auth.signOut();
      onSignedOut();
      onToast("ออกจากระบบแล้ว");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const h = parseFloat(heightCm);
    const tw = parseFloat(targetWeightKg);
    onUpdateProfile({
      displayName: displayName.trim(),
      heightCm: Number.isFinite(h) && h > 0 ? h : null,
      targetWeightKg: Number.isFinite(tw) && tw > 0 ? tw : null,
      goalNote:
        goalNote.trim() || "บันทึกน้ำหนัก ซ้อมสม่ำเสมอ โฟกัสฟอร์มและพัฒนาการ",
    });
    onToast("บันทึกโปรไฟล์แล้ว");
  };

  const handleDownloadJson = () => {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wat-weight-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast("ดาวน์โหลดไฟล์ JSON แล้ว");
    } catch {
      onToast("ดาวน์โหลดไม่สำเร็จ");
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(state, null, 2));
      onToast("ก๊อป JSON สำรองลงคลิปบอร์ดแล้ว");
    } catch {
      onToast("ก๊อปไม่สำเร็จ");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      onImportJsonText(String(ev.target?.result || ""));
      e.target.value = "";
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/45 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="safe-modal max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-paper-line bg-paper-card pt-5 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-paper-line pb-3">
          <div>
            <h3
              id="account-modal-title"
              className="text-base font-extrabold text-ink-primary"
            >
              บัญชีผู้ใช้ · โปรไฟล์ · สำรองข้อมูล
            </h3>
            <p className="text-xs text-ink-secondary">
              เข้าสู่ระบบเพื่อซิงก์โปรแกรม ประวัติ และน้ำหนักตัวข้ามทุกเครื่องอัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tap-btn inline-flex w-11 items-center justify-center rounded-xl text-ink-secondary hover:bg-paper-subtle"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-paper-subtle p-1">
          <button
            type="button"
            onClick={() => setActiveTab("account")}
            className={`tap-btn inline-flex items-center justify-center gap-1 rounded-lg text-xs ${
              activeTab === "account"
                ? "bg-paper-card font-extrabold text-ink-primary shadow-2xs"
                : "font-bold text-ink-secondary"
            }`}
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span>บัญชีผู้ใช้</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`tap-btn inline-flex items-center justify-center gap-1 rounded-lg text-xs ${
              activeTab === "profile"
                ? "bg-paper-card font-extrabold text-ink-primary shadow-2xs"
                : "font-bold text-ink-secondary"
            }`}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>โปรไฟล์</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("json")}
            className={`tap-btn inline-flex items-center justify-center gap-1 rounded-lg text-xs ${
              activeTab === "json"
                ? "bg-paper-card font-extrabold text-ink-primary shadow-2xs"
                : "font-bold text-ink-secondary"
            }`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>JSON / รีเซ็ต</span>
          </button>
        </div>

        {/* TAB 1: Account */}
        {activeTab === "account" && (
          <div className="mt-4 space-y-4">
            {!supabaseReady ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="font-extrabold">
                  ยังไม่ได้ตั้งค่าคีย์ Supabase Client
                </div>
                <p className="mt-1 text-amber-800">
                  กรุณาตั้งค่า{" "}
                  <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> และ{" "}
                  <code className="font-mono">
                    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                  </code>
                </p>
              </div>
            ) : user ? (
              /* Signed In View */
              <div className="space-y-3.5 rounded-2xl border-2 border-emerald-700/30 bg-emerald-50/40 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>เข้าสู่ระบบแล้ว (Auto-Sync เปิดอยู่)</span>
                    </div>
                    <div className="mt-1 truncate text-base font-extrabold text-ink-primary">
                      {state.profile.displayName || user.email}
                    </div>
                    <div className="truncate text-xs text-ink-secondary">
                      {user.email}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-paper-line bg-paper-card p-3 text-xs text-ink-secondary space-y-1">
                  <div className="flex justify-between">
                    <span>โปรแกรมที่บันทึกไว้:</span>
                    <span className="font-extrabold text-ink-primary tabular-nums">
                      {state.savedPrograms.length} โปรแกรม
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>ประวัติการซ้อม:</span>
                    <span className="font-extrabold text-ink-primary tabular-nums">
                      {state.history.length} เซสชัน
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>ซิงก์คลาวด์ล่าสุด:</span>
                    <span className="font-bold text-ink-primary tabular-nums">
                      {formatDateTimeTh(state.syncMeta.lastSyncedAt)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={onForceSyncNow}
                    className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink-primary px-3 text-xs font-extrabold text-paper-card hover:bg-court disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>{syncing ? "กำลังซิงก์..." : "ซิงก์ทันที"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleSignOut}
                    className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-extrabold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Sign In / Sign Up Form */
              <div className="space-y-3.5">
                {/* Primary One-Tap Google OAuth */}
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                  className="tap-btn flex w-full items-center justify-center gap-2.5 rounded-xl border border-paper-lineStrong bg-paper-card px-4 text-sm font-extrabold text-ink-primary shadow-2xs hover:border-court disabled:opacity-50"
                >
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>ดำเนินการต่อด้วย Google</span>
                </button>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-paper-line" />
                  <span className="mx-3 shrink-0 text-[11px] font-bold text-ink-muted">
                    หรือใช้อีเมล / รหัสผ่าน
                  </span>
                  <div className="flex-grow border-t border-paper-line" />
                </div>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-paper-bg p-1 border border-paper-line">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("signin");
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className={`tap-btn inline-flex items-center justify-center gap-1.5 rounded-lg text-xs ${
                      authMode === "signin"
                        ? "bg-ink-primary font-extrabold text-paper-card"
                        : "font-bold text-ink-secondary"
                    }`}
                  >
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>เข้าสู่ระบบ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("signup");
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className={`tap-btn inline-flex items-center justify-center gap-1.5 rounded-lg text-xs ${
                      authMode === "signup"
                        ? "bg-court font-extrabold text-white"
                        : "font-bold text-ink-secondary"
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>สมัครบัญชีใหม่</span>
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  {authMode === "signup" && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="mb-1 block text-xs font-bold text-ink-secondary"
                      >
                        ชื่อเล่น / ชื่อโปรไฟล์ (ถ้ามี)
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        value={signupName}
                        onChange={(e) => setSignupName(e.target.value)}
                        placeholder="เช่น Jaokun"
                        className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1 block text-xs font-bold text-ink-secondary"
                    >
                      อีเมล *
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="mb-1 block text-xs font-bold text-ink-secondary"
                    >
                      รหัสผ่าน (อย่างน้อย 6 ตัวอักษร) *
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete={
                        authMode === "signin"
                          ? "current-password"
                          : "new-password"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                    />
                  </div>

                  {authError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs font-bold text-red-700">
                      {authError}
                    </div>
                  )}

                  {authNotice && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">
                      {authNotice}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="tap-btn w-full rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover disabled:opacity-50"
                  >
                    {authBusy
                      ? "กำลังดำเนินการ..."
                      : authMode === "signin"
                        ? "เข้าสู่ระบบ"
                        : "สร้างบัญชี & เชื่อมข้อมูลเครื่องนี้"}
                  </button>

                  {authMode === "signin" && (
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="text-xs font-bold text-ink-secondary hover:text-court"
                      >
                        ลืมรหัสผ่าน? ส่งลิงก์รีเซ็ตทางอีเมล
                      </button>
                    </div>
                  )}
                </form>

                <p className="text-[11px] leading-relaxed text-ink-muted">
                  * แม้ยังไม่ได้เข้าสู่ระบบ แอปยังบันทึกข้อมูลในเครื่อง (Local-First)
                  ให้ตามปกติ และเมื่อสมัครบัญชีใหม่ ระบบจะนำตาราง/ประวัติที่ทำไว้ในเครื่องขึ้นบัญชีให้อัตโนมัติครับ
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Profile */}
        {activeTab === "profile" && (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="prof-name"
                className="mb-1 block text-xs font-bold text-ink-secondary"
              >
                ชื่อโปรไฟล์ / ชื่อเล่น
              </label>
              <input
                id="prof-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="เช่น Jaokun, ต้น, แพรว"
                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="prof-height"
                  className="mb-1 block text-xs font-bold text-ink-secondary"
                >
                  ส่วนสูง (cm · ไม่บังคับ)
                </label>
                <input
                  id="prof-height"
                  type="number"
                  inputMode="decimal"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="เช่น 178"
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary tabular-nums focus:border-court focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-target-bw"
                  className="mb-1 block text-xs font-bold text-ink-secondary"
                >
                  น้ำหนักเป้าหมาย (kg)
                </label>
                <input
                  id="prof-target-bw"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(e.target.value)}
                  placeholder="เช่น 65.0"
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-semibold text-ink-primary tabular-nums focus:border-court focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="prof-goal"
                className="mb-1 block text-xs font-bold text-ink-secondary"
              >
                เป้าหมายการซ้อม
              </label>
              <input
                id="prof-goal"
                type="text"
                value={goalNote}
                onChange={(e) => setGoalNote(e.target.value)}
                placeholder="เช่น Lean Bulk · เน้นหลังบน & Core"
                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm text-ink-primary focus:border-court focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="tap-btn w-full rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
            >
              บันทึกโปรไฟล์
            </button>
          </form>
        )}

        {/* TAB 3: JSON Backup / Import / Reset */}
        {activeTab === "json" && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-ink-primary px-3 text-xs font-extrabold text-paper-card hover:bg-court"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>ดาวน์โหลด JSON</span>
              </button>
              <button
                type="button"
                onClick={handleCopyJson}
                className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-xs font-bold text-ink-primary hover:border-court"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>ก๊อป JSON ทั้งหมด</span>
              </button>
            </div>

            <div className="space-y-2.5 rounded-xl border border-paper-line bg-paper-bg p-3">
              <div className="text-xs font-extrabold text-ink-primary">
                นำเข้าข้อมูลสำรอง หรือ โปรแกรมจาก AI JSON
              </div>
              <label className="tap-btn flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-paper-lineStrong bg-paper-card px-3 text-xs font-bold text-ink-primary hover:border-court">
                <FileUp className="h-4 w-4" aria-hidden="true" />
                <span>เลือกไฟล์ .json จากเครื่อง</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <textarea
                rows={4}
                value={jsonPaste}
                onChange={(e) => setJsonPaste(e.target.value)}
                placeholder="วางโค้ด JSON ที่สำรองไว้ หรือที่ให้ AI เจนมา..."
                className="w-full rounded-xl border border-paper-lineStrong bg-paper-card p-2.5 font-mono text-xs text-ink-primary focus:border-court focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!jsonPaste.trim()) {
                    onToast("กรุณาวางโค้ด JSON ก่อนนำเข้า");
                    return;
                  }
                  onImportJsonText(jsonPaste);
                  setJsonPaste("");
                }}
                className="tap-btn w-full rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
              >
                นำเข้าจากข้อความ JSON
              </button>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3">
              <div className="text-xs font-extrabold text-red-800">
                รีเซ็ตตารางปัจจุบัน
              </div>
              <p className="mt-0.5 text-xs text-red-700/90">
                ล้างค่าที่ติ๊กเซ็ต/น้ำหนักที่กรอกค้างไว้ (ประวัติย้อนหลังยังอยู่ครบ)
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="tap-btn rounded-xl border border-red-300 bg-white px-4 text-xs font-extrabold text-red-700"
                  >
                    รีเซ็ตตารางปัจจุบัน
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onResetCurrentProgram();
                        setConfirmReset(false);
                        onClose();
                      }}
                      className="tap-btn rounded-xl bg-red-700 px-4 text-xs font-extrabold text-white"
                    >
                      ยืนยันรีเซ็ต
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="tap-btn rounded-xl border border-paper-lineStrong bg-white px-3 text-xs font-bold text-ink-secondary"
                    >
                      ยกเลิก
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
