"use client";

import {
  AlertTriangle,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  FileUp,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Server,
  Unlock,
  User,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { formatDateTimeTh, formatShortDate } from "@/lib/workoutHelpers";
import type { UserProfile, WatWeightState } from "@/types/workout";

export interface ChannelSummary {
  id: string;
  name: string;
  hasPin: boolean;
  updatedAt: string;
}

interface SyncAndUtilityModalProps {
  open: boolean;
  state: WatWeightState;
  onClose: () => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onDisconnectChannel: () => void;
  onPullChannel: (opts: {
    roomId?: string;
    roomKey: string;
    pin: string;
  }) => Promise<boolean>;
  onPushChannel: (opts: {
    roomId?: string;
    roomKey: string;
    pin: string;
    newPin?: string;
    createOnly?: boolean;
    forceOverwrite?: boolean;
  }) => Promise<{
    ok: boolean;
    conflict?: boolean;
    cloudUpdatedAt?: string;
  }>;
  onImportJsonText: (rawText: string) => void;
  onResetCurrentProgram: () => void;
  onToast: (msg: string) => void;
}

export function SyncAndUtilityModal({
  open,
  state,
  onClose,
  onUpdateProfile,
  onDisconnectChannel,
  onPullChannel,
  onPushChannel,
  onImportJsonText,
  onResetCurrentProgram,
  onToast,
}: SyncAndUtilityModalProps) {
  const [activeTab, setActiveTab] = useState<"channels" | "profile" | "json">(
    "channels"
  );

  // Channel Server List
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [channels, setChannels] = useState<ChannelSummary[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [channelQuery, setChannelQuery] = useState("");
  const [selectedChannel, setSelectedChannel] = useState<ChannelSummary | null>(
    null
  );
  const [joinPin, setJoinPin] = useState("");

  // Connected Channel PIN / Conflict
  const [activePin, setActivePin] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);
  const [conflictCloudTime, setConflictCloudTime] = useState<string | null>(
    null
  );

  // Create New Channel
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [usePinLock, setUsePinLock] = useState(true);
  const [newChannelPin, setNewChannelPin] = useState("");

  // Profile state
  const [displayName, setDisplayName] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [targetWeightKg, setTargetWeightKg] = useState("");
  const [goalNote, setGoalNote] = useState("");

  // JSON paste state
  const [jsonPaste, setJsonPaste] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const fetchChannels = useCallback(async (q = "") => {
    setLoadingChannels(true);
    try {
      const url = q.trim()
        ? `/api/sync/rooms?q=${encodeURIComponent(q.trim())}`
        : "/api/sync/rooms";
      const res = await fetch(url);
      const data = (await res.json()) as {
        ok?: boolean;
        configured?: boolean;
        rooms?: ChannelSummary[];
      };
      setConfigured(Boolean(data.configured));
      setChannels(Array.isArray(data.rooms) ? data.rooms : []);
    } catch {
      setConfigured(false);
      setChannels([]);
    } finally {
      setLoadingChannels(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setDisplayName(state.profile.displayName || "");
    setHeightCm(
      state.profile.heightCm ? String(state.profile.heightCm) : ""
    );
    setTargetWeightKg(
      state.profile.targetWeightKg ? String(state.profile.targetWeightKg) : ""
    );
    setGoalNote(state.profile.goalNote || "");
    setConflictCloudTime(null);
    setConfirmReset(false);
    setSelectedChannel(null);
    setJoinPin("");
    fetchChannels();
  }, [open, state.profile, fetchChannels]);

  if (!open) return null;

  const isConnected = Boolean(state.syncMeta.roomKey);

  const handleJoinAndPull = async (ch: ChannelSummary) => {
    if (ch.hasPin && !joinPin.trim()) {
      onToast("กรุณากรอก PIN ของช่องนี้ก่อนครับ");
      return;
    }
    setSyncBusy(true);
    try {
      const ok = await onPullChannel({
        roomId: ch.id,
        roomKey: ch.name,
        pin: joinPin.trim(),
      });
      if (ok) {
        setActivePin(joinPin.trim());
        setSelectedChannel(null);
        setJoinPin("");
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newChannelName.trim();
    if (name.length < 2) {
      onToast("ชื่อช่องต้องมีอย่างน้อย 2 ตัวอักษร");
      return;
    }
    if (usePinLock && newChannelPin.trim().length < 4) {
      onToast("กรุณาตั้ง PIN อย่างน้อย 4 หลัก (หรือปิดสวิตช์ล็อก PIN)");
      return;
    }

    setSyncBusy(true);
    try {
      const res = await onPushChannel({
        roomKey: name,
        pin: usePinLock ? newChannelPin.trim() : "",
        createOnly: true,
        forceOverwrite: false,
      });
      if (res.ok) {
        setActivePin(usePinLock ? newChannelPin.trim() : "");
        setNewChannelName("");
        setNewChannelPin("");
        setShowCreateForm(false);
        await fetchChannels(channelQuery);
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleConnectedPull = async () => {
    setSyncBusy(true);
    setConflictCloudTime(null);
    try {
      await onPullChannel({
        roomId: state.syncMeta.roomId,
        roomKey: state.syncMeta.roomKey,
        pin: activePin.trim(),
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleConnectedPush = async (force = false) => {
    setSyncBusy(true);
    setConflictCloudTime(null);
    try {
      const res = await onPushChannel({
        roomId: state.syncMeta.roomId,
        roomKey: state.syncMeta.roomKey,
        pin: activePin.trim(),
        forceOverwrite: force,
      });
      if (res.conflict) {
        setConflictCloudTime(res.cloudUpdatedAt || null);
      } else if (res.ok) {
        await fetchChannels(channelQuery);
      }
    } finally {
      setSyncBusy(false);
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
      aria-labelledby="utility-modal-title"
    >
      <div className="safe-modal max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-paper-line bg-paper-card pt-5 shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-paper-line pb-3">
          <div>
            <h3
              id="utility-modal-title"
              className="text-base font-extrabold text-ink-primary"
            >
              ซิงก์ข้ามเครื่อง · โปรไฟล์ · สำรองข้อมูล
            </h3>
            <p className="text-xs text-ink-secondary">
              เลือกช่องชื่อของคุณ + ใส่ PIN เพื่อซิงก์ข้ามคอมกับมือถือ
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
            onClick={() => setActiveTab("channels")}
            className={`tap-btn inline-flex items-center justify-center gap-1 rounded-lg text-xs ${
              activeTab === "channels"
                ? "bg-paper-card font-extrabold text-ink-primary shadow-2xs"
                : "font-bold text-ink-secondary"
            }`}
          >
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ช่องซิงก์</span>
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
            <User className="h-3.5 w-3.5" aria-hidden="true" />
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

        {/* TAB 1: Game-Server-Style Channel Sync */}
        {activeTab === "channels" && (
          <div className="mt-4 space-y-4">
            {configured === false && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="font-extrabold">
                  ยังไม่ได้ตั้งค่า Supabase บนเซิร์ฟเวอร์
                </div>
                <p className="mt-1 text-amber-800">
                  ตอนนี้ใช้งานแบบเก็บในเครื่อง (Local-First) และ Export/Import
                  JSON ได้เต็มรูปแบบครับ
                </p>
              </div>
            )}

            {/* Connected Channel Card */}
            {isConnected && (
              <div className="space-y-3 rounded-2xl border-2 border-emerald-700/30 bg-emerald-50/40 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                      <span className="text-xs font-extrabold text-emerald-900">
                        กำลังเชื่อมต่อช่อง
                      </span>
                      {state.syncMeta.hasPin && (
                        <Lock
                          className="h-3.5 w-3.5 text-emerald-800"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="mt-0.5 text-base font-extrabold text-ink-primary">
                      {state.syncMeta.roomKey}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-800">
                      {state.syncMeta.sessionToken || !state.syncMeta.hasPin
                        ? "จำการล็อกอินค้างไว้แล้ว · Auto-Sync เปิดใช้งานอัตโนมัติ"
                        : "กรุณากรอก PIN เพื่อเข้าใช้งานช่อง"}
                    </div>
                    <div className="text-[11px] text-ink-secondary tabular-nums">
                      ซิงก์ล่าสุด:{" "}
                      {formatDateTimeTh(state.syncMeta.lastSyncedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onDisconnectChannel();
                      setActivePin("");
                      setConflictCloudTime(null);
                    }}
                    className="tap-btn inline-flex items-center gap-1 rounded-xl border border-paper-lineStrong bg-paper-card px-2.5 text-xs font-bold text-ink-secondary hover:border-red-300 hover:text-red-700"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>เปลี่ยนช่อง</span>
                  </button>
                </div>

                {state.syncMeta.hasPin && !state.syncMeta.sessionToken && (
                  <div>
                    <label
                      htmlFor="active-channel-pin"
                      className="mb-1 block text-[11px] font-bold text-ink-secondary"
                    >
                      รหัส PIN ของช่องนี้ (กรอกครั้งเดียว ระบบจะจำไว้ให้)
                    </label>
                    <input
                      id="active-channel-pin"
                      type="password"
                      inputMode="numeric"
                      value={activePin}
                      onChange={(e) => setActivePin(e.target.value)}
                      placeholder="กรอก PIN ของคุณ"
                      className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-card px-3 text-sm font-bold text-ink-primary focus:border-court focus:outline-none"
                    />
                  </div>
                )}

                {conflictCloudTime && (
                  <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <div className="flex items-center gap-1.5 font-extrabold">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>บนช่องนี้มีข้อมูลที่ใหม่กว่าเครื่องนี้</span>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      อัปเดตล่าสุดเมื่อ {formatDateTimeTh(conflictCloudTime)}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={handleConnectedPull}
                        className="tap-btn rounded-xl bg-ink-primary px-3 text-xs font-extrabold text-paper-card"
                      >
                        ดึงข้อมูลลงเครื่อง
                      </button>
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => handleConnectedPush(true)}
                        className="tap-btn rounded-xl border border-red-300 bg-red-50 px-3 text-xs font-extrabold text-red-700"
                      >
                        ยืนยันเซฟทับ
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleConnectedPull}
                    className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl border border-paper-lineStrong bg-paper-card px-3 text-xs font-extrabold text-ink-primary hover:border-court disabled:opacity-50"
                  >
                    <CloudDownload className="h-4 w-4" aria-hidden="true" />
                    <span>{syncBusy ? "กำลังโหลด..." : "ดึงลงเครื่อง"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={() => handleConnectedPush(false)}
                    className="tap-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-court px-3 text-xs font-extrabold text-white hover:bg-court-hover disabled:opacity-50"
                  >
                    <CloudUpload className="h-4 w-4" aria-hidden="true" />
                    <span>{syncBusy ? "กำลังส่ง..." : "เซฟขึ้นช่องนี้"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Create New Channel */}
            <div className="rounded-2xl border border-paper-line bg-paper-bg p-3.5">
              {!showCreateForm ? (
                <button
                  type="button"
                  onClick={() => setShowCreateForm(true)}
                  className="tap-btn inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>สร้างช่องใหม่ของตัวเอง (ตั้งชื่อ + PIN)</span>
                </button>
              ) : (
                <form onSubmit={handleCreateChannel} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-ink-primary">
                      สร้างช่องซิงก์ใหม่
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="text-xs font-bold text-ink-secondary hover:text-ink-primary"
                    >
                      ยกเลิก
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="new-channel-name"
                      className="mb-1 block text-xs font-bold text-ink-secondary"
                    >
                      ชื่อช่อง (จะแสดงในรายการช่อง) *
                    </label>
                    <input
                      id="new-channel-name"
                      type="text"
                      required
                      value={newChannelName}
                      onChange={(e) => setNewChannelName(e.target.value)}
                      placeholder="เช่น Jaokun, ต้น, บ้านเจ้าคุณ"
                      className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-card px-3 text-sm font-bold text-ink-primary focus:border-court focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2 rounded-xl border border-paper-line bg-paper-card p-2.5">
                    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-bold text-ink-primary">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock
                          className="h-3.5 w-3.5 text-court"
                          aria-hidden="true"
                        />
                        <span>ล็อกช่องด้วยรหัส PIN (แนะนำ)</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={usePinLock}
                        onChange={(e) => setUsePinLock(e.target.checked)}
                        className="h-4 w-4 accent-court"
                      />
                    </label>

                    {usePinLock && (
                      <input
                        type="password"
                        inputMode="numeric"
                        value={newChannelPin}
                        onChange={(e) => setNewChannelPin(e.target.value)}
                        placeholder="ตั้ง PIN 4-6 หลัก (เช่น 1234)"
                        className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg px-3 text-sm font-bold text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                      />
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={syncBusy}
                    className="tap-btn w-full rounded-xl bg-court px-4 text-xs font-extrabold text-white hover:bg-court-hover disabled:opacity-50"
                  >
                    {syncBusy
                      ? "กำลังสร้างช่อง..."
                      : "สร้างช่อง & เซฟตารางนี้ขึ้นคลาวด์"}
                  </button>
                </form>
              )}
            </div>

            {/* Channel / Server List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-secondary">
                  <Server className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>รายชื่อช่องทั้งหมด ({channels.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => fetchChannels(channelQuery)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-court hover:underline"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${loadingChannels ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>รีเฟรช</span>
                </button>
              </div>

              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={channelQuery}
                  onChange={(e) => {
                    setChannelQuery(e.target.value);
                    fetchChannels(e.target.value);
                  }}
                  placeholder="ค้นหาชื่อช่อง..."
                  className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-bg pl-9 pr-3 text-sm text-ink-primary focus:border-court focus:bg-white focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                {loadingChannels && channels.length === 0 ? (
                  <div className="rounded-xl border border-paper-line bg-paper-bg p-4 text-center text-xs text-ink-secondary">
                    กำลังโหลดรายชื่อช่อง...
                  </div>
                ) : channels.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-paper-lineStrong bg-paper-bg p-4 text-center text-xs text-ink-secondary">
                    ยังไม่มีช่องที่สร้างไว้ — กดปุ่ม &ldquo;สร้างช่องใหม่&rdquo;
                    ด้านบนเพื่อเริ่มต้นได้เลย
                  </div>
                ) : (
                  channels.map((ch) => {
                    const isSelected = selectedChannel?.id === ch.id;
                    const isCurrent = state.syncMeta.roomId === ch.id;

                    return (
                      <div
                        key={ch.id}
                        className={`rounded-xl border transition ${
                          isSelected
                            ? "border-court bg-court-soft/25"
                            : isCurrent
                              ? "border-emerald-700/35 bg-emerald-50/30"
                              : "border-paper-line bg-paper-bg"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedChannel(isSelected ? null : ch);
                            setJoinPin("");
                          }}
                          className="flex w-full items-center justify-between gap-3 p-3 text-left"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {ch.hasPin ? (
                                <Lock
                                  className="h-3.5 w-3.5 shrink-0 text-court"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Unlock
                                  className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate text-sm font-extrabold text-ink-primary">
                                {ch.name}
                              </span>
                              {isCurrent && (
                                <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                                  ช่องปัจจุบัน
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                              อัปเดตเมื่อ {formatShortDate(ch.updatedAt)} ·{" "}
                              {ch.hasPin ? "ล็อก PIN" : "เปิดทั่วไป"}
                            </div>
                          </div>

                          <span className="shrink-0 rounded-lg border border-paper-lineStrong bg-paper-card px-2.5 py-1 text-xs font-extrabold text-ink-primary">
                            {isSelected ? "ปิด" : "เลือกเข้า"}
                          </span>
                        </button>

                        {isSelected && (
                          <div className="space-y-2 border-t border-paper-line px-3 pb-3 pt-2.5">
                            {ch.hasPin && (
                              <input
                                type="password"
                                inputMode="numeric"
                                value={joinPin}
                                onChange={(e) => setJoinPin(e.target.value)}
                                placeholder="กรอก PIN เพื่อเข้าช่องนี้"
                                className="h-11 w-full rounded-xl border border-paper-lineStrong bg-paper-card px-3 text-sm font-bold text-ink-primary focus:border-court focus:outline-none"
                              />
                            )}
                            <button
                              type="button"
                              disabled={syncBusy}
                              onClick={() => handleJoinAndPull(ch)}
                              className="tap-btn inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-ink-primary px-4 text-xs font-extrabold text-paper-card hover:bg-court disabled:opacity-50"
                            >
                              <CloudDownload
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                              <span>
                                {syncBusy
                                  ? "กำลังเข้าช่อง..."
                                  : `เข้าช่อง "${ch.name}" และดึงข้อมูล`}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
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
