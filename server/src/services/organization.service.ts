import { MembershipStatus, NotificationType, Role } from "@prisma/client";
import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { NotificationService } from "./notification.service.js";

const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
};

export class OrganizationService {
  // 1. User ki active (ACCEPTED) organizations fetch karo
  static async getMyOrganizations(userId: string) {
    const memberships = await prisma.userOrganizationMembership.findMany({
      where: {
        userId,
        status: MembershipStatus.ACCEPTED,
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            _count: {
              select: { users: true, projects: true },
            },
          },
        },
      },
      orderBy: { joinedAt: "asc" },
    });

    return memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      slug: m.organization.slug,
      role: m.role,
      membersCount: m.organization._count.users,
      projectsCount: m.organization._count.projects,
      joinedAt: m.joinedAt,
    }));
  }

  // 2. User ki Pending Invitations fetch karo
  static async getPendingInvitations(userId: string) {
    const invitations = await prisma.userOrganizationMembership.findMany({
      where: {
        userId,
        status: MembershipStatus.PENDING,
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
      orderBy: { joinedAt: "desc" },
    });

    return invitations.map((inv) => ({
      id: inv.id,
      organizationId: inv.organization.id,
      organizationName: inv.organization.name,
      organizationSlug: inv.organization.slug,
      role: inv.role,
      invitedAt: inv.joinedAt,
    }));
  }

  // 3. Invitation Accept ya Decline karo (With Live Notification to Admins)
  static async respondToInvitation(
    userId: string,
    membershipId: string,
    action: "ACCEPT" | "DECLINE",
  ) {
    const membership = await prisma.userOrganizationMembership.findFirst({
      where: {
        id: membershipId,
        userId,
        status: MembershipStatus.PENDING,
      },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!membership) {
      throw new ApiError(404, "Pending invitation not found");
    }

    // Responding user ki details
    const respondingUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const userName =
      respondingUser?.name || respondingUser?.email || "A member";

    // Workspace ke active Admins nikalo jinhe notify karna hai
    const orgAdmins = await prisma.userOrganizationMembership.findMany({
      where: {
        organizationId: membership.organizationId,
        role: Role.ADMIN,
        status: MembershipStatus.ACCEPTED,
        userId: { not: userId },
      },
      select: { userId: true },
    });

    if (action === "ACCEPT") {
      await prisma.userOrganizationMembership.update({
        where: { id: membershipId },
        data: { status: MembershipStatus.ACCEPTED },
      });

      // Tamam workspace Admins ko instant live notification deliver karo
      for (const admin of orgAdmins) {
        await NotificationService.createNotification({
          userId: admin.userId,
          type: NotificationType.WORKSPACE_INVITATION,
          title: "Invitation Accepted",
          message: `${userName} accepted your invitation and joined "${membership.organization.name}".`,
        });
      }

      return {
        action: "ACCEPTED",
        message: `Accepted invitation to ${membership.organization.name}`,
        organization: membership.organization,
      };
    } else {
      await prisma.userOrganizationMembership.delete({
        where: { id: membershipId },
      });

      // Tamam workspace Admins ko instant decline notification bhejo
      for (const admin of orgAdmins) {
        await NotificationService.createNotification({
          userId: admin.userId,
          type: NotificationType.WORKSPACE_INVITATION,
          title: "Invitation Declined",
          message: `${userName} declined the invitation to join "${membership.organization.name}".`,
        });
      }

      return {
        action: "DECLINED",
        message: `Declined invitation to ${membership.organization.name}`,
        organization: membership.organization,
      };
    }
  }

  // 4. Active organization switch karo
  static async switchOrganization(userId: string, organizationId: string) {
    const membership = await prisma.userOrganizationMembership.findUnique({
      where: {
        userId_organizationId: { userId, organizationId },
      },
    });

    if (!membership || membership.status !== MembershipStatus.ACCEPTED) {
      throw new ApiError(
        403,
        "You do not have active access to this organization",
      );
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { ownerId: true },
    });

    const isOwner = org?.ownerId === userId;
    const finalRole = isOwner ? Role.ADMIN : membership.role;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        organizationId,
        role: finalRole,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationId: true,
        organization: {
          select: { id: true, name: true, slug: true },
        },
        createdAt: true,
      },
    });

    return updatedUser;
  }

  // 5. Nayi organization create karo (Existing logged-in user ke liye)
  static async createOrganization(userId: string, organizationName: string) {
    const trimmed = organizationName?.trim();
    if (!trimmed || trimmed.length < 2) {
      throw new ApiError(
        400,
        "Organization name must be at least 2 characters",
      );
    }

    let slug = generateSlug(trimmed);
    const existingSlug = await prisma.organization.findUnique({
      where: { slug },
    });
    if (existingSlug) {
      slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Organization banao jiska owner ye user hai
      const organization = await tx.organization.create({
        data: {
          name: trimmed,
          slug,
          ownerId: userId,
        },
      });

      // 2. User ki membership ADMIN ke sath create karo
      await tx.userOrganizationMembership.create({
        data: {
          userId,
          organizationId: organization.id,
          role: Role.ADMIN,
          status: MembershipStatus.ACCEPTED,
        },
      });

      // 3. User ka active workspace aur role update karo
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          organizationId: organization.id,
          role: Role.ADMIN,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          organizationId: true,
          organization: {
            select: { id: true, name: true, slug: true },
          },
          createdAt: true,
        },
      });

      return { organization, user: updatedUser };
    });

    return result;
  }

  // 5. Active workspace ke Dashboard Statistics aur Recent Activity fetch karo
  static async getDashboardSummary(organizationId?: string | null) {
    if (!organizationId) {
      return {
        stats: {
          totalProjects: 0,
          totalTasks: 0,
          todoTasks: 0,
          inProgressTasks: 0,
          doneTasks: 0,
          overdueTasks: 0,
          totalMembers: 0,
        },
        recentActivity: [],
      };
    }

    const [
      totalProjects,
      totalMembers,
      taskGroups,
      overdueTasks,
      recentTasks,
      recentComments,
    ] = await Promise.all([
      prisma.project.count({
        where: { organizationId, isDeleted: false },
      }),
      prisma.userOrganizationMembership.count({
        where: { organizationId, status: MembershipStatus.ACCEPTED },
      }),
      prisma.task.groupBy({
        by: ["status"],
        where: {
          isDeleted: false,
          project: { organizationId, isDeleted: false },
        },
        _count: { _all: true },
      }),
      prisma.task.count({
        where: {
          isDeleted: false,
          status: { notIn: ["DONE", "CANCELLED"] },
          dueDate: { lt: new Date() },
          project: { organizationId, isDeleted: false },
        },
      }),
      prisma.task.findMany({
        where: {
          isDeleted: false,
          project: { organizationId, isDeleted: false },
        },
        orderBy: { updatedAt: "desc" },
        take: 6,
        select: {
          id: true,
          title: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          projectId: true,
          project: { select: { name: true } },
          creator: { select: { name: true } },
          assignee: { select: { name: true } },
        },
      }),
      prisma.comment.findMany({
        where: {
          task: {
            isDeleted: false,
            project: { organizationId, isDeleted: false },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          content: true,
          createdAt: true,
          user: { select: { name: true } },
          task: { select: { id: true, title: true, projectId: true } },
        },
      }),
    ]);

    const statusCounts = taskGroups.reduce(
      (acc, g) => {
        acc[g.status] = g._count._all;
        return acc;
      },
      {} as Record<string, number>,
    );

    const todoTasks = statusCounts.TODO || 0;
    const inProgressTasks = statusCounts.IN_PROGRESS || 0;
    const doneTasks = statusCounts.DONE || 0;
    const cancelledTasks = statusCounts.CANCELLED || 0;

    const taskActivities = recentTasks.map((t) => ({
      id: `task-${t.id}`,
      type: "TASK" as const,
      title: t.title,
      actor: t.assignee?.name || t.creator.name,
      projectName: t.project.name,
      projectId: t.projectId,
      status: t.status,
      timestamp: t.updatedAt,
    }));

    const commentActivities = recentComments.map((c) => ({
      id: `comment-${c.id}`,
      type: "COMMENT" as const,
      title: `Commented on "${c.task.title}"`,
      actor: c.user.name,
      projectName: c.content.slice(0, 60),
      projectId: c.task.projectId,
      status: null,
      timestamp: c.createdAt,
    }));

    const recentActivity = [...taskActivities, ...commentActivities]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 8);

    return {
      stats: {
        totalProjects,
        totalTasks: todoTasks + inProgressTasks + doneTasks + cancelledTasks,
        todoTasks,
        inProgressTasks,
        doneTasks,
        overdueTasks,
        totalMembers,
      },
      recentActivity,
    };
  }

  // 6. Admin Overview (Sirf ADMIN ke liye workspace-wide analytics)
  static async getAdminOverview(organizationId?: string | null) {
    if (!organizationId) {
      throw new ApiError(400, "No active workspace selected");
    }

    const [
      org,
      memberships,
      pendingInvitations,
      projects,
      totalTasks,
      completedTasks,
    ] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: organizationId },
        select: {
          id: true,
          name: true,
          slug: true,
          ownerId: true,
          createdAt: true,
        },
      }),
      prisma.userOrganizationMembership.findMany({
        where: { organizationId, status: MembershipStatus.ACCEPTED },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              isActive: true,
              createdAt: true,
              _count: {
                select: {
                  assignedTasks: {
                    where: {
                      isDeleted: false,
                      project: { organizationId, isDeleted: false },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      }),
      prisma.userOrganizationMembership.count({
        where: { organizationId, status: MembershipStatus.PENDING },
      }),
      prisma.project.findMany({
        where: { organizationId, isDeleted: false },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          createdAt: true,
          owner: { select: { name: true } },
          _count: {
            select: {
              tasks: { where: { isDeleted: false } },
              members: true,
            },
          },
        },
      }),
      prisma.task.count({
        where: {
          isDeleted: false,
          project: { organizationId, isDeleted: false },
        },
      }),
      prisma.task.count({
        where: {
          isDeleted: false,
          status: "DONE",
          project: { organizationId, isDeleted: false },
        },
      }),
    ]);

    const users = memberships.map((m) => ({
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      isActive: m.user.isActive,
      isOwner: org?.ownerId === m.user.id,
      assignedTasks: m.user._count.assignedTasks,
      joinedAt: m.joinedAt,
    }));

    const activeUsers = users.filter((u) => u.isActive).length;

    return {
      organization: org,
      overview: {
        totalUsers: users.length,
        activeUsers,
        inactiveUsers: users.length - activeUsers,
        pendingInvitations,
        totalProjects: projects.length,
        totalTasks,
        completedTasks,
      },
      users,
      projects: projects.map((p) => ({
        id: p.id,
        name: p.name,
        ownerName: p.owner.name,
        tasksCount: p._count.tasks,
        membersCount: p._count.members,
        createdAt: p.createdAt,
      })),
    };
  }

  // 7. Admin: User account Active / Inactive toggle karein
  static async toggleMemberStatus(
    organizationId: string | null | undefined,
    adminId: string,
    targetUserId: string,
  ) {
    if (!organizationId) {
      throw new ApiError(400, "No active workspace selected");
    }
    if (adminId === targetUserId) {
      throw new ApiError(400, "You cannot deactivate your own account");
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { ownerId: true },
    });
    if (org?.ownerId === targetUserId) {
      throw new ApiError(400, "Organization owner cannot be deactivated");
    }

    const membership = await prisma.userOrganizationMembership.findUnique({
      where: {
        userId_organizationId: { userId: targetUserId, organizationId },
      },
    });
    if (!membership || membership.status !== MembershipStatus.ACCEPTED) {
      throw new ApiError(404, "Member not found in this organization");
    }

    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, isActive: true, name: true },
    });
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { isActive: !user.isActive },
      select: { id: true, name: true, isActive: true },
    });

    return updated;
  }

  // 8. Billing & Plan details fetch karo
  static async getBillingInfo(organizationId?: string | null) {
    if (!organizationId) {
      throw new ApiError(400, "No active workspace selected");
    }

    const [org, transactions] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: organizationId },
        select: { id: true, name: true, plan: true },
      }),
      prisma.paymentTransaction.findMany({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

    if (!org) {
      throw new ApiError(404, "Organization not found");
    }

    return {
      plan: org.plan,
      transactions,
    };
  }

  // 9. Mock Payment Flow: Workspace ko PRO plan par upgrade karein (Admin only)
  static async upgradePlanMock(
    organizationId: string | null | undefined,
    userId: string,
    input: { cardNumber: string; expiry: string; cvc: string },
  ) {
    if (!organizationId) {
      throw new ApiError(400, "No active workspace selected");
    }

    const digits = (input.cardNumber || "").replace(/\s+/g, "");
    if (!/^\d{16}$/.test(digits)) {
      throw new ApiError(400, "Card number must be 16 digits");
    }
    if (!/^\d{2}\/\d{2}$/.test(input.expiry || "")) {
      throw new ApiError(400, "Expiry must be in MM/YY format");
    }
    if (!/^\d{3,4}$/.test(input.cvc || "")) {
      throw new ApiError(400, "CVC must be 3 or 4 digits");
    }

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, plan: true },
    });
    if (!org) {
      throw new ApiError(404, "Organization not found");
    }
    if (org.plan === "PRO") {
      throw new ApiError(400, "Workspace is already on the PRO plan");
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedOrg = await tx.organization.update({
        where: { id: organizationId },
        data: { plan: "PRO" },
        select: { id: true, name: true, slug: true, plan: true },
      });

      const transaction = await tx.paymentTransaction.create({
        data: {
          amount: 2900,
          currency: "USD",
          plan: "PRO",
          cardLast4: digits.slice(-4),
          status: "SUCCEEDED",
          organizationId,
          paidById: userId,
        },
      });

      return { organization: updatedOrg, transaction };
    });

    return result;
  }
}
