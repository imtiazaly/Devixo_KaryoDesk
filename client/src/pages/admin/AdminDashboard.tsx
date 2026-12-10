import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate, Link } from "react-router-dom";
import {
  Shield,
  Users,
  FolderKanban,
  CheckCircle2,
  MailCheck,
  Loader2,
  UserCheck,
  UserX,
  ExternalLink,
} from "lucide-react";
import { Header } from "../../components/layout/Header";
import { apiClient } from "../../api/axios";
import { useAppSelector } from "../../store";
import type { ApiResponse, Role } from "../../types";
import { toast } from "sonner";

interface AdminOverviewData {
  organization: {
    id: string;
    name: string;
    slug: string;
    ownerId: string | null;
    createdAt: string;
  } | null;
  overview: {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    pendingInvitations: number;
    totalProjects: number;
    totalTasks: number;
    completedTasks: number;
  };
  users: {
    id: string;
    name: string;
    email: string;
    role: Role;
    isActive: boolean;
    isOwner: boolean;
    assignedTasks: number;
    joinedAt: string;
  }[];
  projects: {
    id: string;
    name: string;
    ownerName: string;
    tasksCount: number;
    membersCount: number;
    createdAt: string;
  }[];
}

export const AdminDashboard = () => {
  const currentUser = useAppSelector((s) => s.auth.user);
  const queryClient = useQueryClient();

  if (currentUser?.role !== "ADMIN") {
    return <Navigate to="/" replace />;
  }

  const { data, isLoading, isError } = useQuery<AdminOverviewData>({
    queryKey: ["admin-overview", currentUser?.organizationId],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<AdminOverviewData>>(
        "/organizations/admin-overview",
      );
      return res.data.data;
    },
    enabled: !!currentUser?.organizationId,
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (userId: string) =>
      apiClient.patch(`/organizations/admin/users/${userId}/toggle-status`),
    onSuccess: (res) => {
      toast.success(res.data.message || "User status updated");
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["organization-members"] });
    },
    onError: (err: any) => {
      toast.error(
        err.response?.data?.message || "Failed to update user status",
      );
    },
  });

  const completionRate =
    data && data.overview.totalTasks > 0
      ? Math.round(
          (data.overview.completedTasks / data.overview.totalTasks) * 100,
        )
      : 0;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#09090b]">
      <Header
        title="Admin Dashboard"
        subtitle={`Workspace Governance • ${data?.organization?.name || currentUser?.organization?.name || ""}`}
      />

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {isLoading && (
          <div className="flex items-center justify-center py-20 text-xs text-zinc-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading admin overview...</span>
          </div>
        )}

        {isError && (
          <div className="bg-[#121214] border border-rose-900/40 rounded-xl p-6 text-center text-xs text-rose-400">
            Failed to load admin overview. Please ensure you have administrator
            access.
          </div>
        )}

        {data && (
          <>
            {/* ── Admin KPI Cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <p className="text-xl font-bold text-zinc-100">
                    {data.overview.totalUsers}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {data.overview.activeUsers} Active •{" "}
                    {data.overview.inactiveUsers} Inactive
                  </p>
                </div>
              </div>

              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center shrink-0">
                  <FolderKanban className="w-5 h-5 text-sky-400" />
                </div>
                <div>
                  <p className="text-xl font-bold text-zinc-100">
                    {data.overview.totalProjects}
                  </p>
                  <p className="text-[11px] text-zinc-400">Total Projects</p>
                </div>
              </div>

              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-xl font-bold text-emerald-400">
                    {completionRate}%
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {data.overview.completedTasks}/{data.overview.totalTasks}{" "}
                    Tasks Done
                  </p>
                </div>
              </div>

              <div className="bg-[#121214] border border-[#27272a] rounded-xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                  <MailCheck className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-xl font-bold text-amber-400">
                    {data.overview.pendingInvitations}
                  </p>
                  <p className="text-[11px] text-zinc-400">Pending Invites</p>
                </div>
              </div>
            </div>

            {/* ── Users Management Table ── */}
            <div className="bg-[#121214] border border-[#27272a] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#27272a] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400" />
                  <h3 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                    User Access & Account Status
                  </h3>
                </div>
                <span className="text-[11px] text-zinc-500">
                  {data.users.length} members
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#27272a] bg-[#0c0c0e] text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      <th className="px-4 py-2.5">User</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Assigned Tasks</th>
                      <th className="px-4 py-2.5">Joined</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27272a]/50">
                    {data.users.map((u) => {
                      const canToggle = !u.isOwner && u.id !== currentUser?.id;
                      return (
                        <tr
                          key={u.id}
                          className="hover:bg-zinc-900/40 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <p className="text-xs font-medium text-zinc-200">
                              {u.name}
                              {u.isOwner && (
                                <span className="ml-2 text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                  OWNER
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {u.email}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[11px] font-mono text-zinc-300">
                            {u.role}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                                u.isActive
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                  : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                              }`}
                            >
                              {u.isActive ? "ACTIVE" : "INACTIVE"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs font-mono text-zinc-300">
                            {u.assignedTasks}
                          </td>
                          <td className="px-4 py-3 text-[11px] font-mono text-zinc-500">
                            {new Date(u.joinedAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {canToggle ? (
                              <button
                                onClick={() =>
                                  toggleStatusMutation.mutate(u.id)
                                }
                                disabled={toggleStatusMutation.isPending}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                                  u.isActive
                                    ? "bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20"
                                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20"
                                }`}
                              >
                                {u.isActive ? (
                                  <>
                                    <UserX className="w-3 h-3" />
                                    Deactivate
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3 h-3" />
                                    Activate
                                  </>
                                )}
                              </button>
                            ) : (
                              <span className="text-[10px] text-zinc-600">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ── Workspace Projects Table ── */}
            <div className="bg-[#121214] border border-[#27272a] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#27272a] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FolderKanban className="w-4 h-4 text-sky-400" />
                  <h3 className="text-xs font-semibold text-zinc-200 uppercase tracking-wider">
                    All Workspace Projects
                  </h3>
                </div>
                <span className="text-[11px] text-zinc-500">
                  {data.projects.length} projects
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#27272a] bg-[#0c0c0e] text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Owner</th>
                      <th className="px-4 py-2.5">Tasks</th>
                      <th className="px-4 py-2.5">Members</th>
                      <th className="px-4 py-2.5">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27272a]/50">
                    {data.projects.map((p) => (
                      <tr
                        key={p.id}
                        className="hover:bg-zinc-900/40 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <Link
                            to={`/projects/${p.id}`}
                            className="text-xs font-medium text-zinc-200 hover:text-indigo-300 inline-flex items-center gap-1.5"
                          >
                            <span>{p.name}</span>
                            <ExternalLink className="w-3 h-3 text-zinc-500" />
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-400">
                          {p.ownerName}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-zinc-300">
                          {p.tasksCount}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-zinc-300">
                          {p.membersCount}
                        </td>
                        <td className="px-4 py-3 text-[11px] font-mono text-zinc-500">
                          {new Date(p.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
