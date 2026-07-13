import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import prisma from '../db';

const router = Router();

// GET /api/users/me
router.get('/users/me', authenticate, async (req: Request, res: Response) => {
  const user = req.user!;
  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.userId },
      include: {
        student: true,
        staff: true,
        admin: true,
      }
    });

    if (!dbUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userData: any = {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      isActive: dbUser.isActive,
      createdAt: dbUser.createdAt.toISOString(),
    };

    if (dbUser.role === 'student' && dbUser.student) {
      userData.studentId = dbUser.student.id;
      userData.enrollmentNo = dbUser.student.enrollmentNo;
      userData.department = dbUser.student.department;
      userData.year = dbUser.student.year;
      userData.mobile = dbUser.student.mobile;
    } else if (dbUser.role === 'staff' && dbUser.staff) {
      userData.staffId = dbUser.staff.id;
      userData.expertise = dbUser.staff.expertise.split(',').filter(Boolean);
      userData.department = dbUser.staff.department;
      userData.assignedCount = dbUser.staff.assignedCount;
    } else if (dbUser.role === 'admin' && dbUser.admin) {
      userData.adminId = dbUser.admin.id;
      userData.isSuperAdmin = dbUser.admin.isSuperAdmin;
    }

    res.json({
      success: true,
      data: userData
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch profile', message: err.message });
  }
});

// PUT /api/users/profile
router.put('/users/profile', authenticate, async (req: Request, res: Response) => {
  const { name, mobile, department } = req.body;
  const user = req.user!;

  try {
    // Update main User record name if provided
    const updatedUser = await prisma.user.update({
      where: { id: user.userId },
      data: { name }
    });

    if (user.role === 'student') {
      await prisma.student.update({
        where: { userId: user.userId },
        data: { mobile, department }
      });
    } else if (user.role === 'staff') {
      await prisma.staff.update({
        where: { userId: user.userId },
        data: { department }
      });
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: updatedUser.id,
        email: updatedUser.email,
        role: updatedUser.role,
        name: updatedUser.name,
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to update profile', message: err.message });
  }
});

export default router;
