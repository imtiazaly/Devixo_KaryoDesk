import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Header } from "../../components/layout/Header";
import { apiClient, getAssetUrl } from "../../api/axios";
import { useAppSelector, useAppDispatch } from "../../store";
import { setUser } from "../../store/slices/authSlice";
import {
  User as UserIcon,
  Lock,
  Building2,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  Shield,
  Info,
  Camera,
  CreditCard,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

type SettingsTab = "profile" | "security" | "workspace" | "billing";

const TAB_CONFIG: { id: SettingsTab; label: string; icon: React.ReactNode }[] =
  [
    {
      id: "profile",
      label: "My Profile",
      icon: <UserIcon className="w-4 h-4" />,
    },
    { id: "security", label: "Security", icon: <Lock className="w-4 h-4" /> },
    {
      id: "workspace",
      label: "Workspace",
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: "billing",
      label: "Billing & Plan",
      icon: <CreditCard className="w-4 h-4" />,
    },
  ];

export const SettingsPage = () => {
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((s) => s.auth.user);
  const isAdmin = currentUser?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  // ── Profile Tab State ──
  const [profileName, setProfileName] = useState(currentUser?.name || "");

  // ── Security Tab State ──
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // ── Workspace Tab State ──
  const [orgName, setOrgName] = useState(currentUser?.organization?.name || "");

  const queryClient = useQueryClient();

  // ── Billing Tab State ──
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [expiry, setExpiry] = useState("12/28");
  const [cvc, setCvc] = useState("424");

  const { data: billingData, isLoading: isBillingLoading } = useQuery<{
    plan: "FREE" | "PRO";
    transactions: {
      id: string;
      amount: number;
      currency: string;
      plan: "FREE" | "PRO";
      cardLast4: string;
      status: string;
      createdAt: string;
    }[];
  }>({
    queryKey: ["workspace-billing", currentUser?.organizationId],
    queryFn: async () => {
      const res = await apiClient.get("/organizations/billing");
      return res.data.data;
    },
    enabled: activeTab === "billing" && !!currentUser?.organizationId,
  });

  const upgradeMutation = useMutation({
    mutationFn: () =>
      apiClient.post("/organizations/upgrade-plan", {
        cardNumber,
        expiry,
        cvc,
      }),
    onSuccess: () => {
      toast.success("Workspace upgraded to PRO plan!");
      queryClient.invalidateQueries({ queryKey: ["workspace-billing"] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Payment failed");
    },
  });

  // Password strength check
  const getPasswordStrength = (pwd: string) => {
    if (!pwd) return null;
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    if (score <= 1)
      return { label: "Weak", color: "bg-rose-500", width: "w-1/4" };
    if (score === 2)
      return { label: "Fair", color: "bg-amber-500", width: "w-2/4" };
    if (score === 3)
      return { label: "Good", color: "bg-blue-500", width: "w-3/4" };
    return { label: "Strong", color: "bg-emerald-500", width: "w-full" };
  };

  const strength = getPasswordStrength(newPassword);

  // ── Mutations ──
  const profileMutation = useMutation({
    mutationFn: () => apiClient.patch("/users/profile", { name: profileName }),
    onSuccess: (res) => {
      dispatch(setUser({ ...currentUser!, name: res.data.data.name }));
      toast.success("Profile updated successfully!");
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Failed to update profile");
    },
  });

  const avatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("avatar", file);
      return apiClient.patch("/users/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    },
    onSuccess: (res) => {
      dispatch(
        setUser({ ...currentUser!, avatarUrl: res.data.data.avatarUrl }),
      );
      toast.success("Profile photo updated!");
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Failed to upload photo");
    },
  });

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image must be smaller than 2MB");
      return;
    }
    avatarMutation.mutate(file);
  };

  const passwordMutation = useMutation({
    mutationFn: () =>
      apiClient.patch("/users/change-password", {
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      toast.success("Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || "Failed to change password");
    },
  });

  const orgMutation = useMutation({
    mutationFn: () => apiClient.patch("/users/organization", { name: orgName }),
    onSuccess: (res) => {
      dispatch(
        setUser({
          ...currentUser!,
          organization: res.data.data,
        }),
      );
      toast.success("Organization name updated!");
    },
    onError: (err: any) => {
      toast.error(
        err.response?.data?.message || "Failed to update organization",
      );
    },
  });

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    passwordMutation.mutate();
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#09090b]">
      <Header
        title="Settings"
        subtitle="Manage your account, security, and workspace preferences"
      />

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* ── Tabs ── */}
          <div className="flex items-center gap-1 bg-[#121214] border border-[#27272a] p-1 rounded-xl w-fit">
            {TAB_CONFIG.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-zinc-800 text-zinc-100 border border-zinc-700/60 shadow-sm"
                    : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* ════════════════════════════════════ */}
          {/* TAB 1: MY PROFILE                   */}
          {/* ════════════════════════════════════ */}
          {activeTab === "profile" && (
            <div className="space-y-4">
              {/* Profile Card */}
              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-5">
                <h3 className="text-sm font-semibold text-zinc-100 mb-1">
                  Profile Information
                </h3>
                <p className="text-xs text-zinc-500 mb-5">
                  Update your display name within the organization.
                </p>

                {/* Avatar + Current Info */}
                <div className="flex items-center gap-4 mb-6 p-3 bg-[#18181b] border border-[#27272a] rounded-lg">
                  <label className="relative w-14 h-14 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-lg font-bold text-indigo-300 shrink-0 overflow-hidden cursor-pointer group">
                    {currentUser?.avatarUrl ? (
                      <img
                        src={getAssetUrl(currentUser.avatarUrl) || ""}
                        alt={currentUser.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      currentUser?.name?.charAt(0).toUpperCase()
                    )}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      {avatarMutation.isPending ? (
                        <Loader2 className="w-4 h-4 text-white animate-spin" />
                      ) : (
                        <Camera className="w-4 h-4 text-white" />
                      )}
                    </div>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleAvatarChange}
                      disabled={avatarMutation.isPending}
                      className="hidden"
                    />
                  </label>
                  <div>
                    <p className="text-sm font-semibold text-zinc-100">
                      {currentUser?.name}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {currentUser?.email}
                    </p>
                    <span
                      className={`inline-block mt-1 text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        isAdmin
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : "bg-zinc-800 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {isAdmin ? "ADMIN" : "MEMBER"}
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Email Address
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="email"
                        value={currentUser?.email || ""}
                        readOnly
                        className="flex-1 bg-[#0e0e10] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-zinc-500 cursor-not-allowed"
                      />
                      <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1.5 rounded-lg shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-600 mt-1 flex items-center gap-1">
                      <Info className="w-3 h-3" />
                      Email address cannot be changed.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end mt-5 pt-4 border-t border-[#27272a]">
                  <button
                    onClick={() => profileMutation.mutate()}
                    disabled={
                      profileMutation.isPending ||
                      profileName.trim() === currentUser?.name ||
                      profileName.trim().length < 2
                    }
                    className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {profileMutation.isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : null}
                    Save Changes
                  </button>
                </div>
              </div>

              {/* Account Meta Info */}
              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-5">
                <h3 className="text-sm font-semibold text-zinc-100 mb-4">
                  Account Details
                </h3>
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-[#27272a]">
                    <span className="text-zinc-500">User ID</span>
                    <span className="font-mono text-zinc-400 text-[11px] bg-zinc-900 px-2 py-0.5 rounded">
                      {currentUser?.id?.slice(0, 12)}...
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-[#27272a]">
                    <span className="text-zinc-500">System Role</span>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                        isAdmin
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                          : "bg-zinc-800 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {isAdmin ? "ADMIN" : "USER"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-zinc-500">Member Since</span>
                    <span className="font-mono text-zinc-400 text-[11px]">
                      {currentUser?.createdAt
                        ? new Date(currentUser.createdAt).toLocaleDateString(
                            "en-GB",
                            { day: "2-digit", month: "short", year: "numeric" },
                          )
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════ */}
          {/* TAB 2: SECURITY                     */}
          {/* ════════════════════════════════════ */}
          {activeTab === "security" && (
            <div className="space-y-4">
              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-5">
                <h3 className="text-sm font-semibold text-zinc-100 mb-1">
                  Change Password
                </h3>
                <p className="text-xs text-zinc-500 mb-5">
                  Ensure your account uses a strong, unique password.
                </p>

                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  {/* Current Password */}
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Current Password
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrent ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        required
                        className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 pr-9 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent((p) => !p)}
                        className="absolute right-2.5 top-2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                      >
                        {showCurrent ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showNew ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        required
                        className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 pr-9 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((p) => !p)}
                        className="absolute right-2.5 top-2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                      >
                        {showNew ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Password Strength Bar */}
                    {newPassword && strength && (
                      <div className="mt-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] text-zinc-500">
                            Strength
                          </span>
                          <span
                            className={`text-[10px] font-medium ${
                              strength.label === "Weak"
                                ? "text-rose-400"
                                : strength.label === "Fair"
                                  ? "text-amber-400"
                                  : strength.label === "Good"
                                    ? "text-blue-400"
                                    : "text-emerald-400"
                            }`}
                          >
                            {strength.label}
                          </span>
                        </div>
                        <div className="w-full bg-zinc-800 rounded-full h-1">
                          <div
                            className={`h-1 rounded-full transition-all duration-300 ${strength.color} ${strength.width}`}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirm ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        required
                        className={`w-full bg-[#18181b] border rounded-lg px-3 py-2 pr-9 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none transition-colors ${
                          confirmPassword && confirmPassword !== newPassword
                            ? "border-rose-500/60 focus:border-rose-500"
                            : confirmPassword && confirmPassword === newPassword
                              ? "border-emerald-500/60 focus:border-emerald-500"
                              : "border-[#27272a] focus:border-indigo-500"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((p) => !p)}
                        className="absolute right-2.5 top-2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                      >
                        {showConfirm ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    {confirmPassword && confirmPassword !== newPassword && (
                      <p className="text-[10px] text-rose-400 mt-1">
                        Passwords do not match
                      </p>
                    )}
                    {confirmPassword && confirmPassword === newPassword && (
                      <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Passwords match
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end pt-3 border-t border-[#27272a]">
                    <button
                      type="submit"
                      disabled={
                        passwordMutation.isPending ||
                        !currentPassword ||
                        !newPassword ||
                        !confirmPassword ||
                        newPassword !== confirmPassword
                      }
                      className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {passwordMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      Update Password
                    </button>
                  </div>
                </form>
              </div>

              {/* Security Info Card */}
              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-200 mb-1">
                      Security Recommendations
                    </h4>
                    <ul className="space-y-1.5 text-[11px] text-zinc-500">
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        Use at least 8 characters with a mix of letters, numbers
                        & symbols
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        Avoid using personal information in your password
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        Use a unique password not used on other platforms
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════ */}
          {/* TAB 3: WORKSPACE                    */}
          {/* ════════════════════════════════════ */}
          {activeTab === "workspace" && (
            <div className="space-y-4">
              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-5">
                <div className="flex items-start justify-between mb-5">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100 mb-1">
                      Organization Details
                    </h3>
                    <p className="text-xs text-zinc-500">
                      {isAdmin
                        ? "As an Administrator, you can update your organization's name."
                        : "View your current organization workspace information."}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-indigo-600/15 border border-indigo-500/25 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 text-indigo-400" />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Organization Name
                    </label>
                    <input
                      type="text"
                      value={
                        isAdmin
                          ? orgName
                          : currentUser?.organization?.name || ""
                      }
                      onChange={(e) => isAdmin && setOrgName(e.target.value)}
                      readOnly={!isAdmin}
                      placeholder="Organization name"
                      className={`w-full border rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none transition-colors ${
                        isAdmin
                          ? "bg-[#18181b] border-[#27272a] focus:border-indigo-500"
                          : "bg-[#0e0e10] border-[#27272a] text-zinc-500 cursor-not-allowed"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Organization Slug
                    </label>
                    <input
                      type="text"
                      value={currentUser?.organization?.slug || ""}
                      readOnly
                      className="w-full bg-[#0e0e10] border border-[#27272a] rounded-lg px-3 py-2 text-xs text-zinc-500 cursor-not-allowed font-mono"
                    />
                    <p className="text-[10px] text-zinc-600 mt-1 flex items-center gap-1">
                      <Info className="w-3 h-3" />
                      Slug is a permanent identifier and cannot be changed.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                      Your Role
                    </label>
                    <div className="flex items-center gap-2 p-2.5 bg-[#0e0e10] border border-[#27272a] rounded-lg">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                          isAdmin
                            ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            : "bg-zinc-800 text-zinc-400 border-zinc-700"
                        }`}
                      >
                        {isAdmin ? "ADMIN" : "MEMBER"}
                      </span>
                      <span className="text-xs text-zinc-500">
                        {isAdmin
                          ? "Full administrative access to this workspace"
                          : "Standard member access to assigned projects"}
                      </span>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex justify-end mt-5 pt-4 border-t border-[#27272a]">
                    <button
                      onClick={() => orgMutation.mutate()}
                      disabled={
                        orgMutation.isPending ||
                        orgName.trim() === currentUser?.organization?.name ||
                        orgName.trim().length < 2
                      }
                      className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {orgMutation.isPending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : null}
                      Save Organization
                    </button>
                  </div>
                )}
              </div>

              {/* Non-admin info banner */}
              {!isAdmin && (
                <div className="bg-[#121214] border border-amber-900/30 rounded-xl p-4 flex items-start gap-3">
                  <Shield className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-amber-300 mb-0.5">
                      Admin Access Required
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Organization settings can only be modified by an
                      Administrator. Contact your workspace admin for changes.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════ */}
          {/* TAB 4: BILLING & PLAN (MOCK CHECKOUT) */}
          {/* ════════════════════════════════════ */}
          {activeTab === "billing" && (
            <div className="space-y-4">
              {/* Current Plan Banner */}
              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      Current Workspace Plan
                    </h3>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                        billingData?.plan === "PRO"
                          ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
                          : "bg-zinc-800 text-zinc-400 border-zinc-700"
                      }`}
                    >
                      {isBillingLoading ? "..." : billingData?.plan || "FREE"}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    {billingData?.plan === "PRO"
                      ? "Your workspace has unlimited projects, priority support, and advanced analytics."
                      : "Upgrade to KaryoDesk PRO ($29/mo) for unlimited projects and priority features."}
                  </p>
                </div>
              </div>

              {/* Mock Checkout Form (Only when FREE and Admin) */}
              {billingData?.plan !== "PRO" && (
                <div className="bg-[#121214] border border-indigo-500/30 rounded-xl p-5">
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    <h3 className="text-sm font-semibold text-zinc-100">
                      Upgrade to KaryoDesk PRO — $29.00/mo
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-500 mb-4">
                    Demo/Mock payment flow — pre-filled test card is ready to
                    submit.
                  </p>

                  {!isAdmin ? (
                    <p className="text-xs text-amber-400">
                      Only workspace administrators can upgrade the billing
                      plan.
                    </p>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        upgradeMutation.mutate();
                      }}
                      className="space-y-3 max-w-md"
                    >
                      <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                          Card Number (16 digits)
                        </label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          placeholder="4242 4242 4242 4242"
                          required
                          className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-zinc-400 mb-1">
                            Expiry (MM/YY)
                          </label>
                          <input
                            type="text"
                            value={expiry}
                            onChange={(e) => setExpiry(e.target.value)}
                            placeholder="12/28"
                            required
                            className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-zinc-400 mb-1">
                            CVC
                          </label>
                          <input
                            type="text"
                            value={cvc}
                            onChange={(e) => setCvc(e.target.value)}
                            placeholder="424"
                            required
                            className="w-full bg-[#18181b] border border-[#27272a] rounded-lg px-3 py-2 text-xs font-mono text-zinc-100 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={upgradeMutation.isPending}
                        className="mt-2 flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {upgradeMutation.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5" />
                        )}
                        <span>Pay $29.00 & Upgrade to PRO</span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Payment History Table */}
              <div className="bg-[#121214] border border-[#27272a] rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#27272a]">
                  <h3 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                    Payment History
                  </h3>
                </div>

                {!billingData?.transactions?.length ? (
                  <p className="text-xs text-zinc-500 p-6 text-center">
                    No payment transactions yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#27272a] bg-[#0c0c0e] text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5">Plan</th>
                          <th className="px-4 py-2.5">Card</th>
                          <th className="px-4 py-2.5">Amount</th>
                          <th className="px-4 py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#27272a]/50">
                        {billingData.transactions.map((tx) => (
                          <tr key={tx.id} className="text-xs">
                            <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-400">
                              {new Date(tx.createdAt).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-indigo-300">
                              {tx.plan}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-zinc-400">
                              •••• {tx.cardLast4}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-zinc-200">
                              ${(tx.amount / 100).toFixed(2)} {tx.currency}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                {tx.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
